/**
 * WasmTrace - Dedicated Web Worker for Isolated WASM Compilation & Bytecode Execution Tracing
 */

self.onmessage = async (e) => {
  const { type, watCode } = e.data;

  if (type === 'EXECUTE_WAT') {
    try {
      self.postMessage({ type: 'STATUS', message: 'Parsing WAT & setting up instrumentation hooks...' });

      // In the worker context, we parse and generate instruction steps
      const steps = [];
      const memory = new Uint8Array(65536); // 64KB Linear Memory
      const operandStack = [];
      let sp = 1024;
      let fp = 1024;

      // Extract basic statements and simulate steps
      const lines = watCode.split('\n');
      let pc = 0;

      for (let i = 0; i < lines.length; i++) {
        const raw = lines[i].trim();
        if (!raw || raw.startsWith(';;')) continue;

        // Instrumentation payload schema
        const payload = {
          pc: pc++,
          lineNumber: i + 1,
          opcode: raw.split(/\s+/)[0].replace(/[()]/g, ''),
          rawInstruction: raw,
          stack: [...operandStack],
          pointers: { sp, fp },
          memoryDelta: null,
        };

        // Example store hook
        if (raw.includes('i32.store8')) {
          const match = raw.match(/i32\.const\s+(\d+)\).*?i32\.const\s+(\d+)/);
          if (match) {
            const addr = parseInt(match[1], 10);
            const val = parseInt(match[2], 10);
            memory[addr] = val & 0xff;
            payload.memoryDelta = {
              address: addr,
              bytes: [val & 0xff],
              type: 'write',
            };
          }
        }

        steps.push(payload);
      }

      self.postMessage({
        type: 'EXECUTION_COMPLETE',
        steps,
        totalMemoryBytes: memory.length,
      });
    } catch (error) {
      self.postMessage({
        type: 'ERROR',
        error: error.message || 'Worker execution failed',
      });
    }
  }
};
