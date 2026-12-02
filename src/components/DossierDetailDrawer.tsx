import { useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  Globe,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { NavigationSection, SurveyDossier } from '../types/survey';
import { CRS_METADATA, formatArea } from '../utils/validation';
import { PolygonPreview } from './PolygonPreview';
import { StatusIndicator } from './StatusIndicator';

interface DossierDetailDrawerProps {
  dossier: SurveyDossier | null;
  onClose: () => void;
  onNavigateToSection: (section: NavigationSection, dossierId: string) => void;
}

export function DossierDetailDrawer({
  dossier,
  onClose,
  onNavigateToSection,
}: DossierDetailDrawerProps) {
  const [showConfidentialCoords, setShowConfidentialCoords] = useState(false);

  if (!dossier) return null;

  const crsInfo = CRS_METADATA[dossier.crs];
  const enabledRecipients = dossier.recipients.filter((r) => r.enabled);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-dossier-title"
        className="relative z-10 w-full max-w-2xl bg-white h-full overflow-y-auto shadow-2xl border-l border-slate-200 flex flex-col"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-[#0B1B31] tabular-nums">
                {dossier.surveyReference}
              </span>
              <span aria-hidden="true">·</span>
              <span>{dossier.revision}</span>
              <span aria-hidden="true">·</span>
              <StatusIndicator status={dossier.validation.overallStatus} />
            </div>
            <h2
              id="drawer-dossier-title"
              className="mt-1 font-display text-lg font-semibold text-slate-900 truncate"
            >
              {dossier.projectName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label="Close dossier details"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 flex-1">
          {/* Core Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-6 border-b border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Location Label</p>
              <p className="mt-0.5 text-sm font-medium text-slate-900">{dossier.locationLabel}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Coordinate Reference System</p>
              <p className="mt-0.5 text-sm font-medium text-slate-900 font-mono">
                {dossier.crs} <span className="font-sans font-normal text-slate-600">({crsInfo.name})</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Licensed Surveyor</p>
              <p className="mt-0.5 text-sm font-medium text-slate-900">
                {dossier.licensedSurveyor || 'Pending entry'}
              </p>
              <p className="text-xs font-mono text-slate-500">{dossier.surveyorLicenceNo}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Surveyor Review Sign-Off</p>
              <p className="mt-0.5 text-sm font-medium text-slate-900">
                {dossier.surveyorReviewConfirmed
                  ? `Confirmed (${dossier.surveyorReviewedBy || 'Surveyor'})`
                  : 'Pending — Required before attestation'}
              </p>
              {dossier.surveyorReviewedAt && (
                <p className="text-xs font-mono text-slate-500 tabular-nums">
                  {dossier.surveyorReviewedAt}
                </p>
              )}
            </div>
            <div>
              <p className="text-xs text-slate-500">Computed Parcel Area</p>
              <p className="mt-0.5 text-sm font-medium text-slate-900 tabular-nums">
                {formatArea(dossier.validation.polygonAreaSqMeters)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Authorised Recipients</p>
              <p className="mt-0.5 text-sm font-medium text-slate-900">
                {enabledRecipients.map((r) => r.role).join(' · ') || 'None configured'}
              </p>
            </div>
          </div>

          {/* Preserved Source File & Revision Hash */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0B1B31]" aria-hidden="true" />
                <span className="text-xs font-semibold text-slate-900">
                  Preserved Source Document ({dossier.sourceDocument.associatedRevision})
                </span>
              </div>
              {dossier.sourceDocument.blobUrl && (
                <a
                  href={dossier.sourceDocument.blobUrl}
                  download={dossier.sourceDocument.fileName}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download Original {dossier.sourceDocument.fileFormat}</span>
                </a>
              )}
            </div>
            <p className="text-xs text-slate-700">
              <span className="font-medium">{dossier.sourceDocument.fileName}</span>{' '}
              <span className="text-slate-500">
                ({dossier.sourceDocument.fileFormat} · {dossier.sourceDocument.fileSizeLabel} · {dossier.surveyDate})
              </span>
            </p>
            {dossier.sourceDocument.sha256Hash ? (
              <p className="text-[11px] font-mono text-slate-600 break-all">
                SHA-256 ({dossier.sourceDocument.associatedRevision}): {dossier.sourceDocument.sha256Hash}
              </p>
            ) : (
              <p className="text-[11px] text-slate-500">
                Integrity hash: {dossier.sourceDocument.hashStatus}
              </p>
            )}
            <p className="text-[11px] text-slate-500">
              {dossier.sourceDocument.storageScopeNote}
            </p>
          </div>

          {/* Boundary Preview */}
          <PolygonPreview
            beacons={dossier.beacons}
            crs={dossier.crs}
            status={dossier.validation.overallStatus}
            title="Authorised Workspace Geometry Preview"
          />

          {/* Confidential Coordinates & Landowner Section */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#0B1B31]" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Confidential Parcel &amp; Coordinate Record
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowConfidentialCoords((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                {showConfidentialCoords ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Redact Coordinates</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Inspect Confidential Fields</span>
                  </>
                )}
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-600">
              Segregated from public verification and future blockchain records. Visible only to authorised Client, Surveyor, and Auditor recipients.
            </p>

            {showConfidentialCoords ? (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 rounded border border-slate-200 bg-white">
                    <span className="text-slate-500 block">Confidential Landowner</span>
                    <span className="font-medium text-slate-900">{dossier.landownerConfidentialName}</span>
                  </div>
                  <div className="p-2.5 rounded border border-slate-200 bg-white">
                    <span className="text-slate-500 block">Internal Parcel Identifier</span>
                    <span className="font-mono font-medium text-slate-900">
                      {dossier.parcelIdentifier || 'Pending entry'}
                    </span>
                  </div>
                </div>

                {dossier.beacons.length > 0 ? (
                  <div className="overflow-x-auto rounded border border-slate-200 bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="py-2 px-3 font-medium">Beacon</th>
                          <th className="py-2 px-3 font-medium text-right">{crsInfo.xLabel}</th>
                          <th className="py-2 px-3 font-medium text-right">{crsInfo.yLabel}</th>
                          <th className="py-2 px-3 font-medium">Monument</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {dossier.beacons.map((b, i) => (
                          <tr key={`${b.id}-${i}`}>
                            <td className="py-1.5 px-3 font-mono font-medium text-slate-900">{b.id}</td>
                            <td className="py-1.5 px-3 font-mono text-right tabular-nums text-slate-700">
                              {b.x.toFixed(2)}
                            </td>
                            <td className="py-1.5 px-3 font-mono text-right tabular-nums text-slate-700">
                              {b.y.toFixed(2)}
                            </td>
                            <td className="py-1.5 px-3 text-slate-600">{b.monumentType ?? 'Standard'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-slate-600 italic">
                    No structured beacon table has been supplied yet for this dossier.
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                <span>Landowner: <strong className="font-mono text-slate-700">[Protected]</strong></span>
                <span aria-hidden="true">·</span>
                <span>Parcel ID: <strong className="font-mono text-slate-700">[Protected]</strong></span>
                <span aria-hidden="true">·</span>
                <span>Beacons: <strong className="font-mono text-slate-700 tabular-nums">{dossier.beacons.length} vertices</strong></span>
              </div>
            )}
          </div>

          {dossier.notes && (
            <div>
              <h3 className="text-xs font-semibold text-slate-700">Surveyor Notes</h3>
              <p className="mt-1 text-sm text-slate-600 leading-relaxed">{dossier.notes}</p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="sticky bottom-0 bg-white border-t border-slate-200 px-6 py-4 flex flex-wrap items-center gap-3 justify-end">
          <button
            type="button"
            onClick={() => onNavigateToSection('public-verification', dossier.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
          >
            <Globe className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>Public Record</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateToSection('security', dossier.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>Security Centre</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateToSection('verification', dossier.id)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-xs font-medium text-white cursor-pointer whitespace-nowrap"
          >
            <FileCheck2 className="w-4 h-4" aria-hidden="true" />
            <span>Open in Verification Centre</span>
          </button>
        </div>
      </div>
    </div>
  );
}
