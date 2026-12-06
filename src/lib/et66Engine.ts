export type BinaryOperator = '+' | '−' | '×' | '÷' | 'Δ%';

export type KeyId =
  | 'ON'
  | 'OFF'
  | 'M+'
  | 'M-'
  | 'MR'
  | 'MC'
  | 'SIGN'
  | 'DELTA_PCT'
  | 'SQRT'
  | 'PCT'
  | 'CEC'
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'DOT'
  | 'DIV'
  | 'MUL'
  | 'SUB'
  | 'ADD'
  | 'EQ'
  | 'BACKSPACE';

export interface TapeEntry {
  id: string;
  expression: string;
  result: string;
  numericResult: number;
  timestamp: number;
}

export interface LcdDigitSlot {
  digit: string | null; // '0'-'9' or null (blank)
  decimal: boolean;
  apostrophe: boolean; // upper-right thousands separator tick after this digit
}

export interface LcdViewModel {
  isOn: boolean;
  slots: LcdDigitSlot[]; // always length 8, left to right
  minus: boolean;
  memory: boolean;
  error: boolean;
  formattedText: string; // e.g. "12'345'678."
  copyText: string; // e.g. "12345678"
}

export interface CalculatorState {
  isOn: boolean;
  /** Raw unsigned digit string currently shown, e.g. "0", "12.5", "12345678" */
  display: string;
  isNegative: boolean;
  accumulator: number | null;
  pendingOp: BinaryOperator | null;
  /** True when next digit replaces display instead of appending */
  waitingForOperand: boolean;
  /** Used for repeat '=' constant calculations */
  lastOp: BinaryOperator | null;
  lastOperand: number | null;
  /** True if CE/C was just pressed once to clear entry; next press clears all */
  clearAllArmed: boolean;
  memory: number;
  isError: boolean;
  /** Subtle live preview string for the side register */
  liveExpression: string;
  history: TapeEntry[];
}

export const MAX_DIGITS = 8;
const MAX_ABS_VALUE = 99_999_999;

export function createInitialState(initialDisplay = '0'): CalculatorState {
  return {
    isOn: true,
    display: initialDisplay,
    isNegative: false,
    accumulator: null,
    pendingOp: null,
    waitingForOperand: true,
    lastOp: null,
    lastOperand: null,
    clearAllArmed: false,
    memory: 0,
    isError: false,
    liveExpression: '',
    history: [],
  };
}

/** Formats a finite number into an unsigned ET66 8-digit string, or null if overflow */
function formatNumberForET66(raw: number): { display: string; isNegative: boolean } | null {
  if (!Number.isFinite(raw)) return null;

  // Eliminate tiny floating-point noise like 1e-13 around zero
  const cleaned = Math.abs(raw) < 1e-11 ? 0 : Number(raw.toPrecision(12));
  const isNegative = cleaned < 0;
  const abs = Math.abs(cleaned);

  if (abs === 0) {
    return { display: '0', isNegative: false };
  }

  // Check integer overflow beyond 8 digits
  const roundedIntCheck = Math.round(abs);
  if (Math.floor(abs) > MAX_ABS_VALUE) {
    return null;
  }

  // Determine integer part length
  const intPart = Math.floor(abs);
  const intDigits = intPart === 0 ? 1 : String(intPart).length;

  if (intDigits > MAX_DIGITS) {
    return null;
  }

  const maxDecimals = MAX_DIGITS - intDigits;
  if (maxDecimals <= 0) {
    if (roundedIntCheck > MAX_ABS_VALUE) return null;
    return { display: String(roundedIntCheck), isNegative };
  }

  // Round to fit 8 total digits
  const fixed = abs.toFixed(maxDecimals);
  // Check if rounding carried over into a 9th integer digit (e.g. 99999999.9)
  const [fInt, fFrac] = fixed.split('.');
  if (fInt.length > MAX_DIGITS) {
    return null;
  }

  // Strip trailing fractional zeros
  const trimmedFrac = fFrac ? fFrac.replace(/0+$/, '') : '';
  const display = trimmedFrac.length > 0 ? `${fInt}.${trimmedFrac}` : fInt;

  if (display === '0') {
    return { display: '0', isNegative: false };
  }

  return { display, isNegative };
}

function getDisplayNumber(state: CalculatorState): number {
  const n = parseFloat(state.display || '0');
  if (!Number.isFinite(n) || n === 0) return 0;
  return state.isNegative ? -n : n;
}

export function formatReadableNumber(num: number): string {
  const formatted = formatNumberForET66(num);
  if (!formatted) return 'Errore';
  const [intPart, fracPart] = formatted.display.split('.');
  const withSep = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, "'");
  const sign = formatted.isNegative ? '−' : '';
  return fracPart !== undefined ? `${sign}${withSep}.${fracPart}` : `${sign}${withSep}`;
}

function executeBinary(a: number, op: BinaryOperator, b: number): number | null {
  let res: number;
  switch (op) {
    case '+':
      res = a + b;
      break;
    case '−':
      res = a - b;
      break;
    case '×':
      res = a * b;
      break;
    case '÷':
      if (b === 0) return null;
      res = a / b;
      break;
    case 'Δ%':
      if (a === 0) return null;
      res = ((b - a) / Math.abs(a)) * 100;
      break;
  }
  if (!Number.isFinite(res)) return null;
  return Number(res.toPrecision(12));
}

function makeEntry(expression: string, numericResult: number): TapeEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    expression,
    result: formatReadableNumber(numericResult),
    numericResult,
    timestamp: Date.now(),
  };
}

function countDigits(display: string): number {
  return display.replace('.', '').length;
}

function errorState(state: CalculatorState): CalculatorState {
  return {
    ...state,
    display: '0',
    isNegative: false,
    accumulator: null,
    pendingOp: null,
    waitingForOperand: true,
    lastOp: null,
    lastOperand: null,
    clearAllArmed: false,
    isError: true,
    liveExpression: 'Errore / Overflow',
  };
}

export function pressKey(state: CalculatorState, key: KeyId): CalculatorState {
  // Power OFF
  if (key === 'OFF') {
    return {
      ...state,
      isOn: false,
      display: '0',
      isNegative: false,
      accumulator: null,
      pendingOp: null,
      waitingForOperand: true,
      lastOp: null,
      lastOperand: null,
      clearAllArmed: false,
      memory: 0,
      isError: false,
      liveExpression: '',
    };
  }

  // Power ON (green dot): powers on cleanly, or acts as All-Clear when already ON
  if (key === 'ON') {
    return {
      ...state,
      isOn: true,
      display: '0',
      isNegative: false,
      accumulator: null,
      pendingOp: null,
      waitingForOperand: true,
      lastOp: null,
      lastOperand: null,
      clearAllArmed: false,
      isError: false,
      liveExpression: '',
    };
  }

  // Ignore all other keys when turned off
  if (!state.isOn) {
    return state;
  }

  // When in Error state, only CE/C (or ON/OFF handled above) clears it
  if (state.isError) {
    if (key === 'CEC') {
      return {
        ...state,
        display: '0',
        isNegative: false,
        accumulator: null,
        pendingOp: null,
        waitingForOperand: true,
        lastOp: null,
        lastOperand: null,
        clearAllArmed: false,
        isError: false,
        liveExpression: '',
      };
    }
    return state;
  }

  // Digits 0-9
  if (key >= '0' && key <= '9' && key.length === 1) {
    if (state.waitingForOperand) {
      return {
        ...state,
        display: key,
        isNegative: false,
        waitingForOperand: false,
        clearAllArmed: false,
        liveExpression:
          state.pendingOp && state.accumulator !== null
            ? `${formatReadableNumber(state.accumulator)} ${state.pendingOp}`
            : '',
      };
    }

    if (countDigits(state.display) >= MAX_DIGITS) {
      return state;
    }

    const nextDisplay = state.display === '0' ? key : state.display + key;
    return {
      ...state,
      display: nextDisplay,
      clearAllArmed: false,
    };
  }

  // Decimal point
  if (key === 'DOT') {
    if (state.waitingForOperand) {
      return {
        ...state,
        display: '0.',
        isNegative: false,
        waitingForOperand: false,
        clearAllArmed: false,
      };
    }
    if (state.display.includes('.')) {
      return state;
    }
    return {
      ...state,
      display: state.display + '.',
      clearAllArmed: false,
    };
  }

  // Keyboard Backspace helper
  if (key === 'BACKSPACE') {
    if (state.waitingForOperand) return state;
    if (state.display.length <= 1) {
      return { ...state, display: '0', isNegative: false };
    }
    const next = state.display.slice(0, -1);
    const cleaned = next === '' ? '0' : next;
    return {
      ...state,
      display: cleaned,
      isNegative: parseFloat(cleaned) === 0 ? false : state.isNegative,
    };
  }

  // CE/C: first press clears entry, second press clears all (preserving Memory)
  if (key === 'CEC') {
    const hasEntryToClear = !state.waitingForOperand && (state.display !== '0' || state.isNegative);
    if (hasEntryToClear && !state.clearAllArmed) {
      return {
        ...state,
        display: '0',
        isNegative: false,
        waitingForOperand: false,
        clearAllArmed: true,
      };
    }
    return {
      ...state,
      display: '0',
      isNegative: false,
      accumulator: null,
      pendingOp: null,
      waitingForOperand: true,
      lastOp: null,
      lastOperand: null,
      clearAllArmed: false,
      liveExpression: '',
    };
  }

  // Sign toggle (+/−)
  if (key === 'SIGN') {
    const val = getDisplayNumber(state);
    if (val === 0) {
      return { ...state, isNegative: false };
    }
    return {
      ...state,
      isNegative: !state.isNegative,
      clearAllArmed: false,
    };
  }

  // Square root (√)
  if (key === 'SQRT') {
    const val = getDisplayNumber(state);
    if (val < 0) return errorState(state);
    const res = Math.sqrt(val);
    const formatted = formatNumberForET66(res);
    if (!formatted) return errorState(state);

    const entry = makeEntry(`√(${formatReadableNumber(val)})`, res);
    return {
      ...state,
      display: formatted.display,
      isNegative: formatted.isNegative,
      waitingForOperand: true,
      clearAllArmed: false,
      liveExpression:
        state.pendingOp && state.accumulator !== null
          ? `${formatReadableNumber(state.accumulator)} ${state.pendingOp} √(${formatReadableNumber(val)})`
          : `√(${formatReadableNumber(val)})`,
      history: [entry, ...state.history].slice(0, 50),
    };
  }

  // Percentage (%)
  if (key === 'PCT') {
    const current = getDisplayNumber(state);
    if (state.pendingOp && state.accumulator !== null) {
      const a = state.accumulator;
      const op = state.pendingOp;
      let result: number | null = null;
      let expr = '';

      if (op === '+') {
        result = a + (a * current) / 100;
        expr = `${formatReadableNumber(a)} + ${formatReadableNumber(current)}%`;
      } else if (op === '−') {
        result = a - (a * current) / 100;
        expr = `${formatReadableNumber(a)} − ${formatReadableNumber(current)}%`;
      } else if (op === '×') {
        result = (a * current) / 100;
        expr = `${formatReadableNumber(a)} × ${formatReadableNumber(current)}%`;
      } else if (op === '÷') {
        if (current === 0) return errorState(state);
        result = (a / current) * 100;
        expr = `${formatReadableNumber(a)} ÷ ${formatReadableNumber(current)}%`;
      } else if (op === 'Δ%') {
        if (a === 0) return errorState(state);
        result = ((current - a) / Math.abs(a)) * 100;
        expr = `Δ%(${formatReadableNumber(a)} → ${formatReadableNumber(current)})`;
      }

      if (result === null) return errorState(state);
      const formatted = formatNumberForET66(result);
      if (!formatted) return errorState(state);

      const entry = makeEntry(expr, result);
      return {
        ...state,
        display: formatted.display,
        isNegative: formatted.isNegative,
        accumulator: null,
        pendingOp: null,
        waitingForOperand: true,
        lastOp: null,
        lastOperand: null,
        clearAllArmed: false,
        liveExpression: `${expr} =`,
        history: [entry, ...state.history].slice(0, 50),
      };
    }

    // Standalone percentage: divide by 100
    const res = current / 100;
    const formatted = formatNumberForET66(res);
    if (!formatted) return errorState(state);
    return {
      ...state,
      display: formatted.display,
      isNegative: formatted.isNegative,
      waitingForOperand: true,
      clearAllArmed: false,
      liveExpression: `${formatReadableNumber(current)}%`,
    };
  }

  // Binary operators (+, −, ×, ÷, Δ%)
  if (key === 'ADD' || key === 'SUB' || key === 'MUL' || key === 'DIV' || key === 'DELTA_PCT') {
    const opMap: Record<'ADD' | 'SUB' | 'MUL' | 'DIV' | 'DELTA_PCT', BinaryOperator> = {
      ADD: '+',
      SUB: '−',
      MUL: '×',
      DIV: '÷',
      DELTA_PCT: 'Δ%',
    };
    const nextOp = opMap[key];
    const current = getDisplayNumber(state);

    // Also support classic subtraction-then-Δ%: A − B Δ% => ((A − B) / |B|) × 100
    if (
      key === 'DELTA_PCT' &&
      state.pendingOp === '−' &&
      state.accumulator !== null &&
      !state.waitingForOperand
    ) {
      if (current === 0) return errorState(state);
      const res = ((state.accumulator - current) / Math.abs(current)) * 100;
      const formatted = formatNumberForET66(res);
      if (!formatted) return errorState(state);
      const expr = `Δ%(${formatReadableNumber(current)} → ${formatReadableNumber(state.accumulator)})`;
      const entry = makeEntry(expr, res);
      return {
        ...state,
        display: formatted.display,
        isNegative: formatted.isNegative,
        accumulator: null,
        pendingOp: null,
        waitingForOperand: true,
        lastOp: null,
        lastOperand: null,
        clearAllArmed: false,
        liveExpression: `${expr} =`,
        history: [entry, ...state.history].slice(0, 50),
      };
    }

    // If user changes operator before entering second operand
    if (state.pendingOp && state.waitingForOperand && state.accumulator !== null) {
      return {
        ...state,
        pendingOp: nextOp,
        clearAllArmed: false,
        liveExpression: `${formatReadableNumber(state.accumulator)} ${nextOp}`,
      };
    }

    // Chained calculation
    if (state.pendingOp && state.accumulator !== null && !state.waitingForOperand) {
      const res = executeBinary(state.accumulator, state.pendingOp, current);
      if (res === null) return errorState(state);
      const formatted = formatNumberForET66(res);
      if (!formatted) return errorState(state);

      const expr =
        state.pendingOp === 'Δ%'
          ? `Δ%(${formatReadableNumber(state.accumulator)} → ${formatReadableNumber(current)})`
          : `${formatReadableNumber(state.accumulator)} ${state.pendingOp} ${formatReadableNumber(current)}`;
      const entry = makeEntry(expr, res);

      return {
        ...state,
        display: formatted.display,
        isNegative: formatted.isNegative,
        accumulator: res,
        pendingOp: nextOp,
        waitingForOperand: true,
        lastOp: null,
        lastOperand: null,
        clearAllArmed: false,
        liveExpression: `${formatReadableNumber(res)} ${nextOp}`,
        history: [entry, ...state.history].slice(0, 50),
      };
    }

    return {
      ...state,
      accumulator: current,
      pendingOp: nextOp,
      waitingForOperand: true,
      lastOp: null,
      lastOperand: null,
      clearAllArmed: false,
      liveExpression: `${formatReadableNumber(current)} ${nextOp}`,
    };
  }

  // Equals (=)
  if (key === 'EQ') {
    const current = getDisplayNumber(state);

    // Active pending operation
    if (state.pendingOp && state.accumulator !== null) {
      const operand = current;
      const res = executeBinary(state.accumulator, state.pendingOp, operand);
      if (res === null) return errorState(state);
      const formatted = formatNumberForET66(res);
      if (!formatted) return errorState(state);

      const expr =
        state.pendingOp === 'Δ%'
          ? `Δ%(${formatReadableNumber(state.accumulator)} → ${formatReadableNumber(operand)})`
          : `${formatReadableNumber(state.accumulator)} ${state.pendingOp} ${formatReadableNumber(operand)}`;
      const entry = makeEntry(expr, res);

      return {
        ...state,
        display: formatted.display,
        isNegative: formatted.isNegative,
        accumulator: null,
        pendingOp: null,
        waitingForOperand: true,
        lastOp: state.pendingOp,
        lastOperand: operand,
        clearAllArmed: false,
        liveExpression: `${expr} =`,
        history: [entry, ...state.history].slice(0, 50),
      };
    }

    // Repeat '=' constant calculation
    if (state.lastOp && state.lastOperand !== null) {
      const res = executeBinary(current, state.lastOp, state.lastOperand);
      if (res === null) return errorState(state);
      const formatted = formatNumberForET66(res);
      if (!formatted) return errorState(state);

      const expr =
        state.lastOp === 'Δ%'
          ? `Δ%(${formatReadableNumber(current)} → ${formatReadableNumber(state.lastOperand)})`
          : `${formatReadableNumber(current)} ${state.lastOp} ${formatReadableNumber(state.lastOperand)}`;
      const entry = makeEntry(expr, res);

      return {
        ...state,
        display: formatted.display,
        isNegative: formatted.isNegative,
        waitingForOperand: true,
        clearAllArmed: false,
        liveExpression: `${expr} =`,
        history: [entry, ...state.history].slice(0, 50),
      };
    }

    return { ...state, waitingForOperand: true, clearAllArmed: false };
  }

  // Memory M+ / M− (auto-completes any pending binary op first, authentic ET66)
  if (key === 'M+' || key === 'M-') {
    let working = state;
    if (working.pendingOp && working.accumulator !== null && !working.waitingForOperand) {
      working = pressKey(working, 'EQ');
      if (working.isError) return working;
    }
    const val = getDisplayNumber(working);
    const nextMem = Number((key === 'M+' ? working.memory + val : working.memory - val).toPrecision(12));
    const check = formatNumberForET66(nextMem);
    if (!check) return errorState(working);

    const cleanedMem = Math.abs(nextMem) < 1e-11 ? 0 : nextMem;
    return {
      ...working,
      memory: cleanedMem,
      waitingForOperand: true,
      clearAllArmed: false,
    };
  }

  // Memory Recall (MR)
  if (key === 'MR') {
    const formatted = formatNumberForET66(state.memory);
    if (!formatted) return errorState(state);
    return {
      ...state,
      display: formatted.display,
      isNegative: formatted.isNegative,
      waitingForOperand: true,
      clearAllArmed: false,
    };
  }

  // Memory Clear (MC)
  if (key === 'MC') {
    return {
      ...state,
      memory: 0,
      clearAllArmed: false,
    };
  }

  return state;
}

export function loadValueIntoDisplay(state: CalculatorState, value: number): CalculatorState {
  const formatted = formatNumberForET66(value);
  if (!formatted) return state;
  return {
    ...state,
    isOn: true,
    isError: false,
    display: formatted.display,
    isNegative: formatted.isNegative,
    waitingForOperand: false,
    clearAllArmed: false,
  };
}

export function getLcdViewModel(state: CalculatorState): LcdViewModel {
  const emptySlots: LcdDigitSlot[] = Array.from({ length: MAX_DIGITS }, () => ({
    digit: null,
    decimal: false,
    apostrophe: false,
  }));

  if (!state.isOn) {
    return {
      isOn: false,
      slots: emptySlots,
      minus: false,
      memory: false,
      error: false,
      formattedText: '',
      copyText: '',
    };
  }

  const raw = state.display || '0';
  const [intPartRaw, fracPartRaw] = raw.split('.');
  const intPart = intPartRaw || '0';
  const fracPart = fracPartRaw ?? '';
  const allDigits = (intPart + fracPart).slice(0, MAX_DIGITS);

  const startIdx = MAX_DIGITS - allDigits.length;
  const decimalDigitIndex = startIdx + intPart.length - 1;

  const slots: LcdDigitSlot[] = emptySlots.map((_, idx) => {
    if (idx < startIdx) {
      return { digit: null, decimal: false, apostrophe: false };
    }
    const localIdx = idx - startIdx;
    const digit = allDigits[localIdx];
    const decimal = idx === decimalDigitIndex;

    // Upper apostrophe thousands separator after every integer group of 3
    let apostrophe = false;
    if (localIdx < intPart.length - 1) {
      const digitsRemainingInInt = intPart.length - 1 - localIdx;
      if (digitsRemainingInInt % 3 === 0) {
        apostrophe = true;
      }
    }

    return { digit, decimal, apostrophe };
  });

  const withSep = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, "'");
  const signPrefix = state.isNegative ? '−' : '';
  const formattedText =
    fracPart.length > 0
      ? `${signPrefix}${withSep}.${fracPart}`
      : `${signPrefix}${withSep}.`;

  const copySign = state.isNegative ? '-' : '';
  const copyText =
    fracPart.length > 0 ? `${copySign}${intPart}.${fracPart}` : `${copySign}${intPart}`;

  return {
    isOn: true,
    slots,
    minus: state.isNegative && !state.isError,
    memory: Math.abs(state.memory) > 0,
    error: state.isError,
    formattedText,
    copyText,
  };
}
