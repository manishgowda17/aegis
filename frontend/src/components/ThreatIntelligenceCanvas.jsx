import React from 'react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { AEGIS_MOTION } from './MotionPrimitives';

/**
 * AEGIS — CONTINUOUS DIGITAL THREAT INTELLIGENCE CANVAS
 *
 * Layer 1 — Base Atmosphere: Pure White (#FFFFFF) + Cool Alabaster (#F8FAFC),
 *           consistent top-left (#2563EB) to bottom-right (#0D9488) ambient lighting,
 *           and subtle scroll-blended topographic contours.
 * Layer 2 — Spatial Decorations: Floating translucent 3D glass sculptures,
 *           morphing liquid gradients, and concentric threat-intelligence orbits
 *           driven smoothly via useScroll + useSpring.
 */
export default function ThreatIntelligenceCanvas({ variant = 'workspace', scrollProgress: externalScroll }) {
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const rawProgress = externalScroll || scrollYProgress;
  const smoothScroll = useSpring(rawProgress, AEGIS_MOTION.springScroll);

  // Layer 1: Smooth contour opacity & subtle vertical drift (no abrupt resets)
  const topoY = useTransform(smoothScroll, [0, 1], [0, -32]);
  const topoOpacityUpper = useTransform(smoothScroll, [0, 0.5, 1], [0.9, 0.72, 0.55]);
  const topoOpacityLower = useTransform(smoothScroll, [0, 0.5, 1], [0.58, 0.92, 0.8]);

  // Layer 2: Gentle scroll-linked spatial depth & gradient evolution
  const liquidTopY = useTransform(smoothScroll, [0, 1], [0, 48]);
  const liquidTopOpacity = useTransform(smoothScroll, [0, 0.5, 1], [0.95, 0.75, 0.65]);
  const liquidBottomY = useTransform(smoothScroll, [0, 1], [0, -44]);
  const liquidBottomOpacity = useTransform(smoothScroll, [0, 0.5, 1], [0.7, 0.95, 0.85]);

  const sculptureRightY = useTransform(smoothScroll, [0, 1], [0, 38]);
  const sculptureLeftY = useTransform(smoothScroll, [0, 1], [0, -46]);
  const sculptureBridgeY = useTransform(smoothScroll, [0, 1], [-18, 28]);
  const orbitScrollRotate = useTransform(smoothScroll, [0, 1], [0, 24]);

  const isLanding = variant === 'landing';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none overflow-hidden select-none ${
        isLanding ? 'absolute inset-0 z-0' : 'fixed inset-0 z-0'
      }`}
    >
      {/* ================= LAYER 1: BASE ATMOSPHERE ================= */}
      <div
        className="absolute inset-0"
        style={{
          background: isLanding
            ? 'linear-gradient(180deg, rgba(248,250,252,0) 0%, rgba(248,250,252,0.92) 38%, #F8FAFC 55%, #FFFFFF 100%)'
            : 'radial-gradient(1250px 760px at 12% 6%, rgba(255, 255, 255, 0.98) 0%, rgba(248, 250, 252, 0.94) 58%, #F8FAFC 100%)',
        }}
      />

      {/* Consistent Directional Corner Lighting (Top-Left Trust Blue -> Bottom-Right Emerald Teal) */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(640px 420px at 8% 12%, rgba(37, 99, 235, 0.055) 0%, transparent 72%), radial-gradient(640px 440px at 92% 88%, rgba(13, 148, 136, 0.06) 0%, transparent 72%)',
        }}
      />

      {/* Continuous Topographic Contour Layer with smooth opacity transitions */}
      <motion.div
        style={shouldReduceMotion ? undefined : { y: topoY }}
        initial={shouldReduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: AEGIS_MOTION.durationSlow, ease: AEGIS_MOTION.ease }}
        className="absolute inset-0"
      >
        <svg viewBox="0 0 1440 1200" preserveAspectRatio="xMidYMid slice" className="h-full w-full" fill="none">
          <defs>
            <linearGradient id="aegisTopoCobaltGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1E3A8A" stopOpacity="0.11" />
              <stop offset="55%" stopColor="#2563EB" stopOpacity="0.07" />
              <stop offset="100%" stopColor="#0D9488" stopOpacity="0.09" />
            </linearGradient>
            <linearGradient id="aegisTopoTealGrad" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#0D9488" stopOpacity="0.11" />
              <stop offset="100%" stopColor="#1E3A8A" stopOpacity="0.05" />
            </linearGradient>
          </defs>

          {/* Upper / Mid continuous contours */}
          <motion.g style={shouldReduceMotion ? undefined : { opacity: topoOpacityUpper }} stroke="url(#aegisTopoCobaltGrad)" strokeWidth="1">
            <path d="M840 -30 C960 110, 1130 90, 1265 190 C1400 290, 1340 440, 1500 490" />
            <path d="M775 -30 C915 145, 1105 130, 1245 245 C1385 360, 1315 510, 1500 565" />
            <path d="M710 -30 C870 185, 1085 170, 1225 300 C1365 430, 1295 575, 1500 635" />
            <path d="M-40 310 C180 265, 340 375, 560 340 C780 305, 980 410, 1210 375 C1350 355, 1430 390, 1500 415" />
          </motion.g>

          <motion.path
            d="M808 -30 C938 128, 1118 110, 1255 218 C1392 326, 1328 475, 1500 528"
            stroke="#2563EB"
            strokeWidth="1.2"
            strokeDasharray="10 18"
            animate={
              shouldReduceMotion
                ? { strokeOpacity: 0.08 }
                : { strokeOpacity: [0.05, 0.14, 0.05], strokeDashoffset: [0, -112] }
            }
            transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
          />

          {/* Lower continuous contours */}
          <motion.g style={shouldReduceMotion ? undefined : { opacity: topoOpacityLower }} stroke="url(#aegisTopoTealGrad)" strokeWidth="1">
            <path d="M-40 690 C130 660, 240 755, 360 830 C480 905, 560 1030, 720 1230" />
            <path d="M-40 755 C120 725, 225 820, 340 895 C455 970, 520 1085, 655 1230" />
            <path d="M-40 820 C110 790, 205 885, 315 960 C425 1035, 480 1135, 590 1230" />
            <path d="M880 790 C1040 740, 1190 825, 1320 910 C1420 975, 1465 1045, 1510 1100" />
          </motion.g>

          <motion.path
            d="M-40 722 C125 692, 232 787, 350 862 C468 937, 540 1058, 688 1230"
            stroke="#0D9488"
            strokeWidth="1.2"
            strokeDasharray="8 20"
            animate={
              shouldReduceMotion
                ? { strokeOpacity: 0.08 }
                : { strokeOpacity: [0.05, 0.14, 0.05], strokeDashoffset: [0, 112] }
            }
            transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
          />
        </svg>
      </motion.div>

      {/* ================= LAYER 2: SPATIAL DECORATIONS ================= */}
      {/* Liquid Cobalt-to-Teal Morphing Gradient Shapes */}
      <motion.div
        style={shouldReduceMotion ? undefined : { y: liquidTopY, opacity: liquidTopOpacity }}
        animate={
          shouldReduceMotion
            ? undefined
            : {
                borderRadius: [
                  '44% 56% 62% 38% / 46% 38% 62% 54%',
                  '58% 42% 38% 62% / 54% 62% 38% 46%',
                  '44% 56% 62% 38% / 46% 38% 62% 54%',
                ],
                x: [0, 20, -10, 0],
              }
        }
        transition={{
          borderRadius: { duration: 20, repeat: Infinity, ease: 'easeInOut' },
          x: { duration: 24, repeat: Infinity, ease: 'easeInOut' },
        }}
        className={`absolute right-[-7%] h-[480px] w-[540px] blur-3xl ${isLanding ? 'top-[22%]' : '-top-32'}`}
      >
        <div
          className="h-full w-full rounded-[inherit]"
          style={{
            background:
              'linear-gradient(135deg, rgba(37, 99, 235, 0.11) 0%, rgba(13, 148, 136, 0.09) 55%, rgba(30, 58, 138, 0.05) 100%)',
          }}
        />
      </motion.div>

      <motion.div
        style={shouldReduceMotion ? undefined : { y: liquidBottomY, opacity: liquidBottomOpacity }}
        animate={
          shouldReduceMotion
            ? undefined
            : {
                borderRadius: [
                  '56% 44% 40% 60% / 58% 42% 58% 42%',
                  '40% 60% 55% 45% / 44% 58% 42% 56%',
                  '56% 44% 40% 60% / 58% 42% 58% 42%',
                ],
                x: [0, -18, 12, 0],
              }
        }
        transition={{
          borderRadius: { duration: 22, repeat: Infinity, ease: 'easeInOut' },
          x: { duration: 26, repeat: Infinity, ease: 'easeInOut' },
        }}
        className="absolute -bottom-36 left-[5%] h-[460px] w-[520px] blur-3xl"
      >
        <div
          className="h-full w-full rounded-[inherit]"
          style={{
            background:
              'linear-gradient(125deg, rgba(13, 148, 136, 0.095) 0%, rgba(37, 99, 235, 0.08) 55%, rgba(15, 23, 42, 0.03) 100%)',
          }}
        />
      </motion.div>

      {/* Threat Intelligence Orbits (smooth scroll-linked + continuous slow rotation) */}
      <motion.div
        style={shouldReduceMotion ? undefined : { rotate: orbitScrollRotate }}
        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: AEGIS_MOTION.durationSlow, ease: AEGIS_MOTION.ease }}
        className={`hidden md:block absolute -right-24 h-[520px] w-[520px] ${
          isLanding ? 'top-[32%]' : '-top-28'
        }`}
      >
        <svg viewBox="0 0 520 520" className="h-full w-full" fill="none">
          <circle cx="260" cy="260" r="230" stroke="#1E3A8A" strokeOpacity="0.08" strokeWidth="1" />
          <circle cx="260" cy="260" r="185" stroke="#0D9488" strokeOpacity="0.10" strokeWidth="1" strokeDasharray="4 10" />
          <circle cx="260" cy="260" r="138" stroke="#2563EB" strokeOpacity="0.08" strokeWidth="1" />

          <motion.g
            animate={shouldReduceMotion ? undefined : { rotate: 360 }}
            transition={{ duration: 46, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: '260px 260px' }}
          >
            <path
              d="M 260 30 A 230 230 0 0 1 464 155"
              stroke="#2563EB"
              strokeOpacity="0.20"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx="464" cy="155" r="3.2" fill="#2563EB" fillOpacity="0.32" />
          </motion.g>

          <motion.g
            animate={shouldReduceMotion ? undefined : { rotate: -360 }}
            transition={{ duration: 60, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: '260px 260px' }}
          >
            <path
              d="M 260 445 A 185 185 0 0 1 85 320"
              stroke="#0D9488"
              strokeOpacity="0.22"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <circle cx="85" cy="320" r="3" fill="#0D9488" fillOpacity="0.36" />
          </motion.g>
        </svg>
      </motion.div>

      {/* Floating Abstract 3D Sculptures */}
      {/* Sculpture 1: Faceted Glass Prism (positioned to bridge hero/canvas on landing, top-right on workspace) */}
      <motion.div
        style={shouldReduceMotion ? undefined : { y: isLanding ? sculptureBridgeY : sculptureRightY }}
        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.94 }}
        animate={
          shouldReduceMotion
            ? { opacity: 1 }
            : { opacity: 1, y: [0, -12, 0], rotate: [0, 3, 0] }
        }
        transition={{
          opacity: { duration: 0.85, delay: 0.15, ease: AEGIS_MOTION.ease },
          y: { duration: 14, repeat: Infinity, ease: 'easeInOut' },
          rotate: { duration: 18, repeat: Infinity, ease: 'easeInOut' },
        }}
        className={`hidden sm:block absolute right-[3%] w-56 h-56 lg:w-72 lg:h-72 ${
          isLanding ? 'top-[40%]' : 'top-16'
        }`}
      >
        <svg viewBox="0 0 280 280" className="h-full w-full drop-shadow-[0_24px_38px_rgba(30,58,138,0.10)]" fill="none">
          <defs>
            <linearGradient id="prismFaceA" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.78" />
              <stop offset="45%" stopColor="#2563EB" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#0D9488" stopOpacity="0.18" />
            </linearGradient>
            <linearGradient id="prismFaceB" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#1E3A8A" stopOpacity="0.17" />
              <stop offset="100%" stopColor="#0D9488" stopOpacity="0.08" />
            </linearGradient>
            <linearGradient id="prismEdge" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
              <stop offset="50%" stopColor="#2563EB" stopOpacity="0.30" />
              <stop offset="100%" stopColor="#0D9488" stopOpacity="0.28" />
            </linearGradient>
          </defs>
          <polygon
            points="150,24 246,96 212,216 92,232 48,118"
            fill="url(#prismFaceB)"
            stroke="url(#prismEdge)"
            strokeWidth="1.2"
          />
          <polygon
            points="150,24 246,96 144,148 48,118"
            fill="url(#prismFaceA)"
            stroke="#FFFFFF"
            strokeOpacity="0.88"
            strokeWidth="1.2"
          />
          <polygon
            points="144,148 246,96 212,216 92,232"
            fill="url(#prismFaceB)"
            stroke="url(#prismEdge)"
            strokeWidth="1"
          />
          <line x1="150" y1="24" x2="144" y2="148" stroke="#FFFFFF" strokeOpacity="0.88" strokeWidth="1.4" />
          <line x1="144" y1="148" x2="92" y2="232" stroke="#2563EB" strokeOpacity="0.24" strokeWidth="1" />
        </svg>
      </motion.div>

      {/* Sculpture 2: Layered Glass Torus & Diamond Core (bottom-left) */}
      <motion.div
        style={shouldReduceMotion ? undefined : { y: sculptureLeftY }}
        initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.94 }}
        animate={
          shouldReduceMotion
            ? { opacity: 1 }
            : { opacity: 1, y: [0, 12, 0], rotate: [0, -3.5, 0] }
        }
        transition={{
          opacity: { duration: 0.95, delay: 0.25, ease: AEGIS_MOTION.ease },
          y: { duration: 15, repeat: Infinity, ease: 'easeInOut' },
          rotate: { duration: 19, repeat: Infinity, ease: 'easeInOut' },
        }}
        className="hidden sm:block absolute bottom-14 left-[2%] w-60 h-60 lg:w-72 lg:h-72"
      >
        <svg viewBox="0 0 280 280" className="h-full w-full drop-shadow-[0_22px_34px_rgba(13,148,136,0.10)]" fill="none">
          <defs>
            <linearGradient id="torusGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0D9488" stopOpacity="0.18" />
              <stop offset="50%" stopColor="#2563EB" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.75" />
            </linearGradient>
            <linearGradient id="shardGrad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#1E3A8A" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#0D9488" stopOpacity="0.22" />
            </linearGradient>
          </defs>
          <ellipse
            cx="132"
            cy="148"
            rx="88"
            ry="44"
            transform="rotate(-24 132 148)"
            fill="none"
            stroke="url(#torusGrad)"
            strokeWidth="22"
          />
          <ellipse
            cx="132"
            cy="148"
            rx="88"
            ry="44"
            transform="rotate(-24 132 148)"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.72"
            strokeWidth="1.2"
          />
          <polygon
            points="162,62 214,124 162,196 110,124"
            fill="url(#shardGrad)"
            stroke="#FFFFFF"
            strokeOpacity="0.80"
            strokeWidth="1.2"
          />
          <line x1="162" y1="62" x2="162" y2="196" stroke="#FFFFFF" strokeOpacity="0.58" strokeWidth="1" />
        </svg>
      </motion.div>

      {/* Sculpture 3: Subtle Mid-Right Glass Shard */}
      <motion.div
        animate={shouldReduceMotion ? undefined : { y: [0, -9, 0], rotate: [0, 5, 0] }}
        transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
        className="hidden xl:block absolute top-[58%] right-[5%] w-28 h-28 opacity-80"
      >
        <svg viewBox="0 0 120 120" className="h-full w-full drop-shadow-[0_14px_24px_rgba(37,99,235,0.10)]" fill="none">
          <polygon
            points="60,10 106,46 86,104 34,104 14,46"
            fill="#2563EB"
            fillOpacity="0.07"
            stroke="#1E3A8A"
            strokeOpacity="0.18"
            strokeWidth="1.2"
          />
          <polygon
            points="60,10 106,46 60,64 14,46"
            fill="#0D9488"
            fillOpacity="0.09"
            stroke="#FFFFFF"
            strokeOpacity="0.78"
            strokeWidth="1"
          />
        </svg>
      </motion.div>
    </div>
  );
}
