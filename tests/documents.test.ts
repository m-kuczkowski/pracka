import { describe, it, expect } from 'vitest';
import {
  exportDocx,
  exportPDF,
  extractText,
  validateUpload,
  MAX_UPLOAD,
} from '../src/lib/cv/documents';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
const content = {
  name: 'Anna Przykładowa · DEMO',
  contact: 'anna@example.invalid',
  summary: 'Fikcyjny dokument testowy',
  sections: [
    {
      heading: 'Doświadczenie',
      bullets: [{ text: 'Łączenie dokumentów i porządkowanie danych', factIds: ['f'] }],
    },
  ],
};
describe('dokumenty', () => {
  it('DOCX export is a valid archive and imports selectable text unchanged', async () => {
    const bytes = await exportDocx(content);
    expect(await validateUpload(bytes, 'demo.docx')).toBe('docx');
    const text = await extractText(bytes, 'demo.docx');
    expect(text).toContain('Łączenie dokumentów');
    expect(text).toContain('Anna Przykładowa');
  });
  it('PDF has selectable Polish text and is parseable', async () => {
    const bytes = await exportPDF(content);
    expect(await validateUpload(bytes, 'demo.pdf')).toBe('pdf');
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
    expect(await extractText(bytes, 'demo.pdf')).toContain('Łączenie dokumentów');
  });
  it('long PDF paginates', async () => {
    const bytes = await exportPDF({
      ...content,
      sections: [
        {
          heading: 'Doświadczenie',
          bullets: Array.from({ length: 100 }, () => ({
            text: content.sections[0].bullets[0].text.repeat(4),
            factIds: ['f'],
          })),
        },
      ],
    });
    expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThan(1);
  });
  it('rejects wrong extension, signature, large files, active content', async () => {
    await expect(validateUpload(Buffer.from('not pdf'), 'demo.pdf')).rejects.toThrow();
    await expect(validateUpload(Buffer.alloc(MAX_UPLOAD + 1), 'demo.pdf')).rejects.toThrow();
    await expect(validateUpload(Buffer.from('%PDF-1.7 /JavaScript'), 'demo.pdf')).rejects.toThrow();
    const zip = new JSZip();
    zip.file('word/document.xml', '<doc/>');
    zip.file('word/vbaProject.bin', 'payload');
    await expect(
      validateUpload(await zip.generateAsync({ type: 'nodebuffer' }), 'demo.docx'),
    ).rejects.toThrow('Aktywna');
  });
  it('scanned/empty PDF requires manual correction', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage();
    await expect(extractText(Buffer.from(await pdf.save()), 'scan.pdf')).rejects.toThrow('OCR');
  });
});
