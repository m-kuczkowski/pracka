'use client';
import { useState } from 'react';
import Link from 'next/link';
import {
  FileText,
  CalendarDays,
  ArrowUpRight,
  Check,
  Search,
  Download,
  Radio,
  ShieldCheck,
  BarChart3,
  AlertTriangle,
  Plus,
  Send,
  LayoutGrid,
  List,
  RefreshCw,
} from 'lucide-react';
import { useApp, PageHeading, Panel, Badge, Empty, Stat, SearchButton, date } from './app-shell';
import { Button } from './ui/button';
import { ProfileFacts } from './cv-ui';
import {
  statuses,
  statusLabels,
  categories,
  categoryLabels,
  type Application,
  type Settings,
  type Source,
} from '@/lib/domain';
export function Applications() {
  const { data } = useApp(),
    [filter, setFilter] = useState('ALL'),
    [q, setQ] = useState(''),
    [editing, setEditing] = useState<string | null>(null),
    [kanban, setKanban] = useState(false);
  const list = data.applications
    .filter(
      (a) =>
        (filter === 'ALL' || a.status === filter) &&
        ((data.jobs.find((j) => j.id === a.jobId)?.title ?? '') + ' ' + a.notes)
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  return (
    <>
      <PageHeading
        title="Moje aplikacje"
        subtitle="Każda aplikacja, rozmowa i następny krok — w jednej spokojnej przestrzeni."
      >
        <Button variant="outline" onClick={() => setKanban(!kanban)}>
          {kanban ? <List size={14} /> : <LayoutGrid size={14} />} {kanban ? 'Tabela' : 'Tablica'}
        </Button>
        <Button asChild>
          <Link href="/jobs">
            <Plus size={13} />
            Wybierz ofertę
          </Link>
        </Button>
      </PageHeading>
      <div className="stats">
        <Stat
          label="Zapisane oferty"
          value={data.applications.length}
          foot="Wszystkie etapy"
          icon={FileText}
        />
        <Stat
          label="Wysłane"
          value={
            data.applications.filter((a) => ['APPLIED', 'INTERVIEW', 'OFFER'].includes(a.status))
              .length
          }
          foot="Zapisane ręcznie"
          icon={Send}
        />
        <Stat
          label="Rozmowy"
          value={data.applications.filter((a) => a.status === 'INTERVIEW').length}
          foot="Kolejny krok"
          icon={CalendarDays}
        />
        <Stat
          label="Oferty zatrudnienia"
          value={data.applications.filter((a) => a.status === 'OFFER').length}
          foot="Trzymamy kciuki"
          icon={Check}
        />
      </div>
      <div className="filters">
        <input
          aria-label="Szukaj aplikacji"
          placeholder="Szukaj aplikacji…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          aria-label="Etap aplikacji"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="ALL">Wszystkie etapy</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {statusLabels[s]}
            </option>
          ))}
        </select>
      </div>
      {kanban ? (
        <div className="kanban">
          {(['INTERESTING', 'CV_GENERATED', 'APPLIED', 'INTERVIEW', 'OFFER'] as const).map((s) => (
            <section key={s} className="kanban-column">
              <h3>{statusLabels[s]}</h3>
              {list
                .filter((a) => a.status === s)
                .map((a) => (
                  <button key={a.id} className="kanban-item" onClick={() => setEditing(a.id)}>
                    {data.jobs.find((j) => j.id === a.jobId)?.title}
                    <p className="help-text">{date(a.updated_at)}</p>
                  </button>
                ))}
            </section>
          ))}
        </div>
      ) : (
        <div className="panel table-scroll">
          {list.length ? (
            <table>
              <thead>
                <tr>
                  <th>Stanowisko i firma</th>
                  <th>Status</th>
                  <th>Aplikacja</th>
                  <th>Rozmowa / follow-up</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.map((a) => {
                  const job = data.jobs.find((j) => j.id === a.jobId);
                  return (
                    <tr key={a.id}>
                      <td>
                        <Link href={'/jobs/' + a.jobId} className="job-title">
                          {job?.title ?? 'Oferta'}
                        </Link>
                        <small>{job?.company}</small>
                      </td>
                      <td>
                        <Badge
                          tone={
                            a.status === 'INTERVIEW' || a.status === 'OFFER' ? 'green' : 'purple'
                          }
                        >
                          {statusLabels[a.status]}
                        </Badge>
                      </td>
                      <td>{date(a.appliedAt)}</td>
                      <td>{date(a.interviewAt ?? a.followUpAt)}</td>
                      <td>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditing(editing === a.id ? null : a.id)}
                        >
                          Edytuj
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <Empty text="Zapisz pierwszą interesującą ofertę" />
          )}
        </div>
      )}
      {editing && data.applications.find((a) => a.id === editing) && (
        <div className="section-space">
          <ApplicationEditor
            key={editing}
            application={data.applications.find((a) => a.id === editing)!}
            close={() => setEditing(null)}
          />
        </div>
      )}
    </>
  );
}
function ApplicationEditor({
  application: a,
  close,
}: {
  application: Application;
  close: () => void;
}) {
  const { data, act, busy } = useApp(),
    [value, setValue] = useState(a);
  return (
    <Panel title={'Aplikacja: ' + (data.jobs.find((j) => j.id === a.jobId)?.title ?? 'Oferta')}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void act({
            action: 'application',
            jobId: a.jobId,
            status: value.status,
            notes: value.notes,
            appliedAt: value.appliedAt,
            interviewAt: value.interviewAt,
            followUpAt: value.followUpAt,
            contact: value.contact,
            cvId: value.cvId,
          }).then((r) => {
            if (r) close();
          });
        }}
      >
        <div className="form-grid">
          <label>
            Status
            <select
              value={value.status}
              onChange={(e) =>
                setValue({ ...value, status: e.target.value as Application['status'] })
              }
            >
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {statusLabels[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Wersja CV
            <select
              value={value.cvId ?? ''}
              onChange={(e) => setValue({ ...value, cvId: e.target.value || null })}
            >
              <option value="">Bez dokumentu</option>
              {data.cvs
                .filter((c) => c.status === 'APPROVED')
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · v{c.version}
                  </option>
                ))}
            </select>
          </label>
          {(['appliedAt', 'interviewAt', 'followUpAt'] as const).map((k, i) => (
            <label key={k}>
              {['Data aplikacji', 'Data rozmowy', 'Przypomnienie follow-up'][i]}
              <input
                type="date"
                value={value[k]?.slice(0, 10) ?? ''}
                onChange={(e) => setValue({ ...value, [k]: e.target.value || null })}
              />
            </label>
          ))}
          <label>
            Kontakt pracodawcy
            <input
              value={value.contact}
              onChange={(e) => setValue({ ...value, contact: e.target.value })}
            />
          </label>
          <label className="field-full">
            Prywatne notatki
            <textarea
              value={value.notes}
              onChange={(e) => setValue({ ...value, notes: e.target.value })}
            />
          </label>
        </div>
        <div className="form-actions">
          <Button variant="ghost" type="button" onClick={close}>
            Anuluj
          </Button>
          <Button disabled={busy}>Zapisz aplikację</Button>
        </div>
      </form>
    </Panel>
  );
}
export function Reports() {
  const { data, act, busy } = useApp(),
    [selected, setSelected] = useState<string | null>(null);
  const reports = [...data.reports].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const report = reports.find((r) => r.id === selected);
  return (
    <>
      <PageHeading
        title="Raporty"
        subtitle="Zapisane podsumowania, historia wyszukiwań i jakość pokrycia źródeł."
      >
        <SearchButton backfill />
        <SearchButton />
      </PageHeading>
      <div className="two-columns">
        <Panel title="Podsumowania poranne">
          <div className="report-list">
            {reports.map((r) => (
              <button
                key={r.id}
                className="button button-outline report-card"
                onClick={() => setSelected(selected === r.id ? null : r.id)}
              >
                <div style={{ textAlign: 'left' }}>
                  <h3>Raport · {date(r.created_at)}</h3>
                  <small>
                    {r.jobIds.length} nowych obserwacji{data.demo ? ' · DEMO' : ''}
                  </small>
                </div>
                <ArrowUpRight size={15} />
              </button>
            ))}
            {!reports.length && <Empty text="Pierwszy raport powstanie po wyszukiwaniu" />}
          </div>
        </Panel>
        <Panel title="Jakość wyników">
          <div className="mini-item">
            <BarChart3 size={15} />
            <div>
              <h3>
                {data.feedback.filter((f) => f.reason === 'GOOD_MATCH').length} dobrych dopasowań
                potwierdzonych
              </h3>
              <small>Feedback członków przestrzeni</small>
            </div>
          </div>
          <div className="mini-item">
            <AlertTriangle size={15} />
            <div>
              <h3>
                {data.feedback.filter((f) => f.reason !== 'GOOD_MATCH').length} zgłoszonych
                problemów
              </h3>
              <small>
                {data.feedback.filter((f) => f.reason === 'DUPLICATE').length} duplikatów ·{' '}
                {data.feedback.filter((f) => f.reason === 'EXPIRED').length} wygasłych
              </small>
            </div>
          </div>
          <div className="mini-item">
            <Check size={15} />
            <div>
              <h3>
                {data.jobs.filter((j) => j.linkStatus === 'VERIFIED').length} aktywnych linków
                {data.demo ? ' (DEMO)' : ''}
              </h3>
              <small>
                {data.sources.filter((s) => s.status === 'ERROR').length} źródeł z błędami
              </small>
            </div>
          </div>
          <p className="note">
            Liczba ofert nie jest miarą jakości. Sprawdzaj trafność i uzupełniaj wykluczenia w
            ustawieniach na podstawie feedbacku.
          </p>
        </Panel>
      </div>
      {report && (
        <div className="section-space">
          <Panel title={'Pełny raport · ' + date(report.created_at)}>
            <pre className="report-text">{report.text}</pre>
          </Panel>
        </div>
      )}
      <div className="section-space">
        <Panel
          title="Historia wyszukiwań"
          action={
            data.role === 'admin' ? (
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => void act({ action: 'worker' })}
              >
                <RefreshCw size={12} />
                Przetwórz kolejkę
              </Button>
            ) : undefined
          }
        >
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Tryb</th>
                  <th>Status</th>
                  <th>Nowe / duplikaty</th>
                  <th>Błędy</th>
                </tr>
              </thead>
              <tbody>
                {[...data.runs].reverse().map((r) => (
                  <tr key={r.id}>
                    <td>{date(r.created_at)}</td>
                    <td>{r.kind}</td>
                    <td>
                      <Badge
                        tone={
                          r.status === 'COMPLETE'
                            ? 'green'
                            : r.status === 'FAILED'
                              ? 'red'
                              : 'amber'
                        }
                      >
                        {r.status}
                      </Badge>
                    </td>
                    <td>
                      {r.discovered} / {r.duplicates}
                    </td>
                    <td>{r.errors.join('; ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3 className="section-space">Zadania wymagające uwagi</h3>
          {data.tasks
            .filter((t) => t.error)
            .map((t) => (
              <p className="note section-space" key={t.id}>
                {t.kind} · próba {t.attempts}/3 · {t.status}: {t.error}
              </p>
            ))}
        </Panel>
      </div>
    </>
  );
}
export function Sources() {
  const { data, act, busy } = useApp(),
    [mode, setMode] = useState('ALL'),
    [q, setQ] = useState(''),
    [name, setName] = useState(''),
    [board, setBoard] = useState(''),
    [provider, setProvider] = useState<Source['provider']>('greenhouse');
  return (
    <>
      <PageHeading
        title="Źródła ofert"
        subtitle="Niezależne źródła i bezpośredni monitoring pracodawców. Aktywujemy tylko sprawdzone endpointy."
      />
      <div className="stats">
        <Stat
          label="Kandydaci do monitoringu"
          value={
            data.sources.filter((s) => s.industry !== 'Portal' && s.provider !== 'brave').length
          }
          foot="Adresy do ręcznego sprawdzenia"
          icon={Radio}
        />
        <Stat
          label="Aktywne źródła"
          value={data.sources.filter((s) => s.enabled).length}
          foot="Zweryfikowane i włączone"
          icon={Check}
        />
        <Stat
          label="Błędy źródeł"
          value={data.sources.filter((s) => s.status === 'ERROR').length}
          foot="Poprzednie wyniki zachowane"
          icon={AlertTriangle}
        />
        <Stat
          label="Bez konektora"
          value={data.sources.filter((s) => s.provider === 'unsupported').length}
          foot="Odkrywanie przez Brave po konfiguracji"
          icon={Search}
        />
      </div>
      {data.role === 'admin' && (
        <Panel title="Dodaj publiczną tablicę pracodawcy">
          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              void act({ action: 'source-add', name, provider, board }).then((r) => {
                if (r) {
                  setName('');
                  setBoard('');
                }
              });
            }}
          >
            <label>
              Firma
              <input required value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label>
              ATS
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as Source['provider'])}
              >
                {['greenhouse', 'lever', 'ashby', 'smartrecruiters'].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <label>
              Identyfikator tablicy
              <input
                required
                value={board}
                onChange={(e) => setBoard(e.target.value)}
                placeholder="Z publicznego adresu kariery"
              />
            </label>
            <div style={{ alignSelf: 'end' }}>
              <Button disabled={busy}>
                <Plus size={13} />
                Sprawdź i dodaj
              </Button>
            </div>
          </form>
        </Panel>
      )}
      <div className="filters section-space">
        <input
          placeholder="Szukaj pracodawcy…"
          aria-label="Szukaj źródła"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select aria-label="Stan źródła" value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="ALL">Każdy stan</option>
          {['HEALTHY', 'ERROR', 'UNSUPPORTED', 'UNVERIFIED'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <div className="panel">
        {data.sources
          .filter(
            (s) =>
              (mode === 'ALL' || s.status === mode) &&
              s.name.toLowerCase().includes(q.toLowerCase()),
          )
          .map((s) => (
            <SourceEditor source={s} key={s.id} />
          ))}
      </div>
      <div className="section-space">
        <Panel title="Odkryte strony i kandydaci do monitoringu">
          <p className="note">
            Wyniki Brave wymagają kontroli. Sugerowany ATS pochodzi z adresu URL; nie oznacza
            aktywnej oferty ani zweryfikowanego endpointu. Podczas niedzielnego backfillu sprawdzamy
            również nowe tablice.
          </p>
          {data.discoveries
            .filter((d) => d.status === 'NEW')
            .slice(0, 100)
            .map((d) => (
              <div
                key={d.id}
                className="mini-item"
                style={{ alignItems: 'start', flexWrap: 'wrap' }}
              >
                <div style={{ flex: 1, minWidth: 180 }}>
                  <a href={d.url} className="job-title" target="_blank" rel="noopener noreferrer">
                    {d.title} ↗
                  </a>
                  <p className="help-text">{d.snippet}</p>
                  <small>
                    {d.provider} · tablica: {d.board ?? 'nieznana'} · {date(d.lastSeenAt)}
                  </small>
                </div>
                {data.role === 'admin' && (
                  <div className="row">
                    {d.board && d.provider !== 'unsupported' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setProvider(d.provider);
                          setBoard(d.board!);
                          setName(d.title.slice(0, 100));
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        Przygotuj weryfikację
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void act({ action: 'discovery-review', id: d.id, status: 'REVIEWED' })
                      }
                    >
                      Przejrzane
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void act({ action: 'discovery-review', id: d.id, status: 'REJECTED' })
                      }
                    >
                      Odrzuć
                    </Button>
                  </div>
                )}
              </div>
            ))}
          {!data.discoveries.some((d) => d.status === 'NEW') && (
            <Empty text="Nowe źródła pojawią się po skonfigurowanym wyszukiwaniu Brave" />
          )}
        </Panel>
      </div>
    </>
  );
}
function SourceEditor({ source: s }: { source: Source }) {
  const { data, act, busy } = useApp(),
    [provider, setProvider] = useState(s.provider),
    [board, setBoard] = useState(s.board ?? '');
  return (
    <div className="source-row">
      <div>
        <h3>{s.name}</h3>
        <small>
          {s.industry} · {s.jobsFound} wyników
        </small>
        {s.careersUrl && (
          <a
            href={s.careersUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="action-link"
            style={{ display: 'block' }}
          >
            Strona pracodawcy ↗
          </a>
        )}
      </div>
      <Badge tone={s.status === 'HEALTHY' ? 'green' : s.status === 'ERROR' ? 'red' : 'gray'}>
        {s.status}
      </Badge>
      {data.role === 'admin' ? (
        <select
          aria-label={'ATS ' + s.name}
          value={provider}
          onChange={(e) => setProvider(e.target.value as Source['provider'])}
        >
          {['unsupported', 'greenhouse', 'lever', 'ashby', 'smartrecruiters', 'brave'].map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      ) : (
        <span>{s.provider}</span>
      )}
      {data.role === 'admin' ? (
        <input
          aria-label={'Tablica ' + s.name}
          value={board}
          placeholder="Board ID"
          onChange={(e) => setBoard(e.target.value)}
        />
      ) : (
        <small>{s.board ?? '—'}</small>
      )}
      {data.role === 'admin' && (
        <Button
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() =>
            void act({
              action: 'source',
              id: s.id,
              provider,
              board: board || null,
              enabled: !s.enabled,
            })
          }
        >
          {s.enabled ? 'Wyłącz' : 'Sprawdź / włącz'}
        </Button>
      )}
      <small style={{ gridColumn: '1/-1' }}>
        {s.error ??
          `Ostatni sukces: ${date(s.lastSuccess)} · tablica ${s.verified ? 'zweryfikowana' : 'niezweryfikowana'} · monitoring ${s.enabled ? 'aktywny' : 'wyłączony'}`}
      </small>
    </div>
  );
}
export function Costs() {
  const { data } = useApp();
  const month = data.now.slice(0, 7),
    usage = data.usage.filter(
      (u) => u.created_at.startsWith(month) && !u.model.endsWith('-counter'),
    );
  const cost = (project: string) =>
    usage.filter((u) => u.project === project).reduce((n, u) => n + u.estimatedCost, 0);
  const sum = cost('PUBLIC') + cost('PRIVATE') + cost('SEARCH');
  const day = data.now.slice(0, 10);
  return (
    <>
      <PageHeading
        title="Koszty AI"
        subtitle="Lokalnie zarejestrowane zużycie, rezerwacje i limity. Rozliczenia potwierdza dostawca."
      />
      <div className="stats">
        <Stat
          label="Szacunek miesiąca"
          value={'$' + sum.toFixed(3)}
          foot="Kwoty z lokalnego rejestru"
          icon={BarChart3}
        />
        <Stat
          label="Publiczna analiza"
          value={'$' + cost('PUBLIC').toFixed(3)}
          foot={`Limit $${data.settings.monthlyPublicUSD}/mies.`}
          icon={Search}
        />
        <Stat
          label="Prywatne CV"
          value={'$' + cost('PRIVATE').toFixed(3)}
          foot={`Limit $${data.settings.monthlyPrivateUSD}/mies.`}
          icon={ShieldCheck}
        />
        <Stat
          label="Brave Search"
          value={'$' + cost('SEARCH').toFixed(3)}
          foot={`Limit $${data.settings.monthlySearchUSD}/mies.`}
          icon={Radio}
        />
      </div>
      <div className="warning-block">
        {data.privacy.keyMode === 'shared'
          ? 'Wspólny projekt OpenAI: program publicznych tokenów wyłączony. Wywołania AI wymagają wyłączonego udostępniania danych i włączenia płatnego budżetu.'
          : data.privacy.enrollment && data.privacy.freeTest
            ? 'Program bezpłatnych tokenów potwierdzony ręcznie.'
            : 'Program bezpłatnych tokenów jest NIEZWERYFIKOWANY. Nie traktujemy limitu jako gwarancji.'}{' '}
        Rejestr nie uwzględnia innych aplikacji tej samej organizacji. Całe wywołanie przekraczające
        limit może podlegać opłacie.
      </div>
      <div className="two-columns section-space">
        {[
          ['GROUP_A', 'Grupa A · duże modele', data.settings.groupA, data.settings.allowanceA],
          ['GROUP_B', 'Grupa B · małe modele', data.settings.groupB, data.settings.allowanceB],
        ].map(([group, title, limit, allowance]) => {
          const b = data.budgets.find((b) => b.group === group && b.day === day),
            used = b?.used ?? 0,
            reserved = b?.reserved ?? 0;
          return (
            <Panel key={group} title={String(title)} action={<Badge>Reset 00:00 UTC</Badge>}>
              <div className="row between">
                <b style={{ fontSize: 23 }}>{used.toLocaleString('pl-PL')}</b>
                <small>/ {Number(limit).toLocaleString('pl-PL')} lokalnego budżetu</small>
              </div>
              <div className="progress">
                <span
                  style={{
                    width:
                      Math.min(100, ((used + reserved) / Math.max(Number(limit), 1)) * 100) + '%',
                  }}
                />
              </div>
              <p className="help-text">
                Zarezerwowane: {reserved.toLocaleString('pl-PL')} tokenów
                <br />
                Skonfigurowany limit programu: {Number(allowance).toLocaleString('pl-PL')} ·
                rezerwa: {(Number(allowance) - Number(limit)).toLocaleString('pl-PL')}
                <br />
                Model: {group === 'GROUP_A' ? data.models.review : data.models.mini}
              </p>
            </Panel>
          );
        })}
      </div>
      <div className="section-space">
        <Panel
          title="Rejestr użycia"
          action={
            <a
              href="https://platform.openai.com/usage"
              target="_blank"
              rel="noopener noreferrer"
              className="action-link"
            >
              OpenAI Usage Dashboard ↗
            </a>
          }
        >
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Model / projekt</th>
                  <th>Wejście / wyjście</th>
                  <th>Rozumowanie</th>
                  <th>Szacunek</th>
                  <th>Rozliczenie dostawcy</th>
                </tr>
              </thead>
              <tbody>
                {[...usage].reverse().map((u) => (
                  <tr key={u.id}>
                    <td>{date(u.created_at)}</td>
                    <td>
                      {u.model}
                      <br />
                      <small>{u.project}</small>
                    </td>
                    <td>
                      {u.input} / {u.output}
                    </td>
                    <td>
                      {u.reasoning} <small>(w wyjściu)</small>
                    </td>
                    <td>
                      ${u.estimatedCost.toFixed(5)}
                      {u.freeExpected && <Badge tone="green">Oczekiwane incentive</Badge>}
                    </td>
                    <td>
                      {u.providerBilledCost === null
                        ? 'NIEZWERYFIKOWANE'
                        : '$' + u.providerBilledCost}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!usage.length && <Empty text="Nie zarejestrowano płatnych wywołań API" />}
          </div>
          <p className="help-text">
            Po niejednoznacznym błędzie sieciowym rezerwacja pozostaje aktywna. Sprawdź Usage
            Dashboard przed ponownym wywołaniem. Lokalne kontrole nie gwarantują zerowych opłat.
          </p>
        </Panel>
      </div>
    </>
  );
}
export function SettingsPage() {
  const { data, act, busy, notify } = useApp(),
    [value, setValue] = useState<Settings>(structuredClone(data.settings)),
    [deletion, setDeletion] = useState('');
  const admin = data.role === 'admin';
  function field<K extends keyof Settings>(key: K, next: Settings[K]) {
    setValue({ ...value, [key]: next });
  }
  function number(key: keyof Settings, label: string, min = 0, max = 10000000) {
    return (
      <label>
        {label}
        <input
          type="number"
          min={min}
          max={max}
          value={String(value[key])}
          onChange={(e) => field(key, Number(e.target.value) as Settings[typeof key])}
          disabled={!admin}
        />
      </label>
    );
  }
  function toggle(key: keyof Settings, label: string) {
    return (
      <label className="toggle-label">
        <input
          type="checkbox"
          checked={Boolean(value[key])}
          disabled={!admin}
          onChange={(e) => field(key, e.target.checked as Settings[typeof key])}
        />
        {label}
      </label>
    );
  }
  async function exportData() {
    const response = await fetch('/api/actions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'export-data' }),
    });
    if (!response.ok) {
      notify('Eksport danych nie powiódł się');
      return;
    }
    const url = URL.createObjectURL(await response.blob());
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'jobpilot-private-export.json';
    anchor.click();
    URL.revokeObjectURL(url);
  }
  return (
    <>
      <PageHeading
        title="Ustawienia"
        subtitle="Twój profil, zasady wyszukiwania i granice automatyzacji."
      >
        {admin && (
          <Button disabled={busy} onClick={() => void act({ action: 'settings', value })}>
            <Check size={13} />
            Zapisz ustawienia
          </Button>
        )}
      </PageHeading>
      <div className="settings-stack">
        <Panel title="Profil i preferencje kandydatki">
          <div className="form-grid">
            <label>
              Aktualny pobyt
              <select
                value={value.residency}
                disabled={!admin}
                onChange={(e) => field('residency', e.target.value as Settings['residency'])}
              >
                <option value="UNKNOWN">Niepotwierdzony (UNKNOWN)</option>
                <option value="CH">Szwajcaria — potwierdzony</option>
                <option value="OTHER">Poza Szwajcarią</option>
              </select>
            </label>
            <label>
              Pozwolenie
              <select
                value={value.permit}
                disabled={!admin}
                onChange={(e) => field('permit', e.target.value as Settings['permit'])}
              >
                {['UNKNOWN', 'NONE', 'B', 'C', 'L'].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <label>
              Języki (fakty potwierdź poniżej)
              <input
                value={value.languages}
                disabled={!admin}
                onChange={(e) => field('languages', e.target.value)}
              />
            </label>
            <label>
              Dostępność
              <input
                value={value.availability}
                disabled={!admin}
                onChange={(e) => field('availability', e.target.value)}
              />
            </label>
            <label>
              Preferowane zmiany
              <input
                value={value.shifts}
                disabled={!admin}
                onChange={(e) => field('shifts', e.target.value)}
              />
            </label>
            <label>
              Portfolio
              <input
                value={value.portfolio}
                disabled={!admin}
                onChange={(e) => field('portfolio', e.target.value)}
              />
            </label>
            <label>
              Domyślne CV na Szwajcarię
              <select
                value={value.defaultCvId ?? ''}
                disabled={!admin}
                onChange={(e) => field('defaultCvId', e.target.value || null)}
              >
                <option value="">Nie wybrano</option>
                {data.cvs
                  .filter((c) => c.master && c.country === 'CH' && c.status === 'APPROVED')
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Domyślne CV na Polskę
              <select
                value={value.defaultPolishCvId ?? ''}
                disabled={!admin}
                onChange={(e) => field('defaultPolishCvId', e.target.value || null)}
              >
                <option value="">Nie wybrano</option>
                {data.cvs
                  .filter((c) => c.master && c.country === 'PL' && c.status === 'APPROVED')
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        </Panel>
        <ProfileFacts />
        <Panel title="Wyszukiwanie i dojazd">
          <div className="form-grid">
            <label>
              Punkt startowy dojazdu
              <input
                value={value.origin}
                disabled={!admin}
                onChange={(e) => field('origin', e.target.value)}
              />
            </label>
            {number('commuteMax', 'Preferowany maks. dojazd (min)', 10, 120)}
            {number('minWorkload', 'Minimalny możliwy etat (%)', 80, 100)}
            {number('dailyQueries', 'Maks. zapytań Brave / dzień', 0, 60)}
            <label className="field-full">
              Wykluczenia (po jednym w wierszu)
              <textarea
                value={value.exclusions.join('\n')}
                disabled={!admin}
                onChange={(e) => field('exclusions', e.target.value.split('\n').filter(Boolean))}
              />
            </label>
            <div className="field-full checkbox-group">
              {categories.map((c) => (
                <label className="toggle-label" key={c}>
                  <input
                    type="checkbox"
                    disabled={!admin}
                    checked={value.categories.includes(c)}
                    onChange={(e) =>
                      field(
                        'categories',
                        e.target.checked
                          ? [...value.categories, c]
                          : value.categories.filter((x) => x !== c),
                      )
                    }
                  />
                  {categoryLabels[c]}
                </label>
              ))}
            </div>
          </div>
        </Panel>
        <Panel title="Analiza AI i CV">
          <p className="note">
            Publiczne: {data.models.mini} / {data.models.review} · Prywatne CV:{' '}
            {data.models.private}. Identyfikatory modeli konfiguruje administrator przez zmienne
            środowiskowe; nie stosujemy automatycznych zastępstw.
          </p>
          <div className="form-grid section-space">
            {number('dailyEvaluations', 'Maks. nowych ocen / dzień', 0, 50)}
            {number('maxDrafts', 'Maks. szkiców CV / dzień', 0, 5)}
            {number('scoreThreshold', 'Min. ocena do CV', 7, 10)}
            {number('confidenceThreshold', 'Min. pewność do CV (%)', 60, 100)}
            {toggle('secondPass', 'Niezależna druga ocena GPT-5.4')}
            {toggle('autoCV', 'Automatyczne szkice CV (nigdy automatyczna wysyłka)')}
          </div>
          <h3 className="section-space">Wagi oceny (razem 100%)</h3>
          <div className="form-grid section-space">
            {Object.entries(value.weights).map(([k, v]) => (
              <label key={k}>
                {
                  (
                    {
                      language: 'Język',
                      experience: 'Doświadczenie',
                      physical: 'Obciążenie',
                      commute: 'Dojazd',
                      workload: 'Etat',
                    } as Record<string, string>
                  )[k]
                }
                <input
                  type="number"
                  min="0"
                  max="100"
                  disabled={!admin}
                  value={v}
                  onChange={(e) =>
                    field('weights', { ...value.weights, [k]: Number(e.target.value) })
                  }
                />
              </label>
            ))}
          </div>
        </Panel>
        <Panel title="Budżety i automatyzacja">
          <div className="form-grid">
            {number('groupA', 'Lokalny budżet grupy A / dzień', 0, 200000)}
            {number('groupB', 'Lokalny budżet grupy B / dzień', 0, 2000000)}
            {number('allowanceA', 'Skonfigurowany limit programu A')}
            {number('allowanceB', 'Skonfigurowany limit programu B')}
            {number('monthlyPublicUSD', 'Publiczne API — limit $ / miesiąc', 0, 100)}
            {number('monthlyPrivateUSD', 'Prywatne CV — limit $ / miesiąc', 0, 100)}
            {number('monthlySearchUSD', 'Brave — limit $ / miesiąc', 0, 100)}
            {number('searchCost', 'Cena pojedynczego zapytania Brave ($)', 0, 1)}
            {toggle('paidEnabled', 'Zezwalaj na płatne wywołania w granicach budżetu')}
            {toggle('paused', 'Wstrzymaj zewnętrzne operacje płatne')}
            {toggle('dailyEnabled', 'Włącz poranny harmonogram')}
          </div>
          <p className="help-text">
            Strefa Europe/Zurich. Vercel Hobby: trigger 05:30 UTC, opóźnienie do godziny; zimą
            docelowy czas wymaga innego harmonogramu. Kolejkę konsumuje zewnętrzny worker lub
            scheduler — instrukcja w DEPLOYMENT.md.
          </p>
        </Panel>
        <Panel title="Prywatność i członkowie">
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <Badge tone="green">
              <ShieldCheck size={11} />
              Zatwierdzone konta: {data.memberCount} / 2
            </Badge>
            <Badge>
              {data.role === 'admin' ? 'Twoja rola: administrator' : 'Twoja rola: członek'}
            </Badge>
          </div>
          <div className="section-space">
            <p className="help-text">
              {data.privacy.keyMode === 'shared'
                ? 'Wspólny klucz OpenAI. Udostępnianie danych musi być wyłączone dla całego projektu; program publicznych tokenów nie jest używany.'
                : 'Oddzielne klucze dla analizy publicznych ofert i prywatnego CV.'}
            </p>
            {[
              ['Udostępnianie tylko dla wybranych projektów', data.privacy.selectedProjects],
              [
                data.privacy.keyMode === 'shared'
                  ? 'Wspólny projekt: udostępnianie WYŁĄCZONE'
                  : 'Prywatny projekt: udostępnianie WYŁĄCZONE',
                data.privacy.privateOff,
              ],
              ...(data.privacy.keyMode === 'shared'
                ? []
                : [
                    ['Publiczny projekt: udostępnianie potwierdzone', data.privacy.publicSharing],
                    ['Rejestracja w programie bezpłatnych tokenów', data.privacy.enrollment],
                    ['Wywołanie testowe potwierdzone w incentive tier', data.privacy.freeTest],
                  ]),
            ].map(([label, done]) => (
              <div className="mini-item" key={String(label)}>
                {done ? (
                  <Check size={14} color="var(--green)" />
                ) : (
                  <AlertTriangle size={14} color="var(--amber)" />
                )}
                <span style={{ fontSize: 12 }}>{String(label)}</span>
                <Badge tone={done ? 'green' : 'amber'}>
                  {done ? 'Potwierdzone' : 'NIEZWERYFIKOWANE'}
                </Badge>
              </div>
            ))}
          </div>
          <p className="help-text">
            Potwierdzenia zapisuje się w konfiguracji serwera po ręcznej kontroli panelu OpenAI.
            Zmiana listy osób wymaga administratora Supabase i aktualizacji allowlisty UUID.
          </p>
          <div className="form-actions">
            <Button variant="outline" onClick={() => void exportData()}>
              <Download size={13} />
              Eksportuj dane kandydatki
            </Button>
          </div>
          {admin && (
            <div className="section-space">
              <label>
                Usunięcie danych CV, faktów i aplikacji — wpisz USUŃ DANE KANDYDATKI
                <input value={deletion} onChange={(e) => setDeletion(e.target.value)} />
              </label>
              <Button
                variant="destructive"
                disabled={busy || deletion !== 'USUŃ DANE KANDYDATKI'}
                style={{ marginTop: 12 }}
                onClick={() =>
                  void act({ action: 'delete-candidate-data', confirmation: deletion })
                }
              >
                Usuń dane kandydatki
              </Button>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
