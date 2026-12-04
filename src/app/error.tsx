'use client';
import { Button } from '@/components/ui/button';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="empty">
      <h1>Nie udało się wczytać danych</h1>
      <p className="subtitle">Sprawdź konfigurację i dostęp do prywatnej przestrzeni.</p>
      <Button onClick={reset}>Spróbuj ponownie</Button>
    </main>
  );
}
