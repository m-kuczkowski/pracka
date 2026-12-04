import { test, expect } from '@playwright/test';
import { readFile, mkdir } from 'node:fs/promises';
test('anonymous, CSRF, cron and invalid downloads are denied', async ({ page, request }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/login/);
  expect((await request.get('/api/data')).status()).toBe(401);
  expect((await request.get('/api/cron')).status()).toBe(401);
  expect(
    (
      await request.post('/api/auth', {
        data: { action: 'demo' },
        headers: { Origin: 'https://attacker.invalid' },
      })
    ).status(),
  ).toBe(403);
  expect(
    (await request.get('/api/download/00000000-0000-4000-8000-000000000001?format=pdf')).status(),
  ).toBe(401);
});
test('complete DEMO story: login, jobs, draft approval, exports, tracking, search and report', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/login');
  await page.getByRole('button', { name: 'Otwórz lokalne DEMO' }).click();
  await expect(page.getByRole('heading', { name: 'Dobry dzień na nowy krok' })).toBeVisible();
  await expect(page.getByText('Wszystkie oferty, CV i dane kandydata są fikcyjne.')).toBeVisible();
  await page.getByRole('link', { name: 'Oferty pracy', exact: true }).click();
  await page.getByRole('textbox', { name: 'Szukaj ofert' }).fill('Verpackung');
  await expect(
    page.getByRole('link', { name: 'Mitarbeiterin Verpackung', exact: true }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Mitarbeiterin Verpackung', exact: true }).click();
  await page.getByRole('button', { name: 'Wygeneruj szkic CV' }).click();
  await expect(page).toHaveURL(/\/cvs\//);
  await expect(page.getByRole('heading', { name: /AlpenPack/ })).toBeVisible();
  const cvId = page.url().split('/').pop();
  const forbidden = await page.request.get(`/api/download/${cvId}?format=pdf`);
  if (forbidden.status() !== 403) {
    const state = await (await page.request.get('/api/data')).json();
    if (state.cvs.find((c: { id: string; status: string }) => c.id === cvId)?.status !== 'APPROVED')
      expect(forbidden.status()).toBe(403);
  }
  const beforeApprove = await (await page.request.get('/api/data')).json();
  const approve = page.getByRole('button', { name: 'Zatwierdź CV' });
  if (
    beforeApprove.cvs.find((c: { id: string; status: string }) => c.id === cvId)?.status !==
    'APPROVED'
  )
    await approve.click();
  await expect(page.getByRole('link', { name: 'Pobierz PDF', exact: true })).toBeVisible();
  const pdf = await page.request.get(`/api/download/${cvId}?format=pdf`);
  expect(pdf.status()).toBe(200);
  expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');
  const docx = await page.request.get(`/api/download/${cvId}?format=docx`);
  expect(docx.status()).toBe(200);
  expect((await docx.body()).subarray(0, 2).toString()).toBe('PK');
  await page.getByRole('link', { name: 'Moje aplikacje', exact: true }).click();
  const appRow = page.getByRole('row').filter({ hasText: 'Mitarbeiterin Verpackung' });
  await appRow.getByRole('button', { name: 'Edytuj' }).click();
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('APPLIED');
  await page.getByLabel('Prywatne notatki').fill('DEMO: aplikacja wysłana ręcznie');
  await page.getByRole('button', { name: 'Zapisz aplikację' }).click();
  await expect(appRow.getByText('Wysłana', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Raporty', exact: true }).click();
  await page.getByRole('button', { name: 'Ostatnie 7 dni' }).click();
  await expect
    .poll(
      async () => {
        const data = await (await page.request.get('/api/data')).json();
        const run = data.runs.find(
          (r: { kind: string; key: string }) => r.kind === 'BACKFILL' && r.key !== 'demo-initial',
        );
        return run?.status;
      },
      { timeout: 40000 },
    )
    .toMatch(/COMPLETE|PARTIAL/);
  await page
    .getByRole('button', { name: /Raport ·/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: /Pełny raport/ })).toBeVisible();
  await page.goto('/');
  await mkdir('docs/screenshots', { recursive: true });
  await page.screenshot({ path: 'docs/screenshots/dashboard-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'docs/screenshots/dashboard-mobile.png', fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  expect(errors).toEqual([]);
});
test('upload, verify exact facts and preserve original', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Otwórz lokalne DEMO' }).click();
  await expect(page).toHaveURL('http://127.0.0.1:3000/');
  await page.goto('/cvs');
  await page.locator('input[type=file]').setInputFiles({
    name: 'fictional-demo.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: await readFile('tests/fixtures/demo-cv.docx'),
  });
  await page.getByRole('button', { name: 'Dodaj CV', exact: true }).click();
  await expect(page).toHaveURL(/\/cvs\//);
  const id = page.url().split('/').pop();
  const data = await (await page.request.get('/api/data')).json();
  const cv = data.cvs.find((c: { id: string }) => c.id === id);
  expect(cv.status).toBe('UNVERIFIED');
  expect(cv.originalPath).toContain('/original.docx');
  const buttons = page.getByRole('button', { name: 'Potwierdzam', exact: true });
  await expect(buttons.first()).toBeVisible();
  while (await buttons.count()) {
    const count = await buttons.count();
    await buttons.first().click();
    await expect.poll(() => buttons.count()).toBeLessThan(count);
  }
  await page.getByRole('button', { name: 'Zatwierdź CV', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Pobierz DOCX', exact: true })).toBeVisible();
  const original = await page.request.get(`/api/download/${id}?format=original`);
  expect((await original.body()).equals(await readFile('tests/fixtures/demo-cv.docx'))).toBe(true);
  await page.getByRole('button', { name: 'Edytuj nową wersję' }).click();
  await page.getByLabel('Imię i nazwisko', { exact: true }).fill('Anna Fikcyjna DEMO');
  await page.getByRole('button', { name: 'Zapisz nową wersję' }).click();
  await expect.poll(() => page.url()).not.toContain(id!);
  const next = await (await page.request.get('/api/data')).json();
  expect(next.cvs.find((c: { id: string }) => c.id === id).content.name).toBe(cv.content.name);
});
test('all workspace screens render in mobile dark mode without overflow', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/login');
  await page.getByRole('button', { name: 'Otwórz lokalne DEMO' }).click();
  await expect(page).toHaveURL('http://127.0.0.1:3000/');
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of [
    '/jobs',
    '/cvs',
    '/applications',
    '/reports',
    '/sources',
    '/costs',
    '/settings',
  ]) {
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
    await page.getByRole('button', { name: 'Zmień motyw' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      path,
    ).toBe(true);
  }
  expect(errors).toEqual([]);
});
