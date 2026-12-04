import { randomUUID, createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import { PDFDocument } from 'pdf-lib';
import { Document, Packer, Paragraph } from 'docx';
import { required } from '../src/lib/server/config';

if (!process.argv.includes('--run-live') || process.env.DEMO_MODE !== 'false')
  throw new Error('Kontrola wymaga --run-live i DEMO_MODE=false.');
const url = required('SUPABASE_URL');
const ws = required('WORKSPACE_ID');
const userId = required('WORKSPACE_ALLOWED_USER_IDS').split(',')[0].trim();
const options = {
  auth: { persistSession: false, autoRefreshToken: false },
  global: {
    fetch: (input: RequestInfo | URL, init?: RequestInit) =>
      fetch(input, { ...init, signal: AbortSignal.timeout(15000) }),
  },
};
const admin = createClient(url, required('SUPABASE_SERVICE_ROLE_KEY'), options);
const owner = createClient(url, required('SUPABASE_ANON_KEY'), options);
const anon = createClient(url, required('SUPABASE_ANON_KEY'), options);
const prefix = `${ws}/acceptance-${randomUUID()}`;
const uploaded: string[] = [];
const checks: Record<string, boolean | number> = {};
let stage = 'member',
  failed = false;
function check(name: string, ok: boolean) {
  checks[name] = ok;
  if (!ok) throw new Error('Kontrola nie przeszła: ' + name);
}
const bytesHash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
try {
  const member = await admin
    .from('workspace_members')
    .select('role,approved')
    .eq('workspace_id', ws)
    .eq('user_id', userId)
    .single();
  check('approvedAdmin', !member.error && member.data?.approved && member.data.role === 'admin');
  const account = await admin.auth.admin.getUserById(userId);
  check(
    'existingAccount',
    !account.error && account.data.user?.id === userId && !!account.data.user.email,
  );
  stage = 'session';
  // Generates a link in memory; no email is sent and no new account is created.
  const link = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: account.data.user!.email!,
  });
  check('linkGenerated', !link.error && !!link.data.properties?.hashed_token);
  const session = await owner.auth.verifyOtp({
    token_hash: link.data.properties!.hashed_token,
    type: 'email',
  });
  check('ownerSession', !session.error && session.data.user?.id === userId);
  stage = 'files';
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText('JOBPILOT FICTIONAL STORAGE ACCEPTANCE TEST');
  const files = [
    { ext: 'pdf', mime: 'application/pdf', bytes: await pdf.save() },
    {
      ext: 'docx',
      mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      bytes: new Uint8Array(
        await Packer.toBuffer(
          new Document({
            sections: [{ children: [new Paragraph('JOBPILOT FICTIONAL STORAGE ACCEPTANCE TEST')] }],
          }),
        ),
      ),
    },
  ];
  for (const file of files) {
    const path = `${prefix}/fixture.${file.ext}`;
    const upload = await owner.storage
      .from('private-cvs')
      .upload(path, file.bytes, { contentType: file.mime, upsert: false });
    check(file.ext + ':ownerUpload', !upload.error);
    uploaded.push(path);
    const downloaded = await owner.storage.from('private-cvs').download(path);
    check(
      file.ext + ':ownerOriginalBytes',
      !downloaded.error &&
        !!downloaded.data &&
        bytesHash(new Uint8Array(await downloaded.data.arrayBuffer())) === bytesHash(file.bytes),
    );
    const anonymous = await anon.storage.from('private-cvs').download(path);
    check(file.ext + ':anonymousDownloadDenied', !!anonymous.error && !anonymous.data);
    const signedByAnon = await anon.storage.from('private-cvs').createSignedUrl(path, 60);
    check(file.ext + ':anonymousSigningDenied', !!signedByAnon.error && !signedByAnon.data);
    const publicResponse = await fetch(`${url}/storage/v1/object/public/private-cvs/${path}`, {
      signal: AbortSignal.timeout(15000),
    });
    check(file.ext + ':publicUrlDenied', !publicResponse.ok);
    const overwrite = await owner.storage
      .from('private-cvs')
      .update(path, file.bytes, { contentType: file.mime });
    check(file.ext + ':overwriteDenied', !!overwrite.error);
  }
  stage = 'workspaceIsolation';
  const wrongPath = `${randomUUID()}/acceptance-${randomUUID()}.pdf`;
  const wrongWorkspace = await owner.storage.from('private-cvs').upload(wrongPath, files[0].bytes, {
    contentType: 'application/pdf',
  });
  if (!wrongWorkspace.error) uploaded.push(wrongPath);
  check('crossWorkspaceUploadDenied', !!wrongWorkspace.error);
  stage = 'signedUrl';
  const signed = await owner.storage.from('private-cvs').createSignedUrl(uploaded[0], 3);
  check('ownerSigning', !signed.error && !!signed.data?.signedUrl);
  const signedUrl = signed.data!.signedUrl;
  const first = await fetch(signedUrl, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
  check(
    'signedOriginalBytes',
    first.ok && bytesHash(new Uint8Array(await first.arrayBuffer())) === bytesHash(files[0].bytes),
  );
  await new Promise((resolve) => setTimeout(resolve, 6000));
  const expiredUrl = new URL(signedUrl);
  expiredUrl.searchParams.set('acceptance', randomUUID());
  const expired = await fetch(expiredUrl, {
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });
  checks.expiredStatus = expired.status;
  check('expiredSignedUrlDenied', !expired.ok);
} catch {
  failed = true;
  console.error('Kontrola Storage nie przeszła na etapie:', stage);
} finally {
  // Only this execution's fictional fixtures and session are removed.
  if (uploaded.length) {
    const deleted = await admin.storage.from('private-cvs').remove(uploaded);
    checks.testFilesDeleted = !deleted.error;
    const remaining = await admin.storage.from('private-cvs').list(prefix);
    checks.testDirectoryEmpty = !remaining.error && remaining.data?.length === 0;
  }
  const signedOut = await owner.auth.signOut({ scope: 'local' });
  checks.testSessionRevoked = !signedOut.error;
  await mkdir('.data', { recursive: true, mode: 0o700 });
  const pass = !failed && Object.values(checks).every((v) => typeof v === 'number' || v);
  const proof = {
    checkedAt: new Date().toISOString(),
    pass,
    stage,
    fictionalFixtures: true,
    emailsSent: 0,
    aiCalls: 0,
    checks,
  };
  await writeFile(
    '.data/private-storage-verification.json',
    JSON.stringify(proof, null, 2) + '\n',
    { mode: 0o600 },
  );
  console.log(JSON.stringify(proof));
  if (!pass) process.exitCode = 1;
}
