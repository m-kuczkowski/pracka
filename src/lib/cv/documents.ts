import 'server-only';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { decode } from 'he';
import JSZip from 'jszip';
import type { CVContent } from '../domain';
export const MAX_UPLOAD = 3 * 1024 * 1024;
export async function validateUpload(bytes: Buffer, name: string) {
  if (!bytes.length || bytes.length > MAX_UPLOAD) throw new Error('Plik musi mieć mniej niż 3 MB');
  const ext = name.toLowerCase().split('.').pop();
  if (ext === 'pdf') {
    if (!bytes.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw new Error('Nieprawidłowy PDF');
    if (/\/JavaScript|\/JS\b|\/Launch|\/EmbeddedFile/.test(bytes.toString('latin1')))
      throw new Error('Aktywna zawartość PDF jest niedozwolona');
    return 'pdf' as const;
  }
  if (ext !== 'docx' || !bytes.subarray(0, 2).equals(Buffer.from('PK')))
    throw new Error('Dozwolone są PDF z tekstem i DOCX');
  const zip = await JSZip.loadAsync(bytes);
  let expanded = 0;
  for (const file of Object.values(zip.files)) {
    if (/vbaProject|embeddings|\.exe|\.bin|\.js$/i.test(file.name))
      throw new Error('Aktywna zawartość DOCX jest niedozwolona');
    const info = file as typeof file & { _data?: { uncompressedSize?: number } };
    expanded += info._data?.uncompressedSize ?? 0;
    if (expanded > 20000000) throw new Error('Archiwum DOCX za duże');
    if (file.name.endsWith('.rels')) {
      const rel = await file.async('string');
      if (/TargetMode\s*=\s*["']External/i.test(rel))
        throw new Error('DOCX zawiera zewnętrzne odnośniki; usuń je przed importem');
    }
  }
  if (!zip.file('word/document.xml')) throw new Error('Brak treści Word');
  return 'docx' as const;
}
export async function extractText(bytes: Buffer, name: string) {
  const kind = await validateUpload(bytes, name);
  if (kind === 'docx') {
    const zip = await JSZip.loadAsync(bytes);
    const xml = await zip.file('word/document.xml')!.async('string');
    return xml
      .split(/<\/w:p>/)
      .map((p) =>
        [...p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => decode(m[1])).join(''),
      )
      .filter(Boolean)
      .join('\n')
      .slice(0, 60000);
  }
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const loading = pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: true });
  const pdf = await loading.promise;
  try {
    if (pdf.numPages > 30) throw new Error('Maksymalnie 30 stron');
    let text = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      text += content.items.map((item) => ('str' in item ? item.str : '')).join(' ') + '\n';
    }
    if (text.trim().length < 40)
      throw new Error(
        'PDF nie zawiera tekstu. OCR niedostępny; użyj DOCX lub uzupełnij CV ręcznie.',
      );
    return text.slice(0, 60000);
  } finally {
    await loading.destroy();
  }
}
export async function exportDocx(content: CVContent) {
  const children = [
    new Paragraph({ text: content.name, heading: HeadingLevel.TITLE }),
    new Paragraph(content.contact),
    new Paragraph(content.summary),
    ...content.sections.flatMap((s) => [
      new Paragraph({ text: s.heading, heading: HeadingLevel.HEADING_1 }),
      ...s.bullets.map(
        (b) => new Paragraph({ children: [new TextRun(b.text)], bullet: { level: 0 } }),
      ),
    ]),
  ];
  return Packer.toBuffer(
    new Document({
      sections: [{ children }],
      creator: 'JobPilot',
      title: 'CV',
      description: 'Wygenerowane na podstawie potwierdzonych faktów',
    }),
  );
}
export async function exportPDF(content: CVContent) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const bytes = await fs.readFile(path.join(process.cwd(), 'public/fonts/DejaVuSans.ttf'));
  const font = await pdf.embedFont(bytes, { subset: true });
  let page = pdf.addPage([595.28, 841.89]),
    y = 790;
  function line(text: string, size = 10) {
    const words = text.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? current + ' ' + word : word;
      if (font.widthOfTextAtSize(candidate, size) > 490 && current) {
        draw(current, size);
        current = word;
      } else current = candidate;
    }
    if (current) draw(current, size);
    y -= 6;
  }
  function draw(text: string, size: number) {
    if (y < 60) {
      page = pdf.addPage([595.28, 841.89]);
      y = 790;
    }
    page.drawText(text, { x: 52, y, size, font, color: rgb(0.12, 0.16, 0.2) });
    y -= size * 1.6;
  }
  line(content.name, 22);
  line(content.contact);
  line(content.summary);
  for (const s of content.sections) {
    y -= 12;
    line(s.heading, 14);
    for (const b of s.bullets) line('• ' + b.text);
  }
  return Buffer.from(await pdf.save());
}
