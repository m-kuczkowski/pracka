import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireMember, sameOrigin, AccessError, serviceClient } from '@/lib/server/auth';
import { Repository, row } from '@/lib/server/repository';
import { demoMode } from '@/lib/server/config';
import { settingsSchema, factSchema, cvContentSchema, statuses, type CV } from '@/lib/domain';
import { getSettings, saveSettings } from '@/lib/server/seed';
import { enqueueRun, work, safeError } from '@/lib/server/pipeline';
import { importCV, tailorCV } from '@/lib/cv/service';
import { validateCV } from '@/lib/cv/integrity';
import { listATSPage } from '@/lib/discovery/adapters';
import { deleteFile } from '@/lib/server/storage';
import { rateLimit } from '@/lib/server/rate-limit';
import { after } from 'next/server';
import { feedbackRanking } from '@/lib/discovery/normalize';
import { boundedBody } from '@/lib/server/request-body';
export const maxDuration = 300;
const id = z.uuid();
const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('search'), kind: z.enum(['MANUAL', 'BACKFILL']) }).strict(),
  z.object({ action: z.literal('worker') }).strict(),
  z
    .object({
      action: z.literal('application'),
      jobId: id,
      status: z.enum(statuses),
      notes: z.string().max(10000),
      appliedAt: z.string().max(30).nullable(),
      interviewAt: z.string().max(30).nullable(),
      followUpAt: z.string().max(30).nullable(),
      contact: z.string().max(1000),
      cvId: id.nullable(),
    })
    .strict(),
  z
    .object({
      action: z.literal('feedback'),
      jobId: id,
      reason: z.enum([
        'GOOD_MATCH',
        'NOT_RELEVANT',
        'GERMAN',
        'DISTANCE',
        'PHYSICAL',
        'QUALIFICATIONS',
        'DUPLICATE',
        'EXPIRED',
      ]),
    })
    .strict(),
  z.object({ action: z.literal('settings'), value: settingsSchema }).strict(),
  z.object({ action: z.literal('fact'), value: factSchema }).strict(),
  z.object({ action: z.literal('tailor'), jobId: id, cvId: id }).strict(),
  z
    .object({
      action: z.literal('cv'),
      id,
      operation: z.enum(['approve', 'reject', 'archive', 'edit', 'rename', 'restore', 'delete']),
      content: cvContentSchema.optional(),
      name: z.string().min(1).max(200).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('source'),
      id,
      enabled: z.boolean(),
      provider: z.enum(['greenhouse', 'lever', 'ashby', 'smartrecruiters', 'brave', 'unsupported']),
      board: z
        .string()
        .regex(/^[a-zA-Z0-9_-]{0,100}$/)
        .nullable(),
    })
    .strict(),
  z
    .object({
      action: z.literal('source-add'),
      name: z.string().min(1).max(100),
      provider: z.enum(['greenhouse', 'lever', 'ashby', 'smartrecruiters']),
      board: z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/),
    })
    .strict(),
  z
    .object({ action: z.literal('discovery-review'), id, status: z.enum(['REVIEWED', 'REJECTED']) })
    .strict(),
  z.object({ action: z.literal('export-data') }).strict(),
  z
    .object({
      action: z.literal('delete-candidate-data'),
      confirmation: z.literal('USUŃ DANE KANDYDATKI'),
    })
    .strict(),
]);
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const member = await requireMember();
    await rateLimit('actions:' + member.userId, 30);
    const repo = new Repository(member.workspaceId, member.db),
      privileged = new Repository(member.workspaceId, demoMode() ? null : serviceClient());
    const settings = await getSettings(repo);
    let entityId = '';
    if (request.headers.get('content-type')?.startsWith('multipart/form-data')) {
      if (Number(request.headers.get('content-length') ?? 0) > 3500000)
        throw new Error('Plik za duży');
      const bytes = await boundedBody(request, 3500000);
      const form = await new Request(request.url, {
        method: 'POST',
        headers: { 'Content-Type': request.headers.get('content-type')! },
        body: new Uint8Array(bytes),
      }).formData();
      const file = form.get('file');
      if (!(file instanceof File)) throw new Error('Brak pliku');
      const country = z.enum(['CH', 'PL']).parse(form.get('country'));
      const cv = await importCV(
        privileged,
        settings,
        Buffer.from(await file.arrayBuffer()),
        file.name,
        country,
      );
      await privileged.save('audit_events', {
        ...row(repo.workspaceId),
        action: 'CV_IMPORTED',
        actor: member.userId,
        entityId: cv.id,
      });
      return NextResponse.json({ ok: true, id: cv.id });
    }
    if (Number(request.headers.get('content-length') ?? 0) > 150000)
      throw new Error('Żądanie za duże');
    const body = schema.parse(JSON.parse((await boundedBody(request, 150000)).toString()));
    if (
      [
        'search',
        'worker',
        'settings',
        'source',
        'source-add',
        'discovery-review',
        'delete-candidate-data',
      ].includes(body.action) &&
      member.role !== 'admin'
    )
      throw new AccessError('Ta operacja wymaga administratora', 403);
    if (body.action === 'search') {
      const run = await enqueueRun(privileged, body.kind);
      after(async () => {
        await work(privileged, 2);
      });
      entityId = run.id;
    }
    if (body.action === 'worker') {
      await work(privileged, demoMode() ? 4 : 2);
    }
    if (body.action === 'application') {
      const job = await repo.get('jobs', body.jobId);
      if (!job) throw new Error('Oferta niedostępna');
      if (body.cvId) {
        const cv = await repo.get('cv_versions', body.cvId);
        if (!cv || cv.status !== 'APPROVED')
          throw new Error('Aplikacja wymaga zatwierdzonej wersji CV');
      }
      const current = (await repo.list('job_applications')).find((a) => a.jobId === body.jobId);
      await repo.save('job_applications', {
        ...(current ?? row(repo.workspaceId)),
        jobId: body.jobId,
        status: body.status,
        notes: body.notes,
        appliedAt: body.appliedAt,
        interviewAt: body.interviewAt,
        followUpAt: body.followUpAt,
        contact: body.contact,
        cvId: body.cvId,
      });
      entityId = body.jobId;
    }
    if (body.action === 'feedback') {
      const job = await repo.get('jobs', body.jobId);
      if (!job) throw new Error('Oferta niedostępna');
      await privileged.save('jobs', feedbackRanking(job, body.reason));
      await repo.save('job_feedback', {
        ...row(repo.workspaceId),
        jobId: body.jobId,
        reason: body.reason,
      });
      entityId = body.jobId;
    }
    if (body.action === 'settings') {
      const sum = Object.values(body.value.weights).reduce((s, v) => s + v, 0);
      if (sum !== 100) throw new Error('Wagi muszą sumować się do 100');
      for (const [cvId, country] of [
        [body.value.defaultCvId, 'CH'],
        [body.value.defaultPolishCvId, 'PL'],
      ] as const) {
        if (cvId) {
          const cv = await repo.get('cv_versions', cvId);
          if (!cv || !cv.master || cv.country !== country || cv.status !== 'APPROVED')
            throw new Error('Domyślne CV musi być zatwierdzonym master dla wybranego kraju');
        }
      }
      await saveSettings(repo, body.value);
    }
    if (body.action === 'fact') {
      const existing = (await repo.list('candidate_facts')).find(
        (f) => f.fact.id === body.value.id,
      );
      if (existing && existing.fact.value !== body.value.value && body.value.verified)
        throw new Error('Zmieniony fakt wymaga ponownej weryfikacji');
      const fact = {
        ...body.value,
        verifiedAt: body.value.verified ? new Date().toISOString() : null,
      };
      await repo.save('candidate_facts', { ...(existing ?? row(repo.workspaceId)), fact });
      entityId = fact.id;
    }
    if (body.action === 'tailor') {
      const job = await repo.get('jobs', body.jobId),
        master = await repo.get('cv_versions', body.cvId);
      if (!job || !master) throw new Error('Oferta lub CV niedostępne');
      entityId = (await tailorCV(privileged, settings, job, master)).id;
    }
    if (body.action === 'cv') {
      const cv = await repo.get('cv_versions', body.id);
      if (!cv) throw new Error('CV niedostępne');
      entityId = cv.id;
      const facts = (await repo.list('candidate_facts')).map((f) => f.fact);
      if (body.operation === 'approve') {
        const parent = cv.parentId ? await repo.get('cv_versions', cv.parentId) : null;
        const errors = validateCV(cv.content, facts, cv.master ? undefined : parent?.content);
        if (errors.length) throw new Error(errors.join('; '));
        cv.status = 'APPROVED';
        cv.warnings = cv.warnings.filter((x) => x.startsWith('IDEMPOTENCY:'));
        await repo.save('cv_versions', cv);
        if (cv.master)
          await saveSettings(privileged, {
            ...settings,
            [cv.country === 'CH' ? 'defaultCvId' : 'defaultPolishCvId']: cv.id,
          });
        if (cv.jobId) {
          const app = (await repo.list('job_applications')).find((a) => a.jobId === cv.jobId);
          if (app && app.status === 'CV_GENERATED')
            await repo.save('job_applications', { ...app, status: 'CV_APPROVED' });
        }
      }
      if (body.operation === 'reject' || body.operation === 'archive')
        await repo.save('cv_versions', {
          ...cv,
          status: body.operation === 'reject' ? 'REJECTED' : 'ARCHIVED',
        });
      if (body.operation === 'rename')
        await repo.save('cv_versions', { ...cv, name: body.name ?? cv.name });
      if (body.operation === 'edit' || body.operation === 'restore') {
        const content = body.content ?? cv.content;
        const parent = cv.parentId ? await repo.get('cv_versions', cv.parentId) : null;
        if (!cv.master) {
          const errors = validateCV(content, facts, parent?.content);
          if (errors.length) throw new Error(errors.join('; '));
        }
        const next: CV = {
          ...cv,
          ...row(repo.workspaceId),
          originalPath: null,
          originalName: null,
          parentId: cv.master ? cv.id : cv.parentId,
          status: cv.master ? 'UNVERIFIED' : 'DRAFT',
          content,
          version: cv.version + 1,
        };
        entityId = (await repo.save('cv_versions', next)).id;
      }
      if (body.operation === 'delete') {
        if ((await repo.list('job_applications')).some((a) => a.cvId === cv.id))
          throw new Error('CV powiązane z aplikacją. Najpierw usuń powiązanie.');
        if (cv.originalPath) await deleteFile(repo, cv.originalPath);
        await repo.remove('cv_versions', cv.id);
        if (settings.defaultCvId === cv.id || settings.defaultPolishCvId === cv.id)
          await saveSettings(privileged, {
            ...settings,
            defaultCvId: settings.defaultCvId === cv.id ? null : settings.defaultCvId,
            defaultPolishCvId:
              settings.defaultPolishCvId === cv.id ? null : settings.defaultPolishCvId,
          });
      }
    }
    if (body.action === 'source' || body.action === 'source-add') {
      const source =
        body.action === 'source'
          ? await repo.get('job_sources', body.id)
          : {
              ...row(repo.workspaceId),
              name: body.name,
              careersUrl: '',
              industry: 'Użytkownika',
              location: 'CH',
              provider: body.provider,
              board: body.board,
              enabled: false,
              verified: false,
              status: 'UNVERIFIED' as const,
              lastSuccess: null,
              lastCheck: null,
              error: null,
              jobsFound: 0,
            };
      if (!source) throw new Error('Źródło niedostępne');
      source.provider = body.provider;
      source.board = body.board;
      source.enabled = body.action === 'source' ? body.enabled : false;
      source.lastCheck = new Date().toISOString();
      if (source.provider === 'brave') {
        if (source.enabled && !process.env.BRAVE_SEARCH_API_KEY)
          throw new Error('Brak BRAVE_SEARCH_API_KEY');
        source.verified = !!process.env.BRAVE_SEARCH_API_KEY;
        source.status = source.verified ? 'HEALTHY' : 'UNVERIFIED';
      } else if (source.provider !== 'unsupported') {
        if (demoMode()) {
          source.verified = false;
          source.enabled = false;
          source.error =
            'Sprawdź endpoint poleceniem test:live; połączenia sieciowe wyłączone w DEMO';
        } else {
          const found = await listATSPage({ ...source, verified: true });
          source.verified = true;
          source.status = 'HEALTHY';
          source.lastSuccess = new Date().toISOString();
          source.jobsFound = found.jobs.length;
          source.error = null;
        }
      } else {
        source.enabled = false;
        source.verified = false;
        source.status = 'UNSUPPORTED';
      }
      entityId = (await repo.save('job_sources', source)).id;
    }
    if (body.action === 'discovery-review') {
      const discovery = await repo.get('source_discoveries', body.id);
      if (!discovery) throw new Error('Odkryte źródło niedostępne');
      await privileged.save('source_discoveries', { ...discovery, status: body.status });
      entityId = body.id;
    }
    if (body.action === 'export-data') {
      const tables = [
        'candidate_facts',
        'cv_versions',
        'job_applications',
        'workspace_settings',
        'job_feedback',
      ] as const;
      const values = await Promise.all(tables.map((t) => repo.list(t)));
      return new NextResponse(
        JSON.stringify(Object.fromEntries(tables.map((t, i) => [t, values[i]])), null, 2),
        {
          headers: {
            'Content-Type': 'application/json',
            'Content-Disposition': 'attachment; filename="jobpilot-private-export.json"',
            'Cache-Control': 'private, no-store',
          },
        },
      );
    }
    if (body.action === 'delete-candidate-data') {
      for (const app of await repo.list('job_applications'))
        await repo.remove('job_applications', app.id);
      for (const cv of await repo.list('cv_versions')) {
        if (cv.originalPath) await deleteFile(repo, cv.originalPath);
        await repo.remove('cv_versions', cv.id);
      }
      for (const fact of await repo.list('candidate_facts'))
        await repo.remove('candidate_facts', fact.id);
      await saveSettings(repo, {
        ...settings,
        defaultCvId: null,
        defaultPolishCvId: null,
        autoCV: false,
      });
    }
    await privileged.save('audit_events', {
      ...row(repo.workspaceId),
      action: body.action,
      actor: member.userId,
      entityId,
    });
    return NextResponse.json({ ok: true, id: entityId });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof AccessError ? e.message : safeError(e) },
      { status: e instanceof AccessError ? e.status : 400 },
    );
  }
}
