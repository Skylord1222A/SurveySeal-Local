import { ArrowRight, FilePlus2, FolderKanban, ShieldAlert } from 'lucide-react';
import { ActivityEvent, NavigationSection, SurveyDossier, VerificationOutcome } from '../types/survey';
import { getDossierSummaryStats } from '../utils/validation';
import { StatusIndicator } from './StatusIndicator';

interface DashboardViewProps {
  dossiers: SurveyDossier[];
  activity: ActivityEvent[];
  onNavigate: (section: NavigationSection) => void;
  onFilterDossiers: (status: VerificationOutcome | 'ALL') => void;
  onOpenDossier: (dossier: SurveyDossier) => void;
}

export function DashboardView({
  dossiers,
  activity,
  onNavigate,
  onFilterDossiers,
  onOpenDossier,
}: DashboardViewProps) {
  const stats = getDossierSummaryStats(dossiers);

  const kpis: {
    label: string;
    value: number;
    helper: string;
    filter: VerificationOutcome | 'ALL';
    tone: string;
  }[] = [
    {
      label: 'Total Survey Dossiers',
      value: stats.total,
      helper: 'Registered cadastral records',
      filter: 'ALL',
      tone: 'text-[#0B1B31]',
    },
    {
      label: 'Verified Dossiers',
      value: stats.verified,
      helper: 'Passed deterministic checks',
      filter: 'VERIFIED',
      tone: 'text-emerald-700',
    },
    {
      label: 'Pending Reviews',
      value: stats.hold,
      helper: 'On hold for surveyor review',
      filter: 'HOLD',
      tone: 'text-amber-700',
    },
    {
      label: 'Flagged Dossiers',
      value: stats.flagged,
      helper: 'Geometry or field errors',
      filter: 'FLAGGED',
      tone: 'text-red-700',
    },
  ];

  const verifiedPct = stats.total > 0 ? Math.round((stats.verified / stats.total) * 100) : 0;
  const holdPct = stats.total > 0 ? Math.round((stats.hold / stats.total) * 100) : 0;
  const flaggedPct = stats.total > 0 ? Math.round((stats.flagged / stats.total) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Operational Overview Header */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-teal-700">
            Cadastral Survey Verification Workspace
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#0B1B31] text-balance">
            Post-quantum confidential dossier validation and integrity management
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Validate parcel boundaries and beacon geometry deterministically, segregate confidential landowner coordinates from public verification metadata, and prepare dossiers for authorised QoreChain QoreSeal attestation.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('dossiers')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors whitespace-nowrap cursor-pointer"
          >
            <FolderKanban className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>Browse Dossiers</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('new-survey')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-sm font-medium text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" aria-hidden="true" />
            <span>Create New Survey</span>
          </button>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section aria-label="Dossier status metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={() => onFilterDossiers(kpi.filter)}
            className="text-left rounded-lg border border-slate-200 bg-white p-5 hover:border-slate-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
            <p className={`mt-2 font-display text-3xl font-bold tabular-nums ${kpi.tone}`}>
              {kpi.value}
            </p>
            <p className="mt-1.5 text-xs text-slate-500">{kpi.helper}</p>
          </button>
        ))}
      </section>

      {/* Main Content Split: Recent Activity + Readiness Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Recent Survey Activity */}
        <section className="xl:col-span-2 rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Recent Survey Activity
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Latest dossier uploads, deterministic checks, and recipient updates
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('dossiers')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap cursor-pointer"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {activity.slice(0, 6).map((event) => {
              const linkedDossier = dossiers.find((d) => d.id === event.dossierId);
              return (
                <div
                  key={event.id}
                  className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 hover:bg-slate-50/80 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      {linkedDossier ? (
                        <button
                          type="button"
                          onClick={() => onOpenDossier(linkedDossier)}
                          className="font-mono font-semibold text-[#0B1B31] hover:text-teal-700 underline decoration-slate-300 underline-offset-2 cursor-pointer tabular-nums"
                        >
                          {event.surveyReference}
                        </button>
                      ) : (
                        <span className="font-mono font-semibold text-[#0B1B31] tabular-nums">
                          {event.surveyReference}
                        </span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{event.timestamp}</span>
                      <span aria-hidden="true">·</span>
                      <span>{event.actor}</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-800">{event.action}</p>
                  </div>
                  {event.outcome && (
                    <div className="shrink-0">
                      <StatusIndicator status={event.outcome} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Right Column: Verification Distribution & Integration Boundary */}
        <aside className="space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white p-6">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Validation Distribution
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Current deterministic check status across {stats.total} dossiers
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-700">Verified</span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {stats.verified} ({verifiedPct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full"
                    style={{ width: `${verifiedPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-700">Hold / Pending Review</span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {stats.hold} ({holdPct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-amber-500 rounded-full"
                    style={{ width: `${holdPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-700">Flagged</span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {stats.flagged} ({flaggedPct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-red-600 rounded-full"
                    style={{ width: `${flaggedPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs text-slate-600">Inspect individual checks</span>
              <button
                type="button"
                onClick={() => onNavigate('verification')}
                className="text-xs font-medium text-teal-700 hover:text-teal-800 cursor-pointer whitespace-nowrap"
              >
                Open Verification Centre
              </button>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-6">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-[#0B1B31] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Architecture &amp; Legal Boundary
                </h3>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  Sensitive beacon coordinates, raw survey files, and landowner records stay off public ledgers. Automated validation assists quality review and does not replace statutory sign-off by a licensed surveyor.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('security')}
                  className="mt-3 text-xs font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
                >
                  Review Security Centre readiness
                </button>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
