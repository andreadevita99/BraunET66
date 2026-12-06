import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  History,
  Moon,
  RotateCw,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BraunET66 } from './components/BraunET66';
import {
  BraunET66Scene,
  CameraPreset,
  PressedSignal,
} from './components/BraunET66Scene';
import { CompanionPanel, PanelTab } from './components/CompanionPanel';
import {
  CalculatorState,
  createInitialState,
  getLcdViewModel,
  KeyId,
  loadValueIntoDisplay,
  pressKey,
} from './lib/et66Engine';
import { playKeyClick } from './lib/sound';

const KEYBOARD_MAP: Record<string, KeyId> = {
  '0': '0',
  '1': '1',
  '2': '2',
  '3': '3',
  '4': '4',
  '5': '5',
  '6': '6',
  '7': '7',
  '8': '8',
  '9': '9',
  '.': 'DOT',
  ',': 'DOT',
  '+': 'ADD',
  '-': 'SUB',
  '*': 'MUL',
  x: 'MUL',
  X: 'MUL',
  '/': 'DIV',
  Enter: 'EQ',
  '=': 'EQ',
  Escape: 'CEC',
  Delete: 'CEC',
  c: 'CEC',
  C: 'CEC',
  Backspace: 'BACKSPACE',
  '%': 'PCT',
  d: 'DELTA_PCT',
  D: 'DELTA_PCT',
  r: 'SQRT',
  R: 'SQRT',
  n: 'SIGN',
  N: 'SIGN',
};

const CAMERA_VIEWS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'hero', label: '3/4' },
  { id: 'front', label: 'Fronte' },
  { id: 'profile', label: 'Profilo' },
  { id: 'back', label: 'Retro' },
];

export default function App() {
  const [state, setState] = useState<CalculatorState>(() => createInitialState('0'));
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('hero');
  const [presetSeq, setPresetSeq] = useState(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [activeKey, setActiveKey] = useState<KeyId | null>(null);
  const [pressedSignal, setPressedSignal] = useState<PressedSignal | null>(null);
  const [activeTab, setActiveTab] = useState<PanelTab>('history');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const keyTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const pressSeqRef = useRef(0);

  const lcd = useMemo(() => getLcdViewModel(state), [state]);

  // Sync Tailwind v4 dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  const flashKey = useCallback((key: KeyId) => {
    setActiveKey(key);
    pressSeqRef.current += 1;
    setPressedSignal({ key, seq: pressSeqRef.current });
    if (keyTimerRef.current) window.clearTimeout(keyTimerRef.current);
    keyTimerRef.current = window.setTimeout(() => setActiveKey(null), 115);
  }, []);

  const handlePress = useCallback(
    (key: KeyId) => {
      if (soundEnabled) {
        if (key === 'ON' || key === 'OFF') playKeyClick('power');
        else if (key === 'EQ') playKeyClick('equals');
        else playKeyClick('digit');
      }
      flashKey(key);
      setState((prev) => pressKey(prev, key));
    },
    [soundEnabled, flashKey]
  );

  const handleSelectPreset = useCallback((preset: CameraPreset) => {
    setAutoRotate(false);
    setCameraPreset(preset);
    setPresetSeq((n) => n + 1);
  }, []);

  const handleRunSequence = useCallback(
    (keys: KeyId[]) => {
      setState((prev) => keys.reduce((acc, k) => pressKey(acc, k), prev));
      if (soundEnabled) playKeyClick('equals');
      setDrawerOpen(false);
    },
    [soundEnabled]
  );

  const handleCopy = useCallback(async () => {
    if (!lcd.isOn || !lcd.copyText) return;
    try {
      await navigator.clipboard.writeText(lcd.copyText);
      setCopied(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  }, [lcd.isOn, lcd.copyText]);

  const handleLoadValue = useCallback(
    (value: number) => {
      if (soundEnabled) playKeyClick('digit');
      setState((prev) => loadValueIntoDisplay(prev, value));
      setDrawerOpen(false);
    },
    [soundEnabled]
  );

  const handleClearHistory = useCallback(() => {
    setState((prev) => ({ ...prev, history: [] }));
  }, []);

  // Physical keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
          const selection = window.getSelection()?.toString();
          if (!selection) {
            e.preventDefault();
            handleCopy();
          }
        }
        return;
      }

      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setDockOpen((v) => !v);
        return;
      }

      if (e.key === 'o' || e.key === 'O') {
        e.preventDefault();
        handlePress(state.isOn ? 'OFF' : 'ON');
        return;
      }

      const mapped = KEYBOARD_MAP[e.key];
      if (mapped) {
        e.preventDefault();
        handlePress(mapped);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePress, handleCopy, state.isOn]);

  useEffect(() => {
    return () => {
      if (keyTimerRef.current) window.clearTimeout(keyTimerRef.current);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#eeede8] text-[#1a1a18] transition-colors duration-200 dark:bg-[#131312] dark:text-[#f4f3ef]">
      {/* Full-viewport unobstructed 3D (or flat 2D) stage */}
      <div className="absolute inset-0">
        {viewMode === '3d' ? (
          <BraunET66Scene
            lcd={lcd}
            copied={copied}
            darkMode={darkMode}
            cameraPreset={cameraPreset}
            presetSeq={presetSeq}
            autoRotate={autoRotate}
            pressedSignal={pressedSignal}
            activeKey={activeKey}
            onPress={handlePress}
            onCopy={handleCopy}
            onManualOrbit={() => setAutoRotate(false)}
          />
        ) : (
          <div className="h-full w-full overflow-y-auto pt-14 sm:pt-16">
            <main className="mx-auto grid max-w-[1140px] grid-cols-1 items-center gap-10 px-4 pb-28 pt-2 sm:px-8 lg:min-h-[calc(100dvh-64px)] lg:grid-cols-[1.18fr_0.82fr] lg:gap-14 lg:pb-24 lg:pt-4">
              {/* Left: 2D Braun ET66 Simulator + quiet status line */}
              <section
                aria-label="Simulatore calcolatrice Braun ET66"
                className="flex flex-col items-center justify-center"
              >
                <BraunET66
                  lcd={lcd}
                  activeKey={activeKey}
                  onPress={handlePress}
                  onCopy={handleCopy}
                  copied={copied}
                />

                <div
                  className="mt-4 flex min-h-[20px] items-center justify-center gap-2 text-xs text-[#696862] dark:text-[#9a9992]"
                  aria-live="polite"
                >
                  {!state.isOn ? (
                    <span>
                      Spenta · Premi il tasto verde{' '}
                      <button
                        type="button"
                        onClick={() => handlePress('ON')}
                        className="cursor-pointer font-medium text-[#2d6234] underline underline-offset-2 dark:text-[#7ac482]"
                      >
                        ON
                      </button>{' '}
                      per accendere
                    </span>
                  ) : state.isError ? (
                    <span>Errore / Overflow · Premi CE/C per azzerare</span>
                  ) : (
                    <span className="hidden sm:inline">
                      Tastiera supportata · Tocca il display per copiare
                    </span>
                  )}
                </div>
              </section>

              {/* Right: Original 2D Desktop Companion Panel */}
              <aside
                aria-label="Cronologia e informazioni Braun ET66"
                className="hidden h-[674px] max-h-[calc(100dvh-190px)] flex-col border-l border-[#dad8d1] pl-10 lg:flex dark:border-[#262623]"
              >
                <div className="mb-5">
                  <h1 className="text-balance text-2xl font-semibold tracking-tight text-[#1a1a18] dark:text-[#f4f3ef]">
                    Meno, ma meglio.
                  </h1>
                  <p className="mt-1 text-xs text-[#696862] dark:text-[#9a9992]">
                    Calcolatrice tascabile a 8 cifre · Riproduzione fedele
                  </p>
                </div>

                <div className="min-h-0 flex-1">
                  <CompanionPanel
                    state={state}
                    activeTab={activeTab}
                    onTabChange={setActiveTab}
                    onClearHistory={handleClearHistory}
                    onLoadValue={handleLoadValue}
                    onRunSequence={handleRunSequence}
                    onCopyResult={handleCopy}
                    copied={copied}
                  />
                </div>
              </aside>
            </main>
          </div>
        )}
      </div>

      {/* Minimal top header overlay (no backdrop-filter over WebGL) */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-6 px-4 py-3.5 sm:px-7 sm:py-5">
        <div className="pointer-events-auto flex items-baseline gap-2.5">
          <span className="shrink-0 whitespace-nowrap text-base font-semibold tracking-tight text-[#1a1a18] dark:text-[#f4f3ef]">
            Braun ET66
          </span>
          <span className="hidden whitespace-nowrap text-xs text-[#696862] sm:inline dark:text-[#9a9992]">
            Dieter Rams &amp; Dietrich Lubs · 1987
          </span>
        </div>

        {/* Quiet status readout when OFF or Error */}
        <div
          className="pointer-events-auto hidden text-xs text-[#696862] md:block dark:text-[#9a9992]"
          aria-live="polite"
        >
          {!state.isOn ? (
            <span>
              Spenta · Premi{' '}
              <button
                type="button"
                onClick={() => handlePress('ON')}
                className="cursor-pointer font-medium text-[#2d6234] underline underline-offset-2 dark:text-[#7ac482]"
              >
                ON
              </button>
            </span>
          ) : state.isError ? (
            <span>Errore / Overflow · Premi CE/C</span>
          ) : viewMode === '3d' ? (
            <span>Trascina per ruotare · Tocca i tasti per calcolare</span>
          ) : (
            <span>Simulatore interattivo · MoMA New York</span>
          )}
        </div>

        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            aria-label={soundEnabled ? 'Disattiva suono tasti' : 'Attiva suono tasti'}
            title={soundEnabled ? 'Suono tasti attivo' : 'Suono tasti disattivato'}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-[#e4e2dc]/90 text-[#3e3d38] transition-colors hover:bg-[#d9d7cf] hover:text-[#1a1a18] focus-visible:outline-2 focus-visible:outline-[#e1a235] dark:bg-[#222220]/90 dark:text-[#b4b3ac] dark:hover:bg-[#2e2e2b] dark:hover:text-[#f4f3ef]"
          >
            {soundEnabled ? (
              <Volume2 className="h-[17px] w-[17px]" />
            ) : (
              <VolumeX className="h-[17px] w-[17px]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setDarkMode((v) => !v)}
            aria-label={darkMode ? 'Passa a tema chiaro' : 'Passa a tema scuro'}
            title={darkMode ? 'Tema chiaro' : 'Tema scuro'}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg bg-[#e4e2dc]/90 text-[#3e3d38] transition-colors hover:bg-[#d9d7cf] hover:text-[#1a1a18] focus-visible:outline-2 focus-visible:outline-[#e1a235] dark:bg-[#222220]/90 dark:text-[#b4b3ac] dark:hover:bg-[#2e2e2b] dark:hover:text-[#f4f3ef]"
          >
            {darkMode ? (
              <Sun className="h-[17px] w-[17px]" />
            ) : (
              <Moon className="h-[17px] w-[17px]" />
            )}
          </button>
        </div>
      </header>

      {/* Unified Collapsible Bottom Control Dock (solid/semi-opaque, zero backdrop-filter over WebGL) */}
      <div
        className={`pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center px-3 pb-3.5 transition-transform duration-200 ease-out sm:pb-5 ${
          dockOpen ? 'translate-y-0' : 'translate-y-[calc(100%-34px)]'
        }`}
      >
        {/* Collapse / Expand tab */}
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          aria-expanded={dockOpen}
          aria-label={dockOpen ? 'Nascondi controlli' : 'Mostra controlli'}
          title="Mostra / nascondi controlli (tasto H)"
          className="pointer-events-auto mb-1 inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-t-lg border border-b-0 border-[#d5d3cb] bg-[#f8f7f3]/95 px-3 py-1 text-[11px] font-medium text-[#55544f] transition-colors hover:text-[#1a1a18] focus-visible:outline-2 focus-visible:outline-[#e1a235] dark:border-[#2e2e2b] dark:bg-[#1c1c1a]/95 dark:text-[#a1a099] dark:hover:text-[#f4f3ef]"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Nascondi</span>
            </>
          ) : (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Controlli</span>
            </>
          )}
        </button>

        {/* Main horizontal dock */}
        <div className="pointer-events-auto flex max-w-[min(860px,95vw)] flex-nowrap items-center gap-2 overflow-x-auto rounded-xl border border-[#d5d3cb] bg-[#f8f7f3]/95 p-1.5 shadow-lg dark:border-[#2e2e2b] dark:bg-[#1c1c1a]/95">
          {/* 3D / 2D switcher */}
          <div className="flex shrink-0 items-center rounded-lg bg-[#e8e6df] p-0.5 dark:bg-[#272724]">
            {(['3d', '2d'] as const).map((mode) => {
              const active = viewMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium uppercase transition-colors focus-visible:outline-2 focus-visible:outline-[#e1a235] ${
                    active
                      ? 'bg-[#ffffff] text-[#1a1a18] shadow-xs dark:bg-[#383834] dark:text-[#f4f3ef]'
                      : 'text-[#5b5a55] hover:text-[#1a1a18] dark:text-[#a1a099] dark:hover:text-[#f4f3ef]'
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </div>

          {viewMode === '3d' && (
            <>
              <div className="h-5 w-px shrink-0 bg-[#dbd9d1] dark:bg-[#2f2f2c]" aria-hidden="true" />

              {/* Camera preset views */}
              <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="Viste camera 3D">
                {CAMERA_VIEWS.map((view) => {
                  const active = cameraPreset === view.id && !autoRotate;
                  return (
                    <button
                      key={view.id}
                      type="button"
                      onClick={() => handleSelectPreset(view.id)}
                      className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#e1a235] ${
                        active
                          ? 'bg-[#1f1f1d] text-[#f4f3ef] dark:bg-[#e1a235] dark:text-[#1a1711]'
                          : 'text-[#4f4e49] hover:bg-[#e8e6df] hover:text-[#1a1a18] dark:text-[#b2b1aa] dark:hover:bg-[#2a2a27] dark:hover:text-[#f4f3ef]'
                      }`}
                    >
                      {view.label}
                    </button>
                  );
                })}
              </div>

              {/* Auto-rotate toggle */}
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                aria-pressed={autoRotate}
                title="Rotazione automatica 360°"
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#e1a235] ${
                  autoRotate
                    ? 'bg-[#e1a235] text-[#1a1711]'
                    : 'text-[#4f4e49] hover:bg-[#e8e6df] hover:text-[#1a1a18] dark:text-[#b2b1aa] dark:hover:bg-[#2a2a27] dark:hover:text-[#f4f3ef]'
                }`}
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Ruota</span>
              </button>
            </>
          )}

          <div
            className={`h-5 w-px shrink-0 bg-[#dbd9d1] dark:bg-[#2f2f2c] ${viewMode === '2d' ? 'lg:hidden' : ''}`}
            aria-hidden="true"
          />

          {/* Companion drawer trigger (hidden on desktop in 2D mode since side panel is visible) */}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#3e3d38] transition-colors hover:bg-[#e8e6df] hover:text-[#1a1a18] focus-visible:outline-2 focus-visible:outline-[#e1a235] dark:text-[#c5c4bd] dark:hover:bg-[#2a2a27] dark:hover:text-[#f4f3ef] ${viewMode === '2d' ? 'lg:hidden' : ''}`}
          >
            <History className="h-3.5 w-3.5" />
            <span>
              Dettagli{state.history.length > 0 ? ` (${state.history.length})` : ''}
            </span>
          </button>
        </div>
      </div>

      {/* Slide-over Drawer (right on desktop, bottom sheet on mobile — solid surface, no backdrop-blur) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-end bg-black/45 sm:items-stretch"
          role="dialog"
          aria-modal="true"
          aria-label="Cronologia, guida e foto originale Braun ET66"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="flex max-h-[84dvh] w-full flex-col rounded-t-2xl border-t border-[#d5d3cb] bg-[#f4f3ef] px-5 pb-6 pt-4 shadow-2xl sm:max-h-none sm:max-w-[420px] sm:rounded-none sm:border-l sm:border-t-0 sm:px-7 sm:py-6 dark:border-[#2a2a27] dark:bg-[#171716]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#1a1a18] dark:text-[#f4f3ef]">
                  Braun ET66
                </h2>
                <p className="text-xs text-[#696862] dark:text-[#9a9992]">
                  Dieter Rams &amp; Dietrich Lubs · 1987
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Chiudi pannello"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-[#5b5a55] hover:bg-[#e6e4de] hover:text-[#1a1a18] dark:text-[#a1a099] dark:hover:bg-[#262623] dark:hover:text-[#f4f3ef]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              <CompanionPanel
                state={state}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                onClearHistory={handleClearHistory}
                onLoadValue={handleLoadValue}
                onRunSequence={handleRunSequence}
                onCopyResult={handleCopy}
                copied={copied}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
