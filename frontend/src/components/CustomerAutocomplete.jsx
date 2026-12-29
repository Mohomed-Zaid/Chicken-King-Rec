import { useEffect, useMemo, useRef, useState } from 'react';
import { Phone, User } from 'lucide-react';
import { formatLKR } from '../utils/format.js';

/**
 * Customer name input with live dropdown matching existing customers from the first letter.
 */
export default function CustomerAutocomplete({
  id,
  value,
  onChange,
  onSelectCustomer,
  customers = [],
  placeholder = 'Customer name',
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('touchstart', onDocClick);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('touchstart', onDocClick);
    };
  }, []);

  const matches = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return [];
    const starts = [];
    const contains = [];
    for (const c of customers) {
      const name = c.customer_name.toLowerCase();
      if (name.startsWith(q)) starts.push(c);
      else if (name.includes(q)) contains.push(c);
    }
    return [...starts, ...contains].slice(0, 8);
  }, [value, customers]);

  const showDropdown = open && value.trim().length >= 1 && matches.length > 0;

  return (
    <div ref={wrapRef} className="relative">
      <input
        id={id}
        type="text"
        autoComplete="off"
        autoCapitalize="words"
        placeholder={placeholder}
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        className={className}
        aria-expanded={showDropdown}
        aria-autocomplete="list"
      />

      {showDropdown && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl"
        >
          {matches.map((c) => (
            <li key={c.customer_name}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onSelectCustomer(c);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm transition hover:bg-navy-50"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 truncate font-semibold text-navy-900">
                    <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{c.customer_name}</span>
                  </p>
                  {c.phone && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                      <Phone className="h-3 w-3 shrink-0" />
                      {c.phone}
                    </p>
                  )}
                </div>
                {c.unpaid_balance > 0 && (
                  <span className="tabular shrink-0 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-600">
                    Due {formatLKR(c.unpaid_balance)}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
