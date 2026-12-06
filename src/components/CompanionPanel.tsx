import { useState } from 'react';
import { Check, Copy, Play, Trash2 } from 'lucide-react';
import { CalculatorState, formatReadableNumber, KeyId } from '../lib/et66Engine';

export type PanelTab = 'history' | 'guide' | 'original';

interface CompanionPanelProps {
  state: CalculatorState;
  activeTab: PanelTab;
  onTabChange: (tab: PanelTab) => void;
  onClearHistory: () => void;
  onLoadValue: (value: number) => void;
  onRunSequence: (keys: KeyId[]) => void;
  onCopyResult: () => void;
  copied: boolean;
}

const SHORTCUTS = [
  { keys: '0–9', label: 'Cifre numeriche' },
  { keys: '. oppure ,', label: 'Punto decimale' },
  { keys: '+  −  *  /', label: 'Operazioni base' },
  { keys: 'Invio / =', label: 'Calcola risultato' },
  { keys: 'Esc / Canc', label: 'CE / C (1× voce, 2× tutto)' },
  { keys: 'Backspace', label: 'Cancella ultima cifra' },
  { keys: '%', label: 'Percentuale' },
  { keys: 'D', label: 'Variazione % (Δ%)' },
  { keys: 'R', label: 'Radice quadrata (√)' },
  { keys: 'N', label: 'Cambia segno (+/−)' },
  { keys: 'O', label: 'Accendi / Spegni' },
];

const SPECS = [
  { label: 'Progetto', value: 'Dieter Rams, Dietrich Lubs' },
  { label: 'Anno', value: '1987' },
  { label: 'Produzione', value: 'Braun AG, Kronberg' },
  { label: 'Dimensioni', value: '138 × 77 × 12 mm' },
  { label: 'Display', value: 'LCD monocromatico a 8 cifre' },
  { label: 'Collezione', value: 'MoMA, New York' },
];

export function CompanionPanel({
  state,
  activeTab,
  onTabChange,
  onClearHistory,
  onLoadValue,
  onRunSequence,
  onCopyResult,
  copied,
}: CompanionPanelProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="flex h-full flex-col">
      {/* Segmented control tabs */}
      <div
        className="grid grid-cols-3 gap-1 rounded-lg bg-[#e6e4de] p-1 dark:bg-[#222220]"
        role="tablist"
        aria-label="Sezioni informative"
      >
        {(
          [
            { id: 'history', label: 'Cronologia' },
            { id: 'guide', label: 'Comandi' },
            { id: 'original', label: 'Originale' },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(tab.id)}
              className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#e1a235] ${
                active
                  ? 'bg-[#faf9f6] text-[#1a1a18] shadow-xs dark:bg-[#31312e] dark:text-[#f4f3ef]'
                  : 'text-[#5b5a55] hover:text-[#1a1a18] dark:text-[#a1a099] dark:hover:text-[#f4f3ef]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="mt-5 flex-1 overflow-y-auto pr-0.5">
        {activeTab === 'history' && (
          <div className="flex h-full flex-col">
            {/* Live register readout */}
            <div className="border-b border-[#dad8d1] pb-4 dark:border-[#2c2c29]">
              <div className="flex items-center justify-between gap-2 text-xs text-[#696862] dark:text-[#9c9b94]">
                <span>{state.isOn ? 'Registro attivo' : 'Spenta'}</span>
                <div className="flex items-center gap-3">
                  {state.isOn && (
                    <button
                      type="button"
                      onClick={onCopyResult}
                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#4a4944] transition-colors hover:text-[#1a1a18] dark:text-[#b4b3ac] dark:hover:text-[#f4f3ef]"
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copied ? 'Copiato' : 'Copia'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-1.5 min-h-[20px] truncate font-mono text-xs tabular-nums text-[#696862] dark:text-[#9c9b94]">
                {state.isOn ? state.liveExpression || 'Pronta al calcolo' : 'Premi il tasto verde per accendere'}
              </div>

              {state.isOn && Math.abs(state.memory) > 0 && (
                <div className="mt-2.5 flex items-center justify-between border-t border-[#e5e3dc] pt-2.5 text-xs dark:border-[#262623]">
                  <span className="text-[#5b5a55] dark:text-[#a1a099]">Memoria (M)</span>
                  <button
                    type="button"
                    onClick={() => onLoadValue(state.memory)}
                    title="Richiama valore in memoria"
                    className="cursor-pointer font-mono font-medium tabular-nums text-[#1a1a18] underline-offset-2 hover:underline dark:text-[#f4f3ef]"
                  >
                    {formatReadableNumber(state.memory)}
                  </button>
                </div>
              )}
            </div>

            {/* Tape history list */}
            <div className="mt-4 flex items-center justify-between">
              <span className="text-xs font-medium text-[#5b5a55] dark:text-[#a1a099]">
                Operazioni recenti ({state.history.length})
              </span>
              {state.history.length > 0 && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs text-[#696862] transition-colors hover:text-[#b01e0b] dark:text-[#9c9b94] dark:hover:text-[#ff8168]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Svuota</span>
                </button>
              )}
            </div>

            {state.history.length === 0 ? (
              <div className="mt-8 text-sm leading-relaxed text-[#72716b] dark:text-[#8f8e87]">
                Le operazioni completate appariranno qui. Tocca qualsiasi risultato per ricaricarlo sul display LCD.
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-[#e5e3dc] dark:divide-[#262623]">
                {state.history.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onLoadValue(item.numericResult)}
                      className="group flex w-full cursor-pointer items-baseline justify-between gap-4 py-2.5 text-left transition-colors hover:bg-[#e9e7e1]/70 dark:hover:bg-[#1e1e1c]"
                    >
                      <span className="truncate font-mono text-xs tabular-nums text-[#66655f] dark:text-[#9c9b94]">
                        {item.expression}
                      </span>
                      <span className="shrink-0 font-mono text-sm font-medium tabular-nums text-[#1a1a18] group-hover:text-[#9b610a] dark:text-[#f4f3ef] dark:group-hover:text-[#f0b954]">
                        = {item.result}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {activeTab === 'guide' && (
          <div className="space-y-6 text-[13px] leading-relaxed text-[#45443f] dark:text-[#bab9b2]">
            <section>
              <h3 className="text-sm font-semibold text-[#1a1a18] dark:text-[#f4f3ef]">
                Funzioni originali ET66
              </h3>
              <dl className="mt-3 space-y-3">
                <div className="border-b border-[#e5e3dc] pb-2.5 dark:border-[#262623]">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="font-mono text-xs font-medium text-[#1a1a18] dark:text-[#f4f3ef]">
                      Δ% — Variazione percentuale
                    </dt>
                    <button
                      type="button"
                      onClick={() =>
                        onRunSequence(['ON', '1', '2', '0', 'DELTA_PCT', '1', '5', '0', 'EQ'])
                      }
                      className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap text-xs font-medium text-[#8d5709] hover:underline dark:text-[#eab34a]"
                    >
                      <Play className="h-3 w-3" />
                      Prova 120 → 150
                    </button>
                  </div>
                  <dd className="mt-1 text-xs text-[#64635d] dark:text-[#9c9b94]">
                    Digita il valore iniziale, premi <span className="font-mono">Δ%</span>, digita il nuovo valore e premi <span className="font-mono">=</span> (es. da 120 a 150 restituisce +25%).
                  </dd>
                </div>

                <div className="border-b border-[#e5e3dc] pb-2.5 dark:border-[#262623]">
                  <dt className="font-mono text-xs font-medium text-[#1a1a18] dark:text-[#f4f3ef]">
                    % — Sconti e ricarichi rapidi
                  </dt>
                  <dd className="mt-1 text-xs text-[#64635d] dark:text-[#9c9b94]">
                    Calcola istantaneamente con l’operatore attivo: <span className="font-mono">200 + 10 %</span> restituisce <span className="font-mono">220</span>, <span className="font-mono">200 × 15 %</span> restituisce <span className="font-mono">30</span>.
                  </dd>
                </div>

                <div className="border-b border-[#e5e3dc] pb-2.5 dark:border-[#262623]">
                  <dt className="font-mono text-xs font-medium text-[#1a1a18] dark:text-[#f4f3ef]">
                    CE / C — Doppia cancellazione
                  </dt>
                  <dd className="mt-1 text-xs text-[#64635d] dark:text-[#9c9b94]">
                    La prima pressione cancella solo il numero inserito (CE). La seconda azzera l’intera operazione (C), preservando la memoria M.
                  </dd>
                </div>

                <div className="border-b border-[#e5e3dc] pb-2.5 dark:border-[#262623]">
                  <dt className="font-mono text-xs font-medium text-[#1a1a18] dark:text-[#f4f3ef]">
                    M+ · M− · MR · MC — Memoria
                  </dt>
                  <dd className="mt-1 text-xs text-[#64635d] dark:text-[#9c9b94]">
                    Somma o sottrae dal registro interno (indicatore <span className="font-mono">M</span> sul display). <span className="font-mono">MR</span> richiama il totale, <span className="font-mono">MC</span> lo azzera.
                  </dd>
                </div>

                <div>
                  <dt className="font-mono text-xs font-medium text-[#1a1a18] dark:text-[#f4f3ef]">
                    = — Calcolo costante ripetuto
                  </dt>
                  <dd className="mt-1 text-xs text-[#64635d] dark:text-[#9c9b94]">
                    Premi più volte <span className="font-mono">=</span> per ripetere l’ultima operazione (es. <span className="font-mono">5 + 2 = = =</span> → 7, 9, 11).
                  </dd>
                </div>
              </dl>
            </section>

            <section>
              <h3 className="text-sm font-semibold text-[#1a1a18] dark:text-[#f4f3ef]">
                Scorciatoie da tastiera
              </h3>
              <div className="mt-2.5 divide-y divide-[#e5e3dc] dark:divide-[#262623]">
                {SHORTCUTS.map((row) => (
                  <div key={row.keys} className="flex items-center justify-between gap-3 py-1.5 text-xs">
                    <span className="text-[#5b5a55] dark:text-[#a1a099]">{row.label}</span>
                    <kbd className="font-mono text-[11px] font-medium text-[#1a1a18] dark:text-[#f4f3ef]">
                      {row.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'original' && (
          <div className="space-y-5">
            <div className="flex flex-col items-center rounded-xl bg-white p-5 dark:bg-[#1a1a18]">
              {!imgError ? (
                <img
                  src="/assets/aistudio/Braun_ET66_Calculator_d3a6431d.png"
                  alt="Fotografia originale della calcolatrice Braun ET66 del 1987"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="max-h-[260px] w-auto object-contain"
                />
              ) : (
                <div className="flex h-[200px] w-full items-center justify-center text-xs text-[#6e6d67]">
                  Immagine di riferimento Braun ET66 (1987)
                </div>
              )}
              <div className="mt-3 flex w-full items-center justify-between border-t border-[#eceae4] pt-3 text-xs dark:border-[#2a2a27]">
                <span className="text-[#696862] dark:text-[#9c9b94]">Foto di riferimento</span>
                <button
                  type="button"
                  onClick={() =>
                    onRunSequence(['ON', '1', '2', '3', '4', '5', '6', '7', '8'])
                  }
                  className="cursor-pointer font-mono text-[11px] font-medium text-[#8d5709] hover:underline dark:text-[#eab34a]"
                >
                  Mostra 12&apos;345&apos;678.
                </button>
              </div>
            </div>

            <p className="text-[13px] leading-relaxed text-[#4f4e48] dark:text-[#b2b1aa]">
              Disegnata da Dieter Rams e Dietrich Lubs nel 1987, la Braun ET66 incarna il principio{' '}
              <span className="italic">«meno, ma meglio»</span>: tasti circolari convessi raggruppati per funzione attraverso una codifica cromatica sobria e immediata — nero per le cifre, marrone scuro per gli operatori, verde per la memoria e giallo ocra per l’unico tasto di conferma.
            </p>

            <dl className="divide-y divide-[#e5e3dc] text-xs dark:divide-[#262623]">
              {SPECS.map((spec) => (
                <div key={spec.label} className="flex items-center justify-between gap-4 py-2">
                  <dt className="text-[#696862] dark:text-[#9c9b94]">{spec.label}</dt>
                  <dd className="text-right font-medium text-[#1a1a18] dark:text-[#f4f3ef]">
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}
