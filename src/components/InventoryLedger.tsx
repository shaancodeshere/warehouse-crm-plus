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
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <button
          type="button"
          onClick={() => setShowCatalogue((v) => !v)}
          aria-expanded={showCatalogue}
          className="w-full flex items-center justify-between px-4 py-3 text-left text-xs font-display font-bold text-[#1A171A] hover:bg-[#F3F4F6]/60 cursor-pointer"
        >
          <span>
            Product Catalogue (26 SKUs) &amp; Case Footprint Reference
            <span className="ml-2 font-normal text-slate-500">
              2L: 13.5×13.5&quot; · 1L/750: 10.5×14&quot; · 500/250/GLS: 15×10&quot;
            </span>
          </span>
          {showCatalogue ? (
            <ChevronUp className="h-4 w-4 text-slate-500" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
          )}
        </button>

        {showCatalogue && (
          <div className="border-t border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-slate-50/60">
            {BRANDS.map((brand) => {
              const items = SKU_CATALOGUE.filter((s) => s.brand === brand);
              return (
                <div
                  key={brand}
                  className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1.5"
                >
                  <div className="text-xs font-bold text-slate-900 flex items-center justify-between">
                    <span>{brand}</span>
                    <span className="font-mono text-[10px] text-slate-500">
                      hue {items[0]?.hue}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {items.map((item) => (
                      <span
                        key={item.sku}
                        className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold border"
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
      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Active Floor Stacks ({visibleStacks.length})
          </h2>
          <div className="flex items-center gap-1.5 text-xs">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <label htmlFor="ledger-sort" className="text-slate-500">
              Sort:
            </label>
            <select
              id="ledger-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-800 cursor-pointer"
            >
              <option value="expiry">Earliest Expiry (FIFO)</option>
              <option value="pile">Pile ID</option>
              <option value="cases">Total Cases</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto max-h-72 panel-scroll">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500 border-b border-slate-200">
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
            <tbody className="divide-y divide-slate-100">
              {visibleStacks.map((s) => {
                const skuDef = SKU_MAP[s.sku];
                const isSelected = s.id === selectedStackId;
                return (
                  <tr
                    key={s.id}
                    onClick={() => onSelectStack(s.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-50/90' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-3 py-2 font-mono font-bold text-slate-900">{s.id}</td>
                    <td className="px-3 py-2">
                      <span
                        className="inline-block rounded px-1.5 py-0.5 font-mono text-[11px] font-bold border"
                        style={{
                          backgroundColor: skuDef ? getSkuFillHsl(skuDef) : '#64748b',
                          color: skuDef?.textColor ?? '#ffffff',
                          borderColor: skuDef?.borderColor ?? '#334155',
                        }}
                      >
                        {s.sku}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-600">
                      Z-{s.zoneId ?? '?'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-slate-900">
                      <strong>{s.totalCases}</strong>
                      <span className="ml-1 text-[11px] text-slate-500">
                        ({s.fullLayers}L{s.looseCases > 0 ? `+${s.looseCases}` : ''})
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-600">
                      {formatPlainDate(s.receivedDate)}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-600">
                      {formatPlainDate(s.mfgDate)}
                    </td>
                    <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                      {formatPlainDate(s.expiryDate)}
                    </td>
                    <td className="px-3 py-2">
                      {s.moveFirst ? (
                        <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                          MOVE FIRST
                        </span>
                      ) : (
                        <span className="font-mono text-[11px] text-slate-400">
                          #{s.fifoRank}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {s.status === 'pending' ? (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 border border-amber-300">
                          PENDING
                        </span>
                      ) : (
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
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
