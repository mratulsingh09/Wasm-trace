'use client';

import React from 'react';
import { useWasmStore } from '@/store/useWasmStore';
import {
  Cpu,
  Layers,
  Activity,
  Terminal,
  ShieldCheck,
  ShieldAlert,
  Play,
  RotateCcw,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const currentStepIndex = useWasmStore((s) => s.currentStepIndex);
  const executionSteps = useWasmStore((s) => s.executionSteps);
  const isPlaying = useWasmStore((s) => s.isPlaying);
  const runtimeError = useWasmStore((s) => s.runtimeError);
  const compilationError = useWasmStore((s) => s.compilationError);

  return (
    <header className="h-12 bg-[#090d16] border-b border-slate-800/80 px-4 flex items-center justify-between select-none">
      {/* Brand & Title */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
            <Cpu className="w-4 h-4 text-white" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono font-bold text-sm tracking-wider text-slate-100">
              WASM<span className="text-cyan-400">TRACE</span>
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-indigo-950/80 text-indigo-300 border border-indigo-800/50">
              3D DEBUGGER
            </span>
          </div>
        </div>

        <div className="h-4 w-px bg-slate-800 mx-2 hidden sm:block" />

        <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-slate-400">
          <span>WebAssembly 3D Memory & Bytecode Execution Visualizer</span>
        </div>
      </div>

      {/* Telemetry Status Badges */}
      <div className="flex items-center gap-3">
        {/* Step Indicator */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#101726] border border-slate-800 text-xs font-mono">
          <Activity className="w-3.5 h-3.5 text-cyan-400" />
          <span className="text-slate-400">Step:</span>
          <span className="text-slate-200 font-semibold">
            {executionSteps.length > 0 ? currentStepIndex + 1 : 0} / {executionSteps.length}
          </span>
        </div>

        {/* Runtime Safety Badge */}
        {runtimeError || compilationError ? (
          <div className="flex items-center gap-1 px-2.5 py-1 rounded bg-rose-950/60 border border-rose-800/60 text-rose-300 text-xs font-mono">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
            <span className="hidden md:inline font-semibold">FAULT DETECTED</span>
          </div>
        ) : (
          <div className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-950/40 border border-emerald-800/40 text-emerald-400 text-xs font-mono">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="hidden md:inline font-semibold">MEMORY SAFE</span>
          </div>
        )}

        {/* Engine status */}
        <div className="flex items-center gap-2">
          <div
            className={`w-2 h-2 rounded-full ${
              isPlaying ? 'bg-cyan-400 animate-ping' : 'bg-slate-600'
            }`}
          />
          <span className="text-[11px] font-mono text-slate-400 uppercase hidden sm:inline">
            {isPlaying ? 'RUNNING' : 'STEPPED'}
          </span>
        </div>
      </div>
    </header>
  );
};
