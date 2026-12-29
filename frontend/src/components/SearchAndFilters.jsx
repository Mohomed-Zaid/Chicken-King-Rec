import { Search, X } from 'lucide-react';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'paid', label: 'Paid' },
];

export default function SearchAndFilters({ search, onSearchChange, status, onStatusChange }) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-center">
      <div className="relative md:max-w-sm md:flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          inputMode="search"
          enterKeyHint="search"
          placeholder="Search name or phone"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          aria-label="Search by customer name or phone number"
          className="block h-12 w-full rounded-xl border border-slate-300 bg-white pl-11 pr-11 text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-navy-600 focus:ring-4 focus:ring-navy-100 [&::-webkit-search-cancel-button]:hidden"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:text-navy-900"
            aria-label="Clear search"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <div role="radiogroup" aria-label="Payment status" className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1 ring-1 ring-slate-200 md:ml-auto md:w-72">
        {FILTERS.map((f) => {
          const active = status === f.value;
          const activeTone =
            f.value === 'unpaid' ? 'text-red-600' : f.value === 'paid' ? 'text-green-700' : 'text-navy-900';
          return (
            <button
              key={f.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onStatusChange(f.value)}
              className={`h-10 rounded-lg text-sm font-semibold transition ${
                active ? `bg-white shadow-sm ${activeTone}` : 'text-slate-500 hover:text-navy-900'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
