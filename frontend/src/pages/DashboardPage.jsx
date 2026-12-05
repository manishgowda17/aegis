import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  ScanSearch,
  ShieldAlert,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { aegisApi } from '../services/api';
import ThreatMonitor from '../components/ThreatMonitor';
import AnimatedCounter, { MiniSparkline } from '../components/AnimatedCounter';
import IncidentTimeline from '../components/IncidentTimeline';
import { PageHeader } from '../components/DesignSystem';

const RISK_COLORS = {
  LOW: '#10B981',
  MEDIUM: '#D97706',
  HIGH: '#EA580C',
  CRITICAL: '#DC2626',
};

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [challenges, setChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCommandCenter = async () => {
    setLoading(true);
    setError('');
    try {
      const [statsData, challengeList] = await Promise.all([
        aegisApi.getDashboardStats(),
        aegisApi.listVerificationChallenges(false),
      ]);
      setStats(statsData);
      setChallenges(challengeList);
    } catch (err) {
      setError(err.message || 'Failed to load Command Center telemetry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCommandCenter();
  }, []);

  const expiredCount = challenges.filter((c) => c.status === 'EXPIRED').length;
  const pendingChallenges = challenges.filter((c) => c.status === 'PENDING');

  const kpiRows = stats
    ? [
        {
          label: 'Total Analyzed',
          value: stats.total_incidents,
          spark: [1, 2, 2, 3, stats.total_incidents],
          color: '#1D4ED8',
          icon: ShieldAlert,
        },
        {
          label: 'High / Critical',
          value: stats.high_risk_incidents,
          spark: [0, 1, 1, 2, stats.high_risk_incidents],
          color: '#DC2626',
          icon: AlertTriangle,
        },
        {
          label: 'Denied Impersonations',
          value: stats.denied_impersonation_requests,
          spark: [0, 0, 1, 1, stats.denied_impersonation_requests],
          color: '#DC2626',
          icon: AlertOctagon,
        },
        {
          label: 'Pending Verifications',
          value: stats.pending_verifications,
          spark: [0, 1, 0, 1, stats.pending_verifications],
          color: '#D97706',
          icon: Clock,
        },
        {
          label: 'Approved Requests',
          value: stats.approved_requests,
          spark: [0, 1, 1, 1, stats.approved_requests],
          color: '#10B981',
          icon: CheckCircle2,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <PageHeader
        eyebrow="AEGIS Command Overview • Trust the person. Verify the request."
        title="Security Command Overview"
        description="Real-time telemetry across analyzed communications, safety interlocks, and independent Trust Circle verifications."
        actions={
          <>
            <button type="button" onClick={loadCommandCenter} className="aegis-btn-secondary text-xs px-3 py-2">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <Link to="/rescue" className="aegis-btn-secondary text-xs px-3.5 py-2 border-emerald-300 text-emerald-900 bg-emerald-50/70">
              Rescue Mode
            </Link>
            <Link to="/analyze" className="aegis-btn-primary text-xs px-4 py-2">
              <ScanSearch className="h-4 w-4" />
              Analyze Threat
            </Link>
          </>
        }
      />

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>
      )}

      {loading && !stats ? (
        <div className="space-y-4">
          <div className="h-48 rounded-xl bg-slate-200/70 animate-pulse" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-5">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-28 rounded-xl bg-slate-200/70 animate-pulse" />
            ))}
          </div>
        </div>
      ) : (
        stats && (
          <>
            {/* Top Grid: Circular Threat Monitor + Verification Activity Summary */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <ThreatMonitor
                  totalIncidents={stats.total_incidents}
                  activeVerifications={stats.pending_verifications}
                  deniedCount={stats.denied_impersonation_requests}
                  highRiskCount={stats.high_risk_incidents}
                />
              </div>

              {/* Identity Verification Activity */}
              <div className="aegis-card p-6 lg:col-span-5 flex flex-col justify-between space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#0B192C]">
                      Identity Verification Activity
                    </h2>
                    <p className="text-xs text-slate-500">Live challenge state across sessions</p>
                  </div>
                  <Link to="/verify" className="text-xs font-semibold text-[#1D4ED8] hover:underline">
                    View Queue →
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
                    <div className="font-semibold text-amber-800">Pending Challenges</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-amber-900">
                      <AnimatedCounter value={stats.pending_verifications} />
                    </div>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                    <div className="font-semibold text-emerald-800">Approved Requests</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-emerald-900">
                      <AnimatedCounter value={stats.approved_requests} />
                    </div>
                  </div>
                  <div className="rounded-xl border border-red-200 bg-red-50/60 p-3.5">
                    <div className="font-semibold text-red-800">Denied Requests</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-red-900">
                      <AnimatedCounter value={stats.denied_impersonation_requests} />
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                    <div className="font-semibold text-[#1E293B]">Expired Challenges</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-[#0B192C]">
                      <AnimatedCounter value={expiredCount} />
                    </div>
                  </div>
                </div>

                {pendingChallenges.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-amber-900 truncate">
                      Active: {pendingChallenges[0].claimed_identity} ({pendingChallenges[0].short_code})
                    </span>
                    <Link
                      to={`/verify/${pendingChallenges[0].challenge_id}`}
                      className="font-bold text-[#1D4ED8] hover:underline shrink-0"
                    >
                      Inspect
                    </Link>
                  </div>
                )}
              </div>
            </div>

            {/* Precision KPI Strip with Counters & Sparklines */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {kpiRows.map((kpi, idx) => {
                const Icon = kpi.icon;
                return (
                  <motion.div
                    key={kpi.label}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: idx * 0.05 }}
                    className="aegis-card-interactive p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">{kpi.label}</span>
                      <Icon className="h-4 w-4" style={{ color: kpi.color }} />
                    </div>
                    <div className="flex items-end justify-between gap-2">
                      <div className="font-display text-3xl font-bold text-[#0B192C]">
                        <AnimatedCounter value={kpi.value} />
                      </div>
                      <MiniSparkline points={kpi.spark} color={kpi.color} />
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Bottom Split: Risk Distribution Chart + Animated Threat Activity Timeline */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="aegis-card p-6 lg:col-span-5">
                <div className="mb-4">
                  <h2 className="font-display text-base font-bold text-[#0B192C]">Risk Severity Distribution</h2>
                  <p className="text-xs text-slate-500">Analyzed incidents grouped by AI risk tier</p>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.risk_distribution} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#1E293B', fontWeight: 600 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '10px',
                          border: '1px solid #E2E8F0',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                        {stats.risk_distribution.map((entry) => (
                          <Cell key={entry.category} fill={RISK_COLORS[entry.category] || '#1D4ED8'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="aegis-card p-6 lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#0B192C]">Threat Activity Timeline</h2>
                    <p className="text-xs text-slate-500">Expand any timeline node to inspect forensic actions</p>
                  </div>
                  <Link
                    to="/incidents"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
                  >
                    All Incidents
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <IncidentTimeline incidents={stats.recent_incidents} />
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
}
