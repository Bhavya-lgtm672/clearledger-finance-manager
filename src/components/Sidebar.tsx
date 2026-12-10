import type { User } from 'firebase/auth';
import {
  ArrowLeftRight,
  Cloud,
  LayoutDashboard,
  Lightbulb,
  LogIn,
  LogOut,
  PieChart,
  RotateCcw,
  X,
} from 'lucide-react';
import { CURRENCIES, type CurrencyCode, type NavSection } from '../types/finance';

interface SidebarProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  currency: CurrencyCode;
  onCurrencyChange: (currency: CurrencyCode) => void;
  user: User | null;
  authBusy: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onResetSample: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { id: 'budgets', label: 'Monthly Budgets', icon: PieChart },
  { id: 'insights', label: 'Financial Insights', icon: Lightbulb },
];

export function Sidebar({
  activeNav,
  onSelectNav,
  mobileOpen,
  onCloseMobile,
  currency,
  onCurrencyChange,
  user,
  authBusy,
  onSignIn,
  onSignOut,
  onResetSample,
}: SidebarProps) {
  const handleNavClick = (id: NavSection) => {
    onSelectNav(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0B192C] text-white select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-6 h-16 border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick('dashboard')}
          className="flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] rounded"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="28" height="28" rx="7" fill="#13294B" />
            <rect x="6" y="15" width="4" height="7" rx="1.2" fill="#38BDF8" />
            <rect x="12" y="10" width="4" height="12" rx="1.2" fill="#E0F2FE" />
            <rect x="18" y="6" width="4" height="16" rx="1.2" fill="#FFFFFF" />
          </svg>
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
            ClearLedger
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-2 text-slate-300 hover:text-white rounded-lg focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Main navigation" className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#38BDF8] ${
                isActive
                  ? 'bg-[#13294B] text-white'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon
                className={`w-[18px] h-[18px] shrink-0 ${
                  isActive ? 'text-[#38BDF8]' : 'text-slate-400'
                }`}
              />
              <span>{item.label}</span>
            </button>
          );
        })}

        {/* Display Currency Selector */}
        <div className="pt-6 mt-6 border-t border-white/10 px-3">
          <label
            htmlFor="sidebar-currency-select"
            className="block text-xs font-medium text-slate-400 mb-2"
          >
            Display Currency
          </label>
          <select
            id="sidebar-currency-select"
            value={currency}
            onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
            className="w-full h-10 px-3 rounded-lg bg-[#13294B] border border-white/10 text-sm text-white focus:outline-none focus:border-[#38BDF8] transition-colors"
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code} className="bg-[#0B192C] text-white">
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </nav>

      {/* Account & Cloud Sync Footer */}
      <div className="p-4 border-t border-white/10 space-y-3 shrink-0">
        {user ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#13294B] border border-white/10 flex items-center justify-center text-xs font-semibold text-[#38BDF8] shrink-0">
                {(user.displayName || user.email || 'U').slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-white truncate">
                  {user.displayName || 'Account'}
                </p>
                <p className="text-xs text-slate-400 truncate flex items-center gap-1">
                  <Cloud className="w-3 h-3 text-[#38BDF8] shrink-0" />
                  <span>Cloud synced</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              disabled={authBusy}
              className="w-full flex items-center justify-center gap-2 h-10 px-3 rounded-lg border border-white/15 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="text-xs text-slate-300 leading-relaxed">
              Sign in with Google to save and sync your ledger across devices.
            </div>
            <button
              type="button"
              onClick={onSignIn}
              disabled={authBusy}
              className="w-full flex items-center justify-center gap-2 h-10 px-3 rounded-lg bg-[#38BDF8] text-[#0B192C] text-xs font-semibold hover:bg-[#7DD3FC] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              {authBusy ? 'Connecting...' : 'Sign in to Sync'}
            </button>
            <button
              type="button"
              onClick={onResetSample}
              className="w-full flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium text-slate-400 hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset sample data
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#071220]/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[82vw] h-full z-10 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
