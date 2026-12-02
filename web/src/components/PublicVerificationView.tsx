import { FormEvent, useState } from 'react';
import { Lock, Search } from 'lucide-react';
import { SurveyDossier } from '../types/survey';
import { StatusIndicator } from './StatusIndicator';

interface PublicVerificationViewProps {
  dossiers: SurveyDossier[];
  initialReference?: string;
}

export function PublicVerificationView({
  dossiers,
  initialReference = '',
}: PublicVerificationViewProps) {
  const [query, setQuery] = useState(initialReference || dossiers[0]?.surveyReference || '');
  const [searchedRef, setSearchedRef] = useState(
    initialReference || dossiers[0]?.surveyReference || ''
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSearchedRef(query.trim());
  };

  const matchedDossier = dossiers.find(
    (d) => d.surveyReference.toLowerCase() === searchedRef.toLowerCase()
  );

  return (
    <div className="max-w-4xl space-y-6">
      {/* Search Box */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Public Survey Reference Lookup
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Verify revision status and public attestation readiness using a cadastral survey reference. Confidential coordinates, raw PDFs, and landowner identities are never disclosed.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter survey reference (e.g. CAD-2026-0104)"
              aria-label="Search by survey reference"
              className="w-full pl-9 pr-3 py-2.5 text-sm font-mono rounded-lg border border-slate-300 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-sm font-medium text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            Verify Reference
          </button>
        </form>

        {/* Quick Reference Selector */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500">
          <span>Sample references:</span>
          {dossiers.slice(0, 6).map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                setQuery(d.surveyReference);
                setSearchedRef(d.surveyReference);
              }}
              className="font-mono text-teal-700 hover:text-teal-800 underline decoration-slate-300 underline-offset-2 cursor-pointer"
            >
              {d.surveyReference}
            </button>
          ))}
        </div>
      </section>

      {/* Result Card */}
      {!searchedRef ? (
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            Enter a survey reference above to view its public verification record.
          </p>
        </div>
      ) : !matchedDossier ? (
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">
            No public record found for &ldquo;{searchedRef}&rdquo;
          </p>
          <p className="text-xs text-slate-500">
            Check the survey reference format (e.g., CAD-2026-0104) or select one of the registered sample references above.
          </p>
        </div>
      ) : (
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs text-slate-500 block">Public Verification Record</span>
              <h3 className="font-mono text-base font-bold text-[#0B1B31] tabular-nums">
                {matchedDossier.surveyReference}
              </h3>
            </div>
            <StatusIndicator status={matchedDossier.validation.overallStatus} size="md" />
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-6 p-6 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Public Jurisdiction / Municipality</dt>
              <dd className="mt-1 font-medium text-slate-900">
                {matchedDossier.publicMunicipality}
              </dd>
            </div>

            <div>
              <dt className="text-xs text-slate-500">Dossier Revision &amp; Survey Date</dt>
              <dd className="mt-1 font-medium text-slate-900 tabular-nums">
                {matchedDossier.revision} ·{' '}
                <span className="font-mono text-xs text-slate-600">
                  {matchedDossier.surveyDate}
                </span>
              </dd>
            </div>

            <div>
              <dt className="text-xs text-slate-500">Surveyor Review &amp; Attestation Readiness</dt>
              <dd className="mt-1 font-medium text-slate-900">
                {matchedDossier.surveyorReviewConfirmed
                  ? 'Surveyor review confirmed · '
                  : 'Surveyor review pending (required before attestation) · '}
                <span className="text-slate-600 font-normal">
                  {matchedDossier.qoreSeal.attestationStatus}
                </span>
              </dd>
            </div>

            <div>
              <dt className="text-xs text-slate-500">Integrity Result</dt>
              <dd className="mt-1 font-medium text-slate-900">
                {matchedDossier.qoreSeal.sealed
                  ? `QoreSeal envelope sealed for ML-KEM-1024 recipient (SHA-256 ${matchedDossier.qoreSeal.sealed.envelopeSha256.slice(0, 16)}…)`
                  : matchedDossier.validation.overallStatus === 'VERIFIED'
                    ? 'Deterministic schema passed (Awaiting QoreSeal cryptographic digest)'
                    : `Deterministic check returned ${matchedDossier.validation.overallStatus} (Not eligible for anchoring)`}
              </dd>
              {matchedDossier.sourceDocument.sha256Hash && (
                <dd className="mt-1 font-mono text-[11px] text-slate-500 break-all">
                  Source SHA-256 ({matchedDossier.revision}): {matchedDossier.sourceDocument.sha256Hash}
                </dd>
              )}
            </div>
          </dl>

          {/* Privacy Guarantee Strip */}
          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-start gap-3">
            <Lock className="w-4 h-4 text-[#0B1B31] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-xs text-slate-600 leading-relaxed">
              <strong className="font-semibold text-slate-900">Confidentiality Enforced:</strong> Boundary beacon coordinates, parcel geometry, internal parcel identifiers, raw survey files, and landowner details are intentionally excluded from public verification and never recorded on public blockchains.
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
