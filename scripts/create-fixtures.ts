import { writeFile } from 'node:fs/promises';
import { exportDocx, exportPDF } from '../src/lib/cv/documents';
const content = {
  name: 'Anna Fikcyjna DEMO',
  contact: 'anna@example.invalid',
  summary: 'Dokument wyłącznie testowy',
  sections: [
    {
      heading: 'Doświadczenie',
      bullets: [
        { text: 'DEMO: organizacja dokumentów w fikcyjnym Studio Papier', factIds: ['demo'] },
      ],
    },
  ],
};
await writeFile('tests/fixtures/demo-cv.docx', await exportDocx(content));
await writeFile('tests/fixtures/demo-cv.pdf', await exportPDF(content));
console.log('Fikcyjne dokumenty testowe wygenerowane.');
