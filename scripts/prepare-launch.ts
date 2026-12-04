import { randomBytes, randomUUID } from 'node:crypto';
import { readFile, writeFile, chmod } from 'node:fs/promises';
const file = '.env.local';
let source = await readFile(file, 'utf8').catch(() => readFile('.env.example', 'utf8'));
for (const [key, generate] of [
  ['WORKSPACE_ID', () => randomUUID()],
  ['CRON_SECRET', () => randomBytes(32).toString('base64url')],
] as const) {
  const expression = new RegExp(`^${key}=(.*)$`, 'm');
  const existing = source.match(expression);
  if (existing?.[1].trim()) continue;
  const line = key + '=' + generate();
  source = existing ? source.replace(expression, line) : source + '\n' + line + '\n';
  console.log(key + ': wygenerowano i zapisano lokalnie (wartość ukryta).');
}
await writeFile(file, source, { mode: 0o600 });
await chmod(file, 0o600);
console.log('Nie zmieniono trybu DEMO, potwierdzeń prywatności ani kluczy dostawców.');
