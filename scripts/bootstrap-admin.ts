import { readFile, writeFile, chmod, mkdir } from 'node:fs/promises';
import { z } from 'zod';
import { serviceClient } from '../src/lib/server/auth';
const email = z.email().parse(process.argv[2]);
const db = serviceClient();
const { data: existing, error: lookupError } = await db.auth.admin.listUsers({
  page: 1,
  perPage: 100,
});
if (lookupError) throw new Error('Nie można odczytać kont Auth.');
const user = existing.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
let id = user?.id;
if (!id) {
  const { data, error } = await db.auth.admin.generateLink({ type: 'invite', email });
  if (error || !data.user || !data.properties?.hashed_token)
    throw new Error('Nie można utworzyć konta i linku aktywacji.');
  id = data.user.id;
  await mkdir('.data', { recursive: true, mode: 0o700 });
  await writeFile(
    '.data/admin-invite.json',
    JSON.stringify({ userId: id, tokenHash: data.properties.hashed_token, type: 'invite' }),
    { mode: 0o600 },
  );
}
let source = await readFile('.env.local', 'utf8');
const allowed = source.match(/^WORKSPACE_ALLOWED_USER_IDS=(.*)$/m)?.[1]?.trim();
if (allowed && allowed !== id) throw new Error('Allowlista zawiera inne konta; nie nadpisano jej.');
source = source.replace(/^WORKSPACE_ALLOWED_USER_IDS=.*$/m, 'WORKSPACE_ALLOWED_USER_IDS=' + id);
await writeFile('.env.local', source, { mode: 0o600 });
await chmod('.env.local', 0o600);
console.log(
  'Konto administratora utworzono lub znaleziono; UUID zapisano w allowliście. Nie wysłano e-maila.',
);
