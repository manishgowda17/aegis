import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const KIND_STYLE = {
  domain: { fill: '#EFF6FF', stroke: '#1E3A8A', text: '#1E3A8A', tag: 'DOM' },
  payment: { fill: '#F0FDFA', stroke: '#0D9488', text: '#0F766E', tag: 'PAY' },
  phone: { fill: '#F1F5F9', stroke: '#0F172A', text: '#0F172A', tag: 'TEL' },
  organization: { fill: '#EEF2FF', stroke: '#4F46E5', text: '#3730A3', tag: 'ORG' },
};

const RISK_STYLE = {
  CRITICAL: { fill: '#FEF2F2', stroke: '#DC2626', text: '#991B1B' },
  HIGH: { fill: '#FFFBEB', stroke: '#D97706', text: '#92400E' },
  MEDIUM: { fill: '#EFF6FF', stroke: '#2563EB', text: '#1E3A8A' },
  LOW: { fill: '#F0FDFA', stroke: '#0D9488', text: '#0F766E' },
};

function computeLayout(nodes, edges) {
  const width = 920;
  const height = 520;
  const cx = width / 2;
  const cy = height / 2;

  const indicatorNodes = nodes.filter((n) => n.kind !== 'incident');
  const incidentNodes = nodes.filter((n) => n.kind === 'incident');

  const degreeMap = {};
  const neighborsMap = {};
  edges.forEach((e) => {
    degreeMap[e.source] = (degreeMap[e.source] || 0) + 1;
    degreeMap[e.target] = (degreeMap[e.target] || 0) + 1;
    if (!neighborsMap[e.source]) neighborsMap[e.source] = [];
    if (!neighborsMap[e.target]) neighborsMap[e.target] = [];
    neighborsMap[e.source].push(e.target);
    neighborsMap[e.target].push(e.source);
  });

  // Sort indicators so shared hubs (degree >= 2) sit closer to center
  const sortedInds = [...indicatorNodes].sort((a, b) => (degreeMap[b.id] || 0) - (degreeMap[a.id] || 0));
  const sharedInds = sortedInds.filter((n) => (degreeMap[n.id] || 0) >= 2);
  const singleInds = sortedInds.filter((n) => (degreeMap[n.id] || 0) < 2);

  const pos = {};

  if (sharedInds.length === 1) {
    pos[sharedInds[0].id] = { x: cx, y: cy };
  } else {
    sharedInds.forEach((node, idx) => {
      const angle = (idx / Math.max(sharedInds.length, 1)) * Math.PI * 2 - Math.PI / 2;
      const rx = sharedInds.length <= 3 ? 95 : 135;
      const ry = sharedInds.length <= 3 ? 75 : 95;
      pos[node.id] = {
        x: cx + Math.cos(angle) * rx,
        y: cy + Math.sin(angle) * ry,
      };
    });
  }

  // Place incident nodes cleanly on an ellipse biased toward their shared indicators
  incidentNodes.forEach((node, idx) => {
    const baseAngle = (idx / Math.max(incidentNodes.length, 1)) * Math.PI * 2 - Math.PI / 2;
    const linked = (neighborsMap[node.id] || []).filter((id) => pos[id]);
    let targetAngle = baseAngle;
    if (linked.length > 0) {
      const avgX = linked.reduce((s, id) => s + pos[id].x, 0) / linked.length;
      const avgY = linked.reduce((s, id) => s + pos[id].y, 0) / linked.length;
      const dx = avgX - cx;
      const dy = avgY - cy;
      if (Math.hypot(dx, dy) > 12) {
        const pull = Math.atan2(dy, dx);
        // Blend base spread with pull so multiple nodes sharing one hub stay fanned out
        targetAngle = baseAngle * 0.65 + pull * 0.35;
      }
    }
    const rx = 285;
    const ry = 175;
    pos[node.id] = {
      x: cx + Math.cos(targetAngle) * rx,
      y: cy + Math.sin(targetAngle) * ry,
    };
  });

  // Place single-degree indicators neatly outside or near their parent incident
  singleInds.forEach((node, idx) => {
    const parentId = (neighborsMap[node.id] || [])[0];
    if (parentId && pos[parentId]) {
      const p = pos[parentId];
      const angle = Math.atan2(p.y - cy, p.x - cx) + ((idx % 3) - 1) * 0.22;
      pos[node.id] = {
        x: Math.max(58, Math.min(width - 58, p.x + Math.cos(angle) * 86)),
        y: Math.max(46, Math.min(height - 46, p.y + Math.sin(angle) * 68)),
      };
    } else {
      const angle = (idx / Math.max(singleInds.length, 1)) * Math.PI * 2;
      pos[node.id] = {
        x: cx + Math.cos(angle) * 190,
        y: cy + Math.sin(angle) * 130,
      };
    }
  });

  return { width, height, pos, neighborsMap, degreeMap };
}

export default function ScamDnaGraph({ nodes = [], edges = [], selectedNodeId = null, onSelectNode }) {
  const shouldReduceMotion = useReducedMotion();
  const [hoveredId, setHoveredId] = useState(null);

  const layout = useMemo(() => computeLayout(nodes, edges), [nodes, edges]);
  const focusId = hoveredId || selectedNodeId;
  const focusNeighbors = useMemo(() => {
    if (!focusId) return null;
    const set = new Set(layout.neighborsMap[focusId] || []);
    set.add(focusId);
    return set;
  }, [focusId, layout.neighborsMap]);

  if (nodes.length === 0) {
    return (
      <div className="aegis-card p-10 text-center text-sm text-slate-500">
        No matching incidents or indicators found for the active filters.
      </div>
    );
  }

  return (
    <div className="aegis-card overflow-hidden">
      <div className="bg-[#0B192C] px-5 py-3.5 text-white flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-bold uppercase tracking-wider">
            Indicator Correlation Canvas
          </h2>
          <p className="text-xs text-slate-300">
            Click any incident or infrastructure node to inspect evidence and shared correlations
          </p>
        </div>
        <div className="font-mono text-[11px] text-blue-200 tabular-nums">
          {nodes.length} NODES • {edges.length} LINKS
        </div>
      </div>

      <div className="p-4 bg-[#F8FAFC]">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-2 overflow-hidden">
          <svg
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="w-full h-auto select-none"
            role="img"
            aria-label="AEGIS Scam DNA Correlation Graph"
          >
            {/* Subtle spatial reference rings */}
            <circle cx={layout.width / 2} cy={layout.height / 2} r="130" fill="none" stroke="#E2E8F0" strokeDasharray="4 6" />
            <ellipse cx={layout.width / 2} cy={layout.height / 2} rx="295" ry="185" fill="none" stroke="#F1F5F9" strokeWidth="1.5" />

            {/* Edges */}
            {edges.map((edge, idx) => {
              const s = layout.pos[edge.source];
              const t = layout.pos[edge.target];
              if (!s || !t) return null;

              const isHighlighted =
                !focusId || edge.source === focusId || edge.target === focusId;
              const isConfirmed = edge.match_tier === 'CONFIRMED_SHARED_INDICATOR';
              const strokeColor = isConfirmed ? '#2563EB' : '#94A3B8';

              return (
                <g key={`${edge.source}-${edge.target}-${idx}`} opacity={isHighlighted ? 0.92 : 0.16}>
                  <line
                    x1={s.x}
                    y1={s.y}
                    x2={t.x}
                    y2={t.y}
                    stroke={strokeColor}
                    strokeWidth={isConfirmed ? 2.2 : 1.3}
                    strokeDasharray={isConfirmed ? undefined : '4 4'}
                  />
                  {!shouldReduceMotion && isConfirmed && isHighlighted && (
                    <motion.circle
                      r="2.6"
                      fill="#0D9488"
                      animate={{ cx: [s.x, t.x], cy: [s.y, t.y] }}
                      transition={{
                        duration: 3.2,
                        delay: (idx % 6) * 0.35,
                        repeat: Infinity,
                        ease: 'linear',
                      }}
                    />
                  )}
                </g>
              );
            })}

            {/* Nodes */}
            {nodes.map((node) => {
              const p = layout.pos[node.id];
              if (!p) return null;
              const isIncident = node.kind === 'incident';
              const isSelected = node.id === selectedNodeId;
              const isDimmed = focusNeighbors && !focusNeighbors.has(node.id);
              const degree = layout.degreeMap[node.id] || 0;

              const style = isIncident
                ? RISK_STYLE[node.risk_category] || RISK_STYLE.MEDIUM
                : KIND_STYLE[node.kind] || KIND_STYLE.organization;

              const shortText =
                node.label.length > 22 ? `${node.label.slice(0, 20)}..` : node.label;

              return (
                <g
                  key={node.id}
                  transform={`translate(${p.x}, ${p.y})`}
                  onClick={() => onSelectNode && onSelectNode(node)}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  opacity={isDimmed ? 0.25 : 1}
                  style={{ cursor: 'pointer', transition: 'opacity 180ms ease' }}
                >
                  {isSelected && (
                    <circle
                      r={isIncident ? 26 : 22}
                      fill="none"
                      stroke="#2563EB"
                      strokeWidth="2.5"
                      strokeDasharray="3 2"
                    />
                  )}

                  {isIncident ? (
                    <>
                      <circle
                        r="19"
                        fill={style.fill}
                        stroke={style.stroke}
                        strokeWidth={isSelected ? 2.5 : 1.8}
                      />
                      <text
                        y="3.5"
                        textAnchor="middle"
                        fill={style.text}
                        fontSize="9"
                        fontFamily="Geist Mono, monospace"
                        fontWeight="700"
                      >
                        {node.id.replace('INC-', '')}
                      </text>
                    </>
                  ) : (
                    <>
                      <rect
                        x="-22"
                        y="-14"
                        width="44"
                        height="28"
                        rx="7"
                        fill={style.fill}
                        stroke={style.stroke}
                        strokeWidth={degree >= 2 ? 2.2 : 1.5}
                      />
                      <text
                        y="3.5"
                        textAnchor="middle"
                        fill={style.text}
                        fontSize="9"
                        fontFamily="Geist Mono, monospace"
                        fontWeight="700"
                      >
                        {style.tag}
                        {degree >= 2 ? `·${degree}` : ''}
                      </text>
                    </>
                  )}

                  <text
                    y={isIncident ? 31 : 26}
                    textAnchor="middle"
                    fill="#0F172A"
                    fontSize="9.5"
                    fontFamily="DM Sans, sans-serif"
                    fontWeight="600"
                  >
                    {shortText}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Legend */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1 text-[11px] text-slate-600">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
              Critical Incident
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded border border-[#1E3A8A] bg-[#EFF6FF]" />
              Domain
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded border border-[#0D9488] bg-[#F0FDFA]" />
              Payment / UPI
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded border border-[#0F172A] bg-[#F1F5F9]" />
              Phone (Redacted)
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-5 bg-[#2563EB]" />
              Confirmed Shared Indicator
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-5 border-t border-dashed border-slate-400" />
              Contextual Link
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
