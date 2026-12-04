'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, ShieldCheck, Compass, LockKeyhole } from 'lucide-react';
import { Button } from './ui/button';
export function Login({ demo, recovery }: { demo: boolean; recovery: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [recover, setRecover] = useState(false);
  async function send(action: string, email?: string, password?: string) {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          ...(email ? { email } : {}),
          ...(password ? { password } : {}),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (action === 'recover') {
        setError('Jeśli adres należy do konta, otrzymasz link do odzyskania hasła.');
      } else {
        router.push('/');
        router.refresh();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Błąd logowania');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="login-shell">
      <div className="login-art">
        <div className="brand">
          <span className="brand-icon">
            <Compass size={23} />
          </span>
          JobPilot
        </div>
        <h1>
          Dobry kierunek.
          <br />
          Nowe możliwości.
        </h1>
        <p>
          Twoja prywatna przestrzeń na kolejny krok zawodowy w Szwajcarii. Oferty, CV i aplikacje —
          wszystko w jednym miejscu.
        </p>
        <div className="row" style={{ marginTop: 40, fontSize: 12 }}>
          <ShieldCheck size={18} /> Tylko dla zatwierdzonych osób
        </div>
      </div>
      <div className="login-form">
        <div className="login-form-inner">
          <div className="mini-icon" style={{ marginBottom: 23 }}>
            <LockKeyhole size={19} />
          </div>
          <h1>
            {recovery ? 'Ustaw nowe hasło' : recover ? 'Odzyskaj dostęp' : 'Witaj w JobPilot'}
          </h1>
          <p className="muted">
            {demo
              ? 'Przetestuj pełny przepływ na fikcyjnych danych.'
              : 'Zaloguj się do swojej prywatnej przestrzeni.'}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              void send(
                recovery ? 'password' : recover ? 'recover' : 'login',
                data.get('email') as string,
                data.get('password') as string,
              );
            }}
          >
            {!recovery && (
              <label>
                Adres e-mail
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="twoj@email.ch"
                />
              </label>
            )}
            {!recover && (
              <label>
                {recovery ? 'Nowe hasło (min. 12 znaków)' : 'Hasło'}
                <input
                  name="password"
                  type="password"
                  minLength={recovery ? 12 : 8}
                  autoComplete={recovery ? 'new-password' : 'current-password'}
                  required
                />
              </label>
            )}
            <Button disabled={busy}>
              {recover ? 'Wyślij link' : recovery ? 'Zapisz hasło' : 'Zaloguj się'}
              <ArrowRight size={14} />
            </Button>
            {!recovery && (
              <Button type="button" variant="ghost" onClick={() => setRecover(!recover)}>
                {recover ? 'Powrót do logowania' : 'Nie pamiętasz hasła?'}
              </Button>
            )}
            {demo && !recovery && (
              <>
                <div className="separator" />
                <Button
                  variant="outline"
                  type="button"
                  disabled={busy}
                  onClick={() => void send('demo')}
                >
                  Otwórz lokalne DEMO
                  <ArrowRight size={14} />
                </Button>
                <small>
                  Wszystkie oferty i dane kandydatki są fikcyjne. DEMO działa tylko na localhost.
                </small>
              </>
            )}
            {error && (
              <p role="status" className="error-message">
                {error}
              </p>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
