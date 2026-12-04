'use client';
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  BriefcaseBusiness,
  FileText,
  Send,
  ChartNoAxesCombined,
  Radio,
  Tally4,
  Settings,
  Compass,
  ChevronRight,
  Sun,
  Moon,
  ShieldCheck,
  LogOut,
  ArrowUpRight,
  RefreshCw,
  FlaskConical,
  Plus,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Search,
  Star,
  Activity,
  Download,
  MapPin,
  SlidersHorizontal,
  ExternalLink,
  Check,
  X,
  AlertTriangle,
  type LucideIcon,
} from 'lucide-react';
import { Button } from './ui/button';
import type { AppData } from '@/lib/server/data';
import { categoryLabels, type Job } from '@/lib/domain';
import { CVLibrary, CVDetail } from './cv-ui';
import { Applications, Sources, Costs, SettingsPage, Reports } from './workspace-ui';
import { Jobs, JobDetail } from './jobs-ui';
export {
  Button,
  Link,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Search,
  Star,
  Activity,
  Download,
  MapPin,
  SlidersHorizontal,
  ExternalLink,
  Check,
  X,
  AlertTriangle,
  Plus,
};
export interface Result {
  ok: boolean;
  id: string;
}
interface Context {
  data: AppData;
  busy: boolean;
  act: (payload: unknown) => Promise<Result | null>;
  refresh: () => Promise<void>;
  notify: (message: string) => void;
}
const AppContext = createContext<Context | null>(null);
export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('Brak kontekstu');
  return context;
}
export function Badge({
  children,
  tone = 'gray',
}: {
  children: React.ReactNode;
  tone?: 'purple' | 'green' | 'amber' | 'red' | 'gray';
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}
export function Panel({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2>{title}</h2>
        {action}
      </div>
      <div className="panel-body">{children}</div>
    </section>
  );
}
export function Empty({
  text = 'Brak danych',
  icon: Icon = Search,
}: {
  text?: string;
  icon?: LucideIcon;
}) {
  return (
    <div className="empty">
      <Icon size={27} />
      <p>{text}</p>
      <p className="subtitle">Nowe wyniki pojawią się tutaj po zapisaniu lub wyszukiwaniu.</p>
    </div>
  );
}
export function date(value: string | null) {
  if (!value) return 'UNKNOWN';
  return new Intl.DateTimeFormat('pl-PL', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Europe/Zurich',
  }).format(new Date(value));
}
export function Recommendation({ job }: { job: Job }) {
  return (
    <Badge tone={job.recommendation === 'SKIP' ? 'red' : job.score >= 7 ? 'green' : 'amber'}>
      {job.recommendation === 'APPLY'
        ? 'Warto aplikować'
        : job.recommendation === 'APPLY_DESPITE_LANGUAGE'
          ? 'Aplikuj mimo języka'
          : job.recommendation === 'SKIP'
            ? 'Pomiń'
            : 'Warunkowa'}
    </Badge>
  );
}
export function Stat({
  label,
  value,
  foot,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  foot: string;
  icon: LucideIcon;
}) {
  return (
    <div className="stat">
      <div className="stat-top">
        <span>{label}</span>
        <span className="stat-icon">
          <Icon size={15} />
        </span>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-foot">{foot}</div>
    </div>
  );
}
const nav: [string, string, LucideIcon][] = [
  ['dashboard', 'Dashboard', LayoutDashboard],
  ['jobs', 'Oferty pracy', BriefcaseBusiness],
  ['cvs', 'Moje CV', FileText],
  ['applications', 'Moje aplikacje', Send],
  ['reports', 'Raporty', ChartNoAxesCombined],
  ['sources', 'Źródła ofert', Radio],
  ['costs', 'Koszty AI', Tally4],
  ['settings', 'Ustawienia', Settings],
];
export function AppShell({
  initialData,
  section,
  entityId,
}: {
  initialData: AppData;
  section: string;
  entityId?: string;
}) {
  const router = useRouter(),
    [data, setData] = useState(initialData),
    [busy, setBusy] = useState(false),
    [toast, setToast] = useState(''),
    [dark, setDark] = useState(false);
  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  const refresh = useCallback(async () => {
    const response = await fetch('/api/data', { cache: 'no-store' });
    if (response.status === 401) {
      router.push('/login');
      return;
    }
    if (!response.ok) throw new Error('Nie udało się odświeżyć danych');
    setData(await response.json());
  }, [router]);
  const act = useCallback(
    async (payload: unknown) => {
      setBusy(true);
      try {
        const response = await fetch('/api/actions', {
          method: 'POST',
          headers: payload instanceof FormData ? undefined : { 'Content-Type': 'application/json' },
          body: payload instanceof FormData ? payload : JSON.stringify(payload),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        await refresh();
        notify('Zapisano w Twojej przestrzeni.');
        return result as Result;
      } catch (e) {
        notify(e instanceof Error ? e.message : 'Nie udało się wykonać operacji');
        return null;
      } finally {
        setBusy(false);
      }
    },
    [refresh, notify],
  );
  const pending = data.tasks.some((t) => t.status === 'PENDING' || t.status === 'RUNNING');
  useEffect(() => {
    if (!pending || data.role !== 'admin') return;
    const timer = setInterval(() => {
      void fetch('/api/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'worker' }),
      })
        .then(() => refresh())
        .catch(() => notify('Kolejka wymaga sprawdzenia w raportach.'));
    }, 5000);
    return () => clearInterval(timer);
  }, [pending, data.role, refresh, notify]);
  const active =
    section.split('-')[0] === 'job' ? 'jobs' : section.split('-')[0] === 'cv' ? 'cvs' : section;
  const title = nav.find((n) => n[0] === active)?.[1] ?? 'Dashboard';
  const lastRun = data.runs
    .filter((r) => ['COMPLETE', 'PARTIAL'].includes(r.status))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  return (
    <AppContext.Provider value={{ data, busy, act, refresh, notify }}>
      <div className="app">
        <aside className="sidebar">
          <Link href="/" className="brand">
            <span className="brand-icon">
              <Compass size={23} />
            </span>
            JobPilot<span style={{ fontSize: 19, color: 'var(--primary)' }}>.</span>
          </Link>
          <div className="workspace">
            <span className="workspace-avatar">J</span>
            <div>
              <h3 style={{ fontSize: 11 }}>Nasza przestrzeń</h3>
              <small>Szwajcaria · 2 osoby</small>
            </div>
            <ChevronRight size={12} className="muted" style={{ marginLeft: 'auto' }} />
          </div>
          <div className="nav-label">TWOJE POSZUKIWANIA</div>
          <nav className="nav" aria-label="Główna nawigacja">
            {nav.map(([key, label, Icon]) => (
              <Link
                key={key}
                href={key === 'dashboard' ? '/' : '/' + key}
                className={active === key ? 'active' : ''}
              >
                <Icon size={17} />
                <span>{label}</span>
                {key === 'jobs' && (
                  <span className="nav-count" aria-hidden="true">
                    {data.jobs.length}
                  </span>
                )}
              </Link>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="private-card">
              <div className="row" style={{ gap: 7, marginBottom: 7 }}>
                <ShieldCheck size={15} />
                <b>Prywatna przestrzeń</b>
              </div>
              <p className="muted">Twoje CV i dane są dostępne tylko dla członków przestrzeni.</p>
            </div>
            <div className="user">
              <span className="avatar">{data.role === 'admin' ? 'AD' : 'KA'}</span>
              <div>
                <h3 style={{ fontSize: 11 }}>
                  {data.role === 'admin' ? 'Administrator' : 'Kandydatka'}
                </h3>
                <small>{data.demo ? 'Tryb DEMO' : 'Zaproszony członek'}</small>
              </div>
              <button
                className="icon-button"
                aria-label="Wyloguj się"
                onClick={() =>
                  void fetch('/api/auth', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'logout' }),
                  }).then(() => {
                    router.push('/login');
                    router.refresh();
                  })
                }
              >
                <LogOut size={14} />
              </button>
            </div>
          </div>
        </aside>
        <div className="content">
          <header className="topbar">
            <div className="breadcrumb">
              Nasza przestrzeń
              <ChevronRight size={11} />
              <span style={{ color: 'var(--text)' }}>{title}</span>
            </div>
            <Link href="/" className="mobile-brand">
              <Compass size={20} color="var(--primary)" />
              JobPilot
            </Link>
            <div className="top-actions">
              <small>
                <CalendarDays size={12} style={{ display: 'inline', marginRight: 6 }} />
                {new Intl.DateTimeFormat('pl-PL', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  timeZone: 'Europe/Zurich',
                }).format(new Date(data.now))}
              </small>
              <Badge tone="green">
                <ShieldCheck size={11} />
                Prywatne
              </Badge>
              <button
                className="icon-button"
                aria-label="Wyloguj"
                onClick={() =>
                  void fetch('/api/auth', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'logout' }),
                  }).then(() => {
                    router.push('/login');
                    router.refresh();
                  })
                }
              >
                <LogOut size={16} />
              </button>
              <button
                className="icon-button"
                aria-label="Zmień motyw"
                onClick={() => {
                  document.documentElement.classList.toggle('dark', !dark);
                  setDark(!dark);
                }}
              >
                {dark ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            </div>
          </header>
          <main className="main">
            {data.demo && (
              <div className="demo-banner">
                <FlaskConical size={13} />
                <span>
                  <b>DEMO</b> · Wszystkie oferty, CV i dane kandydata są fikcyjne. Żadne płatne API
                  nie jest wywoływane.
                </span>
              </div>
            )}
            {section === 'dashboard' && <Dashboard />}
            {section === 'jobs' && <Jobs />}
            {section === 'job-detail' && <JobDetail id={entityId ?? ''} />}{' '}
            {section === 'cvs' && <CVLibrary />}
            {section === 'cv-detail' && <CVDetail id={entityId ?? ''} />}{' '}
            {section === 'applications' && <Applications />}
            {section === 'reports' && <Reports />}
            {section === 'sources' && <Sources />}
            {section === 'costs' && <Costs />}
            {section === 'settings' && <SettingsPage />}
            <footer className="footer">
              <span>JobPilot · Małe kroki, nowe możliwości.</span>
              <span className="row" style={{ gap: 5 }}>
                <span className="status-dot" />
                {pending
                  ? 'Wyszukiwanie w toku'
                  : lastRun
                    ? 'Ostatni raport: ' + date(lastRun.completedAt)
                    : 'Oczekiwanie na pierwsze wyszukiwanie'}{' '}
                · Europe/Zurich
              </span>
            </footer>
          </main>
        </div>
      </div>
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </AppContext.Provider>
  );
}
export function PageHeading({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p className="subtitle">{subtitle}</p>
      </div>
      {children && <div className="row">{children}</div>}
    </div>
  );
}
export function SearchButton({ backfill = false }: { backfill?: boolean }) {
  const { data, busy, act } = useApp();
  return data.role === 'admin' ? (
    <Button
      variant={backfill ? 'outline' : 'default'}
      disabled={busy}
      onClick={() => void act({ action: 'search', kind: backfill ? 'BACKFILL' : 'MANUAL' })}
    >
      <RefreshCw size={13} />
      {backfill ? 'Ostatnie 7 dni' : 'Uruchom wyszukiwanie teraz'}
    </Button>
  ) : null;
}
function Dashboard() {
  const { data } = useApp(),
    [tab, setTab] = useState('best');
  const since = Date.parse(data.now) - 7 * 86400000;
  const today = data.jobs.filter(
      (j) => Date.parse(j.firstSeenAt) > Date.parse(data.now) - 86400000,
    ),
    strong = data.jobs.filter((j) => j.score >= 7 && j.active !== 'EXPIRED'),
    drafts = data.cvs.filter((c) => c.status === 'DRAFT');
  const jobs = (
    tab === 'new'
      ? today
      : tab === 'review'
        ? data.jobs.filter((j) => j.recommendation === 'BACKUP')
        : strong
  )
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  const goodSources = data.sources.filter((s) => s.enabled && s.status === 'HEALTHY');
  return (
    <>
      <PageHeading
        title="Dobry dzień na nowy krok"
        subtitle="Zobacz, co pojawiło się na Twojej drodze do pracy w Szwajcarii."
      >
        <SearchButton />
      </PageHeading>
      <section className="hero">
        <div>
          <Badge tone="purple">
            <Compass size={10} />
            TWÓJ KIERUNEK: SZWAJCARIA
          </Badge>
          <h2>Możliwości bliżej, niż myślisz.</h2>
          <p>
            Przeglądaj dopasowane oferty, przygotuj CV i zrób kolejny krok. W swoim tempie, z pełnym
            obrazem wymagań.
          </p>
          <Link className="action-link row" href="/jobs" style={{ marginTop: 15, fontWeight: 600 }}>
            Zobacz oferty pracy
            <ArrowRight size={13} />
          </Link>
        </div>
        <div className="hero-decoration">
          <Compass />
        </div>
      </section>
      <div className="stats">
        <Stat
          label="Nowe oferty dzisiaj"
          value={today.length}
          foot={`${data.jobs.filter((j) => Date.parse(j.firstSeenAt) > since).length} ofert w przestrzeni w ostatnim tygodniu`}
          icon={BriefcaseBusiness}
        />
        <Stat
          label="Dobre dopasowanie"
          value={strong.length}
          foot="Ocena co najmniej 7 / 10"
          icon={Star}
        />
        <Stat
          label="CV do przejrzenia"
          value={drafts.length}
          foot="Zatwierdź przed wysłaniem"
          icon={FileText}
        />
        <Stat
          label="Wysłane aplikacje"
          value={
            data.applications.filter((a) => ['APPLIED', 'INTERVIEW', 'OFFER'].includes(a.status))
              .length
          }
          foot={`${data.applications.filter((a) => a.status === 'INTERVIEW').length} rozmów rekrutacyjnych`}
          icon={Send}
        />
      </div>
      <div className="dashboard-grid">
        <div>
          <section className="panel">
            <div className="panel-header">
              <div>
                <h2>Oferty dla Ciebie</h2>
                <p className="subtitle" style={{ fontSize: 10 }}>
                  Ocena uwzględnia język, etat i wymagania stanowiska
                </p>
              </div>
              <Link href="/jobs" className="action-link row">
                Wszystkie
                <ArrowUpRight size={13} />
              </Link>
            </div>
            <div className="tabs">
              {[
                ['best', 'Najlepsze dopasowanie'],
                ['new', 'Nowe oferty'],
                ['review', 'Do sprawdzenia'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setTab(key)}
                  className={tab === key ? 'active' : ''}
                >
                  {label}
                </button>
              ))}
            </div>
            {jobs.length ? (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Stanowisko i firma</th>
                      <th>Lokalizacja</th>
                      <th>Dopasowanie</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {jobs.map((j) => (
                      <tr key={j.id}>
                        <td>
                          <div className="company">
                            <span className="company-icon">
                              {j.company.slice(0, 2).toUpperCase()}
                            </span>
                            <div>
                              <Link href={'/jobs/' + j.id} className="job-title">
                                {j.title}
                              </Link>
                              <small>{j.company}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="row" style={{ gap: 4 }}>
                            <MapPin size={11} />
                            {j.location}
                          </div>
                          <small>
                            {j.workloadMax ?? 'UNKNOWN'}% · {categoryLabels[j.category]}
                          </small>
                        </td>
                        <td>
                          <div className={'score' + (j.score < 7 ? ' low' : '')}>
                            <Star size={11} />
                            {j.score}
                            <small>/ 10</small>
                          </div>
                          <small>Pewność {j.confidence}%</small>
                        </td>
                        <td>
                          <Link href={'/jobs/' + j.id} aria-label={'Otwórz ' + j.title}>
                            <ArrowUpRight size={16} className="muted" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty text="Nie znaleziono ofert w tej kategorii" />
            )}
          </section>
          <div className="section-space simple-grid">
            <div className="flow-step">
              <Badge tone="purple">01</Badge>
              <b style={{ marginLeft: 8 }}>Znajdź ofertę</b>
              <p>Sprawdź wymagania i informacje, które wymagają potwierdzenia.</p>
            </div>
            <div className="flow-step">
              <Badge tone="purple">02</Badge>
              <b style={{ marginLeft: 8 }}>Przygotuj CV</b>
              <p>Dopasuj potwierdzone fakty. Każda wersja zaczyna jako szkic.</p>
            </div>
            <div className="flow-step">
              <Badge tone="purple">03</Badge>
              <b style={{ marginLeft: 8 }}>Zrób kolejny krok</b>
              <p>Zatwierdź dokument i samodzielnie wyślij swoją aplikację.</p>
            </div>
          </div>
        </div>
        <div className="right-stack">
          <Panel title="Twoje dokumenty" action={<FileText size={15} className="muted" />}>
            {data.cvs
              .filter((c) => c.master)
              .slice(0, 2)
              .map((c) => (
                <Link className="mini-item" key={c.id} href={'/cvs/' + c.id}>
                  <span className="mini-icon">
                    <FileText size={16} />
                  </span>
                  <div>
                    <h3 style={{ fontSize: 11 }}>{c.name}</h3>
                    <small>
                      {c.country} · {c.status === 'APPROVED' ? 'Zatwierdzone' : 'Do weryfikacji'}
                    </small>
                  </div>
                  <ChevronRight size={12} style={{ marginLeft: 'auto' }} className="muted" />
                </Link>
              ))}
            <Link href="/cvs" className="action-link row" style={{ marginTop: 17 }}>
              <Plus size={12} />
              Dodaj nowe master CV
            </Link>
          </Panel>
          <Panel title="Pod kontrolą" action={<Activity size={15} className="muted" />}>
            <div className="row between">
              <small>Aktywne źródła</small>
              <b style={{ fontSize: 12 }}>
                {goodSources.length} / {data.sources.length}
              </b>
            </div>
            <div className="progress">
              <span
                style={{
                  width: (goodSources.length / Math.max(data.sources.length, 1)) * 100 + '%',
                }}
              />
            </div>
            <div className="row between">
              <small>Zużycie API w tym miesiącu</small>
              <b style={{ fontSize: 12 }}>
                $
                {data.usage
                  .filter((u) => u.created_at.startsWith(data.now.slice(0, 7)))
                  .reduce((n, u) => n + u.estimatedCost, 0)
                  .toFixed(2)}
              </b>
            </div>
            <div className="bar-chart" aria-label="Lokalnie zarejestrowane użycie tokenów">
              {Array.from({ length: 7 }, (_, i) => {
                const d = new Date(Date.parse(data.now) - (6 - i) * 86400000)
                  .toISOString()
                  .slice(0, 10);
                const total = data.usage
                  .filter((u) => u.created_at.startsWith(d))
                  .reduce((n, u) => n + u.total, 0);
                return <span key={d} style={{ height: Math.min(60, 3 + total / 1000) + 'px' }} />;
              })}
            </div>
            <p className="note">
              {data.demo
                ? 'DEMO: brak wywołań dostawców. Po konfiguracji zobaczysz rzeczywiste lokalne zużycie.'
                : 'Koszty są szacunkowe. Rozliczenie i bezpłatne tokeny zweryfikuj w panelu OpenAI.'}
            </p>
            <Link href="/costs" className="action-link row" style={{ marginTop: 13 }}>
              Sprawdź limity
              <ArrowRight size={12} />
            </Link>
          </Panel>
        </div>
      </div>
    </>
  );
}
