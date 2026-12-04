import 'server-only';
import https from 'node:https';
import { lookup } from 'node:dns/promises';
import ipaddr from 'ipaddr.js';
export const providerHosts = [
  'boards-api.greenhouse.io',
  'api.lever.co',
  'api.eu.lever.co',
  'api.ashbyhq.com',
  'api.smartrecruiters.com',
  'api.search.brave.com',
  'transport.opendata.ch',
];
export function safeUrl(raw: string, hosts: string[]): URL {
  const url = new URL(raw);
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    (url.port && url.port !== '443') ||
    !hosts.includes(url.hostname) ||
    url.hostname.endsWith('.local') ||
    ipaddr.isValid(url.hostname)
  )
    throw new Error('SSRF: niedozwolony adres');
  return url;
}
export function publicAddress(value: string) {
  if (!ipaddr.isValid(value)) return false;
  let ip = ipaddr.parse(value);
  if (ip.kind() === 'ipv6' && (ip as ipaddr.IPv6).isIPv4MappedAddress())
    ip = (ip as ipaddr.IPv6).toIPv4Address();
  return ip.range() === 'unicast';
}
export class ProviderError extends Error {
  constructor(public code: number) {
    super(`Błąd źródła HTTP ${code}`);
  }
}
export async function safeFetch(
  raw: string,
  options: {
    hosts?: string[];
    headers?: Record<string, string>;
    maxBytes?: number;
    method?: string;
    redirects?: number;
    /** Resolve on response headers and drop the body (status checks). */
    discardBody?: boolean;
  } = {},
): Promise<{
  status: number;
  body: string;
  url: string;
  headers: Record<string, string | string[] | undefined>;
}> {
  const hosts = options.hosts ?? providerHosts,
    url = safeUrl(raw, hosts);
  const addresses = await lookup(url.hostname, { all: true });
  if (!addresses.length || addresses.some((a) => !publicAddress(a.address)))
    throw new Error('SSRF: prywatny adres DNS');
  const selected = addresses[0];
  return new Promise((resolve, reject) => {
    const request = https.request(
      url,
      {
        method: options.method ?? 'GET',
        family: selected.family,
        headers: { 'User-Agent': 'JobPilot/0.1 (private job research)', ...options.headers },
        lookup: (_host, opts, callback) => {
          if (opts.all) callback(null, [selected]);
          else callback(null, selected.address, selected.family);
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const headers = res.headers;
        if (status >= 300 && status < 400 && headers.location) {
          res.resume();
          if ((options.redirects ?? 0) >= 3) {
            reject(new Error('Zbyt wiele przekierowań'));
            return;
          }
          const target = new URL(headers.location, url).toString();
          try {
            safeUrl(target, hosts);
          } catch (e) {
            reject(e);
            return;
          }
          safeFetch(target, {
            ...options,
            headers: undefined,
            redirects: (options.redirects ?? 0) + 1,
          }).then(resolve, reject);
          return;
        }
        if (options.discardBody) {
          res.destroy();
          resolve({ status, body: '', url: url.toString(), headers });
          return;
        }
        const chunks: Buffer[] = [];
        let bytes = 0;
        res.on('data', (chunk: Buffer) => {
          bytes += chunk.length;
          if (bytes > (options.maxBytes ?? 8000000)) {
            request.destroy(new Error('Odpowiedź źródła za duża'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () =>
          resolve({
            status,
            body: Buffer.concat(chunks).toString('utf8'),
            url: url.toString(),
            headers,
          }),
        );
        res.on('error', reject);
      },
    );
    request.setTimeout(12000, () =>
      request.destroy(new Error('Źródło przekroczyło czas odpowiedzi')),
    );
    request.on('error', reject);
    request.end();
  });
}
export type JSONTransport = (url: string, headers?: Record<string, string>) => Promise<unknown>;
export const getJSON: JSONTransport = async (url, headers) => {
  const r = await safeFetch(url, { headers });
  if (r.status < 200 || r.status >= 300) throw new ProviderError(r.status);
  return JSON.parse(r.body);
};
export async function verifyLink(url: string) {
  const permitted = (process.env.PERMITTED_FETCH_HOSTS ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  const atsHosts = [
    'boards.greenhouse.io',
    'job-boards.greenhouse.io',
    'jobs.lever.co',
    'jobs.eu.lever.co',
    'jobs.ashbyhq.com',
    'jobs.smartrecruiters.com',
  ];
  try {
    const hosts = [...atsHosts, ...permitted];
    let r = await safeFetch(url, { hosts, method: 'HEAD' });
    if (r.status === 405 || r.status === 501)
      r = await safeFetch(url, { hosts, discardBody: true });
    return r.status === 404 || r.status === 410
      ? ('EXPIRED' as const)
      : r.status >= 200 && r.status < 300
        ? ('VERIFIED' as const)
        : ('UNVERIFIED' as const);
  } catch {
    return 'UNVERIFIED' as const;
  }
}
