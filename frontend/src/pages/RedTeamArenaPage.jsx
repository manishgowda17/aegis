import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Crosshair,
  Play,
  CheckCircle2,
  XCircle,
  Info,
  Loader2,
  BarChart3,
} from 'lucide-react';
import { aegisApi } from '../services/api';
import { PageHeader } from '../components/DesignSystem';
import { SPRING_SNAPPY } from '../components/MotionPrimitives';

export default function RedTeamArenaPage() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('');

  const runEvaluation = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await aegisApi.runRedTeamEvaluation();
      setReport(data);
    } catch (err) {
      setError(err.message || 'Unable to run Red-Team Arena evaluation.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runEvaluation();
  }, []);

  const m = report?.metrics;
  const rows = (report?.results || []).filter(
    (r) => !outcomeFilter || r.outcome === outcomeFilter
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="AEGIS Red-Team Arena • Live Pipeline Evaluation"
        title="Red-Team Detection Benchmark"
        description="Runs the real AEGIS hybrid deterministic + STOPLINE pipeline across 36 labelled synthetic scam and legitimate scenarios and calculates live metrics."
        actions={
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            transition={SPRING_SNAPPY}
            type="button"
            disabled={loading}
            onClick={runEvaluation}
            className="aegis-btn-primary text-xs px-4 py-2.5"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            {loading ? 'Running Evaluation...' : 'Run Live Evaluation'}
          </motion.button>
        }
      />

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {m && (
        <>
          {/* Calculated Metrics Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <MetricTile label="Accuracy" value={`${(m.accuracy * 100).toFixed(1)}%`} tone="navy" />
            <MetricTile label="Precision" value={`${(m.precision * 100).toFixed(1)}%`} tone="blue" />
            <MetricTile label="Recall" value={`${(m.recall * 100).toFixed(1)}%`} tone="teal" />
            <MetricTile label="F1 Score" value={`${(m.f1_score * 100).toFixed(1)}%`} tone="blue" />
            <MetricTile label="False Positive Rate" value={`${(m.false_positive_rate * 100).toFixed(1)}%`} tone="amber" />
            <MetricTile label="False Negative Rate" value={`${(m.false_negative_rate * 100).toFixed(1)}%`} tone="red" />
          </div>

          {/* Confusion Matrix + Category Summary */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="aegis-card p-5 lg:col-span-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                <h2 className="font-display text-sm font-bold text-[#0F172A] uppercase tracking-wider">
                  Confusion Matrix ({m.total_cases} Cases)
                </h2>
                <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                  SYNTHETIC DATASET
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                  <div className="font-mono text-[11px] font-bold text-emerald-800">TRUE POSITIVE (TP)</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-emerald-950 tabular-nums">{m.tp}</div>
                  <div className="text-[11px] text-emerald-700">Scams correctly blocked</div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                  <div className="font-mono text-[11px] font-bold text-amber-800">FALSE POSITIVE (FP)</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-amber-950 tabular-nums">{m.fp}</div>
                  <div className="text-[11px] text-amber-700">Benign alerts flagged</div>
                </div>
                <div className="rounded-xl border border-red-200 bg-red-50/70 p-4">
                  <div className="font-mono text-[11px] font-bold text-red-800">FALSE NEGATIVE (FN)</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-red-950 tabular-nums">{m.fn}</div>
                  <div className="text-[11px] text-red-700">Subtle scams missed</div>
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4">
                  <div className="font-mono text-[11px] font-bold text-[#1E3A8A]">TRUE NEGATIVE (TN)</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">{m.tn}</div>
                  <div className="text-[11px] text-[#1E3A8A]">Genuine msgs allowed</div>
                </div>
              </div>
            </div>

            <div className="aegis-card p-5 lg:col-span-7 space-y-3">
              <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
                <BarChart3 className="h-4 w-4 text-[#2563EB]" />
                <h2 className="font-display text-sm font-bold text-[#0F172A] uppercase tracking-wider">
                  Scenario Category Accuracy
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-64 overflow-y-auto pr-1 text-xs">
                {report.category_summary.map((cs) => (
                  <div
                    key={cs.category}
                    className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2"
                  >
                    <span className="font-semibold text-[#0F172A] truncate pr-2">{cs.category}</span>
                    <span className="font-mono font-bold text-[#1E3A8A] tabular-nums shrink-0">
                      {cs.correct}/{cs.total}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Dataset & Model Limitations */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-1.5 text-xs text-slate-600">
            <div className="flex items-center gap-1.5 font-bold text-[#0F172A]">
              <Info className="h-4 w-4 text-[#2563EB]" />
              Dataset Disclosure &amp; Benchmark Limitations ({report.evaluation_mode})
            </div>
            <ul className="list-disc pl-5 space-y-1">
              {report.limitations.map((lim, i) => (
                <li key={i}>{lim}</li>
              ))}
            </ul>
          </div>

          {/* Per-Scenario Table */}
          <div className="aegis-card overflow-hidden">
            <div className="border-b border-[#E2E8F0] bg-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold text-[#0F172A]">
                All Labelled Test Cases ({rows.length})
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {['', 'TP', 'TN', 'FP', 'FN'].map((code) => (
                  <button
                    key={code || 'ALL'}
                    type="button"
                    onClick={() => setOutcomeFilter(code)}
                    className={`rounded-lg px-3 py-1 font-mono text-xs font-semibold transition-colors ${
                      outcomeFilter === code
                        ? 'bg-[#0F172A] text-white'
                        : 'border border-[#E2E8F0] bg-[#F8FAFC] text-slate-600 hover:text-[#0F172A]'
                    }`}
                  >
                    {code || 'ALL'}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">ID</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">Expected</th>
                    <th className="px-4 py-3 font-semibold">Actual</th>
                    <th className="px-4 py-3 font-semibold">Manipulation Signals</th>
                    <th className="px-4 py-3 font-semibold">Severity</th>
                    <th className="px-4 py-3 font-semibold text-right">Time</th>
                    <th className="px-4 py-3 font-semibold text-right">Outcome</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] bg-white">
                  {rows.map((r) => {
                    const ok = r.outcome === 'TP' || r.outcome === 'TN';
                    return (
                      <tr key={r.case_id} className="hover:bg-[#F8FAFC]/70">
                        <td className="px-4 py-3 font-mono font-bold text-[#1E3A8A] tabular-nums">{r.case_id}</td>
                        <td className="px-4 py-3 font-semibold text-[#0F172A] whitespace-nowrap">
                          <div>{r.category}</div>
                          <div className="text-[11px] font-normal text-slate-500 max-w-xs truncate">
                            {r.transcript_preview}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] font-semibold text-slate-700">
                          {r.expected_label || (r.expected_is_scam ? 'SCAM' : 'LEGITIMATE')}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] font-semibold text-[#0F172A]">
                          {r.predicted_label || (r.predicted_is_scam ? 'SCAM' : 'LEGITIMATE')}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#0F172A]">{r.fingerprint_label}</td>
                        <td className="px-4 py-3 font-mono font-bold tabular-nums">
                          {r.risk_severity} ({r.risk_score})
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                          {typeof r.analysis_ms === 'number' ? `${r.analysis_ms} ms` : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                              ok
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-red-50 text-red-700 border border-red-200'
                            }`}
                          >
                            {ok ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                            {r.outcome}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function MetricTile({ label, value, tone }) {
  const toneCls = {
    navy: 'text-[#0F172A]',
    blue: 'text-[#2563EB]',
    teal: 'text-[#0D9488]',
    amber: 'text-amber-700',
    red: 'text-red-700',
  }[tone] || 'text-[#0F172A]';

  return (
    <div className="aegis-card p-4">
      <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className={`mt-1 font-mono text-2xl font-bold tabular-nums ${toneCls}`}>{value}</div>
    </div>
  );
}
