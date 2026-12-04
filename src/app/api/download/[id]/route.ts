import { NextResponse } from 'next/server';
import { requireMember, AccessError } from '@/lib/server/auth';
import { Repository } from '@/lib/server/repository';
import { getFile } from '@/lib/server/storage';
import { exportDocx, exportPDF } from '@/lib/cv/documents';
import { validateCV } from '@/lib/cv/integrity';
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireMember(),
      repo = new Repository(member.workspaceId, member.db),
      { id } = await params,
      cv = await repo.get('cv_versions', id);
    if (!cv) throw new AccessError('CV niedostępne', 404);
    const format = new URL(request.url).searchParams.get('format');
    if (!format || !['pdf', 'docx', 'original'].includes(format))
      throw new AccessError('Nieobsługiwany format', 400);
    if (format === 'original' && !cv.originalPath)
      throw new AccessError('Oryginał niedostępny', 404);
    let bytes: Buffer, mime: string, ext: string;
    if (format === 'original' && cv.originalPath) {
      bytes = await getFile(repo, cv.originalPath);
      ext = cv.originalName?.toLowerCase().endsWith('.pdf') ? 'pdf' : 'docx';
      mime =
        ext === 'pdf'
          ? 'application/pdf'
          : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    } else {
      if (cv.status !== 'APPROVED')
        throw new AccessError('Zatwierdź CV przed pobraniem eksportu', 403);
      const facts = (await repo.list('candidate_facts')).map((f) => f.fact);
      if (validateCV(cv.content, facts).length)
        throw new AccessError('Fakty wymagają ponownej weryfikacji', 409);
      ext = format === 'pdf' ? 'pdf' : 'docx';
      bytes = ext === 'pdf' ? await exportPDF(cv.content) : await exportDocx(cv.content);
      mime =
        ext === 'pdf'
          ? 'application/pdf'
          : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    }
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        'Content-Type': mime,
        'Content-Disposition': `attachment; filename="JobPilot-CV.${ext}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof AccessError ? e.message : 'Eksport nie powiódł się' },
      { status: e instanceof AccessError ? e.status : 400 },
    );
  }
}
