'use client';

import React, { useRef, useEffect } from 'react';
import Editor, { OnMount } from '@monaco-editor/react';
import type * as Monaco from 'monaco-editor';
import { useWasmStore, SAMPLE_PROGRAMS } from '@/store/useWasmStore';
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  RotateCcw,
  Sparkles,
  Terminal,
  Activity,
  Gauge,
  Code2,
} from 'lucide-react';

export const EditorPanel: React.FC = () => {
  const code = useWasmStore((s) => s.code);
  const setCode = useWasmStore((s) => s.setCode);
  const activeSampleId = useWasmStore((s) => s.activeSampleId);
  const loadSample = useWasmStore((s) => s.loadSample);

  const isCompiling = useWasmStore((s) => s.isCompiling);
  const compilationError = useWasmStore((s) => s.compilationError);
  const compileAndRun = useWasmStore((s) => s.compileAndRun);

  const executionSteps = useWasmStore((s) => s.executionSteps);
  const currentStepIndex = useWasmStore((s) => s.currentStepIndex);
  const isPlaying = useWasmStore((s) => s.isPlaying);
  const togglePlay = useWasmStore((s) => s.togglePlay);
  const stepForward = useWasmStore((s) => s.stepForward);
  const stepBackward = useWasmStore((s) => s.stepBackward);
  const jumpToStep = useWasmStore((s) => s.jumpToStep);
  const resetExecution = useWasmStore((s) => s.resetExecution);
  const playbackSpeed = useWasmStore((s) => s.playbackSpeed);
  const setPlaybackSpeed = useWasmStore((s) => s.setPlaybackSpeed);

  const activeLineNumber = useWasmStore((s) => s.activeLineNumber);
  const activeOpcode = useWasmStore((s) => s.activeOpcode);

  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof Monaco | null>(null);
  const decorationsRef = useRef<string[]>([]);

  // Configure Monaco theme & language
  const handleEditorDidMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    // Custom dark theme for WebAssembly
    monaco.editor.defineTheme('wasm-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'keyword', foreground: '00f0ff', fontStyle: 'bold' },
        { token: 'type', foreground: 'a855f7' },
        { token: 'variable', foreground: 'fbbf24' },
        { token: 'number', foreground: '10b981' },
        { token: 'comment', foreground: '64748b', fontStyle: 'italic' },
      ],
      colors: {
        'editor.background': '#090d16',
        'editor.lineHighlightBackground': '#131b2e',
        'editorLineNumber.foreground': '#334155',
        'editorLineNumber.activeForeground': '#38bdf8',
        'editorCursor.foreground': '#00f0ff',
      },
    });

    monaco.editor.setTheme('wasm-dark');
  };

  // Synchronize line highlight with active execution step
  useEffect(() => {
    if (!editorRef.current || !monacoRef.current || activeLineNumber <= 0) return;

    decorationsRef.current = editorRef.current.deltaDecorations(decorationsRef.current, [
      {
        range: new monacoRef.current.Range(activeLineNumber, 1, activeLineNumber, 1),
        options: {
          isWholeLine: true,
          className: 'execution-line-highlight',
          glyphMarginClassName: 'execution-glyph',
        },
      },
    ]);

    editorRef.current.revealLineInCenterIfOutsideViewport(activeLineNumber);
  }, [activeLineNumber]);

  // Keyboard shortcuts: F10 = Step Forward, F9 = Step Back, Space = Play/Pause
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'TEXTAREA') return;
      if (e.key === 'F10') {
        e.preventDefault();
        stepForward();
      } else if (e.key === 'F9') {
        e.preventDefault();
        stepBackward();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [stepForward, stepBackward]);

  const currentStep = executionSteps[currentStepIndex];

  return (
    <div className="flex flex-col h-full bg-[#090d16] border-r border-slate-800/80">
      {/* Header & Sample Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-[#0c1220] border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Code2 className="w-4 h-4 text-cyan-400" />
          <span className="text-xs font-mono font-semibold tracking-wider text-slate-200">
            WAT BYTECODE SOURCE
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Sample preset select */}
          <select
            value={activeSampleId}
            onChange={(e) => loadSample(e.target.value)}
            className="bg-[#141d30] border border-slate-700 text-slate-300 text-xs font-mono rounded px-2.5 py-1.5 focus:outline-none focus:border-cyan-500"
          >
            {SAMPLE_PROGRAMS.map((sample) => (
              <option key={sample.id} value={sample.id}>
                {sample.title}
              </option>
            ))}
          </select>

          {/* Compile & Run button */}
          <button
            onClick={compileAndRun}
            disabled={isCompiling}
            className="flex items-center gap-1.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono text-xs font-semibold px-3 py-1.5 rounded transition-all shadow-md shadow-cyan-500/20 active:scale-95 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isCompiling ? 'Tracing...' : 'Run & Trace'}</span>
          </button>
        </div>
      </div>

      {/* Monaco Code Editor */}
      <div className="flex-1 relative overflow-hidden">
        <Editor
          height="100%"
          language="clike"
          value={code}
          onChange={(val) => setCode(val || '')}
          onMount={handleEditorDidMount}
          theme="vs-dark"
          options={{
            fontFamily: 'Fira Code, JetBrains Mono, monospace',
            fontSize: 12.5,
            lineNumbers: 'on',
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 2,
            padding: { top: 12, bottom: 12 },
          }}
        />

        {/* Compilation Error Overlay */}
        {compilationError && (
          <div className="absolute bottom-0 left-0 right-0 bg-rose-950/90 border-t border-rose-500 p-2.5 text-rose-300 text-xs font-mono flex items-start gap-2 backdrop-blur-sm z-10">
            <span className="font-bold">Compile Error:</span>
            <span>{compilationError}</span>
          </div>
        )}
      </div>

      {/* Active Opcode HUD */}
      <div className="p-2.5 bg-[#0b101c] border-t border-slate-800/80">
        <div className="flex items-center justify-between text-xs font-mono mb-1">
          <div className="flex items-center gap-1.5 text-slate-400">
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            <span>PC: {currentStep ? currentStep.pc : 0}</span>
            <span className="text-slate-600">|</span>
            <span>Line: {activeLineNumber}</span>
          </div>
          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-cyan-950/70 text-cyan-300 border border-cyan-800">
            {activeOpcode}
          </span>
        </div>
        <p className="text-slate-300 text-[11px] font-mono truncate">
          {currentStep?.explanation || 'Ready to execute.'}
        </p>
      </div>

      {/* Playback Controls & Timeline Scrubber */}
      <div className="p-3 bg-[#0c1220] border-t border-slate-800">
        {/* Scrubber slider */}
        <div className="flex items-center gap-2 mb-2.5">
          <span className="text-[11px] font-mono text-slate-400 w-12 text-right">
            {currentStepIndex + 1}/{executionSteps.length || 1}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(0, executionSteps.length - 1)}
            value={currentStepIndex}
            onChange={(e) => jumpToStep(parseInt(e.target.value, 10))}
            className="flex-1 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
          />
        </div>

        {/* Buttons Row */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <button
              onClick={resetExecution}
              title="Reset execution"
              className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              onClick={stepBackward}
              disabled={currentStepIndex <= 0}
              title="Step Backward (F9)"
              className="p-1.5 rounded hover:bg-slate-800 text-slate-300 disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              onClick={togglePlay}
              title={isPlaying ? 'Pause' : 'Play'}
              className="flex items-center justify-center w-8 h-8 rounded-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-md shadow-cyan-500/30 transition-transform active:scale-95 mx-1"
            >
              {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
            </button>

            <button
              onClick={stepForward}
              disabled={currentStepIndex >= executionSteps.length - 1}
              title="Step Forward (F10)"
              className="p-1.5 rounded hover:bg-slate-800 text-slate-300 disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          {/* Speed selector */}
          <div className="flex items-center gap-1.5 bg-[#141d30] px-2 py-1 rounded border border-slate-800 text-xs font-mono">
            <Gauge className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={playbackSpeed}
              onChange={(e) => setPlaybackSpeed(parseFloat(e.target.value))}
              className="bg-transparent text-slate-300 focus:outline-none cursor-pointer"
            >
              <option value={0.5}>0.5x</option>
              <option value={1}>1.0x</option>
              <option value={2}>2.0x</option>
              <option value={5}>5.0x</option>
              <option value={10}>10.0x</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
};
