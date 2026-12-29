'use client';

import React, { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { Navbar } from '@/components/Navbar';
import { EditorPanel } from '@/components/editor/EditorPanel';
import { InspectorPanel } from '@/components/inspector/InspectorPanel';
import { useWasmStore } from '@/store/useWasmStore';

// Dynamically import Three.js 3D Canvas to prevent SSR hydration mismatches
const MemoryScene = dynamic(
  () => import('@/components/canvas/MemoryScene').then((mod) => mod.MemoryScene),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex items-center justify-center bg-[#070a12] text-slate-500 font-mono text-xs">
        <div className="flex flex-col items-center gap-2">
          <div className="w-6 h-6 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
          <span>Initializing WebGL 3D Canvas...</span>
        </div>
      </div>
    ),
  }
);

export default function Home() {
  const compileAndRun = useWasmStore((s) => s.compileAndRun);

  // Initialize and run default sample on startup
  useEffect(() => {
    compileAndRun();
  }, [compileAndRun]);

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#080b11]">
      <Navbar />

      {/* 3-Panel Grid System */}
      <main className="flex-1 grid grid-cols-12 min-h-0">
        {/* Left Panel: Monaco Editor & Playback Timeline (4 cols / ~33%) */}
        <section className="col-span-12 md:col-span-4 lg:col-span-4 h-full min-h-0 overflow-hidden">
          <EditorPanel />
        </section>

        {/* Center Panel: 3D WebGL Canvas (5 cols / ~42%) */}
        <section className="col-span-12 md:col-span-5 lg:col-span-5 h-full min-h-0 relative border-r border-slate-800/80">
          <MemoryScene />
        </section>

        {/* Right Panel: State & Telemetry Inspector (3 cols / ~25%) */}
        <section className="col-span-12 md:col-span-3 lg:col-span-3 h-full min-h-0 overflow-hidden">
          <InspectorPanel />
        </section>
      </main>
    </div>
  );
}
