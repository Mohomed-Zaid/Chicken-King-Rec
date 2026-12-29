import { CalendarClock, FileText, History, LogOut, ShieldCheck, Wallet, X } from 'lucide-react';
import { formatDate } from '../utils/format.js';

const NAV_ITEMS = [
  { id: 'receivables', label: 'Receivables', icon: Wallet },
  { id: 'invoice', label: 'Invoice', icon: FileText },
  { id: 'history', label: 'Invoice History', icon: History },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
  user,
  subscription,
  onBackToSuperAdmin,
  onLogout,
}) {
  const navContent = (
    <div className="flex h-full flex-col bg-navy-900 text-white">
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-4">
        <img
          src="/icons/chicken-king%20logo.jpeg"
          alt="Chicken King"
          className="h-10 w-10 shrink-0 rounded-xl bg-white object-cover p-0.5 ring-1 ring-white/20"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold leading-tight">Chicken King</p>
          <p className="truncate text-[11px] text-navy-100/70">Shop Management</p>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="grid h-9 w-9 place-items-center rounded-lg text-white/80 hover:bg-white/10 md:hidden"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav aria-label="Main navigation" className="flex-1 space-y-1.5 px-3 py-4">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onSelectTab(id);
                onCloseMobile?.();
              }}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-semibold transition ${
                active
                  ? 'bg-orange-500 text-white shadow-md shadow-orange-950/30'
                  : 'text-navy-100/85 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}

        {onBackToSuperAdmin && (
          <button
            type="button"
            onClick={() => {
              onCloseMobile?.();
              onBackToSuperAdmin();
            }}
            className="mt-4 flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-semibold text-amber-200 hover:bg-white/10"
          >
            <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Subscription</span>
          </button>
        )}
      </nav>

      <div className="pb-safe space-y-3 border-t border-white/10 p-4">
        {subscription?.effective_status === 'active' && (
          <div className="rounded-xl bg-white/10 px-3 py-2.5 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
              <CalendarClock className="h-4 w-4 shrink-0" />
              <span>
                {subscription.days_remaining} {subscription.days_remaining === 1 ? 'day' : 'days'} left
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-navy-100/70">Expires {formatDate(subscription.expires_at)}</p>
          </div>
        )}

        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-white/10 text-sm font-semibold text-white hover:bg-white/20"
            title={user?.username}
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-40 md:block md:w-60 md:shadow-xl">
        {navContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="fixed inset-0 bg-navy-900/60 backdrop-blur-[2px]" onClick={onCloseMobile} aria-hidden="true" />
          <aside className="pt-safe relative z-10 w-64 max-w-[80vw] shadow-2xl">{navContent}</aside>
        </div>
      )}
    </>
  );
}
