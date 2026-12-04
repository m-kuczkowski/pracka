import type { CVContent, Fact } from '../domain';
export const allowedHeadings = [
  'Doświadczenie',
  'Wykształcenie',
  'Umiejętności',
  'Języki',
  'Certyfikaty',
  'Dostępność',
  'Experience',
  'Education',
  'Skills',
  'Languages',
  'Zertifikate',
  'Berufserfahrung',
  'Ausbildung',
  'Kenntnisse',
  'Sprachen',
];
export function validateCV(content: CVContent, facts: Fact[], master?: CVContent): string[] {
  const warnings: string[] = [];
  if (master && (content.name !== master.name || content.contact !== master.contact))
    warnings.push('Dane osobowe muszą pozostać zgodne z zatwierdzonym master CV');
  const verified = new Map(facts.filter((f) => f.verified).map((f) => [f.id, f]));
  for (const section of content.sections) {
    if (!allowedHeadings.includes(section.heading)) warnings.push('Nieobsługiwany nagłówek');
    for (const bullet of section.bullets) {
      if (!bullet.factIds.length || bullet.factIds.some((id) => !verified.has(id)))
        warnings.push('Niepotwierdzony fakt: ' + bullet.text.slice(0, 80));
      const text = bullet.factIds.map((id) => verified.get(id)?.value ?? '').join(' · ');
      if (bullet.text !== text)
        warnings.push(
          'Treść faktu musi odpowiadać dokładnie zweryfikowanemu źródłu: ' +
            bullet.text.slice(0, 80),
        );
    }
  }
  if (
    content.summary &&
    content.summary !== master?.summary &&
    !facts.some((f) => f.verified && f.value === content.summary)
  )
    warnings.push('Podsumowanie nie ma potwierdzonego źródła');
  if (/[\u200B-\u200F\uFEFF]/.test(JSON.stringify(content)))
    warnings.push('Niewidoczny tekst jest zabroniony');
  return [...new Set(warnings)];
}
