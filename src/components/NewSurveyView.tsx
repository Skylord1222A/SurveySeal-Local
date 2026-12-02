import { ChangeEvent, FormEvent, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  FileCheck2,
  FileText,
  FileUp,
  Play,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { SAMPLE_UPLOAD_TEMPLATES } from '../data/sampleDossiers';
import {
  AuthorisedRecipient,
  CoordinateSystemCode,
  DossierFileFormat,
  ParsedSurveyUpload,
  PdfExtractionResult,
  RecipientRole,
  SourceDocumentRecord,
  SurveyBeacon,
  SurveyDossier,
} from '../types/survey';
import {
  buildSyntheticSamplePdfBytes,
  computeFileSha256,
  extractSurveyDataFromPdf,
  formatFileSize,
} from '../utils/pdfParser';
import { CRS_METADATA, runDeterministicValidation } from '../utils/validation';

interface NewSurveyViewProps {
  onCreateDossier: (dossier: SurveyDossier) => void;
  onCancel: () => void;
}

const DEFAULT_JSON_BEACONS: SurveyBeacon[] = [
  { id: 'BK-01', x: 441210.5, y: 128410.2, monumentType: 'Brass Pin' },
  { id: 'BK-02', x: 441345.8, y: 128430.6, monumentType: 'Brass Pin' },
  { id: 'BK-03', x: 441362.4, y: 128295.1, monumentType: 'Concrete Post' },
  { id: 'BK-04', x: 441224.9, y: 128280.4, monumentType: 'Iron Rod' },
  { id: 'BK-01', x: 441210.5, y: 128410.2, monumentType: 'Brass Pin' },
];

export function NewSurveyView({ onCreateDossier, onCancel }: NewSurveyViewProps) {
  const [fileName, setFileName] = useState('');
  const [fileFormat, setFileFormat] = useState<DossierFileFormat>('JSON');
  const [fileSizeBytes, setFileSizeBytes] = useState(0);
  const [fileSizeLabel, setFileSizeLabel] = useState('');
  const [fileSha256, setFileSha256] = useState<string | null>(null);
  const [fileBlobUrl, setFileBlobUrl] = useState<string | undefined>(undefined);
  const [isExtractingPdf, setIsExtractingPdf] = useState(false);
  const [pdfExtraction, setPdfExtraction] = useState<PdfExtractionResult | null>(null);
  const [showRawPdfText, setShowRawPdfText] = useState(false);

  const [parseNotice, setParseNotice] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  const [surveyReference, setSurveyReference] = useState('CAD-2026-0150');
  const [projectName, setProjectName] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [publicMunicipality, setPublicMunicipality] = useState('');
  const [revision, setRevision] = useState('Rev A');
  const [crs, setCrs] = useState<CoordinateSystemCode>('EPSG:27700');
  const [licensedSurveyor, setLicensedSurveyor] = useState('');
  const [surveyorLicenceNo, setSurveyorLicenceNo] = useState('');
  const [parcelIdentifier, setParcelIdentifier] = useState('');
  const [landownerConfidentialName, setLandownerConfidentialName] = useState('');
  const [beacons, setBeacons] = useState<SurveyBeacon[]>([]);
  const [notes, setNotes] = useState('');
  // Never automatically confirm surveyor review; requires explicit confirmation action
  const [surveyorReviewConfirmed, setSurveyorReviewConfirmed] = useState(false);

  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkText, setBulkText] = useState('');

  const [recipients, setRecipients] = useState<AuthorisedRecipient[]>([
    {
      role: 'Client',
      enabled: true,
      organisation: 'Wessex Rural Holdings Ltd.',
      contactName: 'Claire Thornton',
      accessScope: 'Encrypted parcel boundary & final signed dossier',
    },
    {
      role: 'Surveyor',
      enabled: true,
      organisation: 'Vance & Partners Geomatics',
      contactName: 'Eleanor Vance, FRICS',
      accessScope: 'Full survey coordinates, revision edits & attestation prep',
    },
    {
      role: 'Auditor',
      enabled: true,
      organisation: 'HM Cadastral Standards Inspectorate',
      contactName: 'Regulatory Audit Desk',
      accessScope: 'Deterministic audit trail & confidential coordinate inspection',
    },
  ]);

  const crsInfo = CRS_METADATA[crs];

  const applyJsonTemplate = (template: ParsedSurveyUpload, sourceLabel: string) => {
    setPdfExtraction(null);
    setShowRawPdfText(false);
    setFileSha256(null);
    setFileBlobUrl(undefined);
    setSurveyReference(template.surveyReference ?? '');
    setProjectName(template.projectName ?? '');
    setLocationLabel(template.locationLabel ?? '');
    setPublicMunicipality(template.publicMunicipality ?? '');
    setRevision(template.revision ?? 'Rev A');
    setCrs(template.crs && template.crs in CRS_METADATA ? template.crs : 'EPSG:27700');
    setLicensedSurveyor(template.licensedSurveyor ?? '');
    setSurveyorLicenceNo(template.surveyorLicenceNo ?? '');
    setParcelIdentifier(template.parcelIdentifier ?? '');
    setLandownerConfidentialName(template.landownerConfidentialName ?? '');
    setBeacons(Array.isArray(template.beacons) ? template.beacons : DEFAULT_JSON_BEACONS);
    setNotes(template.notes ?? '');
    setSurveyorReviewConfirmed(false);
    setFileName(sourceLabel);
    setFileFormat('JSON');
    setFileSizeBytes(0);
    setFileSizeLabel('Synthetic Sample');
    setParseError(null);
    setParseNotice(`Loaded structured JSON sample (${template.beacons?.length ?? 0} coordinate vertices).`);
  };

  const processPdfBuffer = async (
    arrayBuffer: ArrayBuffer,
    name: string,
    byteLength: number
  ) => {
    setIsExtractingPdf(true);
    setParseError(null);
    setParseNotice(null);
    setFileFormat('PDF');
    setFileName(name);
    setFileSizeBytes(byteLength);
    setFileSizeLabel(formatFileSize(byteLength));
    setFileSha256(null);
    setSurveyorReviewConfirmed(false);

    // Preserve original PDF bytes in session memory
    const preservedBlob = new Blob([arrayBuffer], { type: 'application/pdf' });
    const preservedUrl = URL.createObjectURL(preservedBlob);
    setFileBlobUrl(preservedUrl);

    // 1. Compute real SHA-256 hash directly from original PDF ArrayBuffer
    let computedHash: string;
    try {
      computedHash = await computeFileSha256(arrayBuffer);
      setFileSha256(computedHash);
    } catch (hashErr) {
      setIsExtractingPdf(false);
      setPdfExtraction(null);
      setParseError(
        hashErr instanceof Error
          ? hashErr.message
          : 'Failed to compute SHA-256 hash from uploaded PDF bytes.'
      );
      return;
    }

    // 2. Convert ArrayBuffer to Uint8Array and extract text/metadata via PDF.js
    try {
      const pdfBytes = new Uint8Array(arrayBuffer);
      const extraction = await extractSurveyDataFromPdf(pdfBytes);

      setPdfExtraction(extraction);

      // Populate editable review form with extracted values (missing fields stay blank)
      setSurveyReference(extraction.extractedFields.surveyReference ?? '');
      setProjectName(extraction.extractedFields.projectName ?? '');
      setLocationLabel(extraction.extractedFields.locationLabel ?? '');
      setPublicMunicipality('');
      setRevision(extraction.extractedFields.revision ?? 'Rev A');
      if (extraction.extractedFields.crs) {
        setCrs(extraction.extractedFields.crs);
      }
      setLicensedSurveyor(extraction.extractedFields.licensedSurveyor ?? '');
      setSurveyorLicenceNo(extraction.extractedFields.surveyorLicenceNo ?? '');
      setParcelIdentifier(extraction.extractedFields.parcelIdentifier ?? '');
      setLandownerConfidentialName(extraction.extractedFields.landownerConfidentialName ?? '');
      setBeacons(extraction.beacons);

      setParseNotice(
        `Extracted text from ${extraction.pageCount} page(s). Original PDF preserved in current session with real SHA-256 digest.`
      );
    } catch (err) {
      setPdfExtraction(null);
      setParseError(
        err instanceof Error
          ? `PDF extraction failed: ${err.message}. Original PDF hash was recorded; you can still enter survey fields manually.`
          : 'Could not read the uploaded PDF file.'
      );
    } finally {
      setIsExtractingPdf(false);
    }
  };

  const handleLoadSamplePdf = async (variant: 'complete' | 'partial') => {
    const bytes = buildSyntheticSamplePdfBytes(variant);
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const sampleName =
      variant === 'complete'
        ? 'sample_dorchester_meadow_revA.pdf'
        : 'sample_cotswold_partial_field_note.pdf';
    await processPdfBuffer(buffer, sampleName, bytes.byteLength);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so re-uploading the exact same file triggers onChange cleanly
    e.target.value = '';
    if (!file) return;

    setParseError(null);
    setParseNotice(null);

    const lower = file.name.toLowerCase();

    if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
      const arrayBuffer = await file.arrayBuffer();
      await processPdfBuffer(arrayBuffer, file.name, file.size);
      return;
    }

    if (lower.endsWith('.json') || file.type === 'application/json') {
      setPdfExtraction(null);
      setShowRawPdfText(false);
      setFileFormat('JSON');
      setFileName(file.name);
      setFileSizeBytes(file.size);
      setFileSizeLabel(formatFileSize(file.size));
      setSurveyorReviewConfirmed(false);

      try {
        const arrayBuffer = await file.arrayBuffer();
        const sha256 = await computeFileSha256(arrayBuffer);
        const text = new TextDecoder().decode(arrayBuffer);
        const parsed = JSON.parse(text) as ParsedSurveyUpload;
        const blob = new Blob([arrayBuffer], { type: 'application/json' });

        setFileSha256(sha256);
        setFileBlobUrl(URL.createObjectURL(blob));
        setSurveyReference(parsed.surveyReference ?? '');
        setProjectName(parsed.projectName ?? '');
        setLocationLabel(parsed.locationLabel ?? '');
        setPublicMunicipality(parsed.publicMunicipality ?? '');
        setRevision(parsed.revision ?? 'Rev A');
        if (parsed.crs && parsed.crs in CRS_METADATA) setCrs(parsed.crs);
        setLicensedSurveyor(parsed.licensedSurveyor ?? '');
        setSurveyorLicenceNo(parsed.surveyorLicenceNo ?? '');
        setParcelIdentifier(parsed.parcelIdentifier ?? '');
        setLandownerConfidentialName(parsed.landownerConfidentialName ?? '');
        setBeacons(Array.isArray(parsed.beacons) ? parsed.beacons : []);
        setNotes(parsed.notes ?? '');

        setParseNotice(
          `Parsed JSON dossier (${Array.isArray(parsed.beacons) ? parsed.beacons.length : 0} coordinate vertices) and computed SHA-256 digest.`
        );
      } catch (err) {
        setFileSha256(null);
        setParseError(
          err instanceof Error
            ? err.message
            : 'Could not parse JSON file. Ensure the uploaded file contains valid UTF-8 JSON.'
        );
      }
      return;
    }

    setParseError('Unsupported file type. Please upload a .pdf or .json survey dossier.');
  };

  const handleAddBeaconRow = () => {
    const nextNum = beacons.length + 1;
    setBeacons((prev) => [
      ...prev,
      {
        id: `BN-${String(nextNum).padStart(2, '0')}`,
        x: crs === 'EPSG:4326' ? -1.315 : 448000.0,
        y: crs === 'EPSG:4326' ? 51.062 : 130000.0,
        monumentType: 'Brass Pin',
      },
    ]);
  };

  const handleUpdateBeacon = (
    index: number,
    field: 'id' | 'x' | 'y' | 'monumentType',
    rawValue: string
  ) => {
    setBeacons((prev) =>
      prev.map((b, i) => {
        if (i !== index) return b;
        if (field === 'x' || field === 'y') {
          const parsed = rawValue.trim() === '' ? Number.NaN : Number(rawValue);
          return { ...b, [field]: parsed };
        }
        return { ...b, [field]: rawValue };
      })
    );
  };

  const handleRemoveBeacon = (index: number) => {
    setBeacons((prev) => prev.filter((_, i) => i !== index));
  };

  const handleClosePolygonRing = () => {
    if (beacons.length < 3) return;
    const first = beacons[0];
    const last = beacons[beacons.length - 1];
    if (
      Math.abs(first.x - last.x) < 0.001 &&
      Math.abs(first.y - last.y) < 0.001 &&
      first.id === last.id
    ) {
      return;
    }
    setBeacons((prev) => [...prev, { ...first }]);
  };

  const handleParseBulkCoordinates = () => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: SurveyBeacon[] = [];

    lines.forEach((line, idx) => {
      const parts = line.replace(/[|;]/g, ' ').split(/[\s,]+/).filter(Boolean);
      if (parts.length >= 3 && Number.isFinite(Number(parts[1])) && Number.isFinite(Number(parts[2]))) {
        parsed.push({
          id: parts[0],
          x: Number(parts[1]),
          y: Number(parts[2]),
          monumentType: parts.slice(3).join(' ') || undefined,
        });
      } else if (parts.length >= 2 && Number.isFinite(Number(parts[0])) && Number.isFinite(Number(parts[1]))) {
        parsed.push({
          id: `BN-${String(idx + 1).padStart(2, '0')}`,
          x: Number(parts[0]),
          y: Number(parts[1]),
        });
      }
    });

    if (parsed.length > 0) {
      setBeacons(parsed);
      setShowBulkImport(false);
      setBulkText('');
    }
  };

  const toggleRecipient = (role: RecipientRole) => {
    setRecipients((prev) =>
      prev.map((r) => (r.role === role ? { ...r, enabled: !r.enabled } : r))
    );
  };

  const updateRecipientOrg = (role: RecipientRole, organisation: string) => {
    setRecipients((prev) =>
      prev.map((r) => (r.role === role ? { ...r, organisation } : r))
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const finalRef = surveyReference.trim() || `DRAFT-${String(Date.now()).slice(-4)}`;
    const finalRevision = revision.trim() || 'Rev A';
    const finalFileName = fileName || `${finalRef}.${fileFormat.toLowerCase()}`;
    const finalSizeLabel = fileSizeLabel || 'Unattached (Manual Entry)';
    const today = new Date().toISOString().slice(0, 10);
    const nowUtc = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

    const validation = runDeterministicValidation({
      surveyReference: surveyReference.trim(),
      projectName: projectName.trim(),
      locationLabel: locationLabel.trim(),
      revision: finalRevision,
      crs,
      licensedSurveyor: licensedSurveyor.trim(),
      parcelIdentifier: parcelIdentifier.trim(),
      fileFormat,
      beacons,
      surveyorReviewConfirmed,
      surveyorReviewedBy: surveyorReviewConfirmed
        ? licensedSurveyor.trim() || 'Licensed Surveyor'
        : undefined,
    });

    const sourceDocument: SourceDocumentRecord = {
      fileName: finalFileName,
      fileFormat,
      fileSizeBytes,
      fileSizeLabel: finalSizeLabel,
      associatedRevision: finalRevision,
      sha256Hash: fileSha256,
      hashStatus: fileSha256
        ? 'Computed from original file bytes (SHA-256)'
        : 'Not computed (synthetic sample record)',
      storageScopeNote: fileBlobUrl
        ? 'Original uploaded file is preserved in current browser session memory only (persistent vault storage is not implemented in this prototype).'
        : 'No uploaded binary attached in current session.',
      blobUrl: fileBlobUrl,
      extractionSummary: pdfExtraction
        ? `Extracted ${pdfExtraction.detectedFieldNames.length} field group(s) across ${pdfExtraction.pageCount} PDF page(s)`
        : undefined,
      extractedPageCount: pdfExtraction?.pageCount,
    };

    const newDossier: SurveyDossier = {
      id: `dos-${Date.now()}`,
      surveyReference: finalRef,
      projectName: projectName.trim() || 'Untitled Survey (Pending Metadata)',
      locationLabel: locationLabel.trim() || 'Pending Location Entry',
      publicMunicipality:
        publicMunicipality.trim() ||
        (locationLabel.includes(',')
          ? locationLabel.split(',')[1].trim()
          : locationLabel.trim() || 'Pending Jurisdiction'),
      revision: finalRevision,
      surveyDate: today,
      uploadedAt: nowUtc,
      fileName: finalFileName,
      fileFormat,
      fileSizeLabel: finalSizeLabel,
      sourceDocument,
      crs,
      licensedSurveyor: licensedSurveyor.trim(),
      surveyorLicenceNo: surveyorLicenceNo.trim() || 'Pending',
      parcelIdentifier: parcelIdentifier.trim(),
      landownerConfidentialName: landownerConfidentialName.trim() || 'Confidential Party',
      beacons,
      surveyorReviewConfirmed,
      surveyorReviewedAt: surveyorReviewConfirmed ? nowUtc : undefined,
      surveyorReviewedBy: surveyorReviewConfirmed ? licensedSurveyor.trim() || 'Surveyor' : undefined,
      recipients,
      validation,
      qoreSeal: {
        encryptionStatus: 'Not Encrypted (Prototype)',
        integrityStatus:
          validation.overallStatus === 'VERIFIED'
            ? 'Deterministic Schema Checked'
            : 'Awaiting Cryptographic Digest',
        attestationStatus: 'Not Anchored — Smart Contract Disconnected',
        confidentialFieldsSegregated: true,
        publicMetadataFields: [
          'surveyReference',
          'publicMunicipality',
          'revision',
          'validationOutcome',
          'surveyorReviewConfirmed',
          'attestationStatus',
        ],
        protectedPayloadFields: [
          'beacons (XY/Z coordinates)',
          'landownerConfidentialName',
          'parcelIdentifier',
          'rawSurveyFile',
          'surveyorFieldNotes',
        ],
      },
      notes: notes.trim() || undefined,
    };

    onCreateDossier(newDossier);
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
      {/* Step 1: Upload Dossier */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              1. Upload Survey Dossier (PDF or JSON)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload a cadastral PDF to extract text and metadata for review, or load a structured JSON survey record.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleLoadSamplePdf('complete')}
              className="px-3 py-1.5 rounded-md border border-teal-700/30 bg-teal-50/50 hover:bg-teal-50 text-xs font-medium text-teal-800 cursor-pointer whitespace-nowrap"
            >
              Test Sample PDF (Full)
            </button>
            <button
              type="button"
              onClick={() => handleLoadSamplePdf('partial')}
              className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
            >
              Test Sample PDF (Partial)
            </button>
            <button
              type="button"
              onClick={() =>
                applyJsonTemplate(SAMPLE_UPLOAD_TEMPLATES.valid, 'sample_valid_bathampton.json')
              }
              className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
            >
              Valid JSON
            </button>
            <button
              type="button"
              onClick={() =>
                applyJsonTemplate(SAMPLE_UPLOAD_TEMPLATES.flagged, 'sample_flagged_chiltern.json')
              }
              className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
            >
              Flagged JSON
            </button>
          </div>
        </div>

        <label
          htmlFor="dossier-file-upload"
          className="mt-4 flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/70 hover:bg-slate-50 px-6 py-8 text-center cursor-pointer transition-colors"
        >
          <FileUp className="w-6 h-6 text-teal-700" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-slate-900">
            {isExtractingPdf
              ? 'Extracting PDF text, metadata, and SHA-256 hash...'
              : fileName
                ? fileName
                : 'Select a .pdf or .json survey dossier file'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {fileName
              ? `${fileFormat} · ${fileSizeLabel} · Click to upload again or replace`
              : 'Original uploaded PDF bytes are hashed with Web Crypto SHA-256 and preserved in session'}
          </p>
          <input
            id="dossier-file-upload"
            type="file"
            accept=".json,.pdf,application/json,application/pdf"
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>

        {parseNotice && (
          <div className="mt-3 flex items-start gap-2 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
            <FileText className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1 min-w-0">
              <p>{parseNotice}</p>
              {fileSha256 && (
                <p className="font-mono text-[11px] text-slate-600 break-all">
                  Original File SHA-256 ({revision || 'Rev A'}): {fileSha256}
                </p>
              )}
              <p className="text-[11px] text-slate-500">
                File size: {fileSizeLabel} · Session memory only (no persistent server file vault in prototype).
              </p>
            </div>
          </div>
        )}

        {parseError && (
          <div className="mt-3 space-y-1 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            <p>{parseError}</p>
            {fileSha256 && (
              <p className="font-mono text-[11px] text-red-800 break-all">
                Original File SHA-256 ({revision || 'Rev A'}): {fileSha256}
              </p>
            )}
          </div>
        )}

        {/* PDF Extraction Review Summary */}
        {pdfExtraction && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-[#0B1B31]" aria-hidden="true" />
                <h3 className="text-xs font-semibold text-slate-900">
                  PDF Extraction Review ({pdfExtraction.pageCount} page{pdfExtraction.pageCount === 1 ? '' : 's'})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRawPdfText((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
              >
                <span>{showRawPdfText ? 'Hide Extracted PDF Text' : 'View Extracted PDF Text'}</span>
                {showRawPdfText ? (
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded border border-slate-200 bg-white p-3">
                <p className="font-medium text-slate-800">Extracted Fields</p>
                <p className="mt-1 text-slate-600">
                  {pdfExtraction.detectedFieldNames.length > 0
                    ? pdfExtraction.detectedFieldNames.join(' · ')
                    : 'None detected automatically'}
                </p>
              </div>
              <div className="rounded border border-slate-200 bg-white p-3">
                <p className="font-medium text-slate-800">Missing Fields (Manual Entry Recommended)</p>
                <p className="mt-1 text-slate-600">
                  {pdfExtraction.missingFieldNames.length > 0
                    ? pdfExtraction.missingFieldNames.join(' · ')
                    : 'All standard metadata groups detected'}
                </p>
              </div>
            </div>

            {pdfExtraction.warnings.length > 0 && (
              <ul className="space-y-1 text-xs text-amber-800">
                {pdfExtraction.warnings.map((w, i) => (
                  <li key={i}>• {w}</li>
                ))}
              </ul>
            )}

            <p className="text-[11px] text-slate-500">
              Note: Automated PDF extraction is a data-entry aid only and is not equivalent to professional survey verification. Survey review stays PENDING until explicitly confirmed by a licensed surveyor.
            </p>

            {showRawPdfText && (
              <div className="space-y-2 pt-2 border-t border-slate-200">
                {(pdfExtraction.pdfMetadata.title || pdfExtraction.pdfMetadata.author) && (
                  <p className="text-[11px] font-mono text-slate-600">
                    PDF Metadata — Title: {pdfExtraction.pdfMetadata.title || 'N/A'} · Author:{' '}
                    {pdfExtraction.pdfMetadata.author || 'N/A'}
                  </p>
                )}
                <pre className="max-h-48 overflow-auto p-3 rounded border border-slate-200 bg-white text-[11px] font-mono text-slate-700 whitespace-pre-wrap">
                  {pdfExtraction.rawText || '(No extractable text stream found in PDF)'}
                </pre>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Step 2: Editable Review Form */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            2. Editable Survey Metadata &amp; Coordinate Reference System
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Verify extracted fields or enter missing information. Incomplete fields place the dossier on HOLD without flagging false geometry failures.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="survey-ref" className="block text-xs font-medium text-slate-700 mb-1">
              Survey Reference
            </label>
            <input
              id="survey-ref"
              type="text"
              value={surveyReference}
              onChange={(e) => setSurveyReference(e.target.value)}
              placeholder="e.g. CAD-2026-0150"
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label htmlFor="survey-rev" className="block text-xs font-medium text-slate-700 mb-1">
              Revision
            </label>
            <input
              id="survey-rev"
              type="text"
              value={revision}
              onChange={(e) => setRevision(e.target.value)}
              placeholder="Rev A"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="project-name" className="block text-xs font-medium text-slate-700 mb-1">
              Project Name
            </label>
            <input
              id="project-name"
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="Enter project name if not extracted"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label htmlFor="location-label" className="block text-xs font-medium text-slate-700 mb-1">
              Location Label (Internal)
            </label>
            <input
              id="location-label"
              type="text"
              value={locationLabel}
              onChange={(e) => setLocationLabel(e.target.value)}
              placeholder="e.g. Amesbury, Wiltshire"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label htmlFor="crs-select" className="block text-xs font-medium text-slate-700 mb-1">
              Coordinate Reference System (CRS)
            </label>
            <select
              id="crs-select"
              value={crs}
              onChange={(e) => setCrs(e.target.value as CoordinateSystemCode)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {(Object.keys(CRS_METADATA) as CoordinateSystemCode[]).map((code) => (
                <option key={code} value={code}>
                  {code} — {CRS_METADATA[code].name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="surveyor-name" className="block text-xs font-medium text-slate-700 mb-1">
              Licensed Surveyor
            </label>
            <input
              id="surveyor-name"
              type="text"
              value={licensedSurveyor}
              onChange={(e) => setLicensedSurveyor(e.target.value)}
              placeholder="Surveyor full name & credential"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label htmlFor="surveyor-licence" className="block text-xs font-medium text-slate-700 mb-1">
              Surveyor Licence / RICS Number
            </label>
            <input
              id="surveyor-licence"
              type="text"
              value={surveyorLicenceNo}
              onChange={(e) => setSurveyorLicenceNo(e.target.value)}
              placeholder="e.g. RICS-0844192"
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label htmlFor="parcel-id" className="block text-xs font-medium text-slate-700 mb-1">
              Parcel Identifier (Confidential)
            </label>
            <input
              id="parcel-id"
              type="text"
              value={parcelIdentifier}
              onChange={(e) => setParcelIdentifier(e.target.value)}
              placeholder="e.g. OX-44108-M"
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label htmlFor="landowner-name" className="block text-xs font-medium text-slate-700 mb-1">
              Landowner / Client Entity (Confidential)
            </label>
            <input
              id="landowner-name"
              type="text"
              value={landownerConfidentialName}
              onChange={(e) => setLandownerConfidentialName(e.target.value)}
              placeholder="Confidential landowner entity"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>
      </section>

      {/* Step 3: Editable Beacon Coordinates Schedule */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              3. Beacon Coordinate Schedule ({beacons.length} vertices)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Review extracted beacon rows or manually add coordinates. Leave empty if unavailable to hold dossier for manual completion.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowBulkImport((v) => !v)}
              className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
            >
              Paste Coordinates
            </button>
            <button
              type="button"
              onClick={handleClosePolygonRing}
              disabled={beacons.length < 3}
              className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
            >
              Close Ring
            </button>
            <button
              type="button"
              onClick={handleAddBeaconRow}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#0B1B31] hover:bg-[#122846] text-xs font-medium text-white cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Beacon</span>
            </button>
          </div>
        </div>

        {showBulkImport && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2.5">
            <label htmlFor="bulk-coords" className="block text-xs font-medium text-slate-700">
              Paste one beacon per line (e.g. <span className="font-mono">BN-01, 448120.45, 130410.12, Brass Pin</span>)
            </label>
            <textarea
              id="bulk-coords"
              rows={4}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={'BN-01 448120.45 130410.12\nBN-02 448285.90 130432.80\nBN-03 448312.15 130268.40\nBN-01 448120.45 130410.12'}
              className="w-full px-3 py-2 text-xs font-mono rounded border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBulkImport(false)}
                className="px-3 py-1.5 rounded border border-slate-300 bg-white text-xs text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleParseBulkCoordinates}
                className="px-3 py-1.5 rounded bg-teal-700 text-white text-xs font-medium cursor-pointer"
              >
                Apply Rows
              </button>
            </div>
          </div>
        )}

        {beacons.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-5 text-center">
            <p className="text-xs font-medium text-slate-700">
              No beacon coordinates entered yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Geometry checks will be reported as <span className="font-mono font-semibold">NOT AVAILABLE</span> and the dossier will be placed on <span className="font-mono font-semibold">HOLD</span> until coordinates are supplied.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Beacon ID</th>
                  <th className="py-2.5 px-3 font-medium">{crsInfo.xLabel}</th>
                  <th className="py-2.5 px-3 font-medium">{crsInfo.yLabel}</th>
                  <th className="py-2.5 px-3 font-medium">Monument Type</th>
                  <th className="py-2.5 px-3 text-right font-medium">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {beacons.map((beacon, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={beacon.id}
                        onChange={(e) => handleUpdateBeacon(idx, 'id', e.target.value)}
                        aria-label={`Beacon ${idx + 1} ID`}
                        className="w-24 px-2 py-1 font-mono rounded border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="any"
                        value={Number.isFinite(beacon.x) ? beacon.x : ''}
                        onChange={(e) => handleUpdateBeacon(idx, 'x', e.target.value)}
                        aria-label={`Beacon ${idx + 1} X coordinate`}
                        className="w-32 px-2 py-1 font-mono tabular-nums rounded border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="any"
                        value={Number.isFinite(beacon.y) ? beacon.y : ''}
                        onChange={(e) => handleUpdateBeacon(idx, 'y', e.target.value)}
                        aria-label={`Beacon ${idx + 1} Y coordinate`}
                        className="w-32 px-2 py-1 font-mono tabular-nums rounded border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={beacon.monumentType ?? ''}
                        onChange={(e) => handleUpdateBeacon(idx, 'monumentType', e.target.value)}
                        placeholder="e.g. Brass Pin"
                        aria-label={`Beacon ${idx + 1} monument type`}
                        className="w-36 px-2 py-1 rounded border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-600"
                      />
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemoveBeacon(idx)}
                        className="p-1.5 text-slate-400 hover:text-red-700 cursor-pointer"
                        aria-label={`Remove beacon ${beacon.id || idx + 1}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Step 4: Authorised Recipients & Surveyor Review Confirmation */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#0B1B31]" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              4. Authorised Recipients &amp; Surveyor Review
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Select authorised recipients for future QoreSeal key wrapping. Dossiers remain on HOLD until a licensed surveyor explicitly confirms review.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {recipients.map((recipient) => (
            <div
              key={recipient.role}
              className={`rounded-lg border p-4 transition-colors ${
                recipient.enabled
                  ? 'border-teal-600/50 bg-teal-50/20'
                  : 'border-slate-200 bg-slate-50/50'
              }`}
            >
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-sm font-semibold text-slate-900">{recipient.role}</span>
                <input
                  type="checkbox"
                  checked={recipient.enabled}
                  onChange={() => toggleRecipient(recipient.role)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600 cursor-pointer"
                />
              </label>
              <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                {recipient.accessScope}
              </p>
              <input
                type="text"
                value={recipient.organisation}
                disabled={!recipient.enabled}
                onChange={(e) => updateRecipientOrg(recipient.role, e.target.value)}
                aria-label={`${recipient.role} organisation`}
                className="mt-3 w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-400 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>
          ))}
        </div>

        <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 cursor-pointer">
          <input
            type="checkbox"
            checked={surveyorReviewConfirmed}
            onChange={(e) => setSurveyorReviewConfirmed(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600 cursor-pointer"
          />
          <div className="text-xs leading-relaxed">
            <span className="font-semibold text-slate-900 flex items-center gap-1.5">
              <FileCheck2 className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
              Explicit Licensed Surveyor Review &amp; Attestation Confirmation
            </span>
            <span className="text-slate-600 block mt-0.5">
              Unchecked by default. Check only after a licensed surveyor has explicitly verified all fields and coordinates against the original survey record. Without this confirmation, the dossier stays on HOLD rather than VERIFIED.
            </span>
          </div>
        </label>
      </section>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-sm font-medium text-white cursor-pointer"
        >
          <Play className="w-4 h-4" aria-hidden="true" />
          <span>Start Validation</span>
        </button>
      </div>
    </form>
  );
}
