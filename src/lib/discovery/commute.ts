import type { Commute } from '../domain';
import { getJSON, type JSONTransport } from './http';
import { z } from 'zod';
const schema = z.object({
  connections: z.array(
    z.object({
      duration: z.string(),
      transfers: z.number().nullable().optional(),
      from: z.object({ departure: z.string().nullable() }),
      to: z.object({ arrival: z.string().nullable() }),
      sections: z
        .array(z.object({ walk: z.object({ duration: z.number() }).nullable().optional() }))
        .optional(),
    }),
  ),
});
export async function getCommute(
  origin: string,
  destination: string,
  time?: string,
  transport: JSONTransport = getJSON,
): Promise<Commute> {
  const url = new URL('https://transport.opendata.ch/v1/connections');
  url.searchParams.set('from', origin);
  url.searchParams.set('to', destination);
  url.searchParams.set('limit', '3');
  if (time) {
    url.searchParams.set('time', time);
    url.searchParams.set('isArrivalTime', '1');
  }
  const result = schema.parse(await transport(url.toString()));
  const connection = result.connections[0];
  if (!connection)
    return {
      origin,
      minutes: null,
      walkingMinutes: null,
      transfers: null,
      departure: null,
      arrival: null,
      shiftCompatible: null,
      confidence: 0,
      checkedAt: new Date().toISOString(),
      source: 'transport.opendata.ch',
      estimated: true,
    };
  const d = connection.duration.match(/(\d+)d(\d+):(\d+):(\d+)/);
  const minutes = d ? Number(d[1]) * 1440 + Number(d[2]) * 60 + Number(d[3]) : null;
  return {
    minutes,
    walkingMinutes: connection.sections
      ? Math.ceil(connection.sections.reduce((s, c) => s + (c.walk?.duration ?? 0), 0) / 60)
      : null,
    transfers: connection.transfers ?? null,
    departure: connection.from.departure,
    arrival: connection.to.arrival,
    shiftCompatible:
      time && connection.to.arrival ? connection.to.arrival.slice(11, 16) <= time : null,
    confidence: time ? 80 : 55,
    checkedAt: new Date().toISOString(),
    source: 'transport.opendata.ch',
    estimated: true,
  };
}
