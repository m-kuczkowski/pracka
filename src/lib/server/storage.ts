import 'server-only';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { Repository } from './repository';
function checked(repo: Repository, key: string) {
  if (
    !key.startsWith(repo.workspaceId + '/') ||
    key.includes('..') ||
    !/^[a-zA-Z0-9/_.-]+$/.test(key)
  )
    throw new Error('Nieprawidłowy klucz pliku');
  return key;
}
export async function putFile(repo: Repository, key: string, bytes: Buffer, mime: string) {
  checked(repo, key);
  if (repo.client) {
    const { error } = await repo.client.storage
      .from('private-cvs')
      .upload(key, bytes, { contentType: mime, upsert: false });
    if (error) throw new Error('Błąd magazynu plików');
    return;
  }
  const dest = path.join(process.cwd(), '.data/files', key);
  await fs.mkdir(path.dirname(dest), { recursive: true, mode: 0o700 });
  await fs.writeFile(dest, bytes, { mode: 0o600, flag: 'wx' });
}
export async function getFile(repo: Repository, key: string) {
  checked(repo, key);
  if (repo.client) {
    const { data, error } = await repo.client.storage.from('private-cvs').download(key);
    if (error || !data) throw new Error('Plik niedostępny');
    return Buffer.from(await data.arrayBuffer());
  }
  return fs.readFile(path.join(process.cwd(), '.data/files', key));
}
export async function deleteFile(repo: Repository, key: string) {
  checked(repo, key);
  if (repo.client) {
    const { error } = await repo.client.storage.from('private-cvs').remove([key]);
    if (error) throw new Error('Nie można usunąć pliku');
  } else await fs.rm(path.join(process.cwd(), '.data/files', key), { force: true });
}
