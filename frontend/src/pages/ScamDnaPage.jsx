import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Dna,
  Search,
  RefreshCw,
  ShieldAlert,
  ArrowUpRight,
  Clock,
  Info,
  Layers,
} from 'lucide-react';
import { aegisApi } from '../services/api';
import ScamDnaGraph from '../components/ScamDnaGraph';
import { RiskBadge } from '../components/ThreatStatusBadge';
import { PageHeader } from '../components/DesignSystem';
import { SPRING_SNAPPY } from '../components/MotionPrimitives';

const INDICATOR_FILTERS = [
  { id: '', label: 'All Indicators' },
  { id: 'domain', label: 'Domains' },
  { id: 'payment', label: 'Payment Handles' },
  { id: 'phone', label: 'Phone Numbers' },
  { id: 'organization', label: 'Organizations' },
];

const CONFIDENCE_FILTERS = [
  { id: '', label: 'All Match Tiers' },
  { id: 'Confirmed shared indicator', label: 'Confirmed Shared Indicator' },
  { id: 'Strong indicator match', label: 'Strong Indicator Match' },
  { id: 'Potentially related', label: 'Potentially Related' },
];

export default function ScamDnaPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [indicatorType, setIndicatorType] = useState('');
  const [confidenceFilter, setConfidenceFilter] = useState('');
  const [selectedNode, setSelectedNode] = useState(null);

  const loadGraph = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await aegisApi.getScamDnaGraph({
        search: search.trim() || undefined,
        indicator_type: indicatorType || undefined,
        confidence_filter: confidenceFilter || undefined,
      });
      setData(res);
      if (res.nodes?.length > 0) {
        const keep = selectedNode && res.nodes.find((n) => n.id === selectedNode.id);
        setSelectedNode(keep || res.nodes[0]);
      } else {
        setSelectedNode(null);
      }
    } catch (err) {
      setError(err.message || 'Unable to load Scam DNA graph.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGraph();
  }, [indicatorType, confidenceFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadGraph();
  };

  const connectedEdges = selectedNode && data?.edges
    ? data.edges.filter((e) => e.source === selectedNode.id || e.target === selectedNode.id)
    : [];

  const nodeLookup = {};
  (data?.nodes || []).forEach((n) => {
    nodeLookup[n.id] = n;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="AEGIS Threat Intelligence • Cross-Incident Correlation"
        title="Threat Intelligence &amp; Scam DNA"
        description="Structured indicator correlation across analyzed incidents to uncover shared scam domains, payment handles, and masked phone patterns."
        actions={
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            transition={SPRING_SNAPPY}
            type="button"
            onClick={loadGraph}
            className="aegis-btn-secondary text-xs px-3.5 py-2"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Graph
          </motion.button>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="aegis-card p-4">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Correlated Campaigns
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {data?.campaigns?.length ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Grouped by deterministic indicator overlap
          </div>
        </div>
        <div className="aegis-card p-4">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Analyzed Incidents
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#1E3A8A] tabular-nums">
            {data?.total_incidents ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Includes live &amp; clearly labeled simulated samples
          </div>
        </div>
        <div className="aegis-card p-4">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Extracted Indicators
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0D9488] tabular-nums">
            {data?.total_indicators ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            PII-redacted domains, payments, phones &amp; entities
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="aegis-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="flex flex-1 min-w-[240px] items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search domain, payment handle, identity, phone, or incident ID..."
                className="w-full rounded-lg border border-[#E2E8F0] bg-white pl-9 pr-3 py-2 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <button type="submit" className="aegis-btn-primary text-xs px-4 py-2">
              Filter
            </button>
          </form>

          <select
            value={confidenceFilter}
            onChange={(e) => setConfidenceFilter(e.target.value)}
            aria-label="Filter by confidence tier"
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          >
            {CONFIDENCE_FILTERS.map((cf) => (
              <option key={cf.id} value={cf.id}>
                {cf.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {INDICATOR_FILTERS.map((item) => {
            const active = indicatorType === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setIndicatorType(item.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#1E3A8A] text-white'
                    : 'border border-[#E2E8F0] bg-[#F8FAFC] text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Main Graph + Node Evidence Inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-3">
          {loading && !data ? (
            <div className="aegis-card p-12 text-center text-sm text-slate-500">
              Correlating indicators across Evidence Vault...
            </div>
          ) : (
            <ScamDnaGraph
              nodes={data?.nodes || []}
              edges={data?.edges || []}
              selectedNodeId={selectedNode?.id || null}
              onSelectNode={setSelectedNode}
            />
          )}

          {data?.disclaimer && (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs text-slate-600 flex items-start gap-2.5">
              <Info className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
              <span>{data.disclaimer}</span>
            </div>
          )}
        </div>

        {/* Evidence Inspector Sidebar */}
        <div className="aegis-card p-5 lg:col-span-4 space-y-4 h-fit">
          <div className="border-b border-[#E2E8F0] pb-3 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-[#0F172A]">Node Evidence Inspector</h2>
              <p className="text-xs text-slate-500">Selected graph entity details</p>
            </div>
            {selectedNode?.is_simulated && (
              <span className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                SIMULATED
              </span>
            )}
          </div>

          {!selectedNode ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Click any node in the graph to inspect its extracted Scam DNA evidence.
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                  {selectedNode.kind} • {selectedNode.id}
                </div>
                <div className="mt-1 font-display text-base font-bold text-[#0F172A]">
                  {selectedNode.label}
                </div>
                {selectedNode.sublabel && (
                  <div className="mt-0.5 text-xs text-slate-600">{selectedNode.sublabel}</div>
                )}
              </div>

              {selectedNode.kind === 'incident' && selectedNode.risk_category && (
                <div className="flex flex-wrap items-center gap-2">
                  <RiskBadge
                    category={selectedNode.risk_category}
                    score={selectedNode.details?.risk_score ?? 0}
                  />
                  {selectedNode.campaign_id && (
                    <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#1E3A8A]">
                      {selectedNode.campaign_id}
                    </span>
                  )}
                </div>
              )}

              {selectedNode.details?.financial_amount && (
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                  <span className="text-slate-500">Requested Amount: </span>
                  <strong className="font-mono text-[#0F172A]">
                    {selectedNode.details.financial_amount}
                  </strong>
                </div>
              )}

              {selectedNode.details?.is_redacted && (
                <div className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-[11px] text-teal-900">
                  Sensitive digits/handles are partially redacted for privacy-preserving correlation.
                </div>
              )}

              <div className="space-y-2">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Connected Links ({connectedEdges.length})
                </div>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {connectedEdges.map((edge, idx) => {
                    const peerId = edge.source === selectedNode.id ? edge.target : edge.source;
                    const peer = nodeLookup[peerId];
                    if (!peer) return null;
                    return (
                      <button
                        key={`${peerId}-${idx}`}
                        type="button"
                        onClick={() => setSelectedNode(peer)}
                        className="w-full text-left rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs hover:border-[#2563EB]/50 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#0F172A] truncate">{peer.label}</span>
                          <span className="font-mono text-[10px] uppercase text-[#2563EB]">
                            {peer.kind}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedNode.kind === 'incident' && (
                <Link
                  to={`/incidents/${selectedNode.id}`}
                  className="aegis-btn-primary w-full justify-center text-xs py-2.5"
                >
                  Open Incident Dossier
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Campaigns & Timeline */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#1E3A8A]" />
          <h2 className="font-display text-lg font-bold text-[#0F172A]">
            Detected Campaign Clusters &amp; Timeline
          </h2>
        </div>

        {!data?.campaigns || data.campaigns.length === 0 ? (
          <div className="aegis-card p-6 text-xs text-slate-500 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-slate-400" />
            No multi-incident campaign clusters match your current filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {data.campaigns.map((camp) => (
              <div key={camp.campaign_id} className="aegis-card p-5 space-y-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#2563EB] tabular-nums">
                        {camp.campaign_id}
                      </span>
                      <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#1E3A8A]">
                        {camp.confidence_label}
                      </span>
                      {camp.is_simulated && (
                        <span className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                          SIMULATED DEMO
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 font-display text-base font-bold text-[#0F172A]">
                      {camp.campaign_name}
                    </h3>
                  </div>

                  <div className="text-right">
                    <div className="font-mono text-lg font-bold text-[#0D9488] tabular-nums">
                      {camp.correlation_score}%
                    </div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Similarity
                    </div>
                  </div>
                </div>

                {camp.evidence_summary && (
                  <p className="text-xs text-slate-700 leading-relaxed">{camp.evidence_summary}</p>
                )}

                {camp.shared_indicators?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {camp.shared_indicators.map((ind, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 font-mono text-[11px] text-[#0F172A]"
                      >
                        <span className="uppercase text-[10px] font-bold text-[#2563EB]">
                          {ind.type}:
                        </span>
                        {ind.label}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Clock className="h-3 w-3" />
                    {new Date(camp.first_observed).toLocaleDateString()} —{' '}
                    {new Date(camp.latest_observed).toLocaleDateString()}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {camp.related_incident_ids.map((incId) => (
                      <Link
                        key={incId}
                        to={`/incidents/${incId}`}
                        className="rounded border border-[#E2E8F0] bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1E3A8A] hover:border-[#2563EB]"
                      >
                        {incId}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
