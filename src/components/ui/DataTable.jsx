import React, { useState, useMemo } from 'react';
import { ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';

/**
 * DataTable
 * Clean institutional table on >= 768px desktop with search, column sorting, filters, and pagination;
 * renders crisp hairline-divided row cards on < 768px mobile.
 */
export const DataTable = ({
  rows = [],
  columns = [], // [{ key, label, sortable?, align?, render(row) }]
  searchPlaceholder = 'Search...',
  searchKeys = [], // string[] or fn(row) => string
  filters = [], // [{ id, label }]
  filterFn = null,
  renderMobileRow,
  onRowClick,
  pageSize = 20,
  emptyTitle = 'No matching records',
  headerRight = null,
  className = ''
}) => {
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState(filters[0]?.id || 'all');
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    let list = Array.isArray(rows) ? [...rows] : [];

    if (activeFilter && activeFilter !== 'all' && typeof filterFn === 'function') {
      list = list.filter((r) => filterFn(r, activeFilter));
    }

    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter((r) => {
        if (typeof searchKeys === 'function') {
          return String(searchKeys(r) || '').toLowerCase().includes(q);
        }
        return (searchKeys || []).some((k) => String(r?.[k] || '').toLowerCase().includes(q));
      });
    }

    if (sortKey) {
      list.sort((a, b) => {
        const av = a?.[sortKey] ?? '';
        const bv = b?.[sortKey] ?? '';
        const numA = Number(av);
        const numB = Number(bv);
        let cmp = 0;
        if (!Number.isNaN(numA) && !Number.isNaN(numB) && av !== '' && bv !== '') {
          cmp = numA - numB;
        } else {
          cmp = String(av).localeCompare(String(bv));
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
    }

    return list;
  }, [rows, activeFilter, filterFn, search, searchKeys, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const handleToggleSort = (key) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  return (
    <div className={`space-y-3 ${className}`}>
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={searchPlaceholder}
            className="w-full pl-9 pr-3.5 py-2.5 min-h-[44px] rounded-[10px] bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] text-[13px] text-[#0F2A4A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0E7C86]"
          />
        </div>
        {headerRight && <div className="shrink-0 flex items-center gap-2">{headerRight}</div>}
      </div>

      {filters.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {filters.map((f) => {
            const active = activeFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setActiveFilter(f.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 min-h-[36px] rounded-[8px] text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#0E7C86] text-white'
                    : 'bg-white dark:bg-[#111B2B] border border-[#E2E8F0] dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      )}

      {paged.length === 0 ? (
        <EmptyState title={emptyTitle} />
      ) : (
        <>
          {/* Mobile List (< 768px) */}
          <div className="md:hidden">
            <Card noPadding divided animate={false}>
              {paged.map((row, idx) =>
                typeof renderMobileRow === 'function' ? renderMobileRow(row, idx) : null
              )}
            </Card>
          </div>

          {/* Desktop Data Table (>= 768px) */}
          <Card noPadding animate={false} className="hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.02]">
                    {columns.map((col) => (
                      <th
                        key={col.key}
                        className={`px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400 ${
                          col.align === 'right' ? 'text-right' : 'text-left'
                        }`}
                      >
                        {col.sortable ? (
                          <button
                            type="button"
                            onClick={() => handleToggleSort(col.key)}
                            className="inline-flex items-center gap-1 hover:text-[#0F2A4A] dark:hover:text-white cursor-pointer"
                          >
                            <span>{col.label}</span>
                            <ArrowUpDown className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          col.label
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/[0.08]">
                  {paged.map((row, idx) => (
                    <tr
                      key={row.id || idx}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={`text-[13px] text-[#0F2A4A] dark:text-slate-100 ${
                        onRowClick
                          ? 'cursor-pointer hover:bg-slate-50/70 dark:hover:bg-white/[0.03]'
                          : ''
                      }`}
                    >
                      {columns.map((col) => (
                        <td
                          key={col.key}
                          className={`px-4 py-3 ${
                            col.align === 'right' ? 'text-right tabular-nums' : 'text-left'
                          }`}
                        >
                          {typeof col.render === 'function' ? col.render(row) : row?.[col.key] ?? '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1">
              <span className="tabular-nums">
                Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="w-9 h-9 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.08] bg-white dark:bg-[#111B2B] flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="w-9 h-9 rounded-[8px] border border-[#E2E8F0] dark:border-white/[0.08] bg-white dark:bg-[#111B2B] flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default DataTable;
