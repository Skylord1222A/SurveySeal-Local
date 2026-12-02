import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { CoordinateSystemCode, PdfExtractionResult, SurveyBeacon } from '../types/survey';

if (typeof pdfWorkerUrl === 'string' && pdfWorkerUrl.length > 0) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

/**
 * Reliable byte-to-hex conversion that does not assume Uint8Array.prototype.toHex() exists.
 */
export function bytesToHex(bytes: Uint8Array): string {
  const hexParts: string[] = new Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    hexParts[i] = bytes[i].toString(16).padStart(2, '0');
  }
  return hexParts.join('');
}

/**
 * Computes a real SHA-256 digest directly from the original uploaded file bytes
 * using the browser Web Crypto API. Never invents a placeholder hash if unavailable.
 */
export async function computeFileSha256(arrayBuffer: ArrayBuffer): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error(
      'Web Crypto API (crypto.subtle) is unavailable in this browser context. A real SHA-256 hash cannot be computed.'
    );
  }
  const digest = await globalThis.crypto.subtle.digest('SHA-256', arrayBuffer);
  return bytesToHex(new Uint8Array(digest));
}

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB (${bytes.toLocaleString()} bytes)`;
  }
  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(1)} KB (${bytes.toLocaleString()} bytes)`;
  }
  return `${bytes.toLocaleString()} bytes`;
}

interface TextItemLike {
  str: string;
  transform: number[];
}

function reconstructLinesFromItems(items: TextItemLike[]): string[] {
  const rows: { y: number; entries: { x: number; text: string }[] }[] = [];

  for (const item of items) {
    const text = item.str;
    if (!text || !text.trim()) continue;
    const x = item.transform?.[4] ?? 0;
    const y = item.transform?.[5] ?? 0;

    let row = rows.find((r) => Math.abs(r.y - y) < 3.5);
    if (!row) {
      row = { y, entries: [] };
      rows.push(row);
    }
    row.entries.push({ x, text: text.trim() });
  }

  rows.sort((a, b) => b.y - a.y);

  return rows.map((row) =>
    row.entries
      .sort((a, b) => a.x - b.x)
      .map((e) => e.text)
      .join('  ')
      .trim()
  );
}

function matchLabeledValue(lines: string[], patterns: RegExp[]): string | undefined {
  for (const line of lines) {
    for (const pattern of patterns) {
      const match = line.match(pattern);
      if (match?.[1]) {
        const cleaned = match[1].trim().replace(/\s{2,}/g, ' ');
        if (cleaned.length > 0) return cleaned;
      }
    }
  }
  return undefined;
}

function detectCrs(text: string): CoordinateSystemCode | undefined {
  if (/EPSG\s*[:\-]?\s*27700/i.test(text) || /British National Grid|OSGB\s*36/i.test(text)) {
    return 'EPSG:27700';
  }
  if (/EPSG\s*[:\-]?\s*4326/i.test(text) || /WGS\s*84\s*(Geographic|Lat)/i.test(text)) {
    return 'EPSG:4326';
  }
  if (/EPSG\s*[:\-]?\s*25830/i.test(text) || /ETRS\s*89.*30N/i.test(text)) {
    return 'EPSG:25830';
  }
  if (/EPSG\s*[:\-]?\s*32630/i.test(text) || /WGS\s*84.*UTM.*30N/i.test(text)) {
    return 'EPSG:32630';
  }
  return undefined;
}

function parseBeaconsFromLines(lines: string[]): SurveyBeacon[] {
  const beacons: SurveyBeacon[] = [];

  for (const line of lines) {
    if (/easting|northing|longitude|latitude|coordinate/i.test(line) && !/\d+\.\d+/.test(line)) {
      continue;
    }

    const normalized = line.replace(/[|;]/g, ' ').replace(/,\s*/g, ' ').trim();
    const rowMatch = normalized.match(
      /^([A-Za-z]{1,5}[-_ ]?\d{1,4}[A-Za-z]?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)(?:\s+(-?\d+(?:\.\d+)?))?(?:\s+([A-Za-z][A-Za-z0-9 /-]{1,30}))?$/
    );

    if (rowMatch) {
      const id = rowMatch[1].replace(/\s+/g, '').toUpperCase();
      const x = Number(rowMatch[2]);
      const y = Number(rowMatch[3]);
      const thirdNum = rowMatch[4] !== undefined ? Number(rowMatch[4]) : undefined;
      const monument = rowMatch[5]?.trim();

      if (Number.isFinite(x) && Number.isFinite(y)) {
        beacons.push({
          id,
          x,
          y,
          elevation: Number.isFinite(thirdNum) ? thirdNum : undefined,
          monumentType: monument || undefined,
        });
      }
    }
  }

  return beacons;
}

export async function extractSurveyDataFromPdf(
  pdfBytes: Uint8Array
): Promise<PdfExtractionResult> {
  if (!(pdfBytes instanceof Uint8Array) || pdfBytes.byteLength === 0) {
    throw new Error('Uploaded PDF file is empty or unreadable.');
  }

  // Pass a fresh Uint8Array copy so PDF.js worker transfer never detaches the caller's bytes
  const workerData = new Uint8Array(pdfBytes);

  let pdfDoc: pdfjsLib.PDFDocumentProxy;
  try {
    const loadingTask = pdfjsLib.getDocument({ data: workerData });
    pdfDoc = await loadingTask.promise;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Unable to open PDF document (${message}).`);
  }

  let metaInfo: Record<string, string | undefined> = {};
  try {
    const metadata = await pdfDoc.getMetadata();
    const info = metadata?.info as Record<string, unknown> | undefined;
    if (info) {
      metaInfo = {
        title: typeof info.Title === 'string' ? info.Title.trim() : undefined,
        author: typeof info.Author === 'string' ? info.Author.trim() : undefined,
        subject: typeof info.Subject === 'string' ? info.Subject.trim() : undefined,
        creator: typeof info.Creator === 'string' ? info.Creator.trim() : undefined,
        creationDate:
          typeof info.CreationDate === 'string' ? info.CreationDate.trim() : undefined,
      };
    }
  } catch {
    // Metadata dictionary is optional in PDF files
  }

  const allLines: string[] = [];
  let emptyPageCount = 0;
  const warnings: string[] = [];

  for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
    try {
      const page = await pdfDoc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const textItems: TextItemLike[] = [];
      for (const item of textContent.items) {
        if (
          'str' in item &&
          'transform' in item &&
          typeof item.str === 'string' &&
          Array.isArray(item.transform)
        ) {
          textItems.push({ str: item.str, transform: item.transform });
        }
      }
      const pageLines = reconstructLinesFromItems(textItems);
      if (pageLines.length === 0) {
        emptyPageCount += 1;
      } else {
        allLines.push(...pageLines);
      }
    } catch (pageErr) {
      const msg = pageErr instanceof Error ? pageErr.message : String(pageErr);
      warnings.push(`Page ${pageNum} could not be parsed cleanly: ${msg}`);
    }
  }

  try {
    await pdfDoc.destroy();
  } catch {
    // Ignore cleanup errors
  }

  const rawText = allLines.join('\n');

  if (!rawText.trim()) {
    warnings.push(
      'No embedded text stream was detected in this PDF (it may be a scanned raster plan or blank document). Review and enter survey fields manually.'
    );
  } else if (emptyPageCount > 0) {
    warnings.push(
      `${emptyPageCount} page(s) contained no extractable text (possibly scanned drawings or diagrams).`
    );
  }

  let surveyReference = matchLabeledValue(allLines, [
    /^(?:Survey\s*Ref(?:erence)?|Dossier\s*Ref(?:erence)?|Reference(?:\s*No\.?)?)\s*[:\-]\s*(.+)$/i,
  ]);
  if (!surveyReference) {
    const codeMatch = rawText.match(/\b([A-Z]{2,5}-\d{4}-\d{3,5})\b/);
    if (codeMatch) surveyReference = codeMatch[1];
  }

  const projectName =
    matchLabeledValue(allLines, [
      /^(?:Project\s*Name|Survey\s*Title|Project\s*Title|Project)\s*[:\-]\s*(.+)$/i,
    ]) || (metaInfo.title && metaInfo.title.length > 3 ? metaInfo.title : undefined);

  const locationLabel = matchLabeledValue(allLines, [
    /^(?:Location\s*Label|Site\s*Location|Location|Site\s*Address|Municipality)\s*[:\-]\s*(.+)$/i,
  ]);

  const revision = matchLabeledValue(allLines, [
    /^(?:Revision|Rev(?:\.|ision)?)\s*[:\-]\s*(Rev\s*[A-Za-z0-9]+|[A-Za-z0-9.]+)$/i,
  ]);

  const crs = detectCrs(rawText);

  const licensedSurveyor =
    matchLabeledValue(allLines, [
      /^(?:Licensed\s*Surveyor|Surveyor(?:\s*Name)?|Prepared\s*By|Lead\s*Surveyor)\s*[:\-]\s*(.+)$/i,
    ]) || (metaInfo.author && metaInfo.author.length > 2 ? metaInfo.author : undefined);

  const surveyorLicenceNo =
    matchLabeledValue(allLines, [
      /^(?:Licence\s*(?:No\.?|Number)|License\s*(?:No\.?|Number)|RICS\s*No\.?|Registration)\s*[:\-]\s*(.+)$/i,
    ]) || rawText.match(/\b(RICS-\d{5,9})\b/i)?.[1];

  const parcelIdentifier = matchLabeledValue(allLines, [
    /^(?:Parcel\s*ID(?:entifier)?|Title\s*Number|Plot\s*ID)\s*[:\-]\s*(.+)$/i,
  ]);

  const landownerConfidentialName = matchLabeledValue(allLines, [
    /^(?:Landowner|Client\s*Entity|Registered\s*Owner)\s*[:\-]\s*(.+)$/i,
  ]);

  const beacons = parseBeaconsFromLines(allLines);
  if (rawText.trim() && beacons.length === 0) {
    warnings.push(
      'No structured beacon coordinate table could be parsed from the PDF text. Geometry checks will be marked NOT AVAILABLE until coordinates are supplied.'
    );
  }

  const extractedFields = {
    surveyReference,
    projectName,
    locationLabel,
    revision,
    crs,
    licensedSurveyor,
    surveyorLicenceNo,
    parcelIdentifier,
    landownerConfidentialName,
  };

  const fieldChecks: [string, unknown][] = [
    ['Survey Reference', surveyReference],
    ['Project Name', projectName],
    ['Location Label', locationLabel],
    ['Revision', revision],
    ['CRS', crs],
    ['Licensed Surveyor', licensedSurveyor],
    ['Parcel Identifier', parcelIdentifier],
    ['Beacon Coordinates', beacons.length > 0 ? beacons : undefined],
  ];

  const detectedFieldNames = fieldChecks.filter(([, val]) => Boolean(val)).map(([name]) => name);
  const missingFieldNames = fieldChecks.filter(([, val]) => !val).map(([name]) => name);

  return {
    pageCount: pdfDoc.numPages,
    emptyPageCount,
    rawText,
    pdfMetadata: metaInfo,
    extractedFields,
    beacons,
    detectedFieldNames,
    missingFieldNames,
    warnings,
  };
}

/**
 * Builds a valid minimal PDF binary in-memory so users can test real PDF upload,
 * extraction, and SHA-256 preservation even without preparing an external file.
 */
export function buildSyntheticSamplePdfBytes(variant: 'complete' | 'partial'): Uint8Array {
  const lines =
    variant === 'complete'
      ? [
          'SURVEYSEAL CADASTRAL DOSSIER RECORD',
          'Survey Reference: CAD-2026-0162',
          'Project Name: Dorchester Abbey Meadow Parcel',
          'Location Label: Dorchester-on-Thames, Oxfordshire',
          'Revision: Rev A',
          'CRS: EPSG:27700 (British National Grid)',
          'Licensed Surveyor: Eleanor Vance, FRICS',
          'Licence No: RICS-0844192',
          'Parcel Identifier: OX-44108-M',
          'Landowner: Thames Meadow Preservation Trust',
          'Boundary Beacon Coordinate Schedule (metres):',
          'BN-01  457810.25  194210.40  51.4  Brass Pin',
          'BN-02  457965.80  194235.15  52.1  Concrete Post',
          'BN-03  457982.40  194092.60  50.8  Concrete Post',
          'BN-04  457824.10  194078.25  50.5  Iron Rod',
          'BN-01  457810.25  194210.40  51.4  Brass Pin',
        ]
      : [
          'PRELIMINARY CADASTRAL FIELD SUMMARY',
          'Survey Reference: CAD-2026-0163',
          'Project Name: Cotswold Quarry Access Strip',
          'Location Label: Burford, Oxfordshire',
          'Licensed Surveyor: Oliver Bennett, MRICS',
          'Note: Coordinate traverse schedule pending office adjustment.',
        ];

  const escaped = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const textOps = lines
    .map((line, i) => `1 0 0 1 48 ${740 - i * 18} Tm (${escaped(line)}) Tj`)
    .join('\n');

  const streamContent = `BT\n/F1 10 Tf\n${textOps}\nET`;

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `6 0 obj\n<< /Title (${escaped(variant === 'complete' ? 'Dorchester Abbey Meadow Parcel' : 'Cotswold Quarry Access Strip')}) /Author (${escaped(variant === 'complete' ? 'Eleanor Vance, FRICS' : 'Oliver Bennett, MRICS')}) /Creator (SurveySeal Sample PDF Builder) >>\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new TextEncoder().encode(pdf);
}
