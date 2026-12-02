import { useMemo, useState } from 'react';
import { FilePlus2, Search } from 'lucide-react';
import { SurveyDossier, VerificationOutcome } from '../types/survey';
import { StatusIndicator } from './StatusIndicator';

interface SurveyDossiersViewProps {
  dossiers: SurveyDossier[];
  initialFilter?: VerificationOutcome | 'ALL';
  onOpenDossier: (dossier: SurveyDossier) => void;
  onCreateNew: () => void;
}

const FILTER_OPTIONS: { value: VerificationOutcome | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All Dossiers' },
  { value: 'VERIFIED', label: 'Verified' },
  { value: 'HOLD', label: 'Hold' },
  { value: 'FLAGGED', label: 'Flagged' },
];

export function SurveyDossiersView({
  dossiers,
  initialFilter = 'ALL',
  onOpenDossier,
  onCreateNew,
}: SurveyDossiersViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<VerificationOutcome | 'ALL'>(initialFilter);

  const filteredDossiers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dossiers.filter((d) => {
      const matchesStatus =
        statusFilter === 'ALL' || d.validation.overallStatus === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        d.surveyReference.toLowerCase().includes(q) ||
        d.projectName.toLowerCase().includes(q) ||
        d.locationLabel.toLowerCase().includes(q) ||
        d.licensedSurveyor.toLowerCase().includes(q)
      );
    });
  }, [dossiers, searchQuery, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Header & Filter Toolbar */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Registered Survey Dossiers
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Search cadastral survey records, inspect revisions, or open full dossier details.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            Showing {filteredDossiers.length} of {dossiers.length} records
          </span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pt-1">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search reference, project, location, or surveyor..."
              aria-label="Search survey dossiers"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
            />
          </div>

          {/* Segmented Status Filter */}
          <div
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto"
            role="group"
            aria-label="Filter dossiers by status"
          >
            {FILTER_OPTIONS.map((opt) => {
              const active = statusFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatusFilter(opt.value)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-[#0B1B31] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredDossiers.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-12 text-center">
          <p className="text-sm font-semibold text-slate-900">No matching survey dossiers</p>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
            Adjust your search query or status filter, or create a new survey dossier to run deterministic checks.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('ALL');
              }}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={onCreateNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-xs font-medium text-white cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" aria-hidden="true" />
              <span>Create New Survey</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                  <th className="py-3 px-5">Survey Reference</th>
                  <th className="py-3 px-4">Project &amp; Location Label</th>
                  <th className="py-3 px-4">Revision</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">CRS</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredDossiers.map((dossier) => (
                  <tr
                    key={dossier.id}
                    onClick={() => onOpenDossier(dossier)}
                    className="hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-5 font-mono text-xs font-semibold text-[#0B1B31] tabular-nums whitespace-nowrap">
                      {dossier.surveyReference}
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <p className="font-medium text-slate-900 truncate">{dossier.projectName}</p>
                      <p className="text-xs text-slate-500 truncate">{dossier.locationLabel}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {dossier.revision}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {dossier.surveyDate}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {dossier.crs}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusIndicator status={dossier.validation.overallStatus} />
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenDossier(dossier);
                        }}
                        className="text-xs font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
                      >
                        Open Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile List */}
          <div className="md:hidden divide-y divide-slate-200">
            {filteredDossiers.map((dossier) => (
              <button
                key={dossier.id}
                type="button"
                onClick={() => onOpenDossier(dossier)}
                className="w-full text-left p-4 hover:bg-slate-50 transition-colors cursor-pointer space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[#0B1B31] tabular-nums">
                    {dossier.surveyReference}
                  </span>
                  <StatusIndicator status={dossier.validation.overallStatus} />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900">{dossier.projectName}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {dossier.locationLabel} · {dossier.revision} · {dossier.surveyDate}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
