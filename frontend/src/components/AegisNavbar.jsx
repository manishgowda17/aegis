import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import AegisShield from './AegisShield';
import { EASE_PREMIUM } from './MotionPrimitives';

export const PRIMARY_NAV_ITEMS = [
  { label: 'Overview', to: '/dashboard', type: 'route' },
  { label: 'Analyze', to: '/analyze', type: 'route' },
  { label: 'Threat Intelligence', to: '/scam-dna', type: 'route' },
  { label: 'History', to: '/incidents', type: 'route' },
  { label: 'How It Works', to: '/#how-it-works', hash: '#how-it-works', type: 'anchor' },
  { label: 'About', to: '/#about', hash: '#about', type: 'anchor' },
];

export const SUITE_LINKS = [
  { label: 'Trust Circle', to: '/trusted' },
  { label: 'Rescue Mode', to: '/rescue' },
  { label: 'Identity Verification', to: '/verify' },
  { label: 'Red-Team Arena', to: '/red-team' },
  { label: 'Preferences', to: '/settings' },
];

export default function AegisNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  const handleAnchorClick = (e, hash) => {
    if (location.pathname === '/') {
      e.preventDefault();
      const target = document.querySelector(hash);
      if (target) target.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' });
      setMobileOpen(false);
    } else {
      navigate(`/${hash}`);
    }
  };

  return (
    <header
      className={`sticky top-0 z-40 border-b border-[#E2E8F0] bg-[#FFFFFF]/95 backdrop-blur-md transition-shadow duration-200 ${
        scrolled ? 'shadow-aegis' : ''
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        {/* Left: AEGIS Brand Mark */}
        <Link
          to="/"
          className="flex items-center gap-2.5 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 rounded-lg"
        >
          <AegisShield size={30} compact />
          <div className="flex items-baseline gap-2">
            <span className="font-display text-lg font-extrabold tracking-tight text-[#0B192C]">AEGIS</span>
            <span className="hidden sm:inline font-mono text-[10px] font-medium uppercase tracking-widest text-slate-400">
              FRAUD SHIELD
            </span>
          </div>
        </Link>

        {/* Center: Minimal Horizontal Navigation */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-7">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const isActive =
              item.type === 'route'
                ? location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)
                : location.pathname === '/' && location.hash === item.hash;

            if (item.type === 'anchor') {
              return (
                <a
                  key={item.label}
                  href={item.to}
                  onClick={(e) => handleAnchorClick(e, item.hash)}
                  className={`relative py-5 text-[14.5px] font-medium transition-colors ${
                    isActive ? 'text-[#0B192C]' : 'text-[#1E293B]/75 hover:text-[#0B192C]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#1D4ED8]" />
                  )}
                </a>
              );
            }

            return (
              <NavLink
                key={item.label}
                to={item.to}
                className={`relative py-5 text-[14.5px] font-medium transition-colors ${
                  isActive ? 'text-[#0B192C] font-semibold' : 'text-[#1E293B]/75 hover:text-[#0B192C]'
                }`}
              >
                {item.label}
                {isActive && (
                  <motion.span
                    layoutId="aegis-top-nav-active"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#1D4ED8]"
                  />
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Right: Mobile Drawer Trigger */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#0B192C] hover:bg-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={shouldReduceMotion ? false : { height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={shouldReduceMotion ? undefined : { height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE_PREMIUM }}
            className="lg:hidden overflow-hidden border-t border-[#E2E8F0] bg-white"
          >
            <div className="mx-auto max-w-7xl px-4 py-4 space-y-4">
              <div className="space-y-1">
                <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400 px-3 pb-1">
                  Navigation
                </div>
                {PRIMARY_NAV_ITEMS.map((item) =>
                  item.type === 'anchor' ? (
                    <a
                      key={item.label}
                      href={item.to}
                      onClick={(e) => handleAnchorClick(e, item.hash)}
                      className="block rounded-lg px-3 py-2.5 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC] hover:text-[#0B192C]"
                    >
                      {item.label}
                    </a>
                  ) : (
                    <NavLink
                      key={item.label}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `block rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-[#F8FAFC] text-[#1D4ED8] font-semibold border-l-2 border-[#1D4ED8]'
                            : 'text-[#1E293B] hover:bg-[#F8FAFC]'
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  )
                )}
              </div>

              <div className="border-t border-[#E2E8F0] pt-3 space-y-1">
                <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400 px-3 pb-1">
                  Protection Suite
                </div>
                <div className="grid grid-cols-2 gap-1.5 px-1">
                  {SUITE_LINKS.map((sub) => (
                    <NavLink
                      key={sub.to}
                      to={sub.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                          isActive
                            ? 'bg-[#0B192C] text-white'
                            : 'border border-[#E2E8F0] bg-[#F8FAFC] text-[#1E293B]'
                        }`
                      }
                    >
                      {sub.label}
                    </NavLink>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
