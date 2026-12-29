'use client';

import React, { useState } from 'react';
import { useWasmStore } from '@/store/useWasmStore';
import {
  Layers,
  Database,
  Cpu,
  History,
  Binary,
  Flame,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';

export const InspectorPanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'stack' | 'hexdump' | 'history'>('stack');

  const operandStack = useWasmStore((s) => s.operandStack);
  const callStack = useWasmStore((s) => s.callStack);
  const pointers = useWasmStore((s) => s.pointers);
  const globals = useWasmStore((s) => s.globals);
  const memoryCells = useWasmStore((s) => s.memoryCells);
  const selectedAddress = useWasmStore((s) => s.selectedAddress);
  const setSelectedAddress = useWasmStore((s) => s.setSelectedAddress);
  const executionSteps = useWasmStore((s) => s.executionSteps);
  const currentStepIndex = useWasmStore((s) => s.currentStepIndex);
  const runtimeError = useWasmStore((s) => s.runtimeError);

  // Compute telemetry metrics
  const totalReads = memoryCells.reduce((acc, c) => (c.accessType === 'read' ? acc + 1 : acc), 0);
  const totalWrites = memoryCells.reduce((acc, c) => (c.accessType === 'write' ? acc + 1 : acc), 0);
  const activeFrame = callStack[callStack.length - 1];

  return (
    <div className="flex flex-col h-full bg-[#090d16] border-l border-slate-800/80 font-mono text-xs">
      {/* Header Tabs */}
      <div className="flex items-center justify-between bg-[#0c1220] border-b border-slate-800 p-2">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setActiveTab('stack')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded transition-all text-xs font-semibold ${
              activeTab === 'stack'
                ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Stack & Frames</span>
          </button>

          <button
            onClick={() => setActiveTab('hexdump')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded transition-all text-xs font-semibold ${
              activeTab === 'hexdump'
                ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Binary className="w-3.5 h-3.5" />
            <span>Hex Dump</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded transition-all text-xs font-semibold ${
              activeTab === 'history'
                ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Trace Diffs</span>
          </button>
        </div>
      </div>

      {/* Main Tab Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* TAB 1: STACK & CALL FRAMES */}
        {activeTab === 'stack' && (
          <div className="space-y-4">
            {/* WASM Operand Stack */}
            <div className="bg-[#0e1424] rounded-lg border border-slate-800 p-3">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
                <div className="flex items-center gap-1.5 text-cyan-400 font-semibold">
                  <Database className="w-3.5 h-3.5" />
                  <span>OPERAND STACK</span>
                </div>
                <span className="text-[11px] text-slate-400">Depth: {operandStack.length}</span>
              </div>

              {operandStack.length === 0 ? (
                <div className="text-slate-500 py-3 text-center italic text-[11px]">
                  (Stack is currently empty)
                </div>
              ) : (
                <div className="flex flex-col-reverse gap-1.5 max-h-48 overflow-y-auto pr-1">
                  {operandStack.map((val, idx) => {
                    const isTop = idx === operandStack.length - 1;
                    return (
                      <div
                        key={idx}
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded border text-xs ${
                          isTop
                            ? 'bg-cyan-950/50 border-cyan-500/60 text-cyan-200 shadow-sm shadow-cyan-500/20'
                            : 'bg-slate-900/60 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-slate-500 w-4">#{idx}</span>
                          <span className="font-bold text-slate-100">{val}</span>
                          {isTop && (
                            <span className="text-[9px] bg-cyan-500/20 text-cyan-300 px-1 py-0.2 rounded font-semibold uppercase">
                              TOP
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400">
                          0x{(val >>> 0).toString(16).toUpperCase()}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Pointers & Registers HUD */}
            <div className="bg-[#0e1424] rounded-lg border border-slate-800 p-3">
              <div className="flex items-center gap-1.5 text-purple-400 font-semibold pb-2 mb-2 border-b border-slate-800">
                <Cpu className="w-3.5 h-3.5" />
                <span>POINTER REGISTERS & GLOBALS</span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-purple-950/20 border border-purple-800/40 p-2 rounded">
                  <div className="text-purple-400 text-[10px] font-bold">$SP (Stack Pointer)</div>
                  <div className="text-slate-100 font-bold text-sm">
                    0x{pointers.sp.toString(16).toUpperCase()}
                  </div>
                </div>

                <div className="bg-amber-950/20 border border-amber-800/40 p-2 rounded">
                  <div className="text-amber-400 text-[10px] font-bold">$FP (Frame Pointer)</div>
                  <div className="text-slate-100 font-bold text-sm">
                    0x{pointers.fp.toString(16).toUpperCase()}
                  </div>
                </div>
              </div>

              {/* Globals inspect */}
              {Object.keys(globals).length > 0 && (
                <div className="mt-2.5 pt-2 border-t border-slate-800/80">
                  <div className="text-[10px] text-slate-400 font-semibold mb-1">Globals:</div>
                  <div className="space-y-1">
                    {Object.entries(globals).map(([name, val]) => (
                      <div key={name} className="flex justify-between text-[11px] bg-slate-900/60 px-2 py-1 rounded">
                        <span className="text-amber-300">${name}</span>
                        <span className="text-slate-200">
                          {val} (0x{val.toString(16)})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Active Call Frame Locals */}
            <div className="bg-[#0e1424] rounded-lg border border-slate-800 p-3">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
                <span className="font-semibold text-slate-300">
                  CURRENT FRAME: ${activeFrame ? activeFrame.funcName : 'none'}
                </span>
                <span className="text-[10px] text-slate-500">Depth: {callStack.length}</span>
              </div>

              {activeFrame && Object.keys(activeFrame.locals).length > 0 ? (
                <div className="space-y-1.5">
                  {Object.entries(activeFrame.locals).map(([name, val]) => (
                    <div
                      key={name}
                      className="flex items-center justify-between bg-slate-900/80 px-2 py-1 rounded border border-slate-800"
                    >
                      <span className="text-cyan-400 font-medium">${name}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-200 font-semibold">{val}</span>
                        <span className="text-[10px] text-slate-500">0x{val.toString(16)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-slate-500 py-2 text-center italic text-[11px]">
                  No local variables in scope.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: LINEAR MEMORY HEX DUMP */}
        {activeTab === 'hexdump' && (
          <div className="bg-[#0e1424] rounded-lg border border-slate-800 p-3">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800 text-[11px]">
              <span className="text-slate-400">Offset: 0x0000 - 0x03FF</span>
              <span className="text-cyan-400 font-semibold">1024 Bytes Total</span>
            </div>

            <div className="font-mono text-[11px] overflow-x-auto space-y-1 max-h-[500px]">
              {Array.from({ length: 64 }, (_, rowIdx) => {
                const baseAddr = rowIdx * 16;
                return (
                  <div
                    key={rowIdx}
                    className="flex items-center gap-2 hover:bg-slate-800/50 px-1 py-0.5 rounded cursor-pointer"
                  >
                    {/* Address Offset */}
                    <span className="text-slate-500 select-none">
                      0x{baseAddr.toString(16).padStart(4, '0')}:
                    </span>

                    {/* 16 Bytes Hex */}
                    <div className="grid grid-cols-16 gap-1">
                      {Array.from({ length: 16 }, (_, colIdx) => {
                        const addr = baseAddr + colIdx;
                        const cell = memoryCells[addr];
                        const val = cell ? cell.value : 0;
                        const isSelected = selectedAddress === addr;
                        const isAccessed = cell && cell.accessType !== 'none';

                        return (
                          <span
                            key={colIdx}
                            onClick={() => setSelectedAddress(addr)}
                            title={`Address: 0x${addr.toString(16).padStart(4, '0')} (${addr})`}
                            className={`w-4 text-center cursor-pointer rounded transition-colors ${
                              isSelected
                                ? 'bg-indigo-600 text-white font-bold'
                                : cell?.accessType === 'write'
                                ? 'bg-emerald-500/25 text-emerald-300 font-semibold'
                                : cell?.accessType === 'read'
                                ? 'bg-cyan-500/25 text-cyan-300 font-semibold'
                                : val > 0
                                ? 'text-slate-200'
                                : 'text-slate-600'
                            }`}
                          >
                            {val.toString(16).padStart(2, '0')}
                          </span>
                        );
                      })}
                    </div>

                    {/* ASCII column */}
                    <span className="text-slate-500 select-none border-l border-slate-800 pl-2">
                      {Array.from({ length: 16 }, (_, colIdx) => {
                        const addr = baseAddr + colIdx;
                        const val = memoryCells[addr]?.value || 0;
                        return val >= 32 && val <= 126 ? String.fromCharCode(val) : '.';
                      }).join('')}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: TRACE DIFFS & MUTATION LOG */}
        {activeTab === 'history' && (
          <div className="bg-[#0e1424] rounded-lg border border-slate-800 p-3">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
              <span className="font-semibold text-slate-300">EXECUTION STEP LOG</span>
              <span className="text-slate-500 text-[11px]">{executionSteps.length} total steps</span>
            </div>

            <div className="space-y-1.5 max-h-[500px] overflow-y-auto pr-1">
              {executionSteps.map((step, idx) => {
                const isCurrent = idx === currentStepIndex;
                return (
                  <div
                    key={idx}
                    className={`p-2 rounded border text-[11px] transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-cyan-950/60 border-cyan-500 text-slate-100 shadow-sm shadow-cyan-500/20'
                        : 'bg-slate-900/40 border-slate-800/80 text-slate-400 hover:bg-slate-800/60'
                    }`}
                    onClick={() => useWasmStore.getState().jumpToStep(idx)}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-cyan-400">
                        Step #{idx + 1} : {step.opcode}
                      </span>
                      <span className="text-[10px] text-slate-500">L:{step.lineNumber}</span>
                    </div>

                    <div className="text-slate-300 text-[10px] truncate">{step.explanation}</div>

                    {step.memoryDelta && (
                      <div className="mt-1 flex items-center gap-1.5 text-[10px] text-emerald-400">
                        <ArrowRight className="w-2.5 h-2.5" />
                        <span>
                          {step.memoryDelta.type.toUpperCase()} @ 0x
                          {step.memoryDelta.address.toString(16)} : [
                          {step.memoryDelta.bytes.map((b) => `0x${b.toString(16)}`).join(', ')}]
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Telemetry Footer */}
      <div className="p-3 bg-[#0c1220] border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span>
            Reads: <strong className="text-cyan-400">{totalReads}</strong>
          </span>
          <span>
            Writes: <strong className="text-emerald-400">{totalWrites}</strong>
          </span>
        </div>
        <div className="text-[10px] text-slate-500">WasmTrace v1.0 • WebGL Engine</div>
      </div>
    </div>
  );
};
