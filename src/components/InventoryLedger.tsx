'use client';

import { useState } from 'react';
import { ArrowUpDown, ChevronDown, ChevronUp } from 'lucide-react';
import { BRANDS, getSkuFillHsl, SKU_CATALOGUE, SKU_MAP } from '@/lib/catalogue';
import { formatPlainDate } from '@/lib/dates';
import type { StackComputed } from '@/lib/types';

interface InventoryLedgerProps {
  stacks: StackComputed[];
  selectedStackId: string | null;
  matchedStackIds: Set<string> | null;
  onSelectStack: (stackId: string) => void;
}

export function InventoryLedger({
  stacks,
  selectedStackId,
  matchedStackIds,
  onSelectStack,
}: InventoryLedgerProps) {
  const [sortBy, setSortBy] = useState<'expiry' | 'pile' | 'cases'>('expiry');
  const [showCatalogue, setShowCatalogue] = useState(false);

  const visibleStacks = stacks
    .filter((s) => (matchedStackIds ? matchedStackIds.has(s.id) : true))
    .sort((a, b) => {
      if (sortBy === 'expiry') {
        const cmp = a.expiryDate.localeCompare(b.expiryDate);
        return cmp !== 0 ? cmp : a.id.localeCompare(b.id, undefined, { numeric: true });
      }
      if (sortBy === 'cases') {
        return b.totalCases - a.totalCases;
      }
      return a.id.localeCompare(b.id, undefined, { numeric: true });
    });

  return (
    <section className="space-y-3" aria-label="FIFO Inventory Ledger and SKU Catalogue">
      {/* Collapsible 26-SKU Colour & Case Dimension Legend */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white dark:border-[#332F33] dark:bg-[#262326] shadow-xs overflow-hidden">
        <button
          type="button"
          onClick={() => setShowCatalogue((v) => !v)}
          aria-expanded={showCatalogue}
          className="w-full flex items-center justify-between px-4 py-3 text-left text-xs font-display font-bold text-[#1A171A] dark:text-[#F9FAFB] hover:bg-[#F3F4F6]/60 dark:hover:bg-white/[0.03] cursor-pointer"
        >
          <span>
            Product Catalogue (26 SKUs) &amp; Case Footprint Reference
            <span className="ml-2 font-normal text-[#4B5563] dark:text-[#9CA3AF]">
              2L: 13.5×13.5&quot; · 1L/750: 10.5×14&quot; · 500/250/GLS: 15×10&quot;
            </span>
          </span>
          {showCatalogue ? (
            <ChevronUp className="h-4 w-4 text-[#4B5563] dark:text-[#9CA3AF]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#4B5563] dark:text-[#9CA3AF]" aria-hidden="true" />
          )}
        </button>

        {showCatalogue && (
          <div className="border-t border-[#E5E7EB] dark:border-[#332F33] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-[#F3F4F6]/70 dark:bg-[#1A171A]">
            {BRANDS.map((brand) => {
              const items = SKU_CATALOGUE.filter((s) => s.brand === brand);
              return (
                <div
                  key={brand}
                  className="rounded-xl border border-[#E5E7EB] bg-white dark:border-[#332F33] dark:bg-[#262326] p-2.5 space-y-1.5"
                >
                  <div className="text-xs font-display font-bold text-[#1A171A] dark:text-[#F9FAFB] flex items-center justify-between">
                    <span>{brand}</span>
                    <span className="font-tabular text-[10px] text-[#4B5563] dark:text-[#9CA3AF]">
                      hue {items[0]?.hue}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {items.map((item) => (
                      <span
                        key={item.sku}
                        className="rounded px-1.5 py-0.5 font-tabular text-[10px] font-bold border"
                        style={{
                          backgroundColor: getSkuFillHsl(item),
                          color: item.textColor,
                          borderColor: item.borderColor,
                        }}
                        title={`${item.sku}: ${item.caseWidthIn}×${item.caseDepthIn} in (${item.bottleGrid} × ${item.bottleDiaIn}")`}
                      >
                        {item.sku}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* FIFO Active Stacks Table */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white dark:border-[#332F33] dark:bg-[#262326] shadow-xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] dark:border-[#332F33] px-4 py-2.5">
          <h2 className="font-display text-xs font-bold uppercase tracking-wider text-[#1A171A] dark:text-[#F9FAFB]">
            Active Floor Stacks ({visibleStacks.length})
          </h2>
          <div className="flex items-center gap-1.5 text-xs">
            <ArrowUpDown className="h-3.5 w-3.5 text-[#4B5563] dark:text-[#9CA3AF]" aria-hidden="true" />
            <label htmlFor="ledger-sort" className="text-[#4B5563] dark:text-[#9CA3AF]">
              Sort:
            </label>
            <select
              id="ledger-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-lg border border-[#E5E7EB] bg-[#F3F4F6] text-[#1A171A] dark:border-[#332F33] dark:bg-[#1A171A] dark:text-[#F9FAFB] px-2 py-1 text-xs font-semibold cursor-pointer"
            >
              <option value="expiry">Earliest Expiry (FIFO)</option>
              <option value="pile">Pile ID</option>
              <option value="cases">Total Cases</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto max-h-72 panel-scroll">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 bg-[#F3F4F6] dark:bg-[#1A171A] text-[11px] font-display font-semibold uppercase text-[#4B5563] dark:text-[#9CA3AF] border-b border-[#E5E7EB] dark:border-[#332F33]">
              <tr>
                <th className="px-3 py-2">Pile</th>
                <th className="px-3 py-2">SKU</th>
                <th className="px-3 py-2">Zone</th>
                <th className="px-3 py-2 text-right">Cases (Layers)</th>
                <th className="px-3 py-2">Received</th>
                <th className="px-3 py-2">Mfg</th>
                <th className="px-3 py-2">Expiry</th>
                <th className="px-3 py-2">FIFO</th>
                <th className="px-3 py-2">Approval</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#332F33]">
              {visibleStacks.map((s) => {
                const skuDef = SKU_MAP[s.sku];
                const isSelected = s.id === selectedStackId;
                return (
                  <tr
                    key={s.id}
                    onClick={() => onSelectStack(s.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#D9F93E]/25 dark:bg-[#D9F93E]/15'
                        : 'hover:bg-[#F3F4F6]/70 dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <td className="px-3 py-2 font-tabular font-bold text-[#1A171A] dark:text-[#F9FAFB]">
                      {s.id}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className="inline-block rounded px-1.5 py-0.5 font-tabular text-[11px] font-bold border"
                        style={{
                          backgroundColor: skuDef ? getSkuFillHsl(skuDef) : '#64748b',
                          color: skuDef?.textColor ?? '#ffffff',
                          borderColor: skuDef?.borderColor ?? '#334155',
                        }}
                      >
                        {s.sku}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-tabular text-[#4B5563] dark:text-[#9CA3AF]">
                      Z-{s.zoneId ?? '?'}
                    </td>
                    <td className="px-3 py-2 text-right font-tabular text-[#1A171A] dark:text-[#F9FAFB]">
                      <strong>{s.totalCases}</strong>
                      <span className="ml-1 text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                        ({s.fullLayers}L{s.looseCases > 0 ? `+${s.looseCases}` : ''})
                      </span>
                    </td>
                    <td className="px-3 py-2 font-tabular text-[#4B5563] dark:text-[#9CA3AF]">
                      {formatPlainDate(s.receivedDate)}
                    </td>
                    <td className="px-3 py-2 font-tabular text-[#4B5563] dark:text-[#9CA3AF]">
                      {formatPlainDate(s.mfgDate)}
                    </td>
                    <td className="px-3 py-2 font-tabular font-semibold text-[#1A171A] dark:text-[#F9FAFB]">
                      {formatPlainDate(s.expiryDate)}
                    </td>
                    <td className="px-3 py-2">
                      {s.moveFirst ? (
                        <span className="rounded bg-[#D9F93E] px-1.5 py-0.5 text-[10px] font-display font-black text-[#1A171A]">
                          MOVE FIRST
                        </span>
                      ) : (
                        <span className="font-tabular text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                          #{s.fifoRank}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {s.status === 'pending' ? (
                        <span className="rounded bg-amber-100 dark:bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-500/35">
                          PENDING
                        </span>
                      ) : (
                        <span className="rounded bg-emerald-50 dark:bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                          Approved
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
