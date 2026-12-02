import { useState } from 'react';
import { AlertCircle, CheckSquare, Download, KeyRound, Lock, ShieldCheck, Users } from 'lucide-react';
import { RecipientRole, SurveyDossier } from '../types/survey';
import { StatusIndicator } from './StatusIndicator';

interface SecurityCentreViewProps {
  dossiers: SurveyDossier[];
  selectedDossierId: string;
  onSelectDossier: (id: string) => void;
  onToggleRecipient: (dossierId: string, role: RecipientRole) => void;
}

type IntegrationPreviewAction = 'encrypt' | 'verify' | 'attest' | null;

export function SecurityCentreView({
  dossiers,
  selectedDossierId,
  onSelectDossier,
  onToggleRecipient,
}: SecurityCentreViewProps) {
  const [previewAction, setPreviewAction] = useState<IntegrationPreviewAction>(null);

  const dossier = dossiers.find((d) => d.id === selectedDossierId) ?? dossiers[0];

  if (!dossier) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
        <p className="text-sm font-semibold text-slate-900">No dossiers available</p>
      </div>
    );
  }

  const enabledCount = dossier.recipients.filter((r) => r.enabled).length;
  const attestationEligible =
    dossier.validation.overallStatus === 'VERIFIED' && dossier.surveyorReviewConfirmed;

  const publicPayloadPreview = {
    surveyReference: dossier.surveyReference,
    publicMunicipality: dossier.publicMunicipality,
    revision: dossier.revision,
    validationStatus: dossier.validation.overallStatus,
    surveyorReviewConfirmed: dossier.surveyorReviewConfirmed,
    sourceDocumentSha256: dossier.sourceDocument.sha256Hash ?? 'Not computed (synthetic sample)',
    note: 'Confidential coordinates, landowner identity, and raw PDF bytes are excluded.',
  };

  return (
    <div className="space-y-6">
      {/* Prototype Notice Banner */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 flex items-start gap-3.5">
        <AlertCircle className="w-5 h-5 text-[#0B1B31] shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Prototype Integration Boundary — QoreChain QoreSeal &amp; Smart Contracts Not Connected
          </h2>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed max-w-3xl">
            This Security Centre manages recipient access policies, binds the original uploaded PDF SHA-256 hash to the dossier revision, and requires licensed surveyor review before attestation. Post-quantum encryption and blockchain transactions are not executed in this prototype stage.
          </p>
        </div>
      </section>

      {/* Dossier Selector */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div className="flex-1 max-w-xl">
            <label
              htmlFor="security-dossier-select"
              className="block text-xs font-medium text-slate-500 mb-1.5"
            >
              Inspect Security Policy for Dossier
            </label>
            <select
              id="security-dossier-select"
              value={dossier.id}
              onChange={(e) => {
                onSelectDossier(e.target.value);
                setPreviewAction(null);
              }}
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 bg-white font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {dossiers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.surveyReference} — {d.projectName} ({d.revision})
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span>Validation:</span>
              <StatusIndicator status={dossier.validation.overallStatus} />
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Surveyor review:{' '}
              <strong className={dossier.surveyorReviewConfirmed ? 'text-emerald-700' : 'text-amber-700'}>
                {dossier.surveyorReviewConfirmed ? 'Confirmed' : 'Pending'}
              </strong>
            </span>
          </div>
        </div>
      </section>

      {/* 3-Column Security Status Summary */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Lock className="w-4 h-4 text-[#0B1B31]" aria-hidden="true" />
            <span>Encryption Status</span>
          </div>
          <p className="text-sm font-semibold text-slate-900">
            {dossier.qoreSeal.encryptionStatus}
          </p>
          <p className="text-xs text-slate-500 leading-relaxed">
            No ciphertext has been generated. Confidential coordinates and original PDF bytes stay local in prototype memory.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Users className="w-4 h-4 text-[#0B1B31]" aria-hidden="true" />
            <span>Authorised Recipients</span>
          </div>
          <p className="text-sm font-semibold text-slate-900 tabular-nums">
            {enabledCount} of {dossier.recipients.length} roles enabled
          </p>
          <p className="text-xs text-slate-500 leading-relaxed">
            {dossier.recipients
              .filter((r) => r.enabled)
              .map((r) => r.role)
              .join(' · ') || 'No recipients selected'}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <ShieldCheck className="w-4 h-4 text-[#0B1B31]" aria-hidden="true" />
            <span>Revision Integrity &amp; Source Hash</span>
          </div>
          <p className="text-sm font-semibold text-slate-900">
            {dossier.sourceDocument.sha256Hash
              ? `SHA-256 Bound to ${dossier.sourceDocument.associatedRevision}`
              : dossier.qoreSeal.integrityStatus}
          </p>
          <p className="text-[11px] font-mono text-slate-500 break-all leading-relaxed">
            {dossier.sourceDocument.sha256Hash ?? dossier.qoreSeal.attestationStatus}
          </p>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            {dossier.sourceDocument.storageScopeNote}
          </p>
          {dossier.sourceDocument.blobUrl && (
            <a
              href={dossier.sourceDocument.blobUrl}
              download={dossier.sourceDocument.fileName}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 pt-1"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download Preserved {dossier.sourceDocument.fileFormat}</span>
            </a>
          )}
        </div>
      </section>

      {/* Authorised Recipients Policy & Actions */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Authorised Recipients Policy
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure which authorised roles will receive QoreSeal decryption keys upon future integration.
            </p>
          </div>
          <div className="divide-y divide-slate-200">
            {dossier.recipients.map((recipient) => (
              <label
                key={recipient.role}
                className="px-6 py-4 flex items-start justify-between gap-4 hover:bg-slate-50/70 cursor-pointer"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <span>{recipient.role}</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="font-normal text-slate-700">{recipient.organisation}</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Contact: {recipient.contactName} · Scope: {recipient.accessScope}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={recipient.enabled}
                  onChange={() => onToggleRecipient(dossier.id, recipient.role)}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600 cursor-pointer"
                />
              </label>
            ))}
          </div>
        </section>

        {/* Actions & Payload Segregation */}
        <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Encryption &amp; Integrity Operations
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Inspect integration readiness without executing simulated cryptography or ledger writes.
            </p>
          </div>

          {!attestationEligible && (
            <div className="rounded-md border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
              Attestation prerequisites unmet: requires <strong className="font-semibold">VERIFIED</strong> deterministic outcome and <strong className="font-semibold">Licensed Surveyor Review</strong> confirmation in Verification Centre.
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setPreviewAction('encrypt')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B1B31] hover:bg-[#122846] text-xs font-medium text-white cursor-pointer whitespace-nowrap"
            >
              <KeyRound className="w-4 h-4" aria-hidden="true" />
              <span>Encrypt Dossier (QoreSeal)</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewAction('verify')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <CheckSquare className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>Verify Dossier Integrity</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewAction('attest')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>Inspect Attestation Payload</span>
            </button>
          </div>

          {previewAction && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-900">
                  {previewAction === 'encrypt' && 'QoreSeal Encryption Not Executed (Prototype Stage)'}
                  {previewAction === 'verify' && 'Cryptographic Verification Not Executed (Prototype Stage)'}
                  {previewAction === 'attest' && 'Public Smart-Contract Attestation Not Executed (Prototype Stage)'}
                </p>
                <button
                  type="button"
                  onClick={() => setPreviewAction(null)}
                  className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {previewAction === 'encrypt' &&
                  `When QoreChain QoreSeal SDK is connected, ${dossier.beacons.length} coordinate vertices, original file ${dossier.sourceDocument.fileName}, parcel ID ${dossier.parcelIdentifier || 'N/A'}, and landowner details will be encrypted for ${enabledCount} authorised role(s). No ciphertext was simulated here.`}
                {previewAction === 'verify' &&
                  `Source file digest: ${dossier.sourceDocument.sha256Hash ?? 'Not computed (sample record)'}. Deterministic schema status is ${dossier.validation.overallStatus}. Post-quantum signature verification requires a connected QoreSeal backend.`}
                {previewAction === 'attest' &&
                  (attestationEligible
                    ? 'Dossier meets deterministic and surveyor-review prerequisites for future smart-contract anchoring. Only the non-sensitive public metadata payload below will be eligible.'
                    : 'Dossier is NOT yet eligible for attestation until deterministic validation is VERIFIED and licensed surveyor review is confirmed.')}
              </p>
              <pre className="p-3 rounded border border-slate-200 bg-white text-[11px] font-mono text-slate-800 overflow-x-auto">
                {JSON.stringify(publicPayloadPreview, null, 2)}
              </pre>
            </div>
          )}

          {/* Field Segregation Summary */}
          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <p className="font-semibold text-slate-900 mb-1.5">
                Confidential Off-Chain Fields
              </p>
              <ul className="space-y-1 text-slate-600 font-mono">
                {dossier.qoreSeal.protectedPayloadFields.map((f) => (
                  <li key={f}>• {f}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-semibold text-slate-900 mb-1.5">
                Public Attestation Metadata
              </p>
              <ul className="space-y-1 text-slate-600 font-mono">
                {dossier.qoreSeal.publicMetadataFields.map((f) => (
                  <li key={f}>• {f}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
