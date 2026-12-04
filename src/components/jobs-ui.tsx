'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BriefcaseBusiness,
  FileText,
  ArrowLeft,
  LayoutGrid,
  List,
  MapPin,
  Star,
  ArrowUpRight,
  ExternalLink,
  ThumbsUp,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import {
  useApp,
  PageHeading,
  SearchButton,
  Badge,
  Recommendation,
  Empty,
  Panel,
  date,
} from './app-shell';
import { Button } from './ui/button';
import Link from 'next/link';
import { categories, categoryLabels, statusLabels, statuses, type Job } from '@/lib/domain';
export function Jobs() {
  const { data } = useApp(),
    [q, setQ] = useState(''),
    [cat, setCat] = useState('ALL'),
    [city, setCity] = useState('ALL'),
    [language, setLanguage] = useState('ALL'),
    [score, setScore] = useState('0'),
    [source, setSource] = useState('ALL'),
    [employer, setEmployer] = useState('ALL'),
    [recommendation, setRecommendation] = useState('ALL'),
    [status, setStatus] = useState('ALL'),
    [workload, setWorkload] = useState('ALL'),
    [days, setDays] = useState('ALL'),
    [table, setTable] = useState(false),
    [expanded, setExpanded] = useState(false);
  const jobs = data.jobs
    .filter(
      (j) =>
        (!q ||
          (j.title + ' ' + j.company + ' ' + j.description)
            .toLowerCase()
            .includes(q.toLowerCase())) &&
        (cat === 'ALL' || j.category === cat) &&
        (city === 'ALL' || j.location === city) &&
        (language === 'ALL' || j.german === language) &&
        j.score >= Number(score) &&
        (source === 'ALL' || j.source === source) &&
        (employer === 'ALL' || j.company === employer) &&
        (recommendation === 'ALL' || j.recommendation === recommendation) &&
        (status === 'ALL' ||
          (data.applications.find((a) => a.jobId === j.id)?.status ?? 'NEW') === status) &&
        (workload === 'ALL' || j.workloadMax === Number(workload)) &&
        (days === 'ALL' ||
          Date.parse(j.firstSeenAt) > Date.parse(data.now) - Number(days) * 86400000),
    )
    .sort((a, b) => b.score - a.score);
  return (
    <>
      <PageHeading
        title="Oferty pracy"
        subtitle="Możliwości dopasowane do Twoich preferencji — ze wszystkimi wymaganiami na widoku."
      >
        <SearchButton />
      </PageHeading>
      <div className="filters">
        <label className="sr-only" htmlFor="job-search">
          Szukaj ofert
        </label>
        <input
          id="job-search"
          placeholder="Szukaj stanowiska, firmy lub umiejętności…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select aria-label="Miasto" value={city} onChange={(e) => setCity(e.target.value)}>
          <option value="ALL">Wszystkie miasta</option>
          {[...new Set(data.jobs.map((j) => j.location))].sort().map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Minimalna ocena"
          value={score}
          onChange={(e) => setScore(e.target.value)}
        >
          <option value="0">Każda ocena</option>
          <option value="7">Ocena ≥ 7</option>
          <option value="8">Ocena ≥ 8</option>
        </select>
        <Button variant="outline" onClick={() => setExpanded(!expanded)}>
          Więcej filtrów
        </Button>
        <Button variant="outline" onClick={() => setTable(!table)} aria-label="Zmień widok">
          {table ? <LayoutGrid size={15} /> : <List size={15} />}
        </Button>
      </div>
      {expanded && (
        <div className="filters">
          <select
            aria-label="Język niemiecki"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="ALL">Wymagania językowe</option>
            {[...new Set(data.jobs.map((j) => j.german))].map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
          <select aria-label="Źródło" value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="ALL">Każde źródło</option>
            {[...new Set(data.jobs.map((j) => j.source))].map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
          <select
            aria-label="Pracodawca"
            value={employer}
            onChange={(e) => setEmployer(e.target.value)}
          >
            <option value="ALL">Każdy pracodawca</option>
            {[...new Set(data.jobs.map((j) => j.company))].map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
          <select aria-label="Etat" value={workload} onChange={(e) => setWorkload(e.target.value)}>
            <option value="ALL">Każdy etat</option>
            <option value="100">Możliwy 100%</option>
            <option value="80">80% wyłącznie</option>
          </select>
          <select
            aria-label="Rekomendacja"
            value={recommendation}
            onChange={(e) => setRecommendation(e.target.value)}
          >
            <option value="ALL">Każda rekomendacja</option>
            {['APPLY', 'APPLY_DESPITE_LANGUAGE', 'BACKUP', 'SKIP'].map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
          <select
            aria-label="Status aplikacji"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="ALL">Każdy status aplikacji</option>
            {statuses.map((g) => (
              <option value={g} key={g}>
                {statusLabels[g]}
              </option>
            ))}
          </select>
          <select aria-label="Data odkrycia" value={days} onChange={(e) => setDays(e.target.value)}>
            <option value="ALL">Każda data</option>
            <option value="1">Ostatnie 24 godziny</option>
            <option value="7">Ostatnie 7 dni</option>
          </select>
        </div>
      )}
      <div className="chips">
        {[['ALL', 'Wszystkie'], ...categories.map((c) => [c, categoryLabels[c]])].map(
          ([key, label]) => (
            <button
              className={'chip' + (cat === key ? ' active' : '')}
              key={key}
              onClick={() => setCat(key)}
            >
              {label}
            </button>
          ),
        )}
      </div>
      <div className="row between" style={{ marginBottom: 18 }}>
        <small>{jobs.length} ofert · sortowanie według dopasowania</small>
        <small>Nieznane fakty wymagają weryfikacji</small>
      </div>
      {!jobs.length ? (
        <div className="panel">
          <Empty text="Brak ofert spełniających filtry" />
        </div>
      ) : table ? (
        <div className="panel table-scroll">
          <table>
            <thead>
              <tr>
                <th>Oferta</th>
                <th>Miasto / etat</th>
                <th>Język</th>
                <th>Ocena</th>
                <th>Rekomendacja</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.id}>
                  <td>
                    <Link className="job-title" href={'/jobs/' + j.id}>
                      {j.title}
                    </Link>
                    <small>{j.company}</small>
                  </td>
                  <td>
                    {j.location}
                    <br />
                    <small>{j.workloadMax ?? 'UNKNOWN'}%</small>
                  </td>
                  <td>{j.german}</td>
                  <td>
                    {j.score}/10 · {j.confidence}%
                  </td>
                  <td>
                    <Recommendation job={j} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="job-grid">
          {jobs.map((j) => (
            <JobCard key={j.id} job={j} />
          ))}
        </div>
      )}
    </>
  );
}
function JobCard({ job: j }: { job: Job }) {
  const { data } = useApp();
  const cv = data.cvs.find((c) => c.jobId === j.id),
    application = data.applications.find((a) => a.jobId === j.id);
  return (
    <article className="job-card">
      <div className="row between">
        <span className="company-icon">{j.company.slice(0, 2).toUpperCase()}</span>
        <Badge tone={j.score >= 7 ? 'green' : 'amber'}>
          <Star size={10} />
          {j.score} / 10
        </Badge>
      </div>
      <h3>
        <Link href={'/jobs/' + j.id}>{j.title}</Link>
      </h3>
      <small>{j.company}</small>
      <div className="card-meta">
        <span>
          <MapPin size={12} />
          {j.location}
        </span>
        <span>
          <BriefcaseBusiness size={12} />
          {j.workloadMax ?? 'UNKNOWN'}%
        </span>
      </div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <Badge tone="purple">{categoryLabels[j.category]}</Badge>
        <Badge>DE: {j.german}</Badge>
        {j.demo && <Badge>DEMO</Badge>}
      </div>
      <div className="card-divider" />
      <div className="row between">
        <Recommendation job={j} />
        <small>Pewność {j.confidence}%</small>
      </div>
      <p className="help-text">
        {j.risks[0] ?? j.strengths[0] ?? 'Wymagania do sprawdzenia'}
        <br />
        Dojazd: {j.commute?.minutes ? j.commute.minutes + ' min · szacunek' : 'UNKNOWN'} ·{' '}
        {j.source}
        <br />
        Opublikowano: {date(j.publishedAt)} · odkryto: {date(j.firstSeenAt)}
      </p>
      {(cv || application) && (
        <div style={{ marginTop: 9 }}>
          <Badge>{cv ? 'CV: ' + cv.status : statusLabels[application!.status]}</Badge>
        </div>
      )}
      <Button asChild variant="outline">
        <Link href={'/jobs/' + j.id}>
          Zobacz ofertę
          <ArrowUpRight size={13} />
        </Link>
      </Button>
    </article>
  );
}
export function JobDetail({ id }: { id: string }) {
  const { data, act, busy } = useApp(),
    router = useRouter(),
    job = data.jobs.find((j) => j.id === id);
  const [masterId, setMasterId] = useState(data.settings.defaultCvId ?? '');
  if (!job) return <Empty text="Oferta niedostępna" />;
  const cv = data.cvs.filter((c) => c.jobId === id),
    passes = data.passes.filter((p) => p.jobId === id);
  const feedback = [
    ['GOOD_MATCH', 'Dobre dopasowanie'],
    ['NOT_RELEVANT', 'Nietrafiona'],
    ['GERMAN', 'Za trudny niemiecki'],
    ['DISTANCE', 'Za daleko'],
    ['PHYSICAL', 'Zbyt fizyczna'],
    ['QUALIFICATIONS', 'Brak kwalifikacji'],
    ['DUPLICATE', 'Duplikat'],
    ['EXPIRED', 'Wygasła'],
  ];
  return (
    <>
      <Link href="/jobs" className="row action-link" style={{ marginBottom: 20 }}>
        <ArrowLeft size={13} />
        Wszystkie oferty
      </Link>
      <PageHeading title={job.title} subtitle={job.company + ' · ' + job.location}>
        <Recommendation job={job} />
        {!job.demo && (
          <Button asChild>
            <a href={job.applicationUrl} target="_blank" rel="noopener noreferrer">
              Otwórz u pracodawcy
              <ExternalLink size={13} />
            </a>
          </Button>
        )}
      </PageHeading>
      <div className="detail-grid">
        <div className="settings-stack">
          <Panel title="Pełna treść oferty">
            <div className="row" style={{ flexWrap: 'wrap', marginBottom: 15 }}>
              <Badge tone="purple">{categoryLabels[job.category]}</Badge>
              <Badge>
                {job.workloadMin ?? 'UNKNOWN'}–{job.workloadMax ?? 'UNKNOWN'}%
              </Badge>
              <Badge>{job.contract ?? 'UNKNOWN'}</Badge>
              <Badge>{job.demo ? 'DEMO' : job.active}</Badge>
            </div>
            <p className="prose">{job.description}</p>
          </Panel>
          <Panel title="Ocena dopasowania">
            <div className="row between">
              <div className="score" style={{ fontSize: 29 }}>
                {job.score}
                <small>/ 10</small>
              </div>
              <Badge>Pewność {job.confidence}%</Badge>
            </div>
            <div className="separator" />
            {Object.entries(job.components).map(([k, v]) => (
              <div key={k}>
                <div className="row between">
                  <small>
                    {(
                      {
                        language: 'Język',
                        experience: 'Doświadczenie / wykształcenie',
                        physical: 'Obciążenie fizyczne',
                        commute: 'Dojazd',
                        workload: 'Wymiar etatu',
                      } as Record<string, string>
                    )[k] ?? k}
                  </small>
                  <small>{v}/10</small>
                </div>
                <div className="progress">
                  <span style={{ width: v * 10 + '%' }} />
                </div>
              </div>
            ))}
            <div className="two-columns">
              <div>
                <h3>Zalety</h3>
                <ul className="list">
                  {job.strengths.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3>Ryzyka</h3>
                <ul className="list">
                  {job.risks.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>
            {job.missing.length > 0 && (
              <div className="warning-block">
                <b>Do potwierdzenia</b>
                <p>{job.missing.join(' · ')}</p>
              </div>
            )}
            {passes.map((p) => (
              <div className="section-space" key={p.id}>
                <h3>
                  Niezależna ocena {p.pass} · {p.model}
                </h3>
                <p className="help-text">{p.result.justification}</p>
                {p.result.evidence.map((e, i) => (
                  <p className="note" key={i}>
                    {e.field}: „{e.quote}”
                  </p>
                ))}
              </div>
            ))}
          </Panel>
          <Panel title="Twoja ocena pomaga kolejnym wyszukiwaniom">
            <div className="chips">
              {feedback.map(([reason, label]) => (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  key={reason}
                  onClick={() => void act({ action: 'feedback', jobId: id, reason })}
                >
                  {reason === 'GOOD_MATCH' ? <ThumbsUp size={12} /> : <AlertTriangle size={12} />}{' '}
                  {label}
                </Button>
              ))}
            </div>
            <small>
              Feedback wpływa na ocenę tej oferty i kolejne jej kontrole. Ogólne wykluczenia i wagi
              zmienisz w ustawieniach.
            </small>
          </Panel>
          <Panel title="Historia i źródło">
            <p className="help-text">
              Źródło: {job.source} · ID: {job.sourceJobId}
              <br />
              Publikacja: {date(job.publishedAt)} · pierwsze odkrycie: {date(job.firstSeenAt)}
              <br />
              Ostatnia obserwacja: {date(job.lastSeenAt)} · kontrola linku:{' '}
              {date(job.lastCheckedAt)}
              <br />
              {job.freshness} · link {job.linkStatus}
            </p>
            {!job.demo && (
              <a
                href={job.canonicalUrl}
                className="action-link"
                target="_blank"
                rel="noopener noreferrer"
              >
                Oryginalne ogłoszenie
              </a>
            )}
          </Panel>
        </div>
        <div className="settings-stack">
          <Panel title="Wymagania na pierwszy rzut oka">
            <dl style={{ fontSize: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 15 }}>
              <dt className="muted">Niemiecki</dt>
              <dd>{job.german}</dd>
              <dt className="muted">Angielski</dt>
              <dd>{job.english}</dd>
              <dt className="muted">Praca fizyczna</dt>
              <dd>{job.physical}</dd>
              <dt className="muted">Zmiany</dt>
              <dd>{job.shifts ?? 'UNKNOWN'}</dd>
              <dt className="muted">Pozwolenie</dt>
              <dd>{job.permitRisk ? '⚠ Ryzyko' : 'Brak potwierdzonego wymogu'}</dd>
              <dt className="muted">Pobyt w CH</dt>
              <dd>{job.residencyRisk ? 'Wymagany' : 'Brak potwierdzonego wymogu'}</dd>
              <dt className="muted">Narzędzia</dt>
              <dd>{job.software.join(', ') || 'UNKNOWN'}</dd>
              <dt className="muted">Wynagrodzenie</dt>
              <dd>{job.salary ?? 'UNKNOWN'}</dd>
            </dl>
          </Panel>
          <Panel title={'Dojazd z ' + data.settings.origin}>
            <div className="row">
              <MapPin size={18} color="var(--primary)" />
              <div>
                <b>{job.commute?.minutes ? job.commute.minutes + ' min' : 'UNKNOWN'}</b>
                <p className="help-text">
                  {job.commute
                    ? 'Szacunek planera, nie gwarancja dojazdu na zmianę.'
                    : 'Brak zweryfikowanej trasy. Nie podajemy wymyślonych czasów.'}
                </p>
              </div>
            </div>
            {job.commute && (
              <p className="help-text">
                Przesiadki: {job.commute.transfers ?? 'UNKNOWN'} · pieszo:{' '}
                {job.commute.walkingMinutes ?? 'UNKNOWN'} min
                <br />
                Źródło: {job.commute.source} · {date(job.commute.checkedAt)}
              </p>
            )}
          </Panel>
          <Panel title="CV do tej oferty">
            <p className="help-text" style={{ marginTop: 0 }}>
              Powstanie nowy szkic. Master CV pozostaje zachowane. Wymagana ocena ≥{' '}
              {data.settings.scoreThreshold} i pewność ≥ {data.settings.confidenceThreshold}%.
            </p>
            <label style={{ marginTop: 15 }}>
              Zatwierdzone master CV
              <select value={masterId} onChange={(e) => setMasterId(e.target.value)}>
                <option value="">Wybierz CV</option>
                {data.cvs
                  .filter((c) => c.master && c.country === 'CH' && c.status === 'APPROVED')
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
            <Button
              style={{ width: '100%', marginTop: 15 }}
              disabled={busy || !masterId}
              onClick={() =>
                void act({ action: 'tailor', jobId: id, cvId: masterId }).then((result) => {
                  if (result?.id) router.push('/cvs/' + result.id);
                })
              }
            >
              <FileText size={14} />
              Wygeneruj szkic CV
            </Button>
            {cv.map((c) => (
              <Link key={c.id} href={'/cvs/' + c.id} className="mini-item">
                <FileText size={14} />
                <div>
                  <h3>{c.name}</h3>
                  <Badge tone={c.status === 'APPROVED' ? 'green' : 'amber'}>{c.status}</Badge>
                </div>
              </Link>
            ))}
          </Panel>
          <Panel title="Moja aplikacja">
            <Button
              variant="outline"
              style={{ width: '100%' }}
              disabled={busy}
              onClick={() =>
                void act({
                  action: 'application',
                  jobId: id,
                  status: 'INTERESTING',
                  notes: '',
                  appliedAt: null,
                  interviewAt: null,
                  followUpAt: null,
                  contact: '',
                  cvId: null,
                }).then((r) => {
                  if (r) router.push('/applications');
                })
              }
            >
              <CheckCircle2 size={14} />
              Zapisz jako interesującą
            </Button>
            <p className="help-text">Nie wysyłamy aplikacji ani dokumentów automatycznie.</p>
          </Panel>
        </div>
      </div>
    </>
  );
}
