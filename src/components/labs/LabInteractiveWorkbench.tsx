import React, { useMemo } from 'react';
import {
  Activity,
  Calculator,
  CheckSquare,
  ClipboardCopy,
  Code2,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Sliders,
  Trash2,
} from 'lucide-react';
import type { LabInteractiveConfig, LabInteractiveMetric, LabLedgerRow } from '../../types';

interface LabInteractiveWorkbenchProps {
  config: LabInteractiveConfig;
  workspaceState: Record<string, unknown>;
  onChange: (nextState: Record<string, unknown>) => void;
  onCaptureToResponse?: (summarySnippet: string) => void;
}

function evaluateMetricFormula(
  metric: LabInteractiveMetric,
  values: Record<string, number>
): number {
  const nums = Object.values(values);
  switch (metric.formula) {
    case 'ohms_current': {
      const v = values.voltage ?? values.v_in ?? values.vs ?? nums[0] ?? 5;
      const r = Math.max(values.resistance ?? values.r_load ?? values.r1 ?? nums[1] ?? 100, 1);
      // Returns current in mA when resistance is in Ohms and voltage in Volts
      return Number(((v / r) * 1000).toFixed(2));
    }
    case 'voltage_divider': {
      const vin = values.vin ?? values.v_in ?? values.voltage ?? nums[0] ?? 12;
      const r1 = Math.max(values.r1 ?? nums[1] ?? 1000, 1);
      const r2 = Math.max(values.r2 ?? nums[2] ?? 1000, 1);
      return Number(((vin * r2) / (r1 + r2)).toFixed(2));
    }
    case 'beam_stress': {
      const loadN = values.load ?? values.force ?? nums[0] ?? 500;
      const lengthM = values.length ?? values.span ?? nums[1] ?? 2;
      const sectionCm3 = Math.max(values.section_modulus ?? values.section ?? nums[2] ?? 40, 1);
      // Bending stress sigma = M / Z (converted to MPa)
      return Number((((loadN * lengthM) / 4) / (sectionCm3 * 1e-6) / 1e6).toFixed(2));
    }
    case 'roi_margin': {
      const revenue = values.revenue ?? values.price ?? nums[0] ?? 100000;
      const cost = values.cost ?? values.budget ?? nums[1] ?? 65000;
      return Number((((revenue - cost) / Math.max(cost, 1)) * 100).toFixed(1));
    }
    case 'titration_ph': {
      const acidMl = values.acid_ml ?? values.acid ?? nums[0] ?? 25;
      const baseMl = values.base_ml ?? values.base ?? nums[1] ?? 20;
      const diff = baseMl - acidMl;
      const ph = 7 + Math.tanh(diff / 4) * 5.2;
      return Number(Math.min(14, Math.max(0.5, ph)).toFixed(2));
    }
    case 'npv_simple': {
      const outlay = values.initial_investment ?? values.outlay ?? nums[0] ?? 100000;
      const cashflow = values.annual_cashflow ?? values.cashflow ?? nums[1] ?? 35000;
      const rate = (values.discount_rate ?? values.rate ?? nums[2] ?? 10) / 100;
      const years = Math.max(1, Math.round(values.years ?? nums[3] ?? 4));
      let pv = 0;
      for (let t = 1; t <= years; t++) {
        pv += cashflow / Math.pow(1 + rate, t);
      }
      return Math.round(pv - outlay);
    }
    case 'soil_npk_index': {
      const n = values.nitrogen ?? values.n ?? nums[0] ?? 60;
      const p = values.phosphorus ?? values.p ?? nums[1] ?? 40;
      const k = values.potassium ?? values.k ?? nums[2] ?? 50;
      const ph = values.soil_ph ?? values.ph ?? nums[3] ?? 6.5;
      const phPenalty = Math.abs(ph - 6.6) * 8;
      const raw = (Math.min(n, 100) * 0.4 + Math.min(p, 100) * 0.3 + Math.min(k, 100) * 0.3) - phPenalty;
      return Number(Math.max(0, Math.min(100, raw)).toFixed(1));
    }
    case 'sample_size': {
      const z = values.z_score ?? nums[0] ?? 1.96;
      const margin = Math.max((values.margin_error ?? nums[1] ?? 5) / 100, 0.01);
      const p = 0.5;
      return Math.ceil((z * z * p * (1 - p)) / (margin * margin));
    }
    case 'weighted_sum':
    default: {
      if (nums.length === 0) return 0;
      const sum = nums.reduce((acc, v, idx) => acc + v * (1 / (idx + 1)), 0);
      return Number(sum.toFixed(2));
    }
  }
}

export function LabInteractiveWorkbench({
  config,
  workspaceState,
  onChange,
  onCaptureToResponse,
}: LabInteractiveWorkbenchProps) {
  // 1. INTERACTIVE SIMULATION MODE
  if (config.mode === 'simulation') {
    const params = config.parameters ?? [];
    const metrics = config.outputMetrics ?? [];

    const currentValues = useMemo(() => {
      const stored = (workspaceState.simulationParams as Record<string, number> | undefined) ?? {};
      const out: Record<string, number> = {};
      for (const p of params) {
        out[p.key] = typeof stored[p.key] === 'number' ? stored[p.key] : p.defaultValue;
      }
      return out;
    }, [params, workspaceState.simulationParams]);

    const computedMetrics = useMemo(
      () =>
        metrics.map((m) => ({
          ...m,
          value: evaluateMetricFormula(m, currentValues),
        })),
      [metrics, currentValues]
    );

    const handleSliderChange = (key: string, val: number) => {
      onChange({
        ...workspaceState,
        simulationParams: {
          ...currentValues,
          [key]: val,
        },
      });
    };

    const handleReset = () => {
      const defaults: Record<string, number> = {};
      for (const p of params) defaults[p.key] = p.defaultValue;
      onChange({ ...workspaceState, simulationParams: defaults });
    };

    const handleCapture = () => {
      if (!onCaptureToResponse) return;
      const paramStr = params
        .map((p) => `${p.label}=${currentValues[p.key]}${p.unit ? ` ${p.unit}` : ''}`)
        .join(', ');
      const metricStr = computedMetrics
        .map((m) => `${m.label}=${m.value}${m.unit ? ` ${m.unit}` : ''}`)
        .join(', ');
      onCaptureToResponse(
        `[Simulation Reading] Inputs: ${paramStr} -> Outputs: ${metricStr}`
      );
    };

    return (
      <div className="rounded-[14px] bg-[#0B1A2E] border border-[#1E3A5F] p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[10px] bg-[#14B8A6]/15 border border-[#14B8A6]/35 flex items-center justify-center">
              <Sliders className="w-4 h-4 text-[#22D3EE]" />
            </div>
            <div>
              <h4 className="font-display text-sm font-bold text-[#F1F5F9]">
                Interactive Virtual Simulation Workbench
              </h4>
              {config.simulationFormulaHint && (
                <p className="text-xs text-[#94A3B8] mt-0.5">{config.simulationFormulaHint}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-[#132741] border border-[#1E3A5F] text-xs font-medium text-[#CBD5E1] hover:border-[#22D3EE]/50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
            {onCaptureToResponse && (
              <button
                type="button"
                onClick={handleCapture}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#14B8A6]/15 border border-[#14B8A6]/45 text-xs font-semibold text-[#22D3EE] hover:bg-[#14B8A6]/25 cursor-pointer"
              >
                <ClipboardCopy className="w-3.5 h-3.5" />
                <span>Log Reading to Submission</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              Control Parameters
            </p>
            {params.map((p) => (
              <div
                key={p.key}
                className="p-3.5 rounded-[10px] bg-[#132741]/70 border border-[#1E3A5F] space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor={`sim-${p.key}`} className="font-semibold text-[#F1F5F9]">
                    {p.label}
                  </label>
                  <span className="font-mono font-bold text-[#22D3EE] tabular-nums">
                    {currentValues[p.key]} {p.unit}
                  </span>
                </div>
                <input
                  id={`sim-${p.key}`}
                  type="range"
                  min={p.min}
                  max={p.max}
                  step={p.step}
                  value={currentValues[p.key]}
                  onChange={(e) => handleSliderChange(p.key, Number(e.target.value))}
                  className="w-full accent-[#14B8A6] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-[#64748B]">
                  <span>
                    {p.min} {p.unit}
                  </span>
                  <span>
                    {p.max} {p.unit}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              Live Computed Telemetry
            </p>
            {computedMetrics.map((m) => (
              <div
                key={m.key}
                className="p-4 rounded-[12px] bg-[#0F2138] border border-[#14B8A6]/35 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5">
                  <Activity className="w-4 h-4 text-[#14B8A6] shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-[#F1F5F9]">{m.label}</p>
                    <p className="text-[11px] text-[#94A3B8]">Computed in real time</p>
                  </div>
                </div>
                <span className="font-mono text-lg font-bold text-[#22D3EE] tabular-nums">
                  {m.value} <span className="text-xs font-normal text-[#94A3B8]">{m.unit}</span>
                </span>
              </div>
            ))}

            <div className="p-3.5 rounded-[10px] bg-[#132741]/40 border border-[#1E3A5F]">
              <label className="block text-[11px] font-semibold text-[#CBD5E1] mb-1.5">
                Lab Observation Notes
              </label>
              <textarea
                rows={3}
                value={String(workspaceState.observationNotes ?? '')}
                onChange={(e) =>
                  onChange({ ...workspaceState, observationNotes: e.target.value })
                }
                placeholder="Record readings across at least 2 parameter sweeps and explain observed trends..."
                className="w-full rounded-[8px] bg-[#0B1A2E] border border-[#1E3A5F] px-3 py-2 text-xs text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#14B8A6]"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. INTERACTIVE CODING WORKBENCH MODE
  if (config.mode === 'code') {
    const codeText =
      typeof workspaceState.code === 'string'
        ? workspaceState.code
        : (config.starterCode ?? '// Write your practical implementation here\n');
    const checkedAssertions = Array.isArray(workspaceState.checkedAssertions)
      ? (workspaceState.checkedAssertions as number[])
      : [];

    const toggleAssertion = (idx: number) => {
      const next = checkedAssertions.includes(idx)
        ? checkedAssertions.filter((i) => i !== idx)
        : [...checkedAssertions, idx];
      onChange({ ...workspaceState, code: codeText, checkedAssertions: next });
    };

    return (
      <div className="rounded-[14px] bg-[#0B1A2E] border border-[#1E3A5F] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[10px] bg-[#22D3EE]/15 border border-[#22D3EE]/35 flex items-center justify-center">
              <Code2 className="w-4 h-4 text-[#22D3EE]" />
            </div>
            <div>
              <h4 className="font-display text-sm font-bold text-[#F1F5F9]">
                Interactive Code Laboratory ({config.codeLanguage || 'Code'})
              </h4>
              <p className="text-xs text-[#94A3B8]">
                Draft, refactor, and verify your implementation before submitting for AI rubric review.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onChange({ ...workspaceState, code: config.starterCode ?? '' })
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] bg-[#132741] border border-[#1E3A5F] text-xs text-[#CBD5E1] hover:border-[#22D3EE]/50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Starter</span>
            </button>
            {onCaptureToResponse && (
              <button
                type="button"
                onClick={() =>
                  onCaptureToResponse(
                    `\`\`\`${(config.codeLanguage || '').toLowerCase()}\n${codeText}\n\`\`\``
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#14B8A6]/15 border border-[#14B8A6]/45 text-xs font-semibold text-[#22D3EE] hover:bg-[#14B8A6]/25 cursor-pointer"
              >
                <ClipboardCopy className="w-3.5 h-3.5" />
                <span>Copy Code to Submission</span>
              </button>
            )}
          </div>
        </div>

        <textarea
          rows={12}
          spellCheck={false}
          value={codeText}
          onChange={(e) => onChange({ ...workspaceState, code: e.target.value })}
          className="w-full font-mono text-xs leading-relaxed rounded-[10px] bg-[#061220] border border-[#1E3A5F] p-4 text-[#E2E8F0] focus:outline-none focus:border-[#14B8A6]"
        />

        {(config.expectedTestChecks?.length ?? 0) > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              Verification Checklist (Self-Check Before Grading)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {config.expectedTestChecks!.map((chk, idx) => {
                const checked = checkedAssertions.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggleAssertion(idx)}
                    className={`flex items-start gap-2 p-2.5 rounded-[8px] border text-left text-xs transition-colors cursor-pointer ${
                      checked
                        ? 'bg-[#14B8A6]/15 border-[#14B8A6]/50 text-[#F1F5F9]'
                        : 'bg-[#132741]/60 border-[#1E3A5F] text-[#CBD5E1] hover:border-[#22D3EE]/40'
                    }`}
                  >
                    <CheckSquare
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        checked ? 'text-[#14B8A6]' : 'text-[#64748B]'
                      }`}
                    />
                    <span>{chk}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // 3. INTERACTIVE DOUBLE-ENTRY ACCOUNTING LEDGER MODE
  if (config.mode === 'ledger') {
    const rows: LabLedgerRow[] = Array.isArray(workspaceState.ledgerRows)
      ? (workspaceState.ledgerRows as LabLedgerRow[])
      : (config.ledgerTemplateRows ?? [
          { account: 'Cash', category: 'Asset', debit: 0, credit: 0 },
        ]);

    const totals = useMemo(() => {
      const totalDebit = rows.reduce((sum, r) => sum + (Number(r.debit) || 0), 0);
      const totalCredit = rows.reduce((sum, r) => sum + (Number(r.credit) || 0), 0);
      const revenue = rows
        .filter((r) => r.category === 'Revenue')
        .reduce((sum, r) => sum + (Number(r.credit) || 0) - (Number(r.debit) || 0), 0);
      const expenses = rows
        .filter((r) => r.category === 'Expense')
        .reduce((sum, r) => sum + (Number(r.debit) || 0) - (Number(r.credit) || 0), 0);
      return {
        totalDebit,
        totalCredit,
        variance: totalDebit - totalCredit,
        netIncome: revenue - expenses,
      };
    }, [rows]);

    const updateRow = (index: number, patch: Partial<LabLedgerRow>) => {
      const next = rows.map((r, i) => (i === index ? { ...r, ...patch } : r));
      onChange({ ...workspaceState, ledgerRows: next });
    };

    const addRow = () => {
      onChange({
        ...workspaceState,
        ledgerRows: [
          ...rows,
          { account: 'New Account', category: 'Expense', debit: 0, credit: 0 },
        ],
      });
    };

    const removeRow = (index: number) => {
      if (rows.length <= 1) return;
      onChange({
        ...workspaceState,
        ledgerRows: rows.filter((_, i) => i !== index),
      });
    };

    return (
      <div className="rounded-[14px] bg-[#0B1A2E] border border-[#1E3A5F] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[10px] bg-[#F5B942]/15 border border-[#F5B942]/35 flex items-center justify-center">
              <Calculator className="w-4 h-4 text-[#F5B942]" />
            </div>
            <div>
              <h4 className="font-display text-sm font-bold text-[#F1F5F9]">
                Interactive Double-Entry Accounting Ledger
              </h4>
              <p className="text-xs text-[#94A3B8]">
                Adjust trial balance accounts and verify debits equal credits in real time.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={addRow}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] bg-[#132741] border border-[#1E3A5F] text-xs font-medium text-[#CBD5E1] hover:border-[#22D3EE]/50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Entry</span>
            </button>
            {onCaptureToResponse && (
              <button
                type="button"
                onClick={() => {
                  const summary = rows
                    .map((r) => `${r.account} (${r.category}): Dr ${r.debit} / Cr ${r.credit}`)
                    .join('; ');
                  onCaptureToResponse(
                    `[Ledger Summary] Total Debits=${totals.totalDebit}, Total Credits=${totals.totalCredit}, Variance=${totals.variance}, Net Income=${totals.netIncome}. Entries: ${summary}`
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#14B8A6]/15 border border-[#14B8A6]/45 text-xs font-semibold text-[#22D3EE] hover:bg-[#14B8A6]/25 cursor-pointer"
              >
                <ClipboardCopy className="w-3.5 h-3.5" />
                <span>Copy Ledger to Submission</span>
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#1E3A5F] text-[#94A3B8] text-left">
                <th className="py-2 pr-2 font-semibold">Account</th>
                <th className="py-2 px-2 font-semibold">Category</th>
                <th className="py-2 px-2 font-semibold text-right">Debit</th>
                <th className="py-2 px-2 font-semibold text-right">Credit</th>
                <th className="py-2 pl-2 w-8" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F]/60">
              {rows.map((row, idx) => (
                <tr key={idx}>
                  <td className="py-2 pr-2">
                    <input
                      type="text"
                      value={row.account}
                      onChange={(e) => updateRow(idx, { account: e.target.value })}
                      className="w-full rounded-[6px] bg-[#132741] border border-[#1E3A5F] px-2.5 py-1.5 text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <select
                      value={row.category}
                      onChange={(e) =>
                        updateRow(idx, {
                          category: e.target.value as LabLedgerRow['category'],
                        })
                      }
                      className="rounded-[6px] bg-[#132741] border border-[#1E3A5F] px-2 py-1.5 text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
                    >
                      <option value="Asset">Asset</option>
                      <option value="Liability">Liability</option>
                      <option value="Equity">Equity</option>
                      <option value="Revenue">Revenue</option>
                      <option value="Expense">Expense</option>
                    </select>
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="number"
                      min={0}
                      value={row.debit}
                      onChange={(e) => updateRow(idx, { debit: Number(e.target.value) || 0 })}
                      className="w-28 ml-auto block text-right font-mono rounded-[6px] bg-[#132741] border border-[#1E3A5F] px-2 py-1.5 text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="number"
                      min={0}
                      value={row.credit}
                      onChange={(e) => updateRow(idx, { credit: Number(e.target.value) || 0 })}
                      className="w-28 ml-auto block text-right font-mono rounded-[6px] bg-[#132741] border border-[#1E3A5F] px-2 py-1.5 text-xs text-[#F1F5F9] focus:outline-none focus:border-[#14B8A6]"
                    />
                  </td>
                  <td className="py-2 pl-2 text-right">
                    <button
                      type="button"
                      onClick={() => removeRow(idx)}
                      aria-label="Remove ledger entry"
                      className="p-1 text-[#94A3B8] hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#1E3A5F]">
          <div className="p-3 rounded-[10px] bg-[#132741]/70 border border-[#1E3A5F]">
            <p className="text-[11px] text-[#94A3B8]">Total Debits</p>
            <p className="font-mono text-sm font-bold text-[#F1F5F9] mt-0.5 tabular-nums">
              {totals.totalDebit.toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-[10px] bg-[#132741]/70 border border-[#1E3A5F]">
            <p className="text-[11px] text-[#94A3B8]">Total Credits</p>
            <p className="font-mono text-sm font-bold text-[#F1F5F9] mt-0.5 tabular-nums">
              {totals.totalCredit.toLocaleString()}
            </p>
          </div>
          <div
            className={`p-3 rounded-[10px] border ${
              totals.variance === 0
                ? 'bg-[#14B8A6]/12 border-[#14B8A6]/45'
                : 'bg-[#F5B942]/12 border-[#F5B942]/45'
            }`}
          >
            <p className="text-[11px] text-[#94A3B8]">Trial Balance Status</p>
            <p
              className={`font-mono text-sm font-bold mt-0.5 tabular-nums ${
                totals.variance === 0 ? 'text-[#14B8A6]' : 'text-[#F5B942]'
              }`}
            >
              {totals.variance === 0
                ? 'Balanced (0)'
                : `Off by ${Math.abs(totals.variance).toLocaleString()}`}
            </p>
          </div>
          <div className="p-3 rounded-[10px] bg-[#132741]/70 border border-[#1E3A5F]">
            <p className="text-[11px] text-[#94A3B8]">Computed Net Income</p>
            <p className="font-mono text-sm font-bold text-[#22D3EE] mt-0.5 tabular-nums">
              {totals.netIncome.toLocaleString()}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 4. STRUCTURED DOMAIN WORKSHEET MODE (Law IRAC, Business Case, Design Audit, Research, Education, Operations)
  const prompts = config.worksheetPrompts ?? [
    {
      key: 'analysis',
      label: 'Problem & Scenario Analysis',
      placeholder: 'Analyze the scenario, constraints, and key domain evidence...',
    },
    {
      key: 'deliverable',
      label: 'Structured Practical Deliverable',
      placeholder: 'Draft your concrete solution, protocol, or recommendation...',
    },
  ];
  const worksheetFields = (workspaceState.worksheetFields as Record<string, string> | undefined) ?? {};

  const handleFieldChange = (key: string, val: string) => {
    onChange({
      ...workspaceState,
      worksheetFields: {
        ...worksheetFields,
        [key]: val,
      },
    });
  };

  const handleAssemble = () => {
    if (!onCaptureToResponse) return;
    const compiled = prompts
      .map((p) => `## ${p.label}\n${(worksheetFields[p.key] || '').trim() || '(Not filled yet)'}`)
      .join('\n\n');
    onCaptureToResponse(compiled);
  };

  return (
    <div className="rounded-[14px] bg-[#0B1A2E] border border-[#1E3A5F] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-[10px] bg-[#14B8A6]/15 border border-[#14B8A6]/35 flex items-center justify-center">
            <FileSpreadsheet className="w-4 h-4 text-[#14B8A6]" />
          </div>
          <div>
            <h4 className="font-display text-sm font-bold text-[#F1F5F9]">
              Structured Practical Lab Workspace
            </h4>
            <p className="text-xs text-[#94A3B8]">
              Complete each domain section below, then compile into your graded deliverable.
            </p>
          </div>
        </div>
        {onCaptureToResponse && (
          <button
            type="button"
            onClick={handleAssemble}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#14B8A6]/15 border border-[#14B8A6]/45 text-xs font-semibold text-[#22D3EE] hover:bg-[#14B8A6]/25 cursor-pointer"
          >
            <ClipboardCopy className="w-3.5 h-3.5" />
            <span>Compile into Practical Submission</span>
          </button>
        )}
      </div>

      <div className="space-y-3.5">
        {prompts.map((item) => (
          <div key={item.key} className="space-y-1.5">
            <label
              htmlFor={`ws-${item.key}`}
              className="block text-xs font-semibold text-[#E2E8F0]"
            >
              {item.label}
            </label>
            <textarea
              id={`ws-${item.key}`}
              rows={3}
              value={worksheetFields[item.key] ?? ''}
              onChange={(e) => handleFieldChange(item.key, e.target.value)}
              placeholder={item.placeholder}
              className="w-full rounded-[10px] bg-[#132741]/70 border border-[#1E3A5F] px-3.5 py-2.5 text-xs text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-[#14B8A6]"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
