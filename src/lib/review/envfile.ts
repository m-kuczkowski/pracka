import { chmod, copyFile, readFile, writeFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';

/** Reads KEY=value pairs; missing file → empty object. */
export async function readEnvFile(file: string): Promise<Record<string, string>> {
  const text = await readFile(file, 'utf8').catch(() => null);
  return text ? (parseEnv(text) as Record<string, string>) : {};
}

/** Sets values in a .env file, replacing existing `KEY=` lines and keeping everything else. */
export async function setEnvValues(file: string, values: Record<string, string>) {
  let text = (await readFile(file, 'utf8').catch(() => '')) ?? '';
  for (const [key, value] of Object.entries(values)) {
    const line = `${key}=${value}`;
    const pattern = new RegExp(`^${key}=.*$`, 'm');
    text = pattern.test(text)
      ? text.replace(pattern, line)
      : text + (text.endsWith('\n') || !text ? '' : '\n') + line + '\n';
  }
  await writeFile(file, text, { mode: 0o600 });
  await chmod(file, 0o600);
}

/** Creates .env from the template when it does not exist yet. Returns true when created. */
export async function ensureEnvFile(file: string, template: string) {
  if ((await readFile(file).catch(() => null)) !== null) return false;
  await copyFile(template, file);
  await chmod(file, 0o600);
  return true;
}
