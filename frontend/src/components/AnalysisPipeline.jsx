import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { CheckCircle2, Loader2, Circle, FileText, BrainCircuit, ShieldAlert, FileCheck2 } from 'lucide-react';
import { SPRING_SNAPPY } from './MotionPrimitives';

const STAGES = [
  { key: 'processing', label: 'Processing transcript' },
  { key: 'evaluating', label: 'Evaluating communication patterns' },
  { key: 'contextual', label: 'Assessing contextual indicators' },
  { key: 'report', label: 'Preparing investigation report' },
];

const STAGE_ICONS = [FileText, BrainCircuit, ShieldAlert, FileCheck2];

export default function AnalysisPipeline({ activeStageIndex = -1, hasError = false }) {
  const shouldReduceMotion = useReducedMotion();
  const isComplete = activeStageIndex >= 5;
  const isRunning = activeStageIndex >= 0 && activeStageIndex < 5 && !hasError;

  return (
    <div className="aegis-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold text-[#0B192C] uppercase tracking-wider">
            Investigation Pipeline
          </h3>
          <p className="text-xs text-[#1E293B]/70">
            {isComplete
              ? 'Investigation report completed from backend analysis.'
              : isRunning
              ? 'Running live backend evaluation — waiting for verified server response.'
              : 'Ready to analyze transcript, URL, audio, video, or screenshot evidence.'}
          </p>
        </div>
        <span
          className={`font-mono text-[11px] font-semibold uppercase tracking-wider ${
            hasError
              ? 'text-red-700'
              : isComplete
              ? 'text-emerald-700'
              : isRunning
              ? 'text-[#1D4ED8]'
              : 'text-slate-400'
          }`}
        >
          {hasError ? 'ATTENTION NEEDED' : isComplete ? 'COMPLETE' : isRunning ? 'ANALYZING' : 'STANDBY'}
        </span>
      </div>

      {/* Honest Indeterminate / Completed Track (no fabricated percentages) */}
      <div className="relative h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
        {isComplete && (
          <div className="h-full w-full rounded-full bg-emerald-600" />
        )}
        {hasError && !isComplete && (
          <div className="h-full w-full rounded-full bg-red-500/80" />
        )}
        {isRunning && (
          <motion.div
            className="absolute inset-y-0 w-1/3 rounded-full bg-[#1D4ED8]"
            animate={shouldReduceMotion ? { x: '100%' } : { x: ['-100%', '300%'] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {STAGES.map((stage, idx) => {
          const Icon = STAGE_ICONS[idx];
          const stageDone = isComplete;
          const stageActive = isRunning;

          return (
            <motion.div
              key={stage.key}
              animate={{
                borderColor: hasError
                  ? '#FCA5A5'
                  : stageDone
                  ? '#10B981'
                  : stageActive
                  ? '#1D4ED8'
                  : '#E2E8F0',
              }}
              transition={SPRING_SNAPPY}
              className={`rounded-xl border p-3.5 transition-colors ${
                stageDone
                  ? 'bg-emerald-50/50'
                  : stageActive
                  ? 'bg-[#F8FAFC]'
                  : 'bg-[#FFFFFF]'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-[10px] font-semibold text-slate-400">0{idx + 1}</span>
                {stageDone ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : stageActive ? (
                  <Loader2 className="h-4 w-4 text-[#1D4ED8] animate-spin" />
                ) : (
                  <Circle className="h-4 w-4 text-slate-300" />
                )}
              </div>
              <div className="flex items-center gap-2">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    stageDone ? 'text-emerald-700' : stageActive ? 'text-[#1D4ED8]' : 'text-slate-400'
                  }`}
                />
                <span className="text-xs font-semibold text-[#0B192C] leading-snug">{stage.label}</span>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
