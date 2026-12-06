import React from 'react';
import { KeyId, LcdViewModel } from '../lib/et66Engine';
import { BraunLogo } from './BraunLogo';
import { LcdDisplay } from './LcdDisplay';

type KeyColor = 'green' | 'brown' | 'black' | 'yellow';

interface KeyConfig {
  id: KeyId;
  color: KeyColor;
  ariaLabel: string;
  renderLabel: () => React.ReactNode;
}

const KEY_ROWS: KeyConfig[][] = [
  // Row 1: Dark forest green (memory + sign toggle)
  [
    {
      id: 'M+',
      color: 'green',
      ariaLabel: 'Aggiungi alla memoria (M+)',
      renderLabel: () => <span className="text-[clamp(11px,3.1vw,15px)] font-medium tracking-[-0.02em]">M+</span>,
    },
    {
      id: 'M-',
      color: 'green',
      ariaLabel: 'Sottrai dalla memoria (M−)',
      renderLabel: () => <span className="text-[clamp(11px,3.1vw,15px)] font-medium tracking-[-0.02em]">M−</span>,
    },
    {
      id: 'MR',
      color: 'green',
      ariaLabel: 'Richiama memoria (MR)',
      renderLabel: () => <span className="text-[clamp(11px,3.1vw,15px)] font-medium tracking-[-0.02em]">MR</span>,
    },
    {
      id: 'MC',
      color: 'green',
      ariaLabel: 'Cancella memoria (MC)',
      renderLabel: () => <span className="text-[clamp(11px,3.1vw,15px)] font-medium tracking-[-0.02em]">MC</span>,
    },
    {
      id: 'SIGN',
      color: 'green',
      ariaLabel: 'Cambia segno (+/−)',
      renderLabel: () => (
        <svg viewBox="0 0 28 28" className="h-[52%] w-[52%]" fill="none" aria-hidden="true">
          {/* Diagonal slash */}
          <line x1="20" y1="6.5" x2="8" y2="21.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          {/* Plus upper-left */}
          <line x1="8.8" y1="7" x2="8.8" y2="12.6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <line x1="6" y1="9.8" x2="11.6" y2="9.8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          {/* Minus lower-right */}
          <line x1="16.2" y1="19.2" x2="22" y2="19.2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      ),
    },
  ],
  // Row 2: Δ%, 7, 8, 9, ÷
  [
    {
      id: 'DELTA_PCT',
      color: 'brown',
      ariaLabel: 'Variazione percentuale (Δ%)',
      renderLabel: () => (
        <span className="flex items-center justify-center gap-[1px] text-[clamp(11px,3.1vw,15px)] font-medium leading-none">
          <svg viewBox="0 0 14 14" className="h-[0.95em] w-[0.95em]" fill="none" aria-hidden="true">
            <polygon points="7,1.8 12.6,12.2 1.4,12.2" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
          <span>%</span>
        </span>
      ),
    },
    {
      id: '7',
      color: 'black',
      ariaLabel: '7',
      renderLabel: () => <span className="text-[clamp(14px,3.9vw,19px)] font-normal">7</span>,
    },
    {
      id: '8',
      color: 'black',
      ariaLabel: '8',
      renderLabel: () => <span className="text-[clamp(14px,3.9vw,19px)] font-normal">8</span>,
    },
    {
      id: '9',
      color: 'black',
      ariaLabel: '9',
      renderLabel: () => <span className="text-[clamp(14px,3.9vw,19px)] font-normal">9</span>,
    },
    {
      id: 'DIV',
      color: 'brown',
      ariaLabel: 'Dividi (÷)',
      renderLabel: () => (
        <svg viewBox="0 0 24 24" className="h-[46%] w-[46%]" fill="currentColor" aria-hidden="true">
          <rect x="4.5" y="11" width="15" height="2.1" rx="0.5" />
          <circle cx="12" cy="6.6" r="1.65" />
          <circle cx="12" cy="17.4" r="1.65" />
        </svg>
      ),
    },
  ],
  // Row 3: √, 4, 5, 6, ×
  [
    {
      id: 'SQRT',
      color: 'brown',
      ariaLabel: 'Radice quadrata (√)',
      renderLabel: () => (
        <svg viewBox="0 0 28 24" className="h-[48%] w-[54%]" fill="none" aria-hidden="true">
          <polyline
            points="3.5,11.5 6.8,11.5 10.6,19.5 15.8,5.2 24.5,5.2"
            stroke="currentColor"
            strokeWidth="1.95"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ),
    },
    {
      id: '4',
      color: 'black',
      ariaLabel: '4',
      renderLabel: () => <span className="text-[clamp(14px,3.9vw,19px)] font-normal">4</span>,
    },
    {
      id: '5',
      color: 'black',
      ariaLabel: '5',
      renderLabel: () => <span className="text-[clamp(14px,3.9vw,19px)] font-normal">5</span>,
    },
    {
      id: '6',
      color: 'black',
      ariaLabel: '6',
      renderLabel: () => <span className="text-[clamp(14px,3.9vw,19px)] font-normal">6</span>,
    },
    {
      id: 'MUL',
      color: 'brown',
      ariaLabel: 'Moltiplica (×)',
      renderLabel: () => (
        <svg viewBox="0 0 24 24" className="h-[44%] w-[44%]" fill="none" aria-hidden="true">
          <line x1="6.5" y1="6.5" x2="17.5" y2="17.5" stroke="currentColor" strokeWidth="2.05" strokeLinecap="round" />
          <line x1="17.5" y1="6.5" x2="6.5" y2="17.5" stroke="currentColor" strokeWidth="2.05" strokeLinecap="round" />
        </svg>
      ),
    },
  ],
  // Row 4: %, 1, 2, 3, −
  [
    {
      id: 'PCT',
      color: 'brown',
      ariaLabel: 'Percentuale (%)',
      renderLabel: () => (
        <span className="text-[clamp(12px,3.4vw,16px)] font-medium leading-none">%</span>
      ),
    },
    {
      id: '1',
      color: 'black',
      ariaLabel: '1',
      renderLabel: () => <span className="text-[clamp(14px,3.9vw,19px)] font-normal">1</span>,
    },
    {
      id: '2',
      color: 'black',
      ariaLabel: '2',
      renderLabel: () => <span className="text-[clamp(14px,3.9vw,19px)] font-normal">2</span>,
    },
    {
      id: '3',
      color: 'black',
      ariaLabel: '3',
      renderLabel: () => <span className="text-[clamp(14px,3.9vw,19px)] font-normal">3</span>,
    },
    {
      id: 'SUB',
      color: 'brown',
      ariaLabel: 'Sottrai (−)',
      renderLabel: () => (
        <svg viewBox="0 0 24 24" className="h-[46%] w-[46%]" fill="currentColor" aria-hidden="true">
          <rect x="4.8" y="11" width="14.4" height="2" rx="0.5" />
        </svg>
      ),
    },
  ],
  // Row 5: CE/C, 0, ·, =, +
  [
    {
      id: 'CEC',
      color: 'brown',
      ariaLabel: 'Cancella voce / Cancella tutto (CE/C)',
      renderLabel: () => (
        <span className="flex flex-col items-center justify-center leading-[1.08] tracking-[0.02em]">
          <span className="text-[clamp(9px,2.4vw,11.5px)] font-medium">CE</span>
          <span className="text-[clamp(9px,2.4vw,11.5px)] font-medium">C</span>
        </span>
      ),
    },
    {
      id: '0',
      color: 'black',
      ariaLabel: '0',
      renderLabel: () => <span className="text-[clamp(14px,3.9vw,19px)] font-normal">0</span>,
    },
    {
      id: 'DOT',
      color: 'brown',
      ariaLabel: 'Virgola decimale (.)',
      renderLabel: () => (
        <span className="block h-[5px] w-[5px] rounded-full bg-current shadow-[0_0.5px_0_rgba(0,0,0,0.4)]" />
      ),
    },
    {
      id: 'EQ',
      color: 'yellow',
      ariaLabel: 'Uguale (=)',
      renderLabel: () => (
        <svg viewBox="0 0 24 24" className="h-[44%] w-[44%]" fill="currentColor" aria-hidden="true">
          <rect x="5" y="8.2" width="14" height="2.1" rx="0.4" />
          <rect x="5" y="13.7" width="14" height="2.1" rx="0.4" />
        </svg>
      ),
    },
    {
      id: 'ADD',
      color: 'brown',
      ariaLabel: 'Somma (+)',
      renderLabel: () => (
        <svg viewBox="0 0 24 24" className="h-[46%] w-[46%]" fill="currentColor" aria-hidden="true">
          <rect x="4.8" y="11" width="14.4" height="2" rx="0.5" />
          <rect x="11" y="4.8" width="2" height="14.4" rx="0.5" />
        </svg>
      ),
    },
  ],
];

const COLOR_CLASS: Record<KeyColor, string> = {
  green: 'et66-key-green',
  brown: 'et66-key-brown',
  black: 'et66-key-black',
  yellow: 'et66-key-yellow',
};

interface BraunET66Props {
  lcd: LcdViewModel;
  activeKey: KeyId | null;
  onPress: (key: KeyId) => void;
  onCopy: () => void;
  copied: boolean;
}

export function BraunET66({ lcd, activeKey, onPress, onCopy, copied }: BraunET66Props) {
  return (
    <div
      className="et66-chassis relative w-full max-w-[376px] select-none overflow-hidden rounded-t-[13px] rounded-b-[46px] px-[9.6%] pb-[9.2%] pt-[7.2%] sm:max-w-[392px]"
      style={{ aspectRatio: '77 / 138' }}
      role="application"
      aria-label="Calcolatrice Braun ET66"
    >
      {/* Subtle ABS matte plastic micro-grain */}
      <div className="et66-grain pointer-events-none absolute inset-0 rounded-t-[13px] rounded-b-[46px]" />

      {/* Inner vertical stack preserving exact 1987 ET66 proportions */}
      <div className="relative flex h-full flex-col justify-between">
        {/* Top section: BRAUN logo + recessed LCD window */}
        <div>
          <div className="mb-[5.2%] pl-[2.5%]">
            <BraunLogo className="h-auto w-[19.5%] text-[#f0efe9]" />
          </div>
          <LcdDisplay lcd={lcd} onCopy={onCopy} copied={copied} />
        </div>

        {/* Power buttons row aligned precisely with column 1 & column 2 */}
        <div className="my-[1.5%] grid grid-cols-5 gap-x-[4.5%]">
          {/* Col 1: Green ON button */}
          <div className="flex flex-col items-center">
            <div className="et66-key-well aspect-square w-[58%] rounded-full p-[5%]">
              <button
                type="button"
                onClick={() => onPress('ON')}
                data-pressed={activeKey === 'ON' ? 'true' : undefined}
                aria-label="Accendi calcolatrice (ON)"
                title="Accendi / Azzera (ON)"
                className="et66-key et66-power-on h-full w-full"
              />
            </div>
            {/* Alignment micro-dot + filled circle symbol */}
            <div className="mt-[22%] flex flex-col items-center gap-[7px]" aria-hidden="true">
              <span className="block h-[2.5px] w-[2.5px] rounded-full bg-[#e8e7e2]" />
              <span className="block h-[9px] w-[9px] rounded-full bg-[#f0efe9]" />
            </div>
          </div>

          {/* Col 2: Red OFF button */}
          <div className="flex flex-col items-center">
            <div className="et66-key-well aspect-square w-[58%] rounded-full p-[5%]">
              <button
                type="button"
                onClick={() => onPress('OFF')}
                data-pressed={activeKey === 'OFF' ? 'true' : undefined}
                aria-label="Spegni calcolatrice (OFF)"
                title="Spegni (OFF)"
                className="et66-key et66-power-off h-full w-full"
              />
            </div>
            {/* Alignment micro-dot + hollow circle symbol */}
            <div className="mt-[22%] flex flex-col items-center gap-[7px]" aria-hidden="true">
              <span className="block h-[2.5px] w-[2.5px] rounded-full bg-[#e8e7e2]" />
              <span className="block h-[9px] w-[9px] rounded-full border-[1.6px] border-[#f0efe9]" />
            </div>
          </div>

          <div aria-hidden="true" />
          <div aria-hidden="true" />
          <div aria-hidden="true" />
        </div>

        {/* Main 5×5 convex circular keypad */}
        <div className="grid grid-cols-5 gap-x-[4.5%] gap-y-[14px] sm:gap-y-[16px]">
          {KEY_ROWS.flat().map((keyCfg) => (
            <div
              key={keyCfg.id}
              className="et66-key-well aspect-square w-full rounded-full p-[3.2%]"
            >
              <button
                type="button"
                onClick={() => onPress(keyCfg.id)}
                data-pressed={activeKey === keyCfg.id ? 'true' : undefined}
                aria-label={keyCfg.ariaLabel}
                className={`et66-key ${COLOR_CLASS[keyCfg.color]} flex h-full w-full items-center justify-center`}
              >
                <span className="relative z-10 flex h-full w-full items-center justify-center drop-shadow-[0_0.6px_0.8px_rgba(0,0,0,0.45)]">
                  {keyCfg.renderLabel()}
                </span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
