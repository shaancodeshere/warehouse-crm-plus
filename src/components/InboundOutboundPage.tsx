'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  MapPinPlus,
  Plus,
  Trash2,
  Truck,
} from 'lucide-react';
import { BRANDS, getSkuFillHsl, SKU_CATALOGUE, SKU_MAP } from '@/lib/catalogue';
import { formatPlainDate, getTodayPlainDate } from '@/lib/dates';
import type {
  LoadLineItem,
  OutboundDelivery,
  ReceivedLoad,
  StackComputed,
  UserRole,
} from '@/lib/types';

interface InboundOutboundPageProps {
  effectiveRole: UserRole;
  loads: ReceivedLoad[];
  deliveries: OutboundDelivery[];
  stacks: StackComputed[];
  onSubmitLoad: (input: {
    supplier: string;
    poNumber: string;
    vehicleNumber: string;
    receivedDate: string;
    receivedTime: string;
    lineItems: LoadLineItem[];
  }) => Promise<void>;
  onPlaceOnMap: (load: ReceivedLoad, lineIndex: number) => void;
  onSubmitOutbound: (input: {
    customerRef: string;
    vehicleNumber: string;
    dispatchedDate: string;
    dispatchedTime: string;
    sourceStack: StackComputed;
    casesDispatched: number;
    followedFifo: boolean;
  }) => Promise<void>;
}

function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function InboundOutboundPage({
  effectiveRole,
  loads,
  deliveries,
  stacks,
  onSubmitLoad,
  onPlaceOnMap,
  onSubmitOutbound,
}: InboundOutboundPageProps) {
  const [activeTab, setActiveTab] = useState<'inbound' | 'outbound'>('inbound');
  const canWrite =
    effectiveRole === 'floor_manager' || effectiveRole === 'senior_manager';
  const isBilling = effectiveRole === 'billing_manager';

  // Inbound Form State
  const [supplier, setSupplier] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [receivedDate, setReceivedDate] = useState(() => getTodayPlainDate());
  const [receivedTime, setReceivedTime] = useState(() => getCurrentTimeHHMM());
  const [lineItems, setLineItems] = useState<LoadLineItem[]>([
    { sku: 'PEP-2L', casesReceived: 63, damagedOrShortCases: 0 },
  ]);
  const [inboundSaving, setInboundSaving] = useState(false);
  const [inboundError, setInboundError] = useState<string | null>(null);

  // Outbound Form State
  const activeStacks = useMemo(
    () => stacks.filter((s) => s.totalCases > 0),
    [stacks]
  );
  const availableSkus = useMemo(() => {
    const set = new Set(activeStacks.map((s) => s.sku));
    return SKU_CATALOGUE.filter((s) => set.has(s.sku));
  }, [activeStacks]);

  const [customerRef, setCustomerRef] = useState('');
  const [outVehicle, setOutVehicle] = useState('');
  const [outDate, setOutDate] = useState(() => getTodayPlainDate());
  const [outTime, setOutTime] = useState(() => getCurrentTimeHHMM());
  const [outSku, setOutSku] = useState(
    () => availableSkus[0]?.sku ?? 'PEP-2L'
  );
  const [selectedPileId, setSelectedPileId] = useState('');
  const [casesDispatched, setCasesDispatched] = useState(12);
  const [outSaving, setOutSaving] = useState(false);
  const [outError, setOutError] = useState<string | null>(null);

  // FIFO-sorted candidate piles for selected Outbound SKU
  const candidatePiles = useMemo(() => {
    return activeStacks
      .filter((s) => s.sku === outSku)
      .sort((a, b) => a.fifoRank - b.fifoRank);
  }, [activeStacks, outSku]);

  const chosenPile =
    candidatePiles.find((p) => p.id === selectedPileId) ??
    candidatePiles[0] ??
    null;

  const visibleDeliveries = useMemo(() => {
    if (isBilling) {
      return deliveries.filter((d) => d.status === 'approved');
    }
    return deliveries;
  }, [deliveries, isBilling]);

  const handleAddLine = () => {
    setLineItems((prev) => [
      ...prev,
      { sku: 'AQF-2L', casesReceived: 48, damagedOrShortCases: 0 },
    ]);
  };

  const handleRemoveLine = (idx: number) => {
    setLineItems((prev) =>
      prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
    );
  };

  const handleUpdateLine = (idx: number, patch: Partial<LoadLineItem>) => {
    setLineItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const handleInboundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInboundError(null);
    if (!supplier.trim() || !poNumber.trim() || !vehicleNumber.trim()) {
      setInboundError(
        'Supplier, Delivery Note / PO Number, and Vehicle Number are required.'
      );
      return;
    }
    const validLines = lineItems.filter((l) => l.casesReceived > 0);
    if (validLines.length === 0) {
      setInboundError('Add at least one SKU line item with cases received > 0.');
      return;
    }
    setInboundSaving(true);
    try {
      await onSubmitLoad({
        supplier,
        poNumber,
        vehicleNumber,
        receivedDate,
        receivedTime,
        lineItems: validLines,
      });
      setSupplier('');
      setPoNumber('');
      setVehicleNumber('');
      setLineItems([{ sku: 'PEP-2L', casesReceived: 63, damagedOrShortCases: 0 }]);
    } catch (err) {
      setInboundError(
        err instanceof Error ? err.message : 'Failed to log inbound load'
      );
    } finally {
      setInboundSaving(false);
    }
  };

  const handleOutboundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOutError(null);
    if (!chosenPile) {
      setOutError('No active pile available for the selected SKU.');
      return;
    }
    if (!customerRef.trim() || !outVehicle.trim()) {
      setOutError('Customer / Order Ref and Vehicle Number are required.');
      return;
    }
    const qty = Math.max(
      1,
      Math.min(chosenPile.totalCases, Math.floor(casesDispatched))
    );
    setOutSaving(true);
    try {
      await onSubmitOutbound({
        customerRef,
        vehicleNumber: outVehicle,
        dispatchedDate: outDate,
        dispatchedTime: outTime,
        sourceStack: chosenPile,
        casesDispatched: qty,
        followedFifo: chosenPile.moveFirst,
      });
      setCustomerRef('');
      setOutVehicle('');
    } catch (err) {
      setOutError(
        err instanceof Error ? err.message : 'Failed to log outbound delivery'
      );
    } finally {
      setOutSaving(false);
    }
  };

  return (
    <section aria-label="Inbound and Outbound Operations" className="space-y-4">
      {/* Header & Tabs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Inbound &amp; Outbound Movements
          </h2>
          <p className="text-xs text-slate-500">
            {isBilling
              ? 'View-only verified records (unapproved outbound dispatches excluded for billing).'
              : canWrite
                ? 'Document incoming supplier truck loads and FIFO-verified outbound deliveries.'
                : 'Read-only live view of supplier truck loads and outbound dispatches.'}
          </p>
        </div>

        <div
          className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold"
          role="tablist"
          aria-label="Movement direction tabs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'inbound'}
            onClick={() => setActiveTab('inbound')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 cursor-pointer transition-colors ${
              activeTab === 'inbound'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowDownToLine className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            <span>Inbound (Truck Loads · {loads.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'outbound'}
            onClick={() => setActiveTab('outbound')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 cursor-pointer transition-colors ${
              activeTab === 'outbound'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowUpFromLine className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
            <span>Outbound (Deliveries · {visibleDeliveries.length})</span>
          </button>
        </div>
      </div>

      {activeTab === 'inbound' ? (
        <div
          className={`grid gap-4 items-start ${
            canWrite
              ? 'grid-cols-1 lg:grid-cols-[380px_minmax(0,1fr)]'
              : 'grid-cols-1'
          }`}
        >
          {canWrite && (
            <form
              onSubmit={handleInboundSubmit}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3 text-xs"
            >
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                <Truck className="h-4 w-4 text-blue-600" aria-hidden="true" />
                <h3 className="text-sm font-bold text-slate-900">
                  Log Incoming Truck Load
                </h3>
              </div>

              <div>
                <label htmlFor="in-supplier" className="block font-semibold text-slate-700 mb-1">
                  Supplier
                </label>
                <input
                  id="in-supplier"
                  type="text"
                  required
                  value={supplier}
                  onChange={(e) => setSupplier(e.target.value)}
                  placeholder="e.g. Varun Beverages / PepsiCo"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="in-po" className="block font-semibold text-slate-700 mb-1">
                    PO / Delivery Note
                  </label>
                  <input
                    id="in-po"
                    type="text"
                    required
                    value={poNumber}
                    onChange={(e) => setPoNumber(e.target.value)}
                    placeholder="PO-2026-8841"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="in-vehicle" className="block font-semibold text-slate-700 mb-1">
                    Vehicle Number
                  </label>
                  <input
                    id="in-vehicle"
                    type="text"
                    required
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value)}
                    placeholder="MH-12-TR-4490"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="in-date" className="block font-semibold text-slate-700 mb-1">
                    Received Date
                  </label>
                  <input
                    id="in-date"
                    type="date"
                    required
                    value={receivedDate}
                    onChange={(e) => setReceivedDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="in-time" className="block font-semibold text-slate-700 mb-1">
                    Received Time
                  </label>
                  <input
                    id="in-time"
                    type="time"
                    required
                    value={receivedTime}
                    onChange={(e) => setReceivedTime(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-slate-900"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">
                    SKU Line Items ({lineItems.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleAddLine}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    Add Line
                  </button>
                </div>

                {lineItems.map((line, idx) => {
                  const netGood = Math.max(
                    0,
                    line.casesReceived - line.damagedOrShortCases
                  );
                  return (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-2"
                    >
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label={`Line ${idx + 1} SKU`}
                          value={line.sku}
                          onChange={(e) =>
                            handleUpdateLine(idx, { sku: e.target.value })
                          }
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-semibold text-slate-900"
                        >
                          {BRANDS.map((b) => (
                            <optgroup key={b} label={b}>
                              {SKU_CATALOGUE.filter((s) => s.brand === b).map((s) => (
                                <option key={s.sku} value={s.sku}>
                                  {s.sku}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                        {lineItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveLine(idx)}
                            aria-label={`Remove line ${idx + 1}`}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 items-end">
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                            Received
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={line.casesReceived}
                            onChange={(e) =>
                              handleUpdateLine(idx, {
                                casesReceived: Math.max(1, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 font-mono font-bold text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                            Damaged/Short
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={line.casesReceived}
                            value={line.damagedOrShortCases}
                            onChange={(e) =>
                              handleUpdateLine(idx, {
                                damagedOrShortCases: Math.max(
                                  0,
                                  Math.min(
                                    line.casesReceived,
                                    Number(e.target.value) || 0
                                  )
                                ),
                              })
                            }
                            className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-rose-700"
                          />
                        </div>
                        <div className="rounded-md bg-white border border-slate-200 px-2 py-1 text-right">
                          <div className="text-[9px] uppercase font-semibold text-slate-400">
                            Good
                          </div>
                          <div className="font-mono font-bold text-emerald-700">
                            {netGood}c
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {inboundError && (
                <p className="rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-2 text-[11px] font-medium text-rose-700">
                  {inboundError}
                </p>
              )}

              <button
                type="submit"
                disabled={inboundSaving}
                className="w-full rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {inboundSaving ? 'Saving Load...' : 'Save Received Load'}
              </button>
            </form>
          )}

          {/* Received Loads List */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3 text-xs">
            <h3 className="text-sm font-bold text-slate-900">
              Supplier Truck Loads ({loads.length})
            </h3>
            {loads.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
                No supplier truck loads logged yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {loads.map((load) => (
                  <div
                    key={load.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900 text-sm">
                          {load.supplier}
                        </div>
                        <div className="font-mono text-[11px] text-slate-600">
                          PO: <strong>{load.poNumber}</strong> · Vehicle:{' '}
                          <strong>{load.vehicleNumber}</strong> · Logged by{' '}
                          {load.loggedBy}
                        </div>
                      </div>
                      <div className="text-right font-mono text-[11px] text-slate-500">
                        <div>{formatPlainDate(load.receivedDate)}</div>
                        <div>{load.receivedTime}</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border-t border-slate-200 pt-2">
                      {load.lineItems.map((item, idx) => {
                        const skuDef = SKU_MAP[item.sku];
                        const netGood = Math.max(
                          0,
                          item.casesReceived - item.damagedOrShortCases
                        );
                        return (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-2 rounded-lg bg-white border border-slate-200 px-3 py-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="rounded px-1.5 py-0.5 font-mono text-[11px] font-bold border"
                                style={{
                                  backgroundColor: skuDef
                                    ? getSkuFillHsl(skuDef)
                                    : '#64748b',
                                  color: skuDef?.textColor ?? '#ffffff',
                                  borderColor: skuDef?.borderColor ?? '#334155',
                                }}
                              >
                                {item.sku}
                              </span>
                              <span className="font-mono font-bold text-slate-900">
                                {netGood} cases
                              </span>
                              {item.damagedOrShortCases > 0 && (
                                <span className="text-[10px] text-rose-600">
                                  (-{item.damagedOrShortCases} short/dmg)
                                </span>
                              )}
                            </div>

                            {item.placedOnMap ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-1 text-[10px] font-bold text-emerald-700 shrink-0">
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                Placed ({item.placedStackId})
                              </span>
                            ) : canWrite ? (
                              <button
                                type="button"
                                disabled={netGood <= 0}
                                onClick={() => onPlaceOnMap(load, idx)}
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer shrink-0"
                              >
                                <MapPinPlus className="h-3.5 w-3.5" aria-hidden="true" />
                                Place on Map
                              </button>
                            ) : (
                              <span className="text-[10px] font-medium text-slate-400">
                                Unplaced
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Outbound (Deliveries) Tab */
        <div
          className={`grid gap-4 items-start ${
            canWrite
              ? 'grid-cols-1 lg:grid-cols-[380px_minmax(0,1fr)]'
              : 'grid-cols-1'
          }`}
        >
          {canWrite && (
            <form
              onSubmit={handleOutboundSubmit}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3 text-xs"
            >
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                <ArrowUpFromLine className="h-4 w-4 text-blue-600" aria-hidden="true" />
                <h3 className="text-sm font-bold text-slate-900">
                  Log Outbound Delivery (FIFO)
                </h3>
              </div>

              <div>
                <label htmlFor="out-customer" className="block font-semibold text-slate-700 mb-1">
                  Customer / Order Ref
                </label>
                <input
                  id="out-customer"
                  type="text"
                  required
                  value={customerRef}
                  onChange={(e) => setCustomerRef(e.target.value)}
                  placeholder="e.g. Metro Cash & Carry · ORD-5109"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="out-vehicle" className="block font-semibold text-slate-700 mb-1">
                  Vehicle Number
                </label>
                <input
                  id="out-vehicle"
                  type="text"
                  required
                  value={outVehicle}
                  onChange={(e) => setOutVehicle(e.target.value)}
                  placeholder="MH-14-DL-8821"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="out-date" className="block font-semibold text-slate-700 mb-1">
                    Dispatch Date
                  </label>
                  <input
                    id="out-date"
                    type="date"
                    required
                    value={outDate}
                    onChange={(e) => setOutDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="out-time" className="block font-semibold text-slate-700 mb-1">
                    Dispatch Time
                  </label>
                  <input
                    id="out-time"
                    type="time"
                    required
                    value={outTime}
                    onChange={(e) => setOutTime(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="out-sku" className="block font-semibold text-slate-700 mb-1">
                  SKU
                </label>
                <select
                  id="out-sku"
                  value={outSku}
                  onChange={(e) => {
                    setOutSku(e.target.value);
                    setSelectedPileId('');
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-900"
                >
                  {availableSkus.map((s) => (
                    <option key={s.sku} value={s.sku}>
                      {s.sku} ({s.brand})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="out-pile" className="block font-semibold text-slate-700 mb-1">
                  Source Pile ID (Sorted by FIFO MOVE FIRST)
                </label>
                <select
                  id="out-pile"
                  value={chosenPile?.id ?? ''}
                  onChange={(e) => setSelectedPileId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono font-semibold text-slate-900"
                >
                  {candidatePiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id} · {p.totalCases}c · Exp {p.expiryDate}
                      {p.moveFirst ? ' ★ MOVE FIRST' : ` (#${p.fifoRank})`}
                    </option>
                  ))}
                </select>
                {chosenPile && !chosenPile.moveFirst && (
                  <p className="mt-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900 flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                    <span>
                      Non-FIFO pick! Pile <strong>{candidatePiles[0]?.id}</strong> is MOVE FIRST.
                    </span>
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="out-cases" className="block font-semibold text-slate-700 mb-1">
                  Cases Dispatched {chosenPile ? `(Max ${chosenPile.totalCases})` : ''}
                </label>
                <input
                  id="out-cases"
                  type="number"
                  min={1}
                  max={chosenPile?.totalCases ?? 1}
                  required
                  value={casesDispatched}
                  onChange={(e) =>
                    setCasesDispatched(
                      Math.max(
                        1,
                        Math.min(
                          chosenPile?.totalCases ?? 999,
                          Number(e.target.value) || 1
                        )
                      )
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono font-bold text-slate-900"
                />
              </div>

              {outError && (
                <p className="rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-2 text-[11px] font-medium text-rose-700">
                  {outError}
                </p>
              )}

              <button
                type="submit"
                disabled={outSaving || !chosenPile}
                className="w-full rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                {outSaving ? 'Dispatching...' : 'Dispatch & Deduct Cases'}
              </button>
            </form>
          )}

          {/* Outbound Deliveries Table */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3 text-xs">
            <h3 className="text-sm font-bold text-slate-900">
              Outbound Deliveries ({visibleDeliveries.length})
            </h3>
            {visibleDeliveries.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
                {isBilling
                  ? 'No Senior Manager-approved outbound deliveries recorded yet.'
                  : 'No outbound deliveries dispatched yet.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2">Customer / Order</th>
                      <th className="px-3 py-2">Vehicle</th>
                      <th className="px-3 py-2">Pile / SKU</th>
                      <th className="px-3 py-2 text-right">Cases</th>
                      <th className="px-3 py-2">FIFO</th>
                      <th className="px-3 py-2">Date / By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleDeliveries.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-semibold text-slate-900">
                          {d.customerRef}
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-600">
                          {d.vehicleNumber}
                        </td>
                        <td className="px-3 py-2 font-mono">
                          <strong>{d.sourcePileId}</strong> · {d.sku}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">
                          -{d.casesDispatched}c
                        </td>
                        <td className="px-3 py-2">
                          {d.followedFifo ? (
                            <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                              FIFO OK
                            </span>
                          ) : (
                            <span className="rounded bg-amber-100 border border-amber-300 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                              Override
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-[11px] text-slate-500">
                          <div className="font-mono">
                            {formatPlainDate(d.dispatchedDate)} {d.dispatchedTime}
                          </div>
                          <div>{d.loggedBy}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
