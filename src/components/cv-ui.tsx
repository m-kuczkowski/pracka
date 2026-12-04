'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  FileText,
  Upload,
  Plus,
  ArrowLeft,
  Check,
  Download,
  Edit3,
  RotateCcw,
  Archive,
  Trash2,
} from 'lucide-react';
import { Button } from './ui/button';
import { useApp, PageHeading, Panel, Badge, Empty, date } from './app-shell';
import { type CVContent, type Fact } from '@/lib/domain';
import { allowedHeadings } from '@/lib/cv/integrity';
export function CVLibrary() {
  const { data, act, busy } = useApp(),
    router = useRouter(),
    [country, setCountry] = useState('CH');
  return (
    <>
      <PageHeading
        title="Moje CV"
        subtitle="Oryginały pozostają zachowane. Każdy szkic możesz sprawdzić, poprawić i zatwierdzić."
      />
      <div className="two-columns">
        <Panel title="Dodaj master CV" action={<Upload size={16} className="muted" />}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              void act(form).then((r) => {
                if (r?.id) router.push('/cvs/' + r.id);
              });
            }}
          >
            <div className="form-grid">
              <label>
                Wersja krajowa
                <select name="country" value={country} onChange={(e) => setCountry(e.target.value)}>
                  <option value="CH">Szwajcaria</option>
                  <option value="PL">Polska</option>
                </select>
              </label>
              <label>
                PDF z tekstem lub DOCX
                <input name="file" type="file" accept=".docx,.pdf" required />
              </label>
            </div>
            <p className="help-text">
              Maks. 3 MB · bez makr i aktywnej zawartości. Skan PDF wymaga ręcznego przepisania; OCR
              nie jest dostępny.
            </p>
            <div className="form-actions">
              <Button disabled={busy}>
                <Upload size={13} />
                Dodaj CV
              </Button>
            </div>
          </form>
        </Panel>
        <Panel title="Zanim dopasujesz CV">
          <div className="mini-item">
            <span className="mini-icon">1</span>
            <p className="help-text" style={{ marginTop: 0 }}>
              Dodaj oryginał, sprawdź wyodrębnione fakty i potwierdź ich zgodność.
            </p>
          </div>
          <div className="mini-item">
            <span className="mini-icon">2</span>
            <p className="help-text" style={{ marginTop: 0 }}>
              Zatwierdź master CV. Nowe dokumenty zawierają wyłącznie zweryfikowane fakty.
            </p>
          </div>
          <div className="mini-item">
            <span className="mini-icon">3</span>
            <p className="help-text" style={{ marginTop: 0 }}>
              Przejrzyj różnice, zatwierdź szkic i pobierz DOCX lub PDF.
            </p>
          </div>
        </Panel>
      </div>
      <h2 className="section-space" style={{ marginBottom: 17 }}>
        Biblioteka dokumentów
      </h2>
      <div className="job-grid">
        {data.cvs
          .filter((c) => c.status !== 'ARCHIVED')
          .map((c) => (
            <div key={c.id} className="job-card">
              <div className="row between">
                <span className="mini-icon">
                  <FileText size={18} />
                </span>
                <Badge tone={c.status === 'APPROVED' ? 'green' : 'amber'}>
                  {c.status === 'APPROVED'
                    ? 'Zatwierdzone'
                    : c.status === 'DRAFT'
                      ? 'Szkic'
                      : 'Do weryfikacji'}
                </Badge>
              </div>
              <h3 style={{ marginTop: 20 }}>{c.name}</h3>
              <div className="row">
                <Badge tone="purple">{c.master ? 'MASTER' : 'DOPASOWANE'}</Badge>
                <Badge>{c.country}</Badge>
                {c.demo && <Badge>DEMO</Badge>}
              </div>
              <p className="help-text">
                Wersja {c.version} · {date(c.created_at)}
                <br />
                {c.originalPath ? 'Oryginalny plik zachowany' : 'Treść strukturalna do eksportu'}
              </p>
              <Button variant="outline" asChild>
                <Link href={'/cvs/' + c.id}>Otwórz i przejrzyj</Link>
              </Button>
            </div>
          ))}
      </div>
      {!data.cvs.length && <Empty text="Dodaj pierwsze master CV" />}
      <div className="section-space">
        <ProfileFacts />
      </div>
    </>
  );
}
export function CVPaper({ content, compare }: { content: CVContent; compare?: CVContent }) {
  const comparison = compare?.sections.flatMap((s) => s.bullets.map((b) => b.text));
  return (
    <article className="cv-paper">
      <h2>{content.name}</h2>
      <small>{content.contact}</small>
      <p style={{ marginTop: 16 }}>{content.summary}</p>
      {content.sections.map((s, i) => (
        <section key={s.heading + i}>
          <h3>{s.heading}</h3>
          <ul>
            {s.bullets.map((b, n) => (
              <li
                key={n}
                className={comparison && !comparison.includes(b.text) ? 'diff-added' : ''}
              >
                {b.text}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  );
}
export function CVDetail({ id }: { id: string }) {
  const { data, act, busy } = useApp(),
    router = useRouter(),
    cv = data.cvs.find((c) => c.id === id);
  const [editing, setEditing] = useState(false),
    [rename, setRename] = useState('');
  if (!cv) return <Empty text="CV niedostępne" />;
  const parent = data.cvs.find((c) => c.id === cv.parentId);
  const changes = cv.changes;
  const statusTone = cv.status === 'APPROVED' ? 'green' : 'amber';
  async function operation(operation: string, extra: Record<string, unknown> = {}) {
    const r = await act({ action: 'cv', id, operation, ...extra });
    if (r?.id && r.id !== id) router.push('/cvs/' + r.id);
    else if (operation === 'delete' && r) router.push('/cvs');
  }
  return (
    <>
      <Link href="/cvs" className="row action-link" style={{ marginBottom: 20 }}>
        <ArrowLeft size={13} />
        Biblioteka CV
      </Link>
      <PageHeading
        title={cv.name}
        subtitle={`${cv.master ? 'Master CV' : 'Szkic dopasowany'} · ${cv.country} · wersja ${cv.version}`}
      >
        <Badge tone={statusTone}>{cv.status}</Badge>
        {cv.status !== 'APPROVED' && (
          <Button disabled={busy} onClick={() => void operation('approve')}>
            <Check size={14} />
            Zatwierdź CV
          </Button>
        )}
      </PageHeading>
      {cv.status !== 'APPROVED' && (
        <div className="warning-block" style={{ marginBottom: 20 }}>
          Ten dokument wymaga weryfikacji i zatwierdzenia. Eksport gotowy do aplikacji jest dostępny
          po zatwierdzeniu.
        </div>
      )}
      <div className="row" style={{ flexWrap: 'wrap', marginBottom: 23 }}>
        <Button
          variant="outline"
          onClick={() => {
            setEditing(!editing);
          }}
        >
          <Edit3 size={13} />
          Edytuj nową wersję
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => void operation('restore')}>
          <RotateCcw size={13} />
          Przywróć jako nową wersję
        </Button>
        {cv.status === 'APPROVED' && (
          <>
            <Button variant="outline" asChild>
              <a href={'/api/download/' + id + '?format=docx'}>
                <Download size={13} />
                Pobierz DOCX
              </a>
            </Button>
            <Button variant="outline" asChild>
              <a href={'/api/download/' + id + '?format=pdf'}>
                <Download size={13} />
                Pobierz PDF
              </a>
            </Button>
          </>
        )}
        {cv.originalPath && (
          <Button variant="outline" asChild>
            <a href={'/api/download/' + id + '?format=original'}>Pobierz oryginał</a>
          </Button>
        )}
        <Button variant="ghost" disabled={busy} onClick={() => void operation('archive')}>
          <Archive size={13} />
          Archiwizuj
        </Button>
        {!cv.master && cv.status === 'DRAFT' && (
          <Button variant="ghost" disabled={busy} onClick={() => void operation('reject')}>
            Odrzuć szkic
          </Button>
        )}
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => {
            if (window.confirm('Usunąć tę wersję CV i jej oryginał?')) void operation('delete');
          }}
        >
          <Trash2 size={13} />
          Usuń
        </Button>
      </div>
      {editing && (
        <Panel title="Edytuj nową wersję">
          <CVEditor
            cv={cv.content}
            master={cv.master}
            save={(next) => void operation('edit', { content: next })}
          />
        </Panel>
      )}
      <div className="two-columns section-space">
        {parent && (
          <div>
            <div className="row between" style={{ marginBottom: 12 }}>
              <h2>Master / poprzednia wersja</h2>
              <Badge>Oryginał zachowany</Badge>
            </div>
            <CVPaper content={parent.content} />
          </div>
        )}
        <div>
          <div className="row between" style={{ marginBottom: 12 }}>
            <h2>{parent ? 'Twoja nowa wersja' : 'Treść CV'}</h2>
            <Badge tone={statusTone}>{cv.status}</Badge>
          </div>
          <CVPaper content={cv.content} compare={parent?.content} />
        </div>
        {!parent && (
          <Panel title="Fakty używane przez ten dokument">
            <p className="help-text">
              Potwierdź każdy fakt na liście poniżej. Imię i dane kontaktowe możesz poprawić w
              edytorze, a następnie zatwierdzić nową wersję.
            </p>
            {cv.warnings
              .filter((w) => !w.startsWith('IDEMPOTENCY:'))
              .map((w) => (
                <p className="note section-space" key={w}>
                  {w}
                </p>
              ))}
          </Panel>
        )}
      </div>
      {changes.length > 0 && (
        <div className="section-space">
          <Panel title="Co się zmieniło i dlaczego">
            {changes.map((change, i) => (
              <div className="fact-item" key={i}>
                <div>
                  {change.before && (
                    <p className={change.after ? '' : 'diff-removed'}>{change.before}</p>
                  )}
                  {change.after && (
                    <p className={change.before === change.after ? '' : 'diff-added'}>
                      {change.after}
                    </p>
                  )}
                  <small>
                    {change.reason} · źródła: {change.factIds.join(', ') || 'zmiana kolejności'}
                  </small>
                </div>
              </div>
            ))}
            <p className="help-text">
              Dopasowane słowa: {cv.matchedKeywords.join(', ') || 'Brak'}
              <br />
              Słowa, których nie można dodać bez potwierdzenia:{' '}
              {cv.missingKeywords.join(', ') || 'Brak'}
            </p>
          </Panel>
        </div>
      )}
      <div className="section-space">
        <ProfileFacts sourceId={cv.master ? cv.id : parent?.id} />
      </div>
      <div className="section-space">
        <Panel title="Nazwa i historia">
          <div className="row">
            <input
              aria-label="Nowa nazwa CV"
              placeholder={cv.name}
              value={rename}
              onChange={(e) => setRename(e.target.value)}
            />
            <Button
              variant="outline"
              disabled={busy || !rename}
              onClick={() => void operation('rename', { name: rename })}
            >
              Zmień nazwę
            </Button>
          </div>
          {data.cvs
            .filter((c) => c.parentId === cv.id || c.id === cv.parentId)
            .map((c) => (
              <Link href={'/cvs/' + c.id} key={c.id} className="mini-item">
                <FileText size={14} />
                {c.name} · wersja {c.version}
                <Badge>{c.status}</Badge>
              </Link>
            ))}
        </Panel>
      </div>
    </>
  );
}
export function ProfileFacts({ sourceId }: { sourceId?: string }) {
  const { data, act, busy } = useApp(),
    [newFact, setNewFact] = useState(''),
    [kind, setKind] = useState<Fact['kind']>('SKILL');
  const facts = data.facts.filter(
    (f) =>
      !sourceId ||
      f.fact.source.includes(sourceId) ||
      f.fact.source.startsWith('DEMO') ||
      f.fact.source === 'Ręczna weryfikacja',
  );
  return (
    <Panel
      title="Potwierdzone fakty kandydatki"
      action={
        <Badge tone="green">
          {data.facts.filter((f) => f.fact.verified).length} potwierdzonych
        </Badge>
      }
    >
      <p className="help-text" style={{ marginTop: 0 }}>
        Nie zakładamy znajomości narzędzi, historii zatrudnienia ani pobytu w CH. Potwierdzenie jest
        Twoją świadomą weryfikacją źródła.
      </p>
      {facts.map(({ fact: f }) => (
        <FactEditor key={f.id} fact={f} />
      ))}
      <div className="form-grid section-space">
        <label>
          Rodzaj
          <select value={kind} onChange={(e) => setKind(e.target.value as Fact['kind'])}>
            {(
              [
                'CONTACT',
                'RESIDENCE',
                'PERMIT',
                'LANGUAGE',
                'EDUCATION',
                'EXPERIENCE',
                'SKILL',
                'CERTIFICATION',
                'AVAILABILITY',
              ] as const
            ).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Nowy fakt do weryfikacji
          <input
            value={newFact}
            onChange={(e) => setNewFact(e.target.value)}
            placeholder="Dokładna, prawdziwa informacja"
          />
        </label>
      </div>
      <div className="form-actions">
        <Button
          variant="outline"
          disabled={busy || !newFact}
          onClick={() =>
            void act({
              action: 'fact',
              value: {
                id: crypto.randomUUID(),
                kind,
                value: newFact,
                source: 'Ręczna weryfikacja',
                verified: false,
                verifiedAt: null,
              },
            }).then((r) => {
              if (r) setNewFact('');
            })
          }
        >
          <Plus size={13} />
          Dodaj fakt
        </Button>
      </div>
    </Panel>
  );
}
function FactEditor({ fact: f }: { fact: Fact }) {
  const { act, busy } = useApp(),
    [editing, setEditing] = useState(false),
    [value, setValue] = useState(f.value);
  return (
    <div className="fact-item">
      <div style={{ flex: 1 }}>
        <small>
          {f.kind} · {f.source}
        </small>
        {editing ? (
          <textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-label="Edytuj fakt"
          />
        ) : (
          <p>{f.value}</p>
        )}
        <small>
          {f.verified ? 'Potwierdzony ' + date(f.verifiedAt) : 'Wymaga sprawdzenia źródła'}
        </small>
      </div>
      <div className="row">
        {editing ? (
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() =>
              void act({
                action: 'fact',
                value: { ...f, value, verified: false, verifiedAt: null },
              }).then((r) => {
                if (r) setEditing(false);
              })
            }
          >
            Zapisz
          </Button>
        ) : (
          <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
            Edytuj
          </Button>
        )}
        <Button
          variant={f.verified ? 'ghost' : 'outline'}
          size="sm"
          disabled={busy || editing}
          onClick={() => void act({ action: 'fact', value: { ...f, verified: !f.verified } })}
        >
          <Check size={12} />
          {f.verified ? 'Cofnij' : 'Potwierdzam'}
        </Button>
      </div>
    </div>
  );
}

function CVEditor({
  cv,
  master,
  save,
}: {
  cv: CVContent;
  master: boolean;
  save: (next: CVContent) => void;
}) {
  const { data, busy } = useApp(),
    [value, setValue] = useState<CVContent>(structuredClone(cv));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(value);
      }}
    >
      <div className="form-grid">
        <label>
          Imię i nazwisko
          <input
            value={value.name}
            readOnly={!master}
            onChange={(e) => setValue({ ...value, name: e.target.value })}
          />
        </label>
        <label>
          Dane kontaktowe
          <input
            value={value.contact}
            readOnly={!master}
            onChange={(e) => setValue({ ...value, contact: e.target.value })}
          />
        </label>
        <label className="field-full">
          Podsumowanie (wymaga potwierdzonego źródła)
          <textarea
            value={value.summary}
            onChange={(e) => setValue({ ...value, summary: e.target.value })}
          />
        </label>
      </div>
      {value.sections.map((section, index) => (
        <div className="section-space" key={index}>
          <div className="row">
            <label style={{ flex: 1 }}>
              Nagłówek sekcji
              <select
                value={section.heading}
                onChange={(e) =>
                  setValue({
                    ...value,
                    sections: value.sections.map((s, i) =>
                      i === index ? { ...s, heading: e.target.value } : s,
                    ),
                  })
                }
              >
                {allowedHeadings.map((h) => (
                  <option key={h}>{h}</option>
                ))}
              </select>
            </label>
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                setValue({ ...value, sections: value.sections.filter((_, i) => i !== index) })
              }
            >
              Usuń sekcję
            </Button>
          </div>
          {section.bullets.map((bullet, b) => (
            <div className="row" style={{ marginTop: 12 }} key={b}>
              <label style={{ flex: 1 }}>
                Informacja z profilu
                <select
                  value={bullet.factIds.length === 1 ? bullet.factIds[0] : ''}
                  onChange={(e) => {
                    const f = data.facts.find((f) => f.fact.id === e.target.value)?.fact;
                    if (!f) return;
                    setValue({
                      ...value,
                      sections: value.sections.map((s, i) =>
                        i === index
                          ? {
                              ...s,
                              bullets: s.bullets.map((x, n) =>
                                n === b ? { text: f.value, factIds: [f.id] } : x,
                              ),
                            }
                          : s,
                      ),
                    });
                  }}
                >
                  <option value="">{bullet.text}</option>
                  {data.facts.map(({ fact: f }) => (
                    <option key={f.id} value={f.id}>
                      {f.verified ? '✓' : '?'} {f.value}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                variant="ghost"
                type="button"
                onClick={() =>
                  setValue({
                    ...value,
                    sections: value.sections.map((s, i) =>
                      i === index ? { ...s, bullets: s.bullets.filter((_, n) => n !== b) } : s,
                    ),
                  })
                }
              >
                Usuń
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            style={{ marginTop: 12 }}
            onClick={() => {
              const f = data.facts[0]?.fact;
              if (f)
                setValue({
                  ...value,
                  sections: value.sections.map((s, i) =>
                    i === index
                      ? { ...s, bullets: [...s.bullets, { text: f.value, factIds: [f.id] }] }
                      : s,
                  ),
                });
            }}
          >
            Dodaj potwierdzony fakt
          </Button>
        </div>
      ))}
      <Button
        variant="outline"
        type="button"
        style={{ marginTop: 17 }}
        onClick={() =>
          setValue({
            ...value,
            sections: [...value.sections, { heading: 'Umiejętności', bullets: [] }],
          })
        }
      >
        Dodaj sekcję
      </Button>
      <p className="help-text">
        Treść faktów poprawiasz w profilu poniżej, następnie wskazujesz je w dokumencie. Zapis
        tworzy nową wersję do zatwierdzenia.
      </p>
      <div className="form-actions">
        <Button disabled={busy}>Zapisz nową wersję</Button>
      </div>
    </form>
  );
}
