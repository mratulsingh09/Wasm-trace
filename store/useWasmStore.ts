import { create } from 'zustand';

export type AccessType = 'none' | 'read' | 'write' | 'oob';

export interface MemoryCell {
  address: number;
  value: number; // 0-255
  accessType: AccessType;
  accessCount: number;
  lastStep: number;
}

export interface CallFrame {
  id: string;
  funcName: string;
  sp: number; // Stack pointer
  fp: number; // Frame pointer
  locals: Record<string, number>;
  returnPc?: number;
}

export interface MemoryDelta {
  address: number;
  bytes: number[];
  type: AccessType;
}

export interface ExecutionStep {
  stepIndex: number;
  pc: number;
  lineNumber: number;
  opcode: string;
  rawInstruction: string;
  explanation: string;
  stack: number[];
  pointers: {
    sp: number;
    fp: number;
  };
  callStack: CallFrame[];
  memoryDelta?: MemoryDelta;
  globals: Record<string, number>;
  isError?: boolean;
  errorMessage?: string;
  memoryState: Uint8Array; // snapshot of first 1024 bytes
}

export interface SampleProgram {
  id: string;
  title: string;
  description: string;
  code: string;
}

export const SAMPLE_PROGRAMS: SampleProgram[] = [
  {
    id: 'array-reverse',
    title: 'Array In-Place Reversal',
    description: 'Initializes an array in linear memory and reverses it in-place using two pointers.',
    code: `(module
  ;; Declare 1 page (64KB) of linear memory
  (memory (export "memory") 1)

  (func (export "main")
    (local $left i32)
    (local $right i32)
    (local $temp1 i32)
    (local $temp2 i32)

    ;; 1. Initialize 6 bytes of ASCII "WASM!!" at address 0x00
    (i32.store8 (i32.const 0) (i32.const 87))  ;; 'W'
    (i32.store8 (i32.const 1) (i32.const 65))  ;; 'A'
    (i32.store8 (i32.const 2) (i32.const 83))  ;; 'S'
    (i32.store8 (i32.const 3) (i32.const 77))  ;; 'M'
    (i32.store8 (i32.const 4) (i32.const 33))  ;; '!'
    (i32.store8 (i32.const 5) (i32.const 33))  ;; '!'

    ;; 2. Set pointers: left = 0, right = 5
    (local.set $left (i32.const 0))
    (local.set $right (i32.const 5))

    ;; 3. Two-pointer swap loop
    (block $break_loop
      (loop $swap_loop
        ;; Exit if left >= right
        (i32.ge_s (local.get $left) (local.get $right))
        (br_if $break_loop)

        ;; Read bytes at left and right
        (local.set $temp1 (i32.load8_u (local.get $left)))
        (local.set $temp2 (i32.load8_u (local.get $right)))

        ;; Swap write
        (i32.store8 (local.get $left) (local.get $temp2))
        (i32.store8 (local.get $right) (local.get $temp1))

        ;; Increment left, decrement right
        (local.set $left (i32.add (local.get $left) (i32.const 1)))
        (local.set $right (i32.sub (local.get $right) (i32.const 1)))

        ;; Repeat loop
        (br $swap_loop)
      )
    )
  )
)`
  },
  {
    id: 'fibonacci-callstack',
    title: 'Recursive Fibonacci & Stack Frames',
    description: 'Calculates Fibonacci recursively, demonstrating visual call frames, $SP, and $FP movement.',
    code: `(module
  (memory (export "memory") 1)

  (func $fib (param $n i32) (result i32)
    (local $a i32)
    (local $b i32)

    ;; Base case: if n <= 1 return n
    (i32.le_s (local.get $n) (i32.const 1))
    (if (result i32)
      (then
        (local.get $n)
      )
      (else
        ;; Compute fib(n - 1)
        (call $fib (i32.sub (local.get $n) (i32.const 1)))
        (local.set $a)

        ;; Compute fib(n - 2)
        (call $fib (i32.sub (local.get $n) (i32.const 2)))
        (local.set $b)

        ;; Return fib(n-1) + fib(n-2)
        (i32.add (local.get $a) (local.get $b))
      )
    )
  )

  (func (export "main") (result i32)
    ;; Calculate fib(4)
    (call $fib (i32.const 4))
  )
)`
  },
  {
    id: 'memory-allocator',
    title: 'Dynamic Heap Bump Allocator',
    description: 'Demonstrates a runtime heap bump-pointer allocator writing headers and payload data.',
    code: `(module
  (memory (export "memory") 1)
  (global $heap_ptr (mut i32) (i32.const 64))

  (func $malloc (param $size i32) (result i32)
    (local $old_ptr i32)
    (local.set $old_ptr (global.get $heap_ptr))

    ;; Store block header (size)
    (i32.store (local.get $old_ptr) (local.get $size))

    ;; Bump pointer by 4 (header) + size aligned
    (global.set $heap_ptr 
      (i32.add (global.get $heap_ptr) 
        (i32.add (i32.const 4) (local.get $size))))

    ;; Return pointer to data payload
    (i32.add (local.get $old_ptr) (i32.const 4))
  )

  (func (export "main")
    (local $buf1 i32)
    (local $buf2 i32)

    ;; Allocate 8 bytes
    (local.set $buf1 (call $malloc (i32.const 8)))
    (i32.store (local.get $buf1) (i32.const 1337))

    ;; Allocate 12 bytes
    (local.set $buf2 (call $malloc (i32.const 12)))
    (i32.store (local.get $buf2) (i32.const 424242))
  )
)`
  },
  {
    id: 'oob-exploit-demo',
    title: 'Out-Of-Bounds Memory Exploit & Trap',
    description: 'Triggers a memory access outside safe bounds to showcase real-time safety trap visuals.',
    code: `(module
  (memory (export "memory") 1)

  (func (export "main")
    (local $ptr i32)
    
    ;; Normal write inside buffer
    (i32.store (i32.const 16) (i32.const 999))

    ;; Attempt malicious out-of-bounds write beyond 1024-byte boundary
    (local.set $ptr (i32.const 1028))
    (i32.store (local.get $ptr) (i32.const 3735928559)) ;; 0xDEADBEEF
  )
)`
  }
];

export interface WasmStore {
  // Source Code & Config
  code: string;
  activeSampleId: string;
  setCode: (code: string) => void;
  loadSample: (sampleId: string) => void;

  // Execution & Stepping State
  executionSteps: ExecutionStep[];
  currentStepIndex: number;
  isPlaying: boolean;
  playbackSpeed: number; // steps per second (e.g. 1, 2, 5, 10)
  autoPlayTimer: NodeJS.Timeout | null;

  // Compilation & Runtime Telemetry
  isCompiling: boolean;
  compilationError: string | null;
  runtimeError: string | null;
  
  // Active Inspection Values (derived from currentStep)
  activeLineNumber: number;
  activeOpcode: string;
  operandStack: number[];
  callStack: CallFrame[];
  pointers: { sp: number; fp: number };
  globals: Record<string, number>;
  memoryCells: MemoryCell[];
  
  // 3D Canvas Interactivity
  hoveredAddress: number | null;
  selectedAddress: number | null;
  heatmapMode: boolean;
  cameraTargetAddress: number | null;
  
  // Actions
  setHoveredAddress: (addr: number | null) => void;
  setSelectedAddress: (addr: number | null) => void;
  toggleHeatmapMode: () => void;
  setCameraTargetAddress: (addr: number | null) => void;

  // Debugger Controls
  compileAndRun: () => void;
  stepForward: () => void;
  stepBackward: () => void;
  jumpToStep: (index: number) => void;
  togglePlay: () => void;
  setPlaybackSpeed: (speed: number) => void;
  resetExecution: () => void;
}

const MEMORY_SIZE = 1024; // Visualized 3D grid region (32x32 = 1024 bytes)

const createInitialMemory = (): MemoryCell[] => {
  return Array.from({ length: MEMORY_SIZE }, (_, i) => ({
    address: i,
    value: 0,
    accessType: 'none' as AccessType,
    accessCount: 0,
    lastStep: -1,
  }));
};

export const useWasmStore = create<WasmStore>((set, get) => ({
  code: SAMPLE_PROGRAMS[0].code,
  activeSampleId: SAMPLE_PROGRAMS[0].id,
  setCode: (code: string) => set({ code }),
  
  loadSample: (sampleId: string) => {
    const sample = SAMPLE_PROGRAMS.find((s) => s.id === sampleId);
    if (sample) {
      set({
        code: sample.code,
        activeSampleId: sample.id,
        compilationError: null,
        runtimeError: null,
      });
      get().compileAndRun();
    }
  },

  executionSteps: [],
  currentStepIndex: 0,
  isPlaying: false,
  playbackSpeed: 2,
  autoPlayTimer: null,

  isCompiling: false,
  compilationError: null,
  runtimeError: null,

  activeLineNumber: 1,
  activeOpcode: 'IDLE',
  operandStack: [],
  callStack: [],
  pointers: { sp: 0, fp: 0 },
  globals: {},
  memoryCells: createInitialMemory(),

  hoveredAddress: null,
  selectedAddress: null,
  heatmapMode: false,
  cameraTargetAddress: null,

  setHoveredAddress: (addr) => set({ hoveredAddress: addr }),
  setSelectedAddress: (addr) => {
    set({ selectedAddress: addr });
    if (addr !== null) {
      set({ cameraTargetAddress: addr });
    }
  },
  toggleHeatmapMode: () => set((state) => ({ heatmapMode: !state.heatmapMode })),
  setCameraTargetAddress: (addr) => set({ cameraTargetAddress: addr }),

  compileAndRun: async () => {
    // We import and execute the engine parser
    const { parseAndTraceWat } = await import('@/lib/wasmEngine');
    const { code } = get();

    set({ isCompiling: true, compilationError: null, runtimeError: null });

    try {
      const traceResult = parseAndTraceWat(code);

      if (traceResult.error) {
        set({
          isCompiling: false,
          compilationError: traceResult.error,
          executionSteps: [],
          currentStepIndex: 0,
        });
        return;
      }

      const steps = traceResult.steps;
      if (steps.length === 0) {
        set({ isCompiling: false, executionSteps: [] });
        return;
      }

      set({
        isCompiling: false,
        executionSteps: steps,
        currentStepIndex: 0,
        compilationError: null,
        runtimeError: steps[0].isError ? steps[0].errorMessage || 'Runtime error' : null,
      });

      // Synchronize initial step
      get().jumpToStep(0);
    } catch (err: any) {
      set({
        isCompiling: false,
        compilationError: err.message || 'Unknown compilation failure',
      });
    }
  },

  jumpToStep: (index: number) => {
    const { executionSteps } = get();
    if (!executionSteps.length) return;

    const clampedIndex = Math.max(0, Math.min(index, executionSteps.length - 1));
    const step = executionSteps[clampedIndex];

    // Compute memory grid state at this specific step
    // We start from pristine memory and apply cumulative access counts and values up to clampedIndex
    const newMemory: MemoryCell[] = createInitialMemory();

    for (let s = 0; s <= clampedIndex; s++) {
      const curr = executionSteps[s];
      if (curr.memoryDelta) {
        const { address, bytes, type } = curr.memoryDelta;
        for (let b = 0; b < bytes.length; b++) {
          const targetAddr = address + b;
          if (targetAddr >= 0 && targetAddr < MEMORY_SIZE) {
            newMemory[targetAddr].value = bytes[b];
            newMemory[targetAddr].accessCount += 1;
            newMemory[targetAddr].lastStep = s;
            // Only the current step gets the immediate read/write/oob highlight
            if (s === clampedIndex) {
              newMemory[targetAddr].accessType = type;
            } else {
              newMemory[targetAddr].accessType = 'none';
            }
          }
        }
      }
    }

    // Set camera focus if memory changed
    let camTarget = null;
    if (step.memoryDelta && step.memoryDelta.address < MEMORY_SIZE) {
      camTarget = step.memoryDelta.address;
    }

    set({
      currentStepIndex: clampedIndex,
      activeLineNumber: step.lineNumber,
      activeOpcode: step.opcode,
      operandStack: [...step.stack],
      callStack: [...step.callStack],
      pointers: { ...step.pointers },
      globals: { ...step.globals },
      memoryCells: newMemory,
      runtimeError: step.isError ? step.errorMessage || 'Runtime trap' : null,
      cameraTargetAddress: camTarget,
    });
  },

  stepForward: () => {
    const { currentStepIndex, executionSteps, jumpToStep } = get();
    if (currentStepIndex < executionSteps.length - 1) {
      jumpToStep(currentStepIndex + 1);
    } else {
      // reached end
      set({ isPlaying: false });
    }
  },

  stepBackward: () => {
    const { currentStepIndex, jumpToStep } = get();
    if (currentStepIndex > 0) {
      jumpToStep(currentStepIndex - 1);
    }
  },

  setPlaybackSpeed: (speed: number) => {
    set({ playbackSpeed: speed });
    const { isPlaying } = get();
    if (isPlaying) {
      // restart timer with new speed
      get().togglePlay();
      get().togglePlay();
    }
  },

  togglePlay: () => {
    const { isPlaying, autoPlayTimer, playbackSpeed, stepForward, currentStepIndex, executionSteps } = get();

    if (isPlaying) {
      if (autoPlayTimer) clearInterval(autoPlayTimer);
      set({ isPlaying: false, autoPlayTimer: null });
    } else {
      if (currentStepIndex >= executionSteps.length - 1) {
        get().jumpToStep(0);
      }
      const intervalMs = Math.max(50, Math.floor(1000 / playbackSpeed));
      const timer = setInterval(() => {
        const { currentStepIndex: idx, executionSteps: steps } = get();
        if (idx >= steps.length - 1) {
          clearInterval(timer);
          set({ isPlaying: false, autoPlayTimer: null });
        } else {
          stepForward();
        }
      }, intervalMs);

      set({ isPlaying: true, autoPlayTimer: timer });
    }
  },

  resetExecution: () => {
    const { autoPlayTimer } = get();
    if (autoPlayTimer) clearInterval(autoPlayTimer);
    set({ isPlaying: false, autoPlayTimer: null });
    get().jumpToStep(0);
  },
}));
