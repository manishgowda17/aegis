import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  ChevronDown,
  ShieldAlert,
  UserCheck,
  KeyRound,
  HeartHandshake,
  Banknote,
  MessageSquareWarning,
  ScanSearch,
  Dna,
  FileSearch,
  ShieldCheck,
  Cpu,
  Layers,
  CheckCircle2,
  LifeBuoy,
} from 'lucide-react';
import AegisNavbar from '../components/AegisNavbar';
import AegisShield from '../components/AegisShield';
import { SectionHeading } from '../components/DesignSystem';
import { AEGIS_MOTION, sectionReveal, staggerContainer, staggerItem } from '../components/MotionPrimitives';

const THREAT_CATEGORIES = [
  {
    title: 'AI Voice Impersonation',
    desc: 'Detects urgent emergency pleas and behavioral markers commonly paired with cloned family or executive voices.',
    icon: ShieldAlert,
  },
  {
    title: 'Social Engineering',
    desc: 'Surfaces psychological coercion including secrecy instructions, artificial time deadlines, and social isolation.',
    icon: MessageSquareWarning,
  },
  {
    title: 'Phishing & Credential Theft',
    desc: 'Identifies deceptive KYC links, OTP requests, password harvesting prompts, and suspicious remote-access installs.',
    icon: KeyRound,
  },
  {
    title: 'Financial Fraud',
    desc: 'Flags pressured wire transfers, UPI payment demands, fake investment promises, and upfront internship or courier fees.',
    icon: Banknote,
  },
  {
    title: 'Authority Impersonation',
    desc: 'Exposes fake police, cyber-cell, customs, RBI, bank compliance, and "digital arrest" intimidation scripts.',
    icon: UserCheck,
  },
  {
    title: 'Emotional Manipulation',
    desc: 'Pinpoints fabricated medical crises, accident panics, and relationship leverage used to bypass careful verification.',
    icon: HeartHandshake,
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Communication Analysis',
    desc: 'Submit suspicious transcripts, links, audio calls, videos, or screenshots across English, Kannada, and Hindi.',
    icon: ScanSearch,
  },
  {
    step: '02',
    title: 'Suspicious Pattern Identification',
    desc: 'Hybrid AI interpretation paired with deterministic rules isolates manipulation vectors and exact supporting phrases.',
    icon: Dna,
  },
  {
    step: '03',
    title: 'Contextual Threat Evaluation',
    desc: 'STOPLINE correlates requested actions, financial exposure, and prior Scam DNA indicators while separating severity from confidence.',
    icon: Layers,
  },
  {
    step: '04',
    title: 'Explainable Threat Assessment',
    desc: 'Triggers an actionable Safety Interlock, Trust Circle second-device check, and transparent Evidence Ledger report.',
    icon: FileSearch,
  },
];

const WHY_AEGIS = [
  {
    title: 'Evidence-Based Analysis',
    desc: 'Every flagged manipulation signal quotes exact words or metadata from your submitted input — never invented claims.',
  },
  {
    title: 'Context-Aware Detection',
    desc: 'Separates genuine bank alerts, delivery updates, and normal family chats from coercive impersonation demands.',
  },
  {
    title: 'Explainable Results',
    desc: 'Clearly separates Observed Evidence, AI Interpretation, Rule-Based Findings, and Unknown or Unverified facts.',
  },
  {
    title: 'Actionable Safety Recommendations',
    desc: 'Guides panicked or non-technical users through Calm Pause, Rescue Mode, Trust Circle verification, and India 1930 reporting.',
  },
];

const PIPELINE_STEPS = [
  {
    layer: '01 Intake Layer',
    title: 'Multimodal & Multilingual Validation',
    detail: 'Validates text transcripts, URLs, WAV/MP3/M4A audio, MP4/MOV/WebM video, and PNG/JPG/WEBP screenshots in memory without retaining raw media permanently.',
  },
  {
    layer: '02 Intelligence Layer',
    title: 'Gemini + Deterministic STOPLINE Hybrid Engine',
    detail: 'Uses structured Google Gemini extraction paired with deterministic safety-critical pattern rules to calibrate severity and model confidence independently.',
  },
  {
    layer: '03 Verification & Intelligence Layer',
    title: 'Trust Circle & Scam DNA Correlation',
    detail: 'Issues one-time, expiring out-of-band verification challenges for independent human confirmation and correlates redacted fraud indicators across incidents.',
  },
];

export default function LandingPage() {
  const shouldReduceMotion = useReducedMotion();

  const fadeUp = (delay) =>
    shouldReduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.45, delay, ease: AEGIS_MOTION.ease },
        };

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#1E293B]">
      {/* Sticky Minimal Horizontal Navigation */}
      <AegisNavbar />

      {/* A. HERO SECTION — Deep Navy #0B192C + Bold Manrope 800 */}
      <section className="relative overflow-hidden bg-[#0B192C] text-white">
        <div className="aegis-cyber-grid pointer-events-none absolute inset-0 opacity-70" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 right-[8%] h-[420px] w-[420px] rounded-full bg-[#1D4ED8]/20 blur-3xl"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-6">
              <motion.div
                {...fadeUp(0.05)}
                className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-[#60A5FA]"
              >
                AI-POWERED FRAUD INTELLIGENCE
              </motion.div>

              <motion.h1
                {...fadeUp(0.12)}
                className="font-display font-extrabold text-[42px] sm:text-6xl lg:text-[68px] leading-[1.03] tracking-[-0.03em] text-white"
              >
                Trust Less.
                <br />
                Verify More.
                <br />
                <span className="text-[#60A5FA]">Stay Protected.</span>
              </motion.h1>

              <motion.p
                {...fadeUp(0.22)}
                className="max-w-xl text-base sm:text-lg text-slate-300 leading-relaxed"
              >
                Detect AI-powered scams, identify suspicious communication patterns, and understand threats before they
                impact you.
              </motion.p>

              <motion.div {...fadeUp(0.32)} className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  to="/analyze"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-6 py-3.5 text-sm sm:text-[15px] font-semibold text-white transition-colors hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2 focus:ring-offset-[#0B192C]"
                >
                  Start Threat Analysis
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <a
                  href="#how-it-works"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-600/80 bg-white/5 px-6 py-3.5 text-sm sm:text-[15px] font-semibold text-white transition-colors hover:bg-white/10"
                >
                  Discover How It Works
                  <ChevronDown className="h-4 w-4 text-slate-300" />
                </a>
              </motion.div>

              <motion.div
                {...fadeUp(0.4)}
                className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-slate-800 pt-7 mt-4 max-w-2xl"
              >
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">STOPLINE</div>
                  <div className="mt-1 font-display text-[15px] font-semibold text-white">
                    Manipulation Interruption
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">TRUST CIRCLE</div>
                  <div className="mt-1 font-display text-[15px] font-semibold text-white">
                    Out-of-Band Verification
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">RESCUE MODE</div>
                  <div className="mt-1 font-display text-[15px] font-semibold text-emerald-400">
                    Plain-English Protection
                  </div>
                </div>
              </motion.div>
            </div>

            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.55, delay: 0.15, ease: AEGIS_MOTION.ease }}
              className="lg:col-span-5 flex items-center justify-center"
            >
              <AegisShield size={360} />
            </motion.div>
          </div>
        </div>
      </section>

      {/* B. THREAT CATEGORIES — Pure White #FFFFFF */}
      <section id="threat-categories" className="bg-[#FFFFFF] py-16 sm:py-24 border-b border-[#E2E8F0]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          <SectionHeading
            eyebrow="Threat Coverage"
            title="Built to Spot Modern Psychological Manipulation"
            description="Fraudsters rarely fail on persuasion alone — they combine fabricated identity with high-pressure psychological triggers across calls, texts, screenshots, and links."
            action={
              <Link to="/analyze" className="aegis-btn-secondary">
                Inspect a Communication
                <ArrowRight className="h-4 w-4 text-[#1D4ED8]" />
              </Link>
            }
          />

          <motion.div
            variants={staggerContainer}
            initial={shouldReduceMotion ? 'visible' : 'hidden'}
            whileInView="visible"
            viewport={{ once: true, margin: '-40px' }}
            className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
          >
            {THREAT_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <motion.div key={cat.title} variants={staggerItem} className="aegis-card-interactive p-6 space-y-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[#1D4ED8]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-[19px] sm:text-[21px] font-bold text-[#0B192C]">{cat.title}</h3>
                  <p className="text-[15px] text-[#1E293B]/80 leading-relaxed">{cat.desc}</p>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </section>

      {/* C. HOW AEGIS WORKS — Cool Alabaster #F8FAFC */}
      <section id="how-it-works" className="bg-[#F8FAFC] py-16 sm:py-24 border-b border-[#E2E8F0]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          <SectionHeading
            eyebrow="How AEGIS Works"
            title="Four Disciplined Steps From Intake to Protection"
            description="AEGIS moves beyond binary spam scores to isolate exactly how a message tries to pressure you and how to verify safely."
          />

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="aegis-card p-6 flex flex-col justify-between space-y-5">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B192C] text-white">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-400">STEP {item.step}</span>
                    </div>
                    <h3 className="font-display text-[19px] font-bold text-[#0B192C]">{item.title}</h3>
                    <p className="text-[15px] text-[#1E293B]/80 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* D. WHY AEGIS — Pure White #FFFFFF */}
      <section className="bg-[#FFFFFF] py-16 sm:py-24 border-b border-[#E2E8F0]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5 space-y-4">
              <div className="aegis-eyebrow">Why AEGIS</div>
              <h2 className="aegis-section-title">Designed for Evidence, Restraint, and Real-World Safety</h2>
              <p className="text-[15px] sm:text-base text-[#1E293B]/80 leading-relaxed">
                Your face can be copied and your voice can be cloned — so verification cannot rely on surface polish.
                AEGIS interrupts hasty decisions and pairs explainable diagnostics with out-of-band human checks.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <Link to="/rescue" className="aegis-btn-primary">
                  <LifeBuoy className="h-4 w-4" />
                  Open Rescue Mode
                </Link>
                <Link to="/red-team" className="aegis-btn-secondary">
                  View Red-Team Benchmark
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {WHY_AEGIS.map((pillar) => (
                <div key={pillar.title} className="aegis-card p-6 bg-[#F8FAFC] space-y-2">
                  <div className="flex items-center gap-2 text-[#1D4ED8]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <h3 className="font-display text-[19px] font-bold text-[#0B192C]">{pillar.title}</h3>
                  </div>
                  <p className="text-[15px] text-[#1E293B]/80 leading-relaxed">{pillar.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* E. TECHNOLOGY ARCHITECTURE (#about) — Cool Alabaster #F8FAFC */}
      <section id="about" className="bg-[#F8FAFC] py-16 sm:py-24 border-b border-[#E2E8F0]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          <SectionHeading
            eyebrow="Technology Architecture"
            title="Hybrid Intelligence Without Black-Box Guesswork"
            description="Every security determination combines async AI extraction, deterministic rule checks, and transparent evidence attribution."
          />

          <motion.div
            variants={sectionReveal}
            initial={shouldReduceMotion ? 'visible' : 'hidden'}
            whileInView="visible"
            viewport={{ once: true, margin: '-40px' }}
            className="grid grid-cols-1 gap-5 lg:grid-cols-3"
          >
            {PIPELINE_STEPS.map((node) => (
              <div key={node.layer} className="aegis-card p-7 space-y-3">
                <div className="inline-flex items-center gap-2 font-mono text-xs font-medium text-[#1D4ED8]">
                  <Cpu className="h-3.5 w-3.5" />
                  {node.layer}
                </div>
                <h3 className="font-display text-xl font-bold text-[#0B192C]">{node.title}</h3>
                <p className="text-[15px] text-[#1E293B]/80 leading-relaxed">{node.detail}</p>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* F. FINAL CALL TO ACTION */}
      <section className="bg-[#FFFFFF] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl bg-[#0B192C] px-6 py-12 sm:px-12 sm:py-16 text-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
            <div className="max-w-2xl space-y-3">
              <div className="font-mono text-xs font-medium uppercase tracking-widest text-[#60A5FA]">
                TRUST THE PERSON. VERIFY THE REQUEST.
              </div>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight">
                Inspect a Suspicious Message Before Anything Is Lost
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Run an immediate STOPLINE analysis, generate a single-use Trust Circle verification challenge, or switch
                to plain-English Rescue Mode.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3.5 shrink-0">
              <Link
                to="/analyze"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-6 py-3.5 text-sm font-semibold text-white hover:bg-blue-600 transition-colors"
              >
                Start Threat Analysis
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/dashboard"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-600 px-5 py-3.5 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
              >
                Open Overview
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* G. PROFESSIONAL FOOTER */}
      <footer className="bg-[#0B192C] text-slate-300 border-t border-slate-800">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <AegisShield size={28} compact />
                <span className="font-display text-lg font-extrabold text-white">AEGIS</span>
              </div>
              <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
                AI-Powered Fraud Detection and Protection Platform combining psychological manipulation interruption,
                transparent Evidence Ledgers, and Trust Circle verification.
              </p>
            </div>

            <div className="md:col-span-3 space-y-2.5 text-sm">
              <div className="font-mono text-xs uppercase tracking-wider text-slate-400">Workspace</div>
              <ul className="space-y-2">
                <li><Link to="/dashboard" className="hover:text-white transition-colors">Overview</Link></li>
                <li><Link to="/analyze" className="hover:text-white transition-colors">Analyze</Link></li>
                <li><Link to="/scam-dna" className="hover:text-white transition-colors">Threat Intelligence</Link></li>
                <li><Link to="/incidents" className="hover:text-white transition-colors">History</Link></li>
              </ul>
            </div>

            <div className="md:col-span-4 space-y-2.5 text-sm">
              <div className="font-mono text-xs uppercase tracking-wider text-slate-400">Safety &amp; Evaluation</div>
              <ul className="space-y-2">
                <li><Link to="/rescue" className="hover:text-white transition-colors">Rescue Mode &amp; India Helplines</Link></li>
                <li><Link to="/trusted" className="hover:text-white transition-colors">Trust Circle Verification</Link></li>
                <li><Link to="/verify" className="hover:text-white transition-colors">QR Identity Challenges</Link></li>
                <li><Link to="/red-team" className="hover:text-white transition-colors">Red-Team Evaluation</Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 border-t border-slate-800 pt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              AEGIS does not monitor private calls/chats automatically and never auto-executes banking actions.
            </span>
            <span className="font-mono">AEGIS Fraud Shield</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
