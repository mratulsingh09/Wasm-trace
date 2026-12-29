'use client';

import React, { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { Stars, Grid } from '@react-three/drei';
import { InstancedMemoryGrid } from './InstancedMemoryGrid';
import { StackPointersVisualizer } from './StackPointersVisualizer';
import { CameraManager } from './CameraManager';
import { useWasmStore } from '@/store/useWasmStore';
import { Flame, Eye, Layers, Compass, AlertTriangle } from 'lucide-react';

export const MemoryScene: React.FC = () => {
  const hoveredAddress = useWasmStore((s) => s.hoveredAddress);
  const selectedAddress = useWasmStore((s) => s.selectedAddress);
  const memoryCells = useWasmStore((s) => s.memoryCells);
  const heatmapMode = useWasmStore((s) => s.heatmapMode);
  const toggleHeatmapMode = useWasmStore((s) => s.toggleHeatmapMode);
  const setSelectedAddress = useWasmStore((s) => s.setSelectedAddress);
  const runtimeError = useWasmStore((s) => s.runtimeError);

  const activeAddr = hoveredAddress ?? selectedAddress;
  const activeCell = activeAddr !== null ? memoryCells[activeAddr] : null;

  return (
    <div className="relative w-full h-full bg-[#070a12] overflow-hidden select-none">
      {/* 3D Canvas */}
      <Canvas
        shadows
        camera={{ position: [24, 28, 32], fov: 42 }}
        className="w-full h-full"
        gl={{ antialias: true, alpha: false }}
      >
        <color attach="background" args={['#070a12']} />
        
        {/* Ambient & Directional Lights */}
        <ambientLight intensity={0.4} />
        <directionalLight
          position={[25, 40, 20]}
          intensity={1.2}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
        />
        <pointLight position={[0, 15, 0]} intensity={0.8} color="#00f0ff" distance={45} />
        <pointLight position={[-15, 10, -15]} intensity={0.6} color="#a855f7" distance={40} />

        {/* Cyberpunk Environment Grid & Stars */}
        <Grid
          position={[0, -0.28, 0]}
          args={[80, 80]}
          cellSize={1.1}
          cellThickness={0.6}
          cellColor="#111c30"
          sectionSize={5.5}
          sectionThickness={1.2}
          sectionColor="#1e3a5f"
          fadeDistance={50}
        />
        <Stars radius={60} depth={30} count={1200} factor={3} saturation={0.5} fade speed={1} />

        {/* Memory Grid & Stack Pointers */}
        <Suspense fallback={null}>
          <InstancedMemoryGrid />
          <StackPointersVisualizer />
          <CameraManager />
        </Suspense>
      </Canvas>

      {/* Top HUD Bar: Canvas Mode & Diagnostics */}
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto bg-[#0b101d]/90 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-800/80 shadow-xl">
          <div className="flex items-center gap-1.5 text-xs font-mono font-medium text-slate-300">
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
            <span>3D LINEAR HEAP MATRIX</span>
            <span className="text-slate-500">|</span>
            <span className="text-slate-400 text-[11px]">32×32 (1024 Bytes)</span>
          </div>

          <div className="h-3.5 w-px bg-slate-700 mx-1" />

          {/* Heatmap Toggle */}
          <button
            onClick={toggleHeatmapMode}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono rounded transition-all ${
              heatmapMode
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm shadow-amber-500/20'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Flame className={`w-3.5 h-3.5 ${heatmapMode ? 'text-amber-400 animate-pulse' : 'text-slate-400'}`} />
            <span>{heatmapMode ? 'Heatmap: ON' : 'Heatmap'}</span>
          </button>
        </div>

        {/* Runtime OOB / Safety Indicator Alert */}
        {runtimeError && (
          <div className="pointer-events-auto flex items-center gap-2 bg-rose-950/80 border border-rose-500/60 backdrop-blur-md px-3.5 py-1.5 rounded-lg shadow-lg shadow-rose-900/30 text-rose-300 text-xs font-mono animate-bounce">
            <AlertTriangle className="w-4 h-4 text-rose-400" />
            <span className="font-semibold">SAFETY TRAP:</span>
            <span>{runtimeError}</span>
          </div>
        )}
      </div>

      {/* Active Cell Tooltip (Bottom Left) */}
      <div className="absolute bottom-3 left-3 pointer-events-auto">
        {activeCell ? (
          <div className="bg-[#0b101d]/95 backdrop-blur-md border border-slate-700/80 p-3 rounded-lg shadow-2xl font-mono text-xs text-slate-200 min-w-[220px]">
            <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-slate-800">
              <span className="text-cyan-400 font-bold tracking-wider">
                ADDR: 0x{activeCell.address.toString(16).padStart(4, '0').toUpperCase()}
              </span>
              <span className="text-slate-400 text-[11px]">#{activeCell.address}</span>
            </div>

            <div className="grid grid-cols-2 gap-y-1.5 text-[11px]">
              <span className="text-slate-400">Decimal Value:</span>
              <span className="text-emerald-400 font-semibold">{activeCell.value}</span>

              <span className="text-slate-400">Hex Byte:</span>
              <span className="text-indigo-400 font-semibold">
                0x{activeCell.value.toString(16).padStart(2, '0').toUpperCase()}
              </span>

              <span className="text-slate-400">ASCII Char:</span>
              <span className="text-amber-300 font-semibold">
                {activeCell.value >= 32 && activeCell.value <= 126
                  ? `'${String.fromCharCode(activeCell.value)}'`
                  : '<non-printable>'}
              </span>

              <span className="text-slate-400">Access Count:</span>
              <span className="text-cyan-300 font-semibold">{activeCell.accessCount}</span>

              <span className="text-slate-400">Current State:</span>
              <span
                className={`font-semibold uppercase text-[10px] px-1 py-0.5 rounded w-fit ${
                  activeCell.accessType === 'write'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : activeCell.accessType === 'read'
                    ? 'bg-cyan-500/20 text-cyan-400'
                    : activeCell.accessType === 'oob'
                    ? 'bg-rose-500/20 text-rose-400'
                    : 'text-slate-400'
                }`}
              >
                {activeCell.accessType}
              </span>
            </div>
          </div>
        ) : (
          <div className="bg-[#0b101d]/75 backdrop-blur-sm border border-slate-800 px-3 py-1.5 rounded-lg text-slate-400 text-xs font-mono flex items-center gap-2">
            <Eye className="w-3.5 h-3.5 text-slate-500" />
            <span>Hover or click any 3D memory cell to inspect</span>
          </div>
        )}
      </div>

      {/* Legend (Bottom Right) */}
      <div className="absolute bottom-3 right-3 pointer-events-auto bg-[#0b101d]/90 backdrop-blur-md border border-slate-800/80 px-3 py-2 rounded-lg text-[11px] font-mono shadow-xl">
        <div className="text-slate-400 mb-1.5 font-semibold text-[10px] uppercase tracking-wider">
          Cell State Legend
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-sm bg-[#141d2e] border border-slate-700" />
            <span className="text-slate-400">Free</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-sm bg-[#00f0ff] shadow-sm shadow-cyan-500/50" />
            <span className="text-cyan-300">Read</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-sm bg-[#10b981] shadow-sm shadow-emerald-500/50" />
            <span className="text-emerald-300">Write</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-sm bg-[#f43f5e] shadow-sm shadow-rose-500/50" />
            <span className="text-rose-400">OOB</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-sm bg-[#c084fc]" />
            <span className="text-purple-300">$SP</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-sm bg-[#fbbf24]" />
            <span className="text-amber-300">$FP</span>
          </div>
        </div>
      </div>
    </div>
  );
};
