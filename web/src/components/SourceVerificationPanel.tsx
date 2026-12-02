import { ChangeEvent, useState } from 'react';
import { AlertCircle, CheckSquare, FileText, Lock, ShieldCheck, Upload } from 'lucide-react';
import { SurveyDossier } from '../types/survey';
import { computeFileSha256, formatFileSize } from '../utils/pdfParser';

interface SourceVerificationPanelProps {
  dossier: SurveyDossier;
}

interface ComparisonResult {
  fileName: string;
  fileSizeBytes: number;
  uploadedSha256: string;
  matches: boolean;
}

interface TamperResult {
  byteOffset: number;
  originalByte: number;
  tamperedByte: number;
  tamperedSha256: string;
  differsFromOriginal: boolean;
  matchesRecorded: boolean;
}

function toHexByte(value: number): string {
  return `0x${value.toString(16).padStart(2, '0')}`;
}

export function SourceVerificationPanel({ dossier }: SourceVerificationPanelProps) {
  const recordedSha256 = dossier.sourceDocument.sha256Hash?.trim().toLowerCase() ?? null;
  const hasRecordedDigest = Boolean(recordedSha256);

  const [comparison, setComparison] = useState<ComparisonResult | null>(null);
  const [uploadedBytes, setUploadedBytes] = useState<Uint8Array | null>(null);
  const [hashing, setHashing] = useState(false);
  const [comparisonError, setComparisonError] = useState<string | null>(null);
  const [tamperResult, setTamperResult] = useState<TamperResult | null>(null);
  const [tampering, setTampering] = useState(false);
  const [tamperError, setTamperError] = useState<string | null>(null);

  const resetResults = () => {
    setComparison(null);
    setUploadedBytes(null);
    setComparisonError(null);
    setTamperResult(null);
    setTamperError(null);
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    resetResults();

    if (!recordedSha256) {
      setComparisonError('No recorded source digest is available for this dossier.');
      return;
    }

    setHashing(true);
    try {
      const buffer = await file.arrayBuffer();
      const uploadedSha256 = await computeFileSha256(buffer);
      setUploadedBytes(new Uint8Array(buffer));
      setComparison({
        fileName: file.name,
        fileSizeBytes: file.size,
        uploadedSha256,
        matches: uploadedSha256 === recordedSha256,
      });
    } catch (error) {
      setComparisonError(
        error instanceof Error ? error.message : 'Could not compute a SHA-256 digest for the selected file.'
      );
    } finally {
      setHashing(false);
    }
  };

  const handleTamperDemo = async () => {
    if (!comparison || !uploadedBytes || !recordedSha256) return;

    setTampering(true);
    setTamperResult(null);
    setTamperError(null);

    try {
      if (uploadedBytes.byteLength === 0) {
        throw new Error('The uploaded file is empty, so there is no byte to modify.');
      }

      const tamperedCopy = uploadedBytes.slice();
      const byteOffset = Math.floor(tamperedCopy.byteLength / 2);
      const originalByte = tamperedCopy[byteOffset];
      tamperedCopy[byteOffset] = originalByte ^ 0x01;
      const tamperedByte = tamperedCopy[byteOffset];
      const tamperedBuffer = tamperedCopy.buffer.slice(
        tamperedCopy.byteOffset,
        tamperedCopy.byteOffset + tamperedCopy.byteLength
      ) as ArrayBuffer;
      const tamperedSha256 = await computeFileSha256(tamperedBuffer);

      setTamperResult({
        byteOffset,
        originalByte,
        tamperedByte,
        tamperedSha256,
        differsFromOriginal: tamperedSha256 !== comparison.uploadedSha256,
        matchesRecorded: tamperedSha256 === recordedSha256,
      });
    } catch (error) {
      setTamperError(
        error instanceof Error ? error.message : 'Could not run the simulated tamper check.'
      );
    } finally {
      setTampering(false);
    }
  };

  return (
    <section
      aria-labelledby="source-verification-title"
      className="rounded-lg border border-slate-200 bg-white p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="flex items-start gap-3 max-w-3xl">
          <FileText className="w-5 h-5 text-[#0B1B31] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h3
              id="source-verification-title"
              className="font-display text-base font-semibold text-slate-900"
            >
              Independent Source-File Verification
            </h3>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Upload a local copy of the original survey file. SurveySeal recomputes SHA-256 from
              the file bytes and compares it with the digest recorded by this dossier.
            </p>
          </div>
        </div>

        <label
          htmlFor="source-verification-file"
          className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 ${
            hasRecordedDigest && !hashing
              ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer'
              : 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
          }`}
        >
          <Upload className="w-4 h-4" aria-hidden="true" />
          <span>{hashing ? 'Hashing file…' : 'Select Source File'}</span>
          <input
            id="source-verification-file"
            type="file"
            accept=".pdf,.json,application/pdf,application/json"
            onChange={handleFileChange}
            disabled={!hasRecordedDigest || hashing}
            className="sr-only"
          />
        </label>
      </div>

      <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-slate-900">
            Recorded source digest ({dossier.sourceDocument.associatedRevision})
          </p>
          <p className="text-[11px] text-slate-500">
            {dossier.sourceDocument.fileName} · {dossier.sourceDocument.fileSizeLabel}
          </p>
        </div>
        {hasRecordedDigest ? (
          <p className="text-[11px] font-mono text-slate-700 break-all">{recordedSha256}</p>
        ) : (
          <p className="text-xs text-amber-900">
            Unavailable — {dossier.sourceDocument.hashStatus}. No source digest was recorded for
            this dossier, so an uploaded file cannot be compared.
          </p>
        )}
      </div>

      {!hasRecordedDigest && (
        <div className="rounded-md border border-amber-200 bg-amber-50/70 px-3.5 py-3 text-xs text-amber-900 leading-relaxed">
          <p className="font-semibold">Source-file verification is unavailable for this dossier.</p>
          <p className="mt-1">
            Synthetic sample records do not have original file bytes or a recorded digest. Create or
            import a dossier from a PDF or JSON file to enable this check.
          </p>
        </div>
      )}

      {comparisonError && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800">
          {comparisonError}
        </div>
      )}

      {comparison && (
        <div
          aria-live="polite"
          className={`rounded-md border px-4 py-4 text-xs leading-relaxed ${
            comparison.matches
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {comparison.matches ? (
              <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            )}
            <div className="min-w-0 space-y-1">
              <p className="font-semibold">
                {comparison.matches
                  ? 'PASS — Source file matches the digest recorded by this dossier'
                  : 'FAIL — Source file does not match the digest recorded by this dossier'}
              </p>
              <p>
                {comparison.fileName} · {formatFileSize(comparison.fileSizeBytes)}
              </p>
            </div>
          </div>

          <dl className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded border border-white/70 bg-white/70 p-3">
              <dt className="text-[11px] font-medium text-slate-500">Uploaded file SHA-256</dt>
              <dd className="mt-1 font-mono text-[11px] text-slate-800 break-all">
                {comparison.uploadedSha256}
              </dd>
            </div>
            <div className="rounded border border-white/70 bg-white/70 p-3">
              <dt className="text-[11px] font-medium text-slate-500">Recorded dossier SHA-256</dt>
              <dd className="mt-1 font-mono text-[11px] text-slate-800 break-all">
                {recordedSha256}
              </dd>
            </div>
          </dl>

          <p className="mt-3 text-[11px] text-slate-600">
            This is a byte-level comparison with the digest recorded by the dossier. It does not
            prove authorship, provenance, or blockchain anchoring, and it does not decrypt or
            inspect the ML-KEM ciphertext.
          </p>
        </div>
      )}

      {comparison?.matches && (
        <div className="rounded-md border border-dashed border-slate-300 bg-slate-50/50 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-900">
                Simulated tamper demonstration
              </p>
              <p className="mt-1 text-[11px] text-slate-600 leading-relaxed max-w-2xl">
                Modifies one byte in a separate in-memory copy of the uploaded bytes and recomputes
                its SHA-256 digest. The original file, dossier record, recorded digest, and any
                sealed envelope are not modified.
              </p>
            </div>
            <button
              type="button"
              onClick={handleTamperDemo}
              disabled={tampering}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            >
              <AlertCircle className="w-4 h-4 text-amber-600" aria-hidden="true" />
              <span>{tampering ? 'Hashing modified copy…' : 'Simulate Tampering (1 Byte)'}</span>
            </button>
          </div>

          {tamperError && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {tamperError}
            </div>
          )}

          {tamperResult && (
            <div
              aria-live="polite"
              className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 leading-relaxed"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-semibold">FAIL — Simulated modification detected</p>
                  <p>
                    In-memory copy changed at byte {tamperResult.byteOffset}:{' '}
                    <span className="font-mono">
                      {toHexByte(tamperResult.originalByte)} → {toHexByte(tamperResult.tamperedByte)}
                    </span>
                    . The modified copy no longer matches the digest recorded by this dossier.
                  </p>
                </div>
              </div>

              <dl className="mt-3 grid grid-cols-1 gap-2">
                <div className="rounded border border-rose-100 bg-white/70 p-2.5">
                  <dt className="text-[11px] font-medium text-slate-500">
                    Simulated modified SHA-256
                  </dt>
                  <dd className="mt-0.5 font-mono text-[11px] break-all">
                    {tamperResult.tamperedSha256}
                  </dd>
                </div>
                <div className="rounded border border-rose-100 bg-white/70 p-2.5">
                  <dt className="text-[11px] font-medium text-slate-500">
                    Original upload SHA-256 (unchanged)
                  </dt>
                  <dd className="mt-0.5 font-mono text-[11px] break-all">
                    {comparison.uploadedSha256}
                  </dd>
                </div>
              </dl>

              <p className="mt-2 text-[11px] text-rose-700">
                {tamperResult.differsFromOriginal
                  ? 'The simulated copy differs from the original upload and fails the recorded-digest comparison.'
                  : 'The simulated copy produced the same digest as the original upload.'}{' '}
                {tamperResult.matchesRecorded
                  ? 'It unexpectedly matched the recorded digest.'
                  : 'The dossier and sealed envelope were not changed.'}
              </p>
            </div>
          )}
        </div>
      )}

      <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4 flex items-start gap-3">
        <Lock className="w-4 h-4 text-[#0B1B31] shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-[11px] text-slate-600 leading-relaxed">
          <strong className="font-semibold text-slate-900">Scope:</strong> The recorded digest is
          held in this browser session and is not recorded on-chain. A PASS confirms a match with
          that recorded value only; it cannot establish who created the file or where it came from.
          The tamper demonstration is simulated and does not alter the original upload or dossier.
        </p>
      </div>
    </section>
  );
}
