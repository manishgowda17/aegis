import React from 'react';
import { AnimatePresence } from 'framer-motion';
import { Outlet, useLocation } from 'react-router-dom';
import CommandSidebar from '../components/CommandSidebar';
import AnimatedPageTransition from '../components/AnimatedPageTransition';

/**
 * Persistent Workspace Layout: keeps CommandSidebar and ThreatIntelligenceCanvas
 * continuously mounted across route changes so background orbits, contours, and
 * glass sculptures never reset or flicker between views.
 */
export default function AppLayout({ children }) {
  const location = useLocation();

  return (
    <CommandSidebar>
      <AnimatePresence mode="wait">
        <AnimatedPageTransition key={location.pathname}>
          {children || <Outlet />}
        </AnimatedPageTransition>
      </AnimatePresence>
    </CommandSidebar>
  );
}
