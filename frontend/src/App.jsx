import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import AppLayout from './layouts/AppLayout';
import { ToastProvider } from './components/ToastBanner';
import LandingPage from './pages/LandingPage';
import DashboardPage from './pages/DashboardPage';
import ThreatAnalysisPage from './pages/ThreatAnalysisPage';
import IdentityVerificationPage from './pages/IdentityVerificationPage';
import FraudIncidentCenterPage from './pages/FraudIncidentCenterPage';
import TrustedIdentityPage from './pages/TrustedIdentityPage';
import ScamDnaPage from './pages/ScamDnaPage';
import RescueModePage from './pages/RescueModePage';
import RedTeamArenaPage from './pages/RedTeamArenaPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />

            {/* Persistent Shell Route preserving continuous background & sidebar motion */}
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/analyze" element={<ThreatAnalysisPage />} />
              <Route path="/verify" element={<IdentityVerificationPage />} />
              <Route path="/verify/:challengeId" element={<IdentityVerificationPage />} />
              <Route path="/incidents" element={<FraudIncidentCenterPage />} />
              <Route path="/incidents/:incidentId" element={<FraudIncidentCenterPage />} />
              <Route path="/trusted" element={<TrustedIdentityPage />} />
              <Route path="/trusted/:challengeId" element={<TrustedIdentityPage />} />
              <Route path="/scam-dna" element={<ScamDnaPage />} />
              <Route path="/rescue" element={<RescueModePage />} />
              <Route path="/rescue/:incidentId" element={<RescueModePage />} />
              <Route path="/red-team" element={<RedTeamArenaPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </MotionConfig>
  );
}
