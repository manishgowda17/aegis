import React from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { ShieldCheck, ArrowUpRight } from 'lucide-react';
import AegisNavbar, { SUITE_LINKS } from './AegisNavbar';
import ThreatIntelligenceCanvas from './ThreatIntelligenceCanvas';

export default function CommandSidebar({ children }) {
  const location = useLocation();

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF] text-[#1E293B] relative">
      {/* Unified Minimal Sticky Horizontal Navigation */}
      <AegisNavbar />

      {/* Restrained Secondary Protection Suite Utility Strip (Desktop) */}
      <div className="hidden lg:block relative z-30 border-b border-[#E2E8F0] bg-[#F8FAFC]/90">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-11 flex items-center justify-between gap-4 overflow-x-auto">
          <div className="flex items-center gap-5 shrink-0">
            <span className="font-mono text-[10px] font-medium uppercase tracking-widest text-slate-400">
              Protection Modules
            </span>
            <nav aria-label="Protection modules" className="flex items-center gap-4 sm:gap-6">
              {SUITE_LINKS.map((item) => {
                const isActive =
                  location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={`text-xs font-medium whitespace-nowrap transition-colors ${
                      isActive
                        ? 'text-[#1D4ED8] font-semibold'
                        : 'text-[#1E293B]/75 hover:text-[#0B192C]'
                    }`}
                  >
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <Link
            to="/analyze"
            className="hidden md:inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:text-[#0B192C] shrink-0 transition-colors"
          >
            New Investigation
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Subtle Ambient Background Layer */}
      <div className="flex-1 flex flex-col relative">
        <ThreatIntelligenceCanvas variant="workspace" />

        <main className="relative z-10 flex-1 mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      {/* Crisp Footer */}
      <footer className="relative z-10 border-t border-[#E2E8F0] bg-[#FFFFFF]">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3 text-xs text-[#1E293B]/70">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#1D4ED8]" />
            <span className="font-display font-bold text-[#0B192C]">AEGIS</span>
            <span>— AI-Powered Fraud Detection &amp; Protection Platform</span>
          </div>
          <span>Always confirm urgent payment or credential requests directly via a previously saved number.</span>
        </div>
      </footer>
    </div>
  );
}
