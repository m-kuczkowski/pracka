import path from 'node:path';

export const SERVICE_LABEL = 'com.jobpilot.review';
const PASSED_ENV = [
  'PATH',
  'HTTPS_PROXY',
  'HTTP_PROXY',
  'NO_PROXY',
  'https_proxy',
  'http_proxy',
  'no_proxy',
];
const xml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * macOS LaunchAgent keeping the review page available at a fixed address, independent of
 * agent sessions. Secrets stay in .env, which the service reads at start; only proxy settings
 * and PATH from the installing shell are copied into the plist.
 */
export function launchAgentPlist(opts: {
  node: string;
  repo: string;
  port: number;
  env: Record<string, string | undefined>;
}) {
  const args = [
    opts.node,
    `--env-file-if-exists=${path.join(opts.repo, '.env')}`,
    `--env-file-if-exists=${path.join(opts.repo, '.env.local')}`,
    '--import',
    'tsx',
    path.join(opts.repo, 'scripts', 'review.ts'),
    'serve',
    '--no-open',
    '--port',
    String(opts.port),
  ];
  const env = PASSED_ENV.filter((k) => opts.env[k]).map(
    (k) => `      <key>${k}</key><string>${xml(opts.env[k]!)}</string>`,
  );
  const log = path.join(opts.repo, '.data', 'review-service.log');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
  <dict>
    <key>Label</key><string>${SERVICE_LABEL}</string>
    <key>ProgramArguments</key>
    <array>
${args.map((a) => `      <string>${xml(a)}</string>`).join('\n')}
    </array>
    <key>WorkingDirectory</key><string>${xml(opts.repo)}</string>
    <key>EnvironmentVariables</key>
    <dict>
${env.join('\n')}
    </dict>
    <key>RunAtLoad</key><true/>
    <key>KeepAlive</key><true/>
    <key>ThrottleInterval</key><integer>30</integer>
    <key>StandardOutPath</key><string>${xml(log)}</string>
    <key>StandardErrorPath</key><string>${xml(log)}</string>
  </dict>
</plist>
`;
}
