import {
  defaultSettings,
  WORKSPACE_DEMO,
  type Source,
  type CV,
  type Fact,
  type Job,
} from '../domain';
import { row, Repository, localTransaction } from './repository';
import { normalize, evaluate } from '../discovery/normalize';
import { demoMode } from './config';
export const employerCandidates = [
  ['Migros', 'https://jobs.migros.ch', 'Handel'],
  ['Coop', 'https://www.coopjobs.ch', 'Handel'],
  ['Lidl Schweiz', 'https://team.lidl.ch', 'Handel'],
  ['Aldi Suisse', 'https://www.aldi-suisse.ch', 'Handel'],
  ['Denner', 'https://www.denner.ch', 'Handel'],
  ['Volg', 'https://www.volg.ch', 'Handel'],
  ['OTTO’S', 'https://www.ottos.ch', 'Handel'],
  ['Digitec Galaxus', 'https://www.galaxus.ch', 'E-commerce'],
  ['Lindt & Sprüngli', 'https://www.lindt-spruengli.com', 'Produkcja'],
  ['Confiserie Sprüngli', 'https://www.spruengli.ch', 'Produkcja'],
  ['Swiss Post', 'https://www.post.ch', 'Logistyka'],
  ['Flughafen Zürich', 'https://www.flughafen-zuerich.ch', 'Lotnisko'],
  ['Scandit', 'https://www.scandit.com/careers/', 'Technologia'],
  ['Sonova', 'https://www.sonova.com', 'Elektronika'],
  ['Tecan', 'https://www.tecan.com', 'Medycyna'],
  ['Mettler Toledo', 'https://www.mt.com', 'Elektronika'],
  ['Siemens Schweiz', 'https://www.siemens.com', 'Elektronika'],
  ['ABB', 'https://global.abb', 'Elektronika'],
  ['Sika', 'https://www.sika.com', 'Produkcja'],
  ['Georg Fischer', 'https://www.georgfischer.com', 'Produkcja'],
  ['Barry Callebaut', 'https://www.barry-callebaut.com', 'Produkcja'],
  ['Givaudan', 'https://www.givaudan.com', 'Produkcja'],
  ['Bühler', 'https://www.buhlergroup.com', 'Produkcja'],
  ['Kühne + Nagel', 'https://www.kuehne-nagel.com', 'Logistyka'],
  ['DHL Schweiz', 'https://www.dhl.com', 'Logistyka'],
  ['Zalando', 'https://jobs.zalando.com', 'E-commerce'],
  ['ZFV', 'https://www.zfv.ch', 'Usługi'],
  ['SV Group', 'https://www.sv-group.ch', 'Usługi'],
  ['ISS Schweiz', 'https://www.issworld.com', 'Usługi'],
  ['Randstad', 'https://www.randstad.ch', 'Agencja'],
  ['Adecco', 'https://www.adecco.ch', 'Agencja'],
  ['Manpower', 'https://www.manpower.ch', 'Agencja'],
  ['Gi Group', 'https://ch.gigroup.com', 'Agencja'],
  ['Flexsis', 'https://www.flexsis.ch', 'Agencja'],
  ['Workmanagement', 'https://www.workmanagement.ch', 'Agencja'],
  ['Universal-Job', 'https://www.universaljob.ch', 'Agencja'],
  ['Tamedia', 'https://www.tamedia.ch', 'Grafika'],
  ['Ringier', 'https://www.ringier.com', 'Grafika'],
  ['Orell Füssli', 'https://www.ofv.ch', 'Druk'],
  ['V-ZUG', 'https://www.vzug.com', 'Produkcja'],
];
export function starterSources(workspaceId: string): Source[] {
  return [
    ...employerCandidates.map(([name, careersUrl, industry]) => ({
      ...row(workspaceId),
      name,
      careersUrl,
      industry,
      location: 'Szwajcaria — lokalizacja do sprawdzenia',
      provider: name === 'Scandit' ? ('greenhouse' as const) : ('unsupported' as const),
      board: name === 'Scandit' ? 'scandit' : null,
      enabled: false,
      verified: name === 'Scandit',
      status: name === 'Scandit' ? ('HEALTHY' as const) : ('UNSUPPORTED' as const),
      lastSuccess: null,
      lastCheck: null,
      error:
        name === 'Scandit'
          ? null
          : 'Brak zweryfikowanego publicznego endpointu; odkrywanie przez Brave po konfiguracji.',
      jobsFound: 0,
    })),
    ...['jobs.ch', 'JobScout24', 'Indeed Switzerland', 'Job-Room'].map((name) => ({
      ...row(workspaceId),
      name,
      careersUrl: '',
      industry: 'Portal',
      location: 'CH',
      provider: 'unsupported' as const,
      board: null,
      enabled: false,
      verified: false,
      status: 'UNSUPPORTED' as const,
      lastSuccess: null,
      lastCheck: null,
      error:
        'Brak zatwierdzonej integracji. Nie obchodzimy ograniczeń; wyszukiwanie odkrywa linki.',
      jobsFound: 0,
    })),
    {
      ...row(workspaceId),
      name: 'Brave Search',
      provider: 'brave',
      board: null,
      careersUrl: 'https://brave.com/search/api/',
      industry: 'Wyszukiwarka',
      location: 'CH',
      enabled: false,
      verified: false,
      status: 'UNVERIFIED',
      lastSuccess: null,
      lastCheck: null,
      error: 'Wymaga klucza i potwierdzenia warunków planu API.',
      jobsFound: 0,
    },
  ];
}
export async function seedDemo(repo: Repository) {
  if (!demoMode()) throw new Error('DEMO wyłączone');
  await localTransaction((s) => {
    if (s.workspace_settings.some((x) => x.workspace_id === repo.workspaceId)) return;
    const r = row(repo.workspaceId);
    s.workspace_settings.push({ ...r, value: structuredClone(defaultSettings) });
    s.job_sources.push(...starterSources(repo.workspaceId));
    const factValues: [Fact['kind'], string][] = [
      ['EDUCATION', 'DEMO: ukończone studia z projektowania graficznego'],
      [
        'EXPERIENCE',
        'DEMO: przygotowywanie dokumentów i porządkowanie korespondencji w fikcyjnej firmie Studio Papier, 2023–2025',
      ],
      ['LANGUAGE', 'Niemiecki A2'],
      ['LANGUAGE', 'Angielski komunikatywny'],
      ['SKILL', 'DEMO: wprowadzanie danych i organizacja dokumentów'],
    ];
    const facts = factValues.map(([kind, value]) => ({
      ...row(repo.workspaceId),
      fact: {
        id: row(repo.workspaceId).id,
        kind,
        value,
        source: 'DEMO — fikcyjny profil',
        verified: true,
        verifiedAt: new Date().toISOString(),
      },
    }));
    s.candidate_facts.push(...facts);
    const content = {
      name: 'Anna Przykładowa · DEMO',
      contact: 'anna@example.invalid · DEMO',
      summary: '',
      sections: [
        {
          heading: 'Doświadczenie',
          bullets: [{ text: facts[1].fact.value, factIds: [facts[1].fact.id] }],
        },
        {
          heading: 'Wykształcenie',
          bullets: [{ text: facts[0].fact.value, factIds: [facts[0].fact.id] }],
        },
        {
          heading: 'Języki',
          bullets: facts.slice(2, 4).map((f) => ({ text: f.fact.value, factIds: [f.fact.id] })),
        },
        {
          heading: 'Umiejętności',
          bullets: [{ text: facts[4].fact.value, factIds: [facts[4].fact.id] }],
        },
      ],
    };
    for (const country of ['CH', 'PL'] as const) {
      const cv: CV = {
        ...row(repo.workspaceId),
        name: country === 'CH' ? 'Master CV · Szwajcaria' : 'Master CV · Polska',
        country,
        master: true,
        status: 'APPROVED',
        content,
        originalPath: null,
        originalName: null,
        version: 1,
        parentId: null,
        jobId: null,
        warnings: [],
        changes: [],
        matchedKeywords: [],
        missingKeywords: [],
        demo: true,
      };
      s.cv_versions.push(cv);
      if (country === 'CH')
        s.workspace_settings.find((x) => x.workspace_id === repo.workspaceId)!.value.defaultCvId =
          cv.id;
      else
        s.workspace_settings.find(
          (x) => x.workspace_id === repo.workspaceId,
        )!.value.defaultPolishCvId = cv.id;
    }
    const data = [
      [
        'Junior Graphic Designer',
        'Atelier Nord · DEMO',
        'Zürich',
        '100% Permanent. English sufficient. Light work. Graphic design education. Portfolio required.',
      ],
      [
        'Mitarbeiterin Verpackung',
        'AlpenPack · DEMO',
        'Horgen',
        '100% unbefristet. Grundkenntnisse Deutsch. Leichte Verpackung kleiner Produkte. 8 Stunden Frühschicht.',
      ],
      [
        'E-Commerce Content Assistant',
        'Lake Commerce · DEMO',
        'Thalwil',
        '100% permanent. English sufficient. Light work. Product data entry, document processing.',
      ],
      [
        'Office Assistant',
        'Limmat Office · DEMO',
        'Zürich Enge',
        '100% permanent. German B1. English. Light work. Administrative support.',
      ],
      [
        'Kommissioniererin Kleinteile',
        'Swiss MiniLog · DEMO',
        'Dietikon',
        '80–100%. Deutsch A2. Leichte Kleinteile. Schichtarbeit.',
      ],
      [
        'Filialmitarbeiterin',
        'Grün Markt · DEMO',
        'Adliswil',
        '100%. Grundkenntnisse Deutsch. Leichte Warenverräumung.',
      ],
      [
        'Production Assembly Assistant',
        'MedLab Lake · DEMO',
        'Kilchberg',
        '100%. English sufficient. Light small component assembly.',
      ],
      [
        'DTP Assistant',
        'Printwerk · DEMO',
        'Zürich Altstetten',
        '100%. German B1. InDesign and Photoshop required. Light work.',
      ],
      [
        'Warehouse Assistant',
        'HeavyCargo · DEMO',
        'Kloten',
        '100%. Heavy lifting 30 kg. 12 hour shifts. German B2.',
      ],
      [
        'Marketing Content Assistant',
        'Neue Welle · DEMO',
        'Zürich',
        '100%. English sufficient. Light work. Figma required.',
      ],
      ['Sachbearbeiterin', 'Seebüro · DEMO', 'Thalwil', '80% only. Gute Deutschkenntnisse.'],
      [
        'Senior Designer',
        'Studio Senior · DEMO',
        'Zürich',
        '100%. Fluent German. 8 years experience.',
      ],
      [
        'Qualitätskontrolle',
        'Precision Lake · DEMO',
        'Rüschlikon',
        '100% unbefristet. Deutsch A2. Leichte Qualitätskontrolle.',
      ],
      [
        'Order Processing Assistant',
        'Orderly · DEMO',
        'Schlieren',
        '100%. English sufficient. Light work. Existing work permit required.',
      ],
      [
        'Retail Backroom Assistant',
        'West Shop · DEMO',
        'Urdorf',
        '100%. German A2. Light stockroom work.',
      ],
    ];
    const jobs: Job[] = data.map(([title, company, location, description], i) => {
      let j = normalize(
        {
          id: 'demo-' + i,
          title,
          company,
          location,
          description,
          url: 'https://example.invalid/demo/' + i,
          publishedAt: new Date(Date.now() - (i % 4) * 86400000).toISOString(),
        },
        repo.workspaceId,
        'DEMO',
      );
      j = { ...j, demo: true, active: 'ACTIVE', linkStatus: 'VERIFIED', commute: null };
      return evaluate(j, defaultSettings);
    });
    s.jobs.push(...jobs);
    for (const job of jobs.slice(0, 2)) {
      for (const pass of [1, 2] as const)
        s.job_evaluation_passes.push({
          ...row(repo.workspaceId),
          jobId: job.id,
          hash: job.contentHash,
          pass,
          model: 'DEMO — ' + (pass === 1 ? 'gpt-5.4-mini' : 'gpt-5.4'),
          result: {
            confidence: job.confidence,
            german: job.german as 'A1/A2' | 'ENGLISH_SUFFICIENT',
            english: job.english,
            physical: job.physical as 'LIGHT',
            workloadMin: job.workloadMin,
            workloadMax: job.workloadMax,
            software: job.software,
            blocking: [],
            strengths: job.strengths,
            risks: job.risks,
            missing: job.missing,
            justification: 'DEMO — fikcyjna ilustracja niezależnej oceny, bez wywołania modelu.',
            evidence: [{ field: 'Treść źródła DEMO', quote: job.description }],
          },
        });
    }
    const master = s.cv_versions.find(
      (c) => c.workspace_id === repo.workspaceId && c.country === 'CH',
    )!;
    const reordered = { ...master.content, sections: [...master.content.sections].reverse() };
    s.cv_versions.push({
      ...row(repo.workspaceId),
      name: 'AlpenPack · przykładowy szkic DEMO',
      country: 'CH',
      master: false,
      status: 'DRAFT',
      content: reordered,
      originalPath: null,
      originalName: null,
      version: 1,
      parentId: master.id,
      jobId: jobs[1].id,
      warnings: ['DEMO — przykład zmian; nie wynik wywołania AI'],
      changes: [
        {
          before: master.content.sections.map((s) => s.heading).join(' → '),
          after: reordered.sections.map((s) => s.heading).join(' → '),
          reason: 'DEMO: zmieniono kolejność istniejących sekcji bez dodawania faktów',
          factIds: [],
        },
      ],
      matchedKeywords: ['DEMO: organizacja dokumentów'],
      missingKeywords: [],
      demo: true,
    });
    for (const [i, status] of [
      [1, 'APPLIED'],
      [3, 'INTERVIEW'],
      [4, 'INTERESTING'],
    ] as const)
      s.job_applications.push({
        ...row(repo.workspaceId),
        jobId: jobs[i].id,
        status,
        notes: 'DEMO — przykładowa historia',
        appliedAt: new Date().toISOString(),
        interviewAt:
          status === 'INTERVIEW'
            ? new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
            : null,
        followUpAt: null,
        contact: '',
        cvId: s.cv_versions.find((c) => c.workspace_id === repo.workspaceId && c.country === 'CH')!
          .id,
      });
    const run = {
      ...row(repo.workspaceId),
      kind: 'DAILY' as const,
      key: 'demo-initial',
      status: 'COMPLETE' as const,
      discovered: 15,
      duplicates: 0,
      errors: [],
      completedAt: new Date().toISOString(),
    };
    s.search_runs.push(run);
    s.daily_reports.push({
      ...row(repo.workspaceId),
      runId: run.id,
      date: new Date().toISOString().slice(0, 10),
      jobIds: jobs.map((j) => j.id),
      text:
        'RAPORT DEMO — fikcyjne oferty\n\nNajlepsze nowe oferty: ' +
        jobs
          .filter((j) => j.score >= 7)
          .map((j) => j.title + ' (' + j.score + '/10)')
          .join(', ') +
        '\n\nPriorytet: potwierdź dojazd, wymagania i własne umiejętności przed aplikacją.',
    });
  });
}
export async function getSettings(repo: Repository) {
  return {
    ...structuredClone(defaultSettings),
    ...(await repo.list('workspace_settings'))[0]?.value,
  };
}
export async function saveSettings(repo: Repository, value: typeof defaultSettings) {
  const existing = (await repo.list('workspace_settings'))[0];
  return repo.save('workspace_settings', { ...(existing ?? row(repo.workspaceId)), value });
}
export function demoRepository() {
  return new Repository(WORKSPACE_DEMO, null);
}
