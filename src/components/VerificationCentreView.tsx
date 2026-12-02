import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  Info,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  CoordinateSystemCode,
  NavigationSection,
  SurveyBeacon,
  SurveyDossier,
} from '../types/survey';
import { CRS_METADATA, formatArea } from '../utils/validation';
import { PolygonPreview } from './PolygonPreview';
import { StatusIndicator } from './StatusIndicator';

interface VerificationCentreViewProps {
  dossiers: SurveyDossier[];
  selectedDossierId: string;
  onSelectDossier: (id: string) => void;
  onRerunValidation: (id: string) => void;
  onUpdateAndRevalidate: (
    id: string,
    updates: {
      surveyReference: string;
      projectName: string;
      locationLabel: string;
      revision: string;
      crs: CoordinateSystemCode;
      licensedSurveyor: string;
      parcelIdentifier: string;
      beacons: SurveyBeacon[];
    }
  ) => void;
  onConfirmSurveyorReview: (id: string) => void;
  onNavigate: (section: NavigationSection) => void;
}

export function VerificationCentreView({
  dossiers,
  selectedDossierId,
  onSelectDossier,
  onRerunValidation,
  onUpdateAndRevalidate,
  onConfirmSurveyorReview,
  onNavigate,
}: VerificationCentreViewProps) {
  const dossier = dossiers.find((d) => d.id === selectedDossierId) ?? dossiers[0];

  const [isEditing, setIsEditing] = useState(false);
  const [editRef, setEditRef] = useState('');
  const [editProject, setEditProject] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editRevision, setEditRevision] = useState('');
  const [editCrs, setEditCrs] = useState<CoordinateSystemCode>('EPSG:27700');
  const [editSurveyor, setEditSurveyor] = useState('');
  const [editParcelId, setEditParcelId] = useState('');
  const [editBeacons, setEditBeacons] = useState<SurveyBeacon[]>([]);

  useEffect(() => {
    if (!dossier) return;
    setIsEditing(false);
    setEditRef(dossier.surveyReference);
    setEditProject(dossier.projectName);
    setEditLocation(dossier.locationLabel);
    setEditRevision(dossier.revision);
    setEditCrs(dossier.crs);
    setEditSurveyor(dossier.licensedSurveyor);
    setEditParcelId(dossier.parcelIdentifier);
    setEditBeacons(dossier.beacons);
  }, [dossier]);

  if (!dossier) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
        <p className="text-sm font-semibold text-slate-900">No dossiers available for validation</p>
        <p className="mt-1 text-xs text-slate-500">
          Create a new survey dossier to inspect deterministic validation checks.
        </p>
      </div>
    );
  }

  const crsInfo = CRS_METADATA[dossier.crs];

  const handleSaveAndValidate = () => {
    onUpdateAndRevalidate(dossier.id, {
      surveyReference: editRef,
      projectName: editProject,
      locationLabel: editLocation,
      revision: editRevision,
      crs: editCrs,
      licensedSurveyor: editSurveyor,
      parcelIdentifier: editParcelId,
      beacons: editBeacons,
    });
    setIsEditing(false);
  };

  return (
    <div className="space-y-6">
      {/* Selector & Outcome Banner */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex-1 max-w-xl">
            <label
              htmlFor="verification-dossier-select"
              className="block text-xs font-medium text-slate-500 mb-1.5"
            >
              Active Survey Dossier
            </label>
            <select
              id="verification-dossier-select"
              value={dossier.id}
              onChange={(e) => onSelectDossier(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 bg-white font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {dossiers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.surveyReference} — {d.projectName} ({d.revision}) [{d.validation.overallStatus}]
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsEditing((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <Edit3 className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>{isEditing ? 'Close Editor' : 'Complete / Edit Fields'}</span>
            </button>
            <button
              type="button"
              onClick={() => onRerunValidation(dossier.id)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>Re-run Checks</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('security')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B1B31] hover:bg-[#122846] text-xs sm:text-sm font-medium text-white cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Security Centre</span>
            </button>
          </div>
        </div>

        {/* Inline Completion / Correction Editor */}
        {isEditing && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Complete Missing Dossier Fields &amp; Coordinates
              </h3>
              <span className="text-xs text-slate-500">
                Editing preserves original uploaded {dossier.fileFormat} file &amp; SHA-256 hash
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Survey Reference</label>
                <input
                  type="text"
                  value={editRef}
                  onChange={(e) => setEditRef(e.target.value)}
                  className="w-full px-2.5 py-1.5 font-mono rounded border border-slate-300 bg-white"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Project Name</label>
                <input
                  type="text"
                  value={editProject}
                  onChange={(e) => setEditProject(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Location Label</label>
                <input
                  type="text"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Revision</label>
                <input
                  type="text"
                  value={editRevision}
                  onChange={(e) => setEditRevision(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">CRS</label>
                <select
                  value={editCrs}
                  onChange={(e) => setEditCrs(e.target.value as CoordinateSystemCode)}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white"
                >
                  {(Object.keys(CRS_METADATA) as CoordinateSystemCode[]).map((c) => (
                    <option key={c} value={c}>
                      {c} — {CRS_METADATA[c].name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Licensed Surveyor</label>
                <input
                  type="text"
                  value={editSurveyor}
                  onChange={(e) => setEditSurveyor(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Parcel Identifier</label>
                <input
                  type="text"
                  value={editParcelId}
                  onChange={(e) => setEditParcelId(e.target.value)}
                  className="w-full px-2.5 py-1.5 font-mono rounded border border-slate-300 bg-white"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800">
                  Beacon Coordinate Schedule ({editBeacons.length})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (editBeacons.length < 3) return;
                      const first = editBeacons[0];
                      setEditBeacons((prev) => [...prev, { ...first }]);
                    }}
                    disabled={editBeacons.length < 3}
                    className="px-2.5 py-1 rounded border border-slate-300 bg-white disabled:opacity-40 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    Close Ring
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEditBeacons((prev) => [
                        ...prev,
                        {
                          id: `BN-${String(prev.length + 1).padStart(2, '0')}`,
                          x: 448000.0,
                          y: 130000.0,
                          monumentType: 'Brass Pin',
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0B1B31] text-white text-xs font-medium cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add Beacon</span>
                  </button>
                </div>
              </div>

              {editBeacons.length > 0 && (
                <div className="overflow-x-auto rounded border border-slate-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="py-2 px-2.5 font-medium">ID</th>
                        <th className="py-2 px-2.5 font-medium">{CRS_METADATA[editCrs].xLabel}</th>
                        <th className="py-2 px-2.5 font-medium">{CRS_METADATA[editCrs].yLabel}</th>
                        <th className="py-2 px-2.5 font-medium">Monument</th>
                        <th className="py-2 px-2.5 text-right font-medium">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {editBeacons.map((b, i) => (
                        <tr key={i}>
                          <td className="py-1.5 px-2.5">
                            <input
                              type="text"
                              value={b.id}
                              onChange={(e) =>
                                setEditBeacons((prev) =>
                                  prev.map((row, idx) =>
                                    idx === i ? { ...row, id: e.target.value } : row
                                  )
                                )
                              }
                              className="w-20 px-2 py-1 font-mono rounded border border-slate-300"
                            />
                          </td>
                          <td className="py-1.5 px-2.5">
                            <input
                              type="number"
                              step="any"
                              value={Number.isFinite(b.x) ? b.x : ''}
                              onChange={(e) =>
                                setEditBeacons((prev) =>
                                  prev.map((row, idx) =>
                                    idx === i
                                      ? { ...row, x: e.target.value === '' ? Number.NaN : Number(e.target.value) }
                                      : row
                                  )
                                )
                              }
                              className="w-28 px-2 py-1 font-mono rounded border border-slate-300"
                            />
                          </td>
                          <td className="py-1.5 px-2.5">
                            <input
                              type="number"
                              step="any"
                              value={Number.isFinite(b.y) ? b.y : ''}
                              onChange={(e) =>
                                setEditBeacons((prev) =>
                                  prev.map((row, idx) =>
                                    idx === i
                                      ? { ...row, y: e.target.value === '' ? Number.NaN : Number(e.target.value) }
                                      : row
                                  )
                                )
                              }
                              className="w-28 px-2 py-1 font-mono rounded border border-slate-300"
                            />
                          </td>
                          <td className="py-1.5 px-2.5">
                            <input
                              type="text"
                              value={b.monumentType ?? ''}
                              onChange={(e) =>
                                setEditBeacons((prev) =>
                                  prev.map((row, idx) =>
                                    idx === i ? { ...row, monumentType: e.target.value } : row
                                  )
                                )
                              }
                              className="w-32 px-2 py-1 rounded border border-slate-300"
                            />
                          </td>
                          <td className="py-1.5 px-2.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setEditBeacons((prev) => prev.filter((_, idx) => idx !== i))
                              }
                              className="p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                              aria-label="Remove beacon"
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
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveAndValidate}
                className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-xs font-medium text-white cursor-pointer"
              >
                Save &amp; Re-run Deterministic Validation
              </button>
            </div>
          </div>
        )}

        {/* Overall Deterministic Outcome */}
        <div className="pt-5 border-t border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium text-slate-500">
                Deterministic Outcome:
              </span>
              <StatusIndicator status={dossier.validation.overallStatus} size="md" />
              <span className="text-xs text-slate-400" aria-hidden="true">
                ·
              </span>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                Evaluated {dossier.validation.evaluatedAt}
              </span>
            </div>
            <p className="text-sm text-slate-700">{dossier.validation.summaryNote}</p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs shrink-0">
            <div>
              <span className="text-slate-500 block">Parcel Area</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatArea(dossier.validation.polygonAreaSqMeters)}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Perimeter</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {dossier.validation.polygonPerimeterMeters !== null
                  ? `${dossier.validation.polygonPerimeterMeters.toFixed(1)} m`
                  : 'N/A'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Vertices</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {dossier.validation.beaconCount}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Split: Deterministic Checks + Polygon Preview & Surveyor Sign-Off */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6 items-start">
        {/* 4 Deterministic Checks */}
        <section className="xl:col-span-3 rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Deterministic Validation Checks
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Unavailable coordinates are reported as NOT AVAILABLE (holding the dossier) rather than false geometry failures.
            </p>
          </div>

          <div className="divide-y divide-slate-200">
            {dossier.validation.checks.map((check) => (
              <div key={check.key} className="p-5 space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="text-sm font-semibold text-slate-900">{check.label}</h3>
                  <StatusIndicator status={check.outcome} />
                </div>
                <p className="text-sm text-slate-700">{check.summary}</p>
                <ul className="space-y-1 pt-1">
                  {check.details.map((detail, index) => (
                    <li
                      key={index}
                      className="text-xs text-slate-600 font-mono leading-relaxed"
                    >
                      • {detail}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Right Column: Geometry Preview, Preserved PDF Hash, Surveyor Review, Legal Notice */}
        <div className="xl:col-span-2 space-y-6">
          <PolygonPreview
            beacons={dossier.beacons}
            crs={dossier.crs}
            status={dossier.validation.overallStatus}
            title={`Boundary Topology (${dossier.surveyReference})`}
          />

          {/* Surveyor Review Gate (Required before Attestation) */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-900">
                Licensed Surveyor Review Gate
              </h3>
              {dossier.surveyorReviewConfirmed ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Confirmed
                </span>
              ) : (
                <span className="text-xs font-semibold text-amber-700">Review Required</span>
              )}
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {dossier.surveyorReviewConfirmed
                ? `Reviewed by ${dossier.surveyorReviewedBy || dossier.licensedSurveyor || 'Surveyor'} on ${dossier.surveyorReviewedAt}.`
                : 'Extracted PDF fields and deterministic checks require explicit confirmation by a licensed surveyor before attestation.'}
            </p>
            {!dossier.surveyorReviewConfirmed && (
              <button
                type="button"
                onClick={() => onConfirmSurveyorReview(dossier.id)}
                className="w-full px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-xs font-medium text-white cursor-pointer"
              >
                Confirm Licensed Surveyor Review
              </button>
            )}
          </section>

          {/* Preserved Source Document & Integrity Hash */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0B1B31]" aria-hidden="true" />
                <h3 className="text-xs font-semibold text-slate-900">
                  Source Document &amp; Revision Hash
                </h3>
              </div>
              {dossier.sourceDocument.blobUrl && (
                <a
                  href={dossier.sourceDocument.blobUrl}
                  download={dossier.sourceDocument.fileName}
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Original {dossier.sourceDocument.fileFormat}</span>
                </a>
              )}
            </div>
            <dl className="space-y-2 text-xs">
              <div>
                <dt className="text-slate-500">
                  Preserved File ({dossier.sourceDocument.associatedRevision})
                </dt>
                <dd className="font-medium text-slate-900 mt-0.5 break-all">
                  {dossier.sourceDocument.fileName} ({dossier.sourceDocument.fileSizeLabel})
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">
                  Source Integrity Hash (SHA-256 · {dossier.sourceDocument.associatedRevision})
                </dt>
                <dd className="font-mono text-[11px] text-slate-700 mt-0.5 break-all">
                  {dossier.sourceDocument.sha256Hash ?? dossier.sourceDocument.hashStatus}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Storage Scope</dt>
                <dd className="text-slate-600 mt-0.5">{dossier.sourceDocument.storageScopeNote}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Spatial Reference</dt>
                <dd className="font-mono text-slate-900 mt-0.5">
                  {dossier.crs} — {crsInfo.name}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-lg border border-slate-200 bg-slate-50 p-5 flex items-start gap-3">
            <Info className="w-4 h-4 text-[#0B1B31] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-xs text-slate-600 leading-relaxed">
              <strong className="font-semibold text-slate-900 block mb-1">
                Professional &amp; Legal Responsibility Notice
              </strong>
              PDF extraction and deterministic checks assist workflow hygiene only. They are not equivalent to professional survey verification, do not grant statutory approval, and do not replace a licensed cadastral surveyor.
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
