import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowDownWideNarrow, ArrowLeft, CalendarClock, Download, Inbox, LogOut, Menu, Plus, RefreshCw } from 'lucide-react';
import SummaryCards from '../components/SummaryCards.jsx';
import SearchAndFilters from '../components/SearchAndFilters.jsx';
import ReceivablesTable from '../components/ReceivablesTable.jsx';
import CustomerDebtCard from '../components/CustomerDebtCard.jsx';
import AddDebtForm from '../components/AddDebtForm.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import DeleteDialog from '../components/DeleteDialog.jsx';
import ReceiptDialog from '../components/ReceiptDialog.jsx';
import InstallAppModal from '../components/InstallAppModal.jsx';
import Sidebar from '../components/Sidebar.jsx';
import BasicInvoicePage from './BasicInvoicePage.jsx';
import InvoiceHistoryPage from './InvoiceHistoryPage.jsx';
import Modal from '../components/Modal.jsx';
import Toast from '../components/Toast.jsx';
import OfflineBanner from '../components/OfflineBanner.jsx';
import { deleteReceivable, getDashboardStats, getReceivables, markReceivablePaid } from '../services/api.js';
import { useDebouncedValue, useInstallPrompt, useOnlineStatus } from '../hooks/hooks.js';
import { formatDate, formatLKR } from '../utils/format.js';
import { downloadReceiptPdf } from '../utils/receipt.js';

export default function Dashboard({ user, subscription, onSubscriptionExpired, onUnauthorized, onBackToSuperAdmin, onLogout }) {
  const online = useOnlineStatus();
  const { isInstalled, install } = useInstallPrompt();
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('receivables');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [stats, setStats] = useState();
  const [records, setRecords] = useState([]);
  const [allRecordsForLookup, setAllRecordsForLookup] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const debouncedSearch = useDebouncedValue(search, 300);

  const [addOpen, setAddOpen] = useState(false);
  const [confirmRecord, setConfirmRecord] = useState(null);
  const [deleteRecord, setDeleteRecord] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [payingId, setPayingId] = useState(null);
  const [toast, setToast] = useState(null);

  const abortRef = useRef(null);
  const payLock = useRef(new Set()); // guards against double-taps before state updates

  const showToast = useCallback((type, message) => setToast({ type, message, id: Date.now() }), []);
  const dismissToast = useCallback(() => setToast(null), []);

  /** Loads stats + records from the backend. Never falls back to cached/fake data. */
  const loadData = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const [s, list] = await Promise.all([
        getDashboardStats(controller.signal),
        getReceivables({ search: debouncedSearch, status }, controller.signal),
      ]);
      setStats(s);
      setRecords(list);
      if (!debouncedSearch.trim() && status === 'all') {
        setAllRecordsForLookup(list);
      }
      setLoadError('');
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (err.status === 401) {
        onUnauthorized?.();
        return;
      }
      if (err.code === 'SUBSCRIPTION_EXPIRED') {
        onSubscriptionExpired?.(err.data?.subscription);
        return;
      }
      setLoadError(err.message);
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  }, [debouncedSearch, status, onUnauthorized, onSubscriptionExpired]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Auto-refresh when the connection returns or the app is brought back to the foreground.
  useEffect(() => {
    const onOnline = () => loadData();
    const onVisible = () => document.visibilityState === 'visible' && navigator.onLine && loadData();
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [loadData]);

  const handleSaved = (record) => {
    setAddOpen(false);
    showToast('success', `Saved ${formatLKR(record.amount)} debt for ${record.customer_name}.`);
    loadData();
  };

  const confirmPay = async (paidAmount) => {
    const record = confirmRecord;
    if (!record || payLock.current.has(record.id)) return;
    if (!online) {
      showToast('error', 'You are offline. Payment was NOT recorded.');
      return;
    }
    payLock.current.add(record.id);
    setPayingId(record.id);
    try {
      const updated = await markReceivablePaid(record.id, paidAmount);
      const paidNow = Number(paidAmount || record.amount);
      if (updated.status === 'paid') {
        showToast('success', `${formatLKR(paidNow)} from ${record.customer_name} recorded — debt marked as paid.`);
      } else {
        const rem = Math.max(0, Number(updated.amount) - Number(updated.paid_amount));
        showToast('success', `${formatLKR(paidNow)} received from ${record.customer_name}. Remaining: ${formatLKR(rem)}.`);
      }
      setReceipt({
        record: updated,
        paidNow,
        paidAt: updated.paid_at || new Date().toISOString(),
        cashier: user?.username,
      });
    } catch (err) {
      if (err.status === 409) showToast('info', 'This debt was already marked as paid.');
      else showToast('error', err.offline ? 'Cannot reach the server. Payment was NOT recorded.' : err.message);
    } finally {
      payLock.current.delete(record.id);
      setPayingId(null);
      setConfirmRecord(null);
      loadData();
    }
  };

  const confirmDelete = async () => {
    const record = deleteRecord;
    if (!record || deletingId) return;
    if (!online) {
      showToast('error', 'You are offline. Record was NOT deleted.');
      return;
    }
    setDeletingId(record.id);
    try {
      await deleteReceivable(record.id);
      showToast('success', `Deleted debt for ${record.customer_name}.`);
    } catch (err) {
      showToast('error', err.offline ? 'Cannot reach the server. Record was NOT deleted.' : err.message);
    } finally {
      setDeletingId(null);
      setDeleteRecord(null);
      loadData();
    }
  };

  const customerNames = useMemo(
    () => [...new Set(records.map((r) => r.customer_name))].sort((a, b) => a.localeCompare(b)).slice(0, 200),
    [records],
  );

  const knownCustomers = useMemo(() => {
    const source = allRecordsForLookup.length ? allRecordsForLookup : records;
    const map = new Map();
    for (const r of source) {
      const key = r.customer_name.trim().toLowerCase();
      if (!key) continue;
      const existing = map.get(key) || { customer_name: r.customer_name, phone: r.phone || '', unpaid_balance: 0 };
      if (!existing.phone && r.phone) existing.phone = r.phone;
      if (r.status === 'unpaid') {
        existing.unpaid_balance += Math.max(0, Number(r.amount) - Number(r.paid_amount || 0));
      }
      map.set(key, existing);
    }
    return [...map.values()].sort((a, b) => a.customer_name.localeCompare(b.customer_name));
  }, [allRecordsForLookup, records]);

  const hasFilters = !!debouncedSearch.trim() || status !== 'all';

  return (
    <div className="min-h-dvh md:pl-60">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        mobileOpen={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
        user={user}
        subscription={subscription}
        onBackToSuperAdmin={onBackToSuperAdmin}
        onLogout={onLogout}
      />

      {/* Header */}
      <header className="pt-safe sticky top-0 z-30 bg-navy-900 text-white shadow-md md:bg-white md:text-navy-900 md:border-b md:border-slate-200/80 md:shadow-2xs">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2.5 sm:gap-3.5 sm:px-6 sm:py-3.5">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white hover:bg-white/10 md:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <img
            src="/icons/chicken-king%20logo.jpeg"
            alt="Chicken King"
            className="h-10 w-10 shrink-0 rounded-xl bg-white object-cover p-0.5 shadow-sm ring-1 ring-white/20 md:hidden"
          />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-bold leading-tight sm:text-lg">
              {activeTab === 'invoice'
                ? 'Invoice'
                : activeTab === 'history'
                  ? 'Invoice History'
                  : 'Chicken Shop Receivables'}
            </h1>
            <p className="truncate text-[11px] text-navy-100/75 sm:text-sm md:text-slate-500">
              Chicken King ·{' '}
              {activeTab === 'invoice'
                ? 'Create & download bill'
                : activeTab === 'history'
                  ? 'Saved bills & receipts'
                  : 'Debts & payments'}
            </p>
          </div>
          {subscription?.effective_status === 'active' && (
            <span
              title={`Plan expires on ${formatDate(subscription.expires_at)}`}
              className={`hidden items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 sm:inline-flex md:hidden ${
                subscription.days_remaining <= 5
                  ? 'bg-amber-500/20 text-amber-200 ring-amber-400/30'
                  : 'bg-emerald-500/15 text-emerald-200 ring-emerald-400/30'
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              {subscription.days_remaining} {subscription.days_remaining === 1 ? 'day' : 'days'} left
            </span>
          )}
          {!isInstalled && (
            <button
              type="button"
              onClick={async () => {
                const res = await install();
                if (res === 'unavailable') setInstallHelpOpen(true);
              }}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white/15 text-sm font-semibold text-white ring-1 ring-white/25 hover:bg-white/25 sm:h-10 sm:w-auto sm:px-3 md:bg-slate-100 md:text-navy-900 md:ring-slate-200 md:hover:bg-slate-200"
              title="Install App"
              aria-label="Install App"
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Install App</span>
            </button>
          )}
          {activeTab === 'receivables' && (
            <>
              <button
                type="button"
                onClick={loadData}
                disabled={loading}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white/90 transition hover:bg-white/10 disabled:opacity-60 sm:h-10 sm:w-10 md:text-navy-700 md:hover:bg-slate-100"
                aria-label="Refresh"
                title="Refresh"
              >
                <RefreshCw className={`h-4.5 w-4.5 sm:h-5 sm:w-5 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="hidden h-10 items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white shadow-lg shadow-orange-950/30 transition hover:bg-orange-600 active:scale-[0.98] md:inline-flex"
              >
                <Plus className="h-4.5 w-4.5" /> Add Debt
              </button>
            </>
          )}
          {onBackToSuperAdmin && (
            <button
              type="button"
              onClick={onBackToSuperAdmin}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white/10 text-sm font-semibold text-white hover:bg-white/20 md:hidden"
              title="Back to Subscription Manager"
              aria-label="Subscription Manager"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white/10 text-sm font-semibold text-white hover:bg-white/20 md:hidden"
              aria-label="Sign out"
              title={`Sign out (${user?.username || 'user'})`}
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {subscription?.effective_status === 'active' && subscription.days_remaining <= 5 && (
        <div role="status" className="border-b border-amber-200 bg-amber-50 text-amber-900">
          <div className="mx-auto max-w-6xl px-4 py-2 text-center text-xs font-medium sm:px-6 sm:text-sm">
            Subscription notice: {subscription.days_remaining}{' '}
            {subscription.days_remaining === 1 ? 'day' : 'days'} remaining. Contact Super Admin to renew.
          </div>
        </div>
      )}

      <OfflineBanner online={online} onRetry={loadData} />

      <main className="mx-auto max-w-6xl space-y-4 px-3.5 pb-28 pt-4 sm:space-y-6 sm:px-6 sm:pt-6 md:pb-12">
        {activeTab === 'invoice' ? (
          <BasicInvoicePage
            user={user}
            online={online}
            customers={knownCustomers}
            onInvoiceSaved={(inv) => {
              showToast('success', `Saved invoice ${inv.bill_no} (${formatLKR(inv.grand_total)}).`);
            }}
            onCreditSaved={(record) => {
              showToast('success', `Saved ${formatLKR(record.amount)} credit for ${record.customer_name} to Receivables.`);
              loadData();
            }}
          />
        ) : activeTab === 'history' ? (
          <InvoiceHistoryPage online={online} onUnauthorized={onUnauthorized} onShowToast={showToast} />
        ) : (
          <>
            {subscription?.effective_status === 'active' && (
              <div
                className={`flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs shadow-2xs sm:px-4 sm:py-3 sm:text-sm ${
                  subscription.days_remaining <= 5
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-emerald-200/80 bg-emerald-50/70 text-emerald-950'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold">
                  <CalendarClock
                    className={`h-4.5 w-4.5 shrink-0 ${
                      subscription.days_remaining <= 5 ? 'text-amber-600' : 'text-emerald-600'
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {subscription.days_remaining}{' '}
                    {subscription.days_remaining === 1 ? 'day' : 'days'} left to expire
                  </span>
                </div>
                <span className="text-xs font-medium opacity-80 sm:text-sm">
                  Expires on {formatDate(subscription.expires_at)}
                </span>
              </div>
            )}

            <SummaryCards stats={stats} loading={loading} />

            {/* Prominent Add Debt for phones/tablets (also available as floating button) */}
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-orange-500 text-lg font-semibold text-white shadow-lg shadow-orange-500/30 transition active:scale-[0.99] md:hidden"
            >
              <Plus className="h-6 w-6" /> Add Debt
            </button>

            <section
              aria-labelledby="receivables-heading"
              className="space-y-4 md:overflow-hidden md:rounded-2xl md:border md:border-slate-200/80 md:bg-white md:shadow-xs md:space-y-0"
            >
              <div className="space-y-4 md:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 id="receivables-heading" className="text-lg font-bold text-navy-900 sm:text-xl">
                      Customer Debts
                    </h2>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-slate-500 sm:text-sm">
                      <ArrowDownWideNarrow className="h-4 w-4" aria-hidden="true" />
                      Newest first · {records.length} {records.length === 1 ? 'record' : 'records'}
                    </p>
                  </div>
                </div>

                <SearchAndFilters search={search} onSearchChange={setSearch} status={status} onStatusChange={setStatus} />
              </div>

              {loadError && (
                <div role="alert" className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-700 md:mx-5 md:mb-5">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                  <div className="flex-1 text-sm">
                    <p className="font-semibold">Could not load the latest records.</p>
                    <p className="mt-0.5">{loadError}</p>
                  </div>
                  <button
                    type="button"
                    onClick={loadData}
                    className="shrink-0 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-red-700 shadow-sm ring-1 ring-red-200 hover:bg-red-50"
                  >
                    Try again
                  </button>
                </div>
              )}

              {loading && !records.length && !loadError ? (
                <ul className="space-y-3 md:px-5 md:pb-5" aria-hidden="true">
                  {[0, 1, 2].map((i) => (
                    <li key={i} className="h-24 animate-pulse rounded-2xl bg-white shadow-sm md:bg-slate-100 md:shadow-none" />
                  ))}
                </ul>
              ) : !records.length && !loadError ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center md:rounded-none md:border-x-0 md:border-b-0 md:border-t md:border-slate-200/80">
                  <Inbox className="mx-auto h-10 w-10 text-slate-300" />
                  <p className="mt-3 font-semibold text-navy-900">
                    {hasFilters ? 'No matching records' : 'No debts recorded yet'}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    {hasFilters ? 'Try a different name, phone number or filter.' : 'Tap "Add Debt" to record a customer debt.'}
                  </p>
                </div>
              ) : (
                <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
                  {/* Mobile cards */}
                  <ul className="space-y-3 md:hidden">
                    {records.map((r) => (
                      <CustomerDebtCard
                        key={r.id}
                        record={r}
                        paying={payingId === r.id}
                        disabled={!online || !!payingId || !!deletingId}
                        onMarkPaid={setConfirmRecord}
                        onDelete={setDeleteRecord}
                        onDownloadPdf={(rec) =>
                          downloadReceiptPdf({
                            record: rec,
                            paidNow: Number(rec.paid_amount || 0),
                            paidAt: rec.paid_at || rec.created_at,
                            cashier: user?.username,
                          })
                        }
                      />
                    ))}
                  </ul>
                  {/* Desktop table */}
                  <div className="hidden md:block">
                    <ReceivablesTable
                      records={records}
                      payingId={payingId}
                      disabled={!online || !!payingId || !!deletingId}
                      onMarkPaid={setConfirmRecord}
                      onDelete={setDeleteRecord}
                      onDownloadPdf={(rec) =>
                        downloadReceiptPdf({
                          record: rec,
                          paidNow: Number(rec.paid_amount || 0),
                          paidAt: rec.paid_at || rec.created_at,
                          cashier: user?.username,
                        })
                      }
                    />
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* Floating Add Debt button for phones */}
      {activeTab === 'receivables' && (
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="bottom-safe fixed right-5 z-20 flex h-14 items-center gap-2 rounded-full bg-orange-500 px-6 font-semibold text-white shadow-xl shadow-orange-600/40 transition active:scale-95 md:hidden"
          aria-label="Add Debt"
        >
          <Plus className="h-6 w-6" /> Add Debt
        </button>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Customer Debt" labelledBy="add-debt-title">
        <AddDebtForm
          online={online}
          customerNames={customerNames}
          onSaved={handleSaved}
          onCancel={() => setAddOpen(false)}
        />
      </Modal>

      <ConfirmDialog
        record={confirmRecord}
        busy={!!payingId}
        onConfirm={confirmPay}
        onCancel={() => setConfirmRecord(null)}
      />

      <DeleteDialog
        record={deleteRecord}
        busy={!!deletingId}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteRecord(null)}
      />

      <ReceiptDialog receipt={receipt} onClose={() => setReceipt(null)} />

      <InstallAppModal open={installHelpOpen} onClose={() => setInstallHelpOpen(false)} />

      <Toast key={toast?.id} toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
