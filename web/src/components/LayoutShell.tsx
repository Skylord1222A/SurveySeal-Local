import { ReactNode, useState } from 'react';
import {
  FileCheck2,
  FilePlus2,
  FolderKanban,
  Globe,
  LayoutDashboard,
  Menu,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ChainIdentity, NavigationSection } from '../types/survey';

interface LayoutShellProps {
  activeSection: NavigationSection;
  onNavigate: (section: NavigationSection) => void;
  chainIdentity: ChainIdentity | null;
  identityLoading: boolean;
  onRefreshIdentity: () => void;
  children: ReactNode;
}

interface NavItem {
  id: NavigationSection;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'dossiers', label: 'Survey Dossiers', icon: FolderKanban },
  { id: 'new-survey', label: 'New Survey', icon: FilePlus2 },
  { id: 'verification', label: 'Verification Centre', icon: FileCheck2 },
  { id: 'security', label: 'Security Centre', icon: ShieldCheck },
  { id: 'public-verification', label: 'Public Verification', icon: Globe },
];

const SECTION_TITLES: Record<NavigationSection, string> = {
  dashboard: 'Dashboard',
  dossiers: 'Survey Dossiers',
  'new-survey': 'New Survey',
  verification: 'Verification Centre',
  security: 'Security Centre',
  'public-verification': 'Public Verification',
};

function ChainStatusCard({
  identity,
  loading,
  onRefresh,
}: {
  identity: ChainIdentity | null;
  loading: boolean;
  onRefresh: () => void;
}) {
  return (
    <div className="p-4 m-3 rounded-lg bg-white/5 border border-white/10 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-200">
          QoreChain · {identity?.chainId ?? 'qorechain-diana'}
        </p>
        <button
          type="button"
          onClick={onRefresh}
          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label="Refresh on-chain key status"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>
      {loading && !identity ? (
        <p className="text-xs leading-relaxed text-slate-400">Reading registered keys…</p>
      ) : identity?.error ? (
        <p className="text-xs leading-relaxed text-rose-300">
          Chain unreachable — {identity.error}
        </p>
      ) : identity ? (
        <>
          <p className="text-xs leading-relaxed text-slate-400">
            KEM:{' '}
            <span
              className={`font-medium ${
                identity.kem.registered ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {identity.kem.registered
                ? identity.kem.algorithmName ?? 'registered'
                : 'not registered'}
            </span>
          </p>
          <p className="text-[10px] font-mono text-slate-500 break-all">
            {identity.kem.keySha256
              ? `${identity.kem.keySha256.slice(0, 24)}…`
              : 'no key hash available'}
          </p>
          <p className="text-xs leading-relaxed text-slate-400">
            Sign:{' '}
            <span
              className={`font-medium ${
                identity.pq.registered ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {identity.pq.registered
                ? identity.pq.algorithmName ?? 'registered'
                : 'not registered'}
            </span>
            {identity.pq.possessionProven ? ' · possession proven' : ''}
          </p>
        </>
      ) : null}
    </div>
  );
}

export function LayoutShell({
  activeSection,
  onNavigate,
  chainIdentity,
  identityLoading,
  onRefreshIdentity,
  children,
}: LayoutShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelect = (section: NavigationSection) => {
    onNavigate(section);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Deep Navy Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#0B1B31] text-slate-100 border-r border-slate-800/80">
        <div className="h-16 px-6 flex items-center gap-3 border-b border-white/10">
          <svg
            viewBox="0 0 28 28"
            className="w-7 h-7 shrink-0"
            aria-hidden="true"
          >
            <rect x="2" y="2" width="24" height="24" rx="5" fill="#0F766E" />
            <polygon
              points="14,6 21,11 19,20 9,20 7,11"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <circle cx="14" cy="13.5" r="2" fill="#FFFFFF" />
          </svg>
          <span className="font-display font-bold text-base tracking-tight text-white whitespace-nowrap">
            SurveySeal PQ
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 ${
                  isActive
                    ? 'bg-teal-700/90 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-teal-100' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <ChainStatusCard
          identity={chainIdentity}
          loading={identityLoading}
          onRefresh={onRefreshIdentity}
        />
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#0B1B31] text-slate-100 flex flex-col h-full shadow-xl">
            <div className="h-14 px-5 flex items-center justify-between border-b border-white/10">
              <span className="font-display font-bold text-base text-white whitespace-nowrap">
                SurveySeal PQ
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Mobile navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap text-left cursor-pointer ${
                      isActive
                        ? 'bg-teal-700 text-white'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <ChainStatusCard
              identity={chainIdentity}
              loading={identityLoading}
              onRefresh={onRefreshIdentity}
            />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 lg:h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-display font-semibold text-slate-500 hidden sm:inline whitespace-nowrap">
                SurveySeal PQ
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {SECTION_TITLES[activeSection]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeSection !== 'new-survey' && (
              <button
                type="button"
                onClick={() => handleSelect('new-survey')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
              >
                <FilePlus2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Create New Survey</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
