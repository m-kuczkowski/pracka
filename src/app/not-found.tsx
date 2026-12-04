import Link from 'next/link';
export default function NotFound() {
  return (
    <main className="empty">
      <h1>Nie znaleziono strony</h1>
      <Link href="/">Wróć do dashboardu</Link>
    </main>
  );
}
