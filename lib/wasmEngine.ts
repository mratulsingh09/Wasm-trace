import { ExecutionStep, CallFrame, MemoryDelta } from '@/store/useWasmStore';

interface ParsedInstruction {
  line: number;
  raw: string;
  opcode: string;
  args: string[];
}

interface ParsedFunc {
  name: string;
  isExported: boolean;
  params: string[];
  results: string[];
  locals: string[];
  instructions: ParsedInstruction[];
}

export function parseAndTraceWat(watCode: string): { steps: ExecutionStep[]; error: string | null } {
  try {
    const lines = watCode.split('\n');
    const functions: Map<string, ParsedFunc> = new Map();
    let mainFuncName = 'main';
    const globals: Record<string, number> = {};

    // 1. Lexical parsing of lines and S-expressions
    let currentFunc: ParsedFunc | null = null;
    let blockDepth = 0;

    for (let i = 0; i < lines.length; i++) {
      const lineNum = i + 1;
      const rawLine = lines[i];
      const trimmed = rawLine.replace(/;;.*$/, '').trim(); // strip comments
      if (!trimmed) continue;

      // Global variable detection
      // (global $heap_ptr (mut i32) (i32.const 64))
      const globalMatch = trimmed.match(/\(global\s+\$([\w_]+)\s+\(mut\s+i32\)\s+\(i32\.const\s+(-?\d+)\)\)/);
      if (globalMatch) {
        globals[globalMatch[1]] = parseInt(globalMatch[2], 10);
        continue;
      }

      // Function definition detection
      // (func (export "main") ...) or (func $fib (param $n i32) (result i32) ...)
      const funcMatch = trimmed.match(/\(func(\s+\$([\w_]+))?(\s+\(export\s+"([^"]+)"\))?/);
      if (funcMatch && !trimmed.startsWith('(call')) {
        let fName = funcMatch[2] || (funcMatch[4] ? funcMatch[4] : `func_${functions.size}`);
        if (funcMatch[4] === 'main' || fName === 'main') {
          mainFuncName = fName;
        }

        const params: string[] = [];
        const paramMatches = Array.from(trimmed.matchAll(/\(param\s+\$([\w_]+)\s+i32\)/g));
        for (const pm of paramMatches) {
          params.push(pm[1]);
        }

        currentFunc = {
          name: fName,
          isExported: !!funcMatch[4],
          params,
          results: [],
          locals: [],
          instructions: [],
        };
        functions.set(fName, currentFunc);
        continue;
      }

      if (!currentFunc) continue;

      // Locals detection
      const localMatch = trimmed.match(/\(local\s+\$([\w_]+)\s+i32\)/);
      if (localMatch) {
        currentFunc.locals.push(localMatch[1]);
        continue;
      }

      // Check if closing function
      if (trimmed === ')') {
        currentFunc = null;
        continue;
      }

      // Instruction matching:
      // Strip outer parens if structured: e.g., (i32.store8 (i32.const 0) (i32.const 87))
      // Or flat instructions: i32.const 4, call $fib, etc.
      extractInstructions(trimmed, lineNum, currentFunc.instructions);
    }

    if (!functions.has(mainFuncName)) {
      // Pick first function if main not explicitly named
      const firstFunc = functions.keys().next().value;
      if (firstFunc) {
        mainFuncName = firstFunc;
      } else {
        return { steps: [], error: 'No executable functions found in WAT code.' };
      }
    }

    // 2. Trace Execution Engine Simulation
    const steps: ExecutionStep[] = [];
    const memory = new Uint8Array(65536); // 1 page (64KB)
    const operandStack: number[] = [];
    let sp = 1024; // Visual stack pointer base
    let fp = 1024; // Frame pointer
    const currentGlobals = { ...globals };

    // Initial dummy step
    steps.push({
      stepIndex: 0,
      pc: 0,
      lineNumber: 1,
      opcode: 'INIT',
      rawInstruction: '(module)',
      explanation: 'WASM Runtime initialized. Linear memory allocated (1 page = 64KB).',
      stack: [],
      pointers: { sp, fp },
      callStack: [],
      globals: { ...currentGlobals },
      memoryState: new Uint8Array(memory.slice(0, 1024)),
    });

    const callStack: CallFrame[] = [];

    // Helper to push step
    const recordStep = (
      pc: number,
      instr: ParsedInstruction,
      explanation: string,
      delta?: MemoryDelta,
      isError?: boolean,
      errorMessage?: string
    ) => {
      steps.push({
        stepIndex: steps.length,
        pc,
        lineNumber: instr.line,
        opcode: instr.opcode,
        rawInstruction: instr.raw,
        explanation,
        stack: [...operandStack],
        pointers: { sp, fp },
        callStack: JSON.parse(JSON.stringify(callStack)),
        memoryDelta: delta,
        globals: { ...currentGlobals },
        isError,
        errorMessage,
        memoryState: new Uint8Array(memory.slice(0, 1024)),
      });
    };

    let stepCount = 0;
    const MAX_STEPS = 1500; // Protection against infinite loops

    // Execution interpreter
    function executeFunction(funcName: string, argValues: number[]): number | void {
      const func = functions.get(funcName);
      if (!func) throw new Error(`Unknown function: ${funcName}`);

      // Setup call frame
      const frameId = `frame_${callStack.length}_${funcName}`;
      sp -= 16; // allocate stack frame in memory visual
      const prevFp = fp;
      fp = sp;

      const locals: Record<string, number> = {};
      func.params.forEach((param, idx) => {
        locals[param] = argValues[idx] ?? 0;
      });
      func.locals.forEach((loc) => {
        locals[loc] = 0;
      });

      const frame: CallFrame = {
        id: frameId,
        funcName,
        sp,
        fp,
        locals,
      };
      callStack.push(frame);

      recordStep(
        0,
        { line: 1, raw: `call $${funcName}`, opcode: 'call', args: [funcName] },
        `Entered function $${funcName}. Pushed call frame (SP: 0x${sp.toString(16)}, FP: 0x${fp.toString(16)})`
      );

      let pc = 0;
      const instrs = func.instructions;

      while (pc < instrs.length) {
        if (++stepCount > MAX_STEPS) {
          throw new Error('Execution step limit reached (infinite loop guard: >1500 instructions).');
        }

        const instr = instrs[pc];
        const op = instr.opcode;

        switch (op) {
          case 'i32.const': {
            const val = parseInt(instr.args[0], 10) || 0;
            operandStack.push(val);
            recordStep(pc, instr, `Pushed constant ${val} (0x${(val >>> 0).toString(16)}) onto operand stack.`);
            break;
          }

          case 'local.get': {
            const varName = instr.args[0]?.replace('$', '');
            const val = locals[varName] ?? 0;
            operandStack.push(val);
            recordStep(pc, instr, `Retrieved local $${varName} = ${val} onto stack.`);
            break;
          }

          case 'local.set': {
            const varName = instr.args[0]?.replace('$', '');
            const val = operandStack.pop() ?? 0;
            locals[varName] = val;
            frame.locals[varName] = val;
            recordStep(pc, instr, `Set local variable $${varName} = ${val} from top of stack.`);
            break;
          }

          case 'local.tee': {
            const varName = instr.args[0]?.replace('$', '');
            const val = operandStack[operandStack.length - 1] ?? 0;
            locals[varName] = val;
            frame.locals[varName] = val;
            recordStep(pc, instr, `Tee local $${varName} = ${val} (leaving value on stack).`);
            break;
          }

          case 'global.get': {
            const varName = instr.args[0]?.replace('$', '');
            const val = currentGlobals[varName] ?? 0;
            operandStack.push(val);
            recordStep(pc, instr, `Retrieved global $${varName} = ${val} (0x${val.toString(16)}) onto stack.`);
            break;
          }

          case 'global.set': {
            const varName = instr.args[0]?.replace('$', '');
            const val = operandStack.pop() ?? 0;
            currentGlobals[varName] = val;
            recordStep(pc, instr, `Updated global $${varName} = ${val} (0x${val.toString(16)}).`);
            break;
          }

          case 'i32.add': {
            const b = operandStack.pop() ?? 0;
            const a = operandStack.pop() ?? 0;
            const res = (a + b) | 0;
            operandStack.push(res);
            recordStep(pc, instr, `Added ${a} + ${b} = ${res}`);
            break;
          }

          case 'i32.sub': {
            const b = operandStack.pop() ?? 0;
            const a = operandStack.pop() ?? 0;
            const res = (a - b) | 0;
            operandStack.push(res);
            recordStep(pc, instr, `Subtracted ${a} - ${b} = ${res}`);
            break;
          }

          case 'i32.mul': {
            const b = operandStack.pop() ?? 0;
            const a = operandStack.pop() ?? 0;
            const res = Math.imul(a, b);
            operandStack.push(res);
            recordStep(pc, instr, `Multiplied ${a} * ${b} = ${res}`);
            break;
          }

          case 'i32.ge_s': {
            const b = operandStack.pop() ?? 0;
            const a = operandStack.pop() ?? 0;
            const res = a >= b ? 1 : 0;
            operandStack.push(res);
            recordStep(pc, instr, `Compared ${a} >= ${b} ? Result: ${res}`);
            break;
          }

          case 'i32.le_s': {
            const b = operandStack.pop() ?? 0;
            const a = operandStack.pop() ?? 0;
            const res = a <= b ? 1 : 0;
            operandStack.push(res);
            recordStep(pc, instr, `Compared ${a} <= ${b} ? Result: ${res}`);
            break;
          }

          case 'i32.lt_s': {
            const b = operandStack.pop() ?? 0;
            const a = operandStack.pop() ?? 0;
            const res = a < b ? 1 : 0;
            operandStack.push(res);
            recordStep(pc, instr, `Compared ${a} < ${b} ? Result: ${res}`);
            break;
          }

          case 'i32.eq': {
            const b = operandStack.pop() ?? 0;
            const a = operandStack.pop() ?? 0;
            const res = a === b ? 1 : 0;
            operandStack.push(res);
            recordStep(pc, instr, `Compared ${a} == ${b} ? Result: ${res}`);
            break;
          }

          // MEMORY STORE INSTRUCTIONS
          case 'i32.store8': {
            const val = operandStack.pop() ?? 0;
            const addr = operandStack.pop() ?? 0;
            const byteVal = val & 0xff;

            // Check out-of-bounds trap
            if (addr < 0 || addr >= 1024) {
              const delta: MemoryDelta = { address: addr, bytes: [byteVal], type: 'oob' };
              recordStep(
                pc,
                instr,
                `TRAP: Memory Out-Of-Bounds Write at address 0x${addr.toString(16)} (Safe range: 0x000-0x3FF)`,
                delta,
                true,
                `Out-of-bounds memory write at 0x${addr.toString(16)}`
              );
              return;
            }

            memory[addr] = byteVal;
            const delta: MemoryDelta = { address: addr, bytes: [byteVal], type: 'write' };
            const charRep = byteVal >= 32 && byteVal <= 126 ? `'${String.fromCharCode(byteVal)}'` : 'non-printable';
            recordStep(
              pc,
              instr,
              `Stored byte 0x${byteVal.toString(16).padStart(2, '0')} (${byteVal}, ${charRep}) to memory at 0x${addr.toString(16).padStart(4, '0')}`,
              delta
            );
            break;
          }

          case 'i32.store': {
            const val = operandStack.pop() ?? 0;
            const addr = operandStack.pop() ?? 0;

            if (addr < 0 || addr + 4 > 1024) {
              const delta: MemoryDelta = { address: addr, bytes: [val & 0xff], type: 'oob' };
              recordStep(
                pc,
                instr,
                `TRAP: Memory Out-Of-Bounds 32-bit Write at address 0x${addr.toString(16)}!`,
                delta,
                true,
                `Out-of-bounds memory write at 0x${addr.toString(16)}`
              );
              return;
            }

            const bytes = [
              val & 0xff,
              (val >> 8) & 0xff,
              (val >> 16) & 0xff,
              (val >> 24) & 0xff,
            ];
            for (let b = 0; b < 4; b++) {
              memory[addr + b] = bytes[b];
            }

            const delta: MemoryDelta = { address: addr, bytes, type: 'write' };
            recordStep(
              pc,
              instr,
              `Stored 32-bit int ${val} (0x${(val >>> 0).toString(16)}) little-endian across addresses 0x${addr.toString(16)}-0x${(addr + 3).toString(16)}`,
              delta
            );
            break;
          }

          // MEMORY LOAD INSTRUCTIONS
          case 'i32.load8_u': {
            const addr = operandStack.pop() ?? 0;
            if (addr < 0 || addr >= 1024) {
              const delta: MemoryDelta = { address: addr, bytes: [0], type: 'oob' };
              recordStep(
                pc,
                instr,
                `TRAP: Memory Out-Of-Bounds Read at address 0x${addr.toString(16)}!`,
                delta,
                true,
                `Out-of-bounds memory read at 0x${addr.toString(16)}`
              );
              return;
            }

            const val = memory[addr];
            operandStack.push(val);
            const delta: MemoryDelta = { address: addr, bytes: [val], type: 'read' };
            const charRep = val >= 32 && val <= 126 ? `'${String.fromCharCode(val)}'` : '';
            recordStep(
              pc,
              instr,
              `Loaded byte from 0x${addr.toString(16).padStart(4, '0')} = 0x${val.toString(16).padStart(2, '0')} (${val} ${charRep}) onto stack.`,
              delta
            );
            break;
          }

          case 'i32.load': {
            const addr = operandStack.pop() ?? 0;
            if (addr < 0 || addr + 4 > 1024) {
              const delta: MemoryDelta = { address: addr, bytes: [0], type: 'oob' };
              recordStep(
                pc,
                instr,
                `TRAP: Memory Out-Of-Bounds 32-bit Read at address 0x${addr.toString(16)}!`,
                delta,
                true,
                `Out-of-bounds memory read at 0x${addr.toString(16)}`
              );
              return;
            }

            const val =
              memory[addr] |
              (memory[addr + 1] << 8) |
              (memory[addr + 2] << 16) |
              (memory[addr + 3] << 24);

            operandStack.push(val);
            const delta: MemoryDelta = {
              address: addr,
              bytes: [memory[addr], memory[addr + 1], memory[addr + 2], memory[addr + 3]],
              type: 'read',
            };
            recordStep(
              pc,
              instr,
              `Loaded 32-bit int ${val} from 0x${addr.toString(16)} onto stack.`,
              delta
            );
            break;
          }

          // BRANCHING & CONTROL FLOW
          case 'br': {
            const label = instr.args[0];
            recordStep(pc, instr, `Unconditional branch to label ${label}`);
            // Find target label (loop or block)
            const targetIndex = findBranchTarget(instrs, pc, label);
            if (targetIndex !== -1) {
              pc = targetIndex;
              continue;
            }
            break;
          }

          case 'br_if': {
            const label = instr.args[0];
            const cond = operandStack.pop() ?? 0;
            if (cond !== 0) {
              recordStep(pc, instr, `Branch condition true (${cond} != 0). Branching to ${label}`);
              const targetIndex = findBranchTarget(instrs, pc, label);
              if (targetIndex !== -1) {
                pc = targetIndex;
                continue;
              }
            } else {
              recordStep(pc, instr, `Branch condition false (${cond} == 0). Falling through.`);
            }
            break;
          }

          case 'call': {
            const targetFuncName = instr.args[0]?.replace('$', '');
            const targetFunc = functions.get(targetFuncName);
            if (!targetFunc) {
              recordStep(pc, instr, `Error: Function $${targetFuncName} not found.`, undefined, true);
              return;
            }

            // Pop arguments for target function
            const argsToPass: number[] = [];
            for (let a = 0; a < targetFunc.params.length; a++) {
              argsToPass.unshift(operandStack.pop() ?? 0);
            }

            const ret = executeFunction(targetFuncName, argsToPass);
            if (typeof ret === 'number') {
              operandStack.push(ret);
            }
            break;
          }

          default:
            // Generic fallback
            recordStep(pc, instr, `Executed ${op} ${instr.args.join(' ')}`);
            break;
        }

        pc++;
      }

      // Unwind call frame
      callStack.pop();
      fp = prevFp;
      sp += 16;
      const resultVal = operandStack[operandStack.length - 1];
      recordStep(
        pc,
        { line: 1, raw: `return from $${funcName}`, opcode: 'return', args: [] },
        `Returned from $${funcName}. Popped call frame (SP restored to 0x${sp.toString(16)})`
      );

      return resultVal;
    }

    // Run entry point
    executeFunction(mainFuncName, []);

    return { steps, error: null };
  } catch (err: any) {
    return { steps: [], error: err.message || 'Execution error' };
  }
}

// Helper to decompose nested WAT statements into linear executable instruction sequence
function extractInstructions(line: string, lineNum: number, target: ParsedInstruction[]) {
  // If line has nested S-expressions like (i32.store8 (i32.const 0) (i32.const 87))
  // Decompose sub-expressions first (evaluate inner, then outer)
  const matches: string[] = [];
  let depth = 0;
  let start = -1;

  for (let i = 0; i < line.length; i++) {
    if (line[i] === '(') {
      if (depth === 0) start = i;
      depth++;
    } else if (line[i] === ')') {
      depth--;
      if (depth === 0 && start !== -1) {
        matches.push(line.substring(start, i + 1));
        start = -1;
      }
    }
  }

  if (matches.length > 0) {
    for (const expr of matches) {
      decomposeExpression(expr, lineNum, target);
    }
  } else {
    // Plain instruction: e.g. "i32.const 4" or "br $swap_loop"
    const parts = line.split(/\s+/).filter(Boolean);
    if (parts.length > 0) {
      target.push({
        line: lineNum,
        raw: line,
        opcode: parts[0],
        args: parts.slice(1),
      });
    }
  }
}

function decomposeExpression(expr: string, lineNum: number, target: ParsedInstruction[]) {
  const content = expr.replace(/^\(|\)$/g, '').trim();
  const tokens = tokenizeSExpr(content);

  if (tokens.length === 0) return;
  const opcode = tokens[0];

  // If sub-tokens are sub-expressions, decompose them recursively first (post-order / stack execution)
  const nonSubArgs: string[] = [];
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.startsWith('(') && t.endsWith(')')) {
      decomposeExpression(t, lineNum, target);
    } else {
      nonSubArgs.push(t);
    }
  }

  target.push({
    line: lineNum,
    raw: expr,
    opcode,
    args: nonSubArgs,
  });
}

function tokenizeSExpr(str: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < str.length) {
    if (str[i] === ' ' || str[i] === '\t') {
      i++;
      continue;
    }

    if (str[i] === '(') {
      let depth = 1;
      let j = i + 1;
      while (j < str.length && depth > 0) {
        if (str[j] === '(') depth++;
        if (str[j] === ')') depth--;
        j++;
      }
      tokens.push(str.substring(i, j));
      i = j;
    } else {
      let j = i;
      while (j < str.length && str[j] !== ' ' && str[j] !== '\t' && str[j] !== '(' && str[j] !== ')') {
        j++;
      }
      tokens.push(str.substring(i, j));
      i = j;
    }
  }
  return tokens;
}

function findBranchTarget(instrs: ParsedInstruction[], currentPc: number, label?: string): number {
  if (!label) return -1;
  const cleanLabel = label.replace('$', '');

  // If breaking out of loop or block:
  // For loop $name, jumping to $name rewinds back to the loop header
  for (let i = currentPc; i >= 0; i--) {
    if (instrs[i].opcode === 'loop' && instrs[i].args.some((a) => a.replace('$', '') === cleanLabel)) {
      return i;
    }
  }

  // If breaking forward out of block:
  for (let i = currentPc; i < instrs.length; i++) {
    if (instrs[i].opcode === 'block' && instrs[i].args.some((a) => a.replace('$', '') === cleanLabel)) {
      return i + 1;
    }
  }

  return -1;
}
