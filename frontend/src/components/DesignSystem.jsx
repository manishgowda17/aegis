import React from 'react';
import { Inbox } from 'lucide-react';

export function SectionHeading({ eyebrow, title, description, action = null, align = 'left' }) {
  return (
    <div
      className={`flex flex-wrap items-end justify-between gap-4 ${
        align === 'center' ? 'text-center justify-center flex-col items-center' : ''
      }`}
    >
      <div className={align === 'center' ? 'max-w-2xl' : 'max-w-2xl'}>
        {eyebrow && <div className="aegis-eyebrow mb-2">{eyebrow}</div>}
        <h2 className="aegis-section-title">{title}</h2>
        {description && (
          <p className="mt-2.5 text-[15px] sm:text-base text-[#1E293B]/85 leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, actions = null }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E8F0] pb-6">
      <div className="max-w-3xl space-y-1.5">
        {eyebrow && <div className="aegis-eyebrow">{eyebrow}</div>}
        <h1 className="aegis-page-title">{title}</h1>
        {description && (
          <p className="text-[15px] sm:text-base text-[#1E293B]/80 leading-relaxed pt-0.5">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 max-w-full">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action = null }) {
  return (
    <div className="aegis-card p-10 text-center flex flex-col items-center justify-center gap-3">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#1D4ED8]">
        <Icon className="h-5 w-5" />
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="font-display text-lg font-semibold text-[#0B192C]">{title}</h3>
        {description && <p className="text-sm text-[#1E293B]/75">{description}</p>}
      </div>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export function SkeletonCard({ rows = 3 }) {
  return (
    <div className="aegis-card p-6 space-y-3 animate-pulse" aria-busy="true" aria-label="Loading content">
      <div className="h-4 w-32 rounded bg-slate-200" />
      <div className="h-6 w-2/3 rounded bg-slate-200" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-3.5 w-full rounded bg-slate-100" />
      ))}
    </div>
  );
}
