import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Volume2 } from 'lucide-react';

const DEFAULT_BARS = [24, 42, 68, 35, 78, 92, 54, 64, 86, 48, 72, 95, 60, 44, 82, 55, 70, 88, 38, 62, 74, 49, 65, 32];

export default function AudioWaveform({ file, isActive = false }) {
  const shouldReduceMotion = useReducedMotion();
  const [bars, setBars] = useState(DEFAULT_BARS);

  useEffect(() => {
    let cancelled = false;
    if (!file) {
      setBars(DEFAULT_BARS);
      return;
    }

    const extractAmplitude = async () => {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const buffer = await file.arrayBuffer();
        const ctx = new AudioCtx();
        const decoded = await ctx.decodeAudioData(buffer.slice(0));
        const channel = decoded.getChannelData(0);
        const count = 28;
        const blockSize = Math.max(1, Math.floor(channel.length / count));
        const peaks = [];
        for (let i = 0; i < count; i++) {
          let sum = 0;
          const start = i * blockSize;
          for (let j = 0; j < blockSize; j += Math.max(1, Math.floor(blockSize / 64))) {
            sum += Math.abs(channel[start + j] || 0);
          }
          const avg = sum / Math.max(1, Math.min(64, blockSize));
          peaks.push(Math.max(14, Math.min(100, Math.round(avg * 260))));
        }
        if (!cancelled) setBars(peaks);
        ctx.close();
      } catch {
        // Fallback to clean deterministic envelope based on file size when codec isn't browser-decodable
        const seedBars = Array.from({ length: 28 }, (_, i) => {
          const val = ((file.size + i * 37) % 72) + 20;
          return val;
        });
        if (!cancelled) setBars(seedBars);
      }
    };

    extractAmplitude();
    return () => {
      cancelled = true;
    };
  }, [file]);

  return (
    <div className="rounded-lg border border-[#E2E8F0] bg-[#0B192C] p-3 text-white">
      <div className="flex items-center justify-between mb-2 text-[11px] font-mono text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <Volume2 className="h-3.5 w-3.5 text-blue-400" />
          AUDIO SIGNAL ENVELOPE
        </span>
        <span>{isActive ? 'PROCESSING' : 'READY'}</span>
      </div>
      <div className="flex items-end justify-between gap-1 h-12">
        {bars.map((height, idx) => (
          <motion.div
            key={idx}
            className="flex-1 rounded-full bg-[#1D4ED8]"
            style={{ minWidth: '3px' }}
            animate={
              isActive && !shouldReduceMotion
                ? {
                    height: [`${Math.max(18, height * 0.5)}%`, `${height}%`, `${Math.max(22, height * 0.65)}%`],
                    backgroundColor: ['#1D4ED8', '#60A5FA', '#1D4ED8'],
                  }
                : { height: `${height}%`, backgroundColor: '#60A5FA' }
            }
            transition={
              isActive
                ? { duration: 0.7, delay: idx * 0.03, repeat: Infinity, ease: 'easeInOut' }
                : { duration: 0.35 }
            }
          />
        ))}
      </div>
    </div>
  );
}
