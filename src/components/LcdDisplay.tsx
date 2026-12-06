import { LcdViewModel } from '../lib/et66Engine';

/**
 * 7-segment mapping:
 *  a = top
 *  b = upper-right
 *  c = lower-right
 *  d = bottom
 *  e = lower-left
 *  f = upper-left
 *  g = middle
 *
 * Authentic Braun ET66 / Sharp LCD '7' includes the upper-left vertical hook 'f',
 * matching the attached reference photograph ("12'345'678.").
 */
const SEGMENT_MAP: Record<string, string[]> = {
  '0': ['a', 'b', 'c', 'd', 'e', 'f'],
  '1': ['b', 'c'],
  '2': ['a', 'b', 'g', 'e', 'd'],
  '3': ['a', 'b', 'g', 'c', 'd'],
  '4': ['f', 'g', 'b', 'c'],
  '5': ['a', 'f', 'g', 'c', 'd'],
  '6': ['a', 'f', 'g', 'e', 'd', 'c'],
  '7': ['a', 'b', 'c', 'f'],
  '8': ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
  '9': ['a', 'b', 'c', 'd', 'f', 'g'],
};

// Local digit cell coordinate system: width 28, height 54
const SEG_PATHS: Record<string, string> = {
  a: 'M 4.4 2.0 L 23.6 2.0 L 20.5 5.4 L 7.5 5.4 Z',
  b: 'M 25.0 3.3 L 25.0 24.7 L 22.8 26.2 L 21.1 24.4 L 21.1 6.7 Z',
  c: 'M 25.0 29.3 L 25.0 50.7 L 21.1 47.3 L 21.1 29.6 L 22.8 27.8 Z',
  d: 'M 4.4 52.0 L 23.6 52.0 L 20.5 48.6 L 7.5 48.6 Z',
  e: 'M 3.0 29.3 L 3.0 50.7 L 6.9 47.3 L 6.9 29.6 L 5.2 27.8 Z',
  f: 'M 3.0 3.3 L 3.0 24.7 L 5.2 26.2 L 6.9 24.4 L 6.9 6.7 Z',
  g: 'M 5.8 27.0 L 8.1 25.0 L 19.9 25.0 L 22.2 27.0 L 19.9 29.0 L 8.1 29.0 Z',
};

const ALL_SEGS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

interface LcdDisplayProps {
  lcd: LcdViewModel;
  onCopy: () => void;
  copied: boolean;
}

export function LcdDisplay({ lcd, onCopy, copied }: LcdDisplayProps) {
  const digitStartX = 48;
  const digitPitch = 36.5;

  return (
    <div className="relative w-full">
      {/* Outer recessed mitered bezel */}
      <div className="et66-lcd-bezel relative w-full rounded-[3px] p-[2.6%] pb-[5.2%] pt-[2.8%]">
        {/* Mitered corner crease lines matching the angled ABS walls in the photo */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 100 32"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {/* Top dark sloped wall */}
          <polygon points="0,0 100,0 97.4,2.8 2.6,2.8" fill="rgba(0,0,0,0.62)" />
          {/* Left sloped wall */}
          <polygon points="0,0 2.6,2.8 2.6,26.8 0,32" fill="rgba(255,255,255,0.035)" />
          {/* Right sloped wall */}
          <polygon points="100,0 97.4,2.8 97.4,26.8 100,32" fill="rgba(0,0,0,0.34)" />
          {/* Bottom light-catching sloped wall */}
          <polygon points="0,32 2.6,26.8 97.4,26.8 100,32" fill="rgba(255,255,255,0.055)" />
          {/* Crisp 45-degree corner bevel lines */}
          <line x1="0" y1="0" x2="2.6" y2="2.8" stroke="rgba(0,0,0,0.7)" strokeWidth="0.35" />
          <line x1="100" y1="0" x2="97.4" y2="2.8" stroke="rgba(0,0,0,0.7)" strokeWidth="0.35" />
          <line x1="0" y1="32" x2="2.6" y2="26.8" stroke="rgba(255,255,255,0.12)" strokeWidth="0.35" />
          <line x1="100" y1="32" x2="97.4" y2="26.8" stroke="rgba(255,255,255,0.1)" strokeWidth="0.35" />
        </svg>

        {/* Metallic warm grey-silver inner LCD surround */}
        <div className="et66-lcd-surround relative rounded-[2px] px-[8.5%] py-[3.8%]">
          {/* Clickable reflective monochrome LCD glass aperture */}
          <button
            type="button"
            onClick={onCopy}
            disabled={!lcd.isOn}
            title={lcd.isOn ? 'Clicca per copiare il risultato' : 'Calcolatrice spenta'}
            aria-label={
              lcd.isOn
                ? `Display: ${lcd.error ? 'Errore' : lcd.formattedText}. ${lcd.memory ? 'Memoria attiva. ' : ''}Clicca per copiare.`
                : 'Display spento'
            }
            className="et66-lcd-glass group relative block w-full cursor-pointer overflow-hidden rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e1a235] disabled:cursor-default"
          >
            {/* Subtle glass diagonal sheen */}
            <div className="et66-lcd-sheen pointer-events-none absolute inset-0" />

            <svg
              viewBox="0 0 348 76"
              className="block h-auto w-full select-none"
              role="presentation"
            >
              {/* Subtle top shadow filter for authentic reflective LCD depth */}
              <g
                className="transition-opacity duration-150"
                style={{ opacity: lcd.isOn ? 1 : 0.18 }}
              >
                {/* Left LCD indicator column: M (Memory), - (Minus), E (Error) */}
                {/* Faint inactive indicators */}
                <text
                  x="13"
                  y="24"
                  fontFamily="var(--font-sans)"
                  fontSize="12.5"
                  fontWeight="700"
                  fill="#2c3029"
                  opacity={lcd.isOn && lcd.memory ? 0.86 : 0.035}
                >
                  M
                </text>
                {lcd.isOn && lcd.memory && (
                  <text
                    x="14.1"
                    y="25.3"
                    fontFamily="var(--font-sans)"
                    fontSize="12.5"
                    fontWeight="700"
                    fill="#2c3029"
                    opacity={0.14}
                  >
                    M
                  </text>
                )}

                {/* Minus indicator */}
                <rect
                  x="13"
                  y="37"
                  width="12.5"
                  height="3.6"
                  rx="0.5"
                  fill="#2c3029"
                  opacity={lcd.isOn && lcd.minus ? 0.88 : 0.035}
                />
                {lcd.isOn && lcd.minus && (
                  <rect
                    x="14.1"
                    y="38.3"
                    width="12.5"
                    height="3.6"
                    rx="0.5"
                    fill="#2c3029"
                    opacity={0.14}
                  />
                )}

                {/* Error indicator */}
                <text
                  x="14"
                  y="62"
                  fontFamily="var(--font-sans)"
                  fontSize="13"
                  fontWeight="700"
                  fill="#2c3029"
                  opacity={lcd.isOn && lcd.error ? 0.9 : 0.035}
                >
                  E
                </text>

                {/* 8 LCD 7-segment digit cells */}
                {lcd.slots.map((slot, idx) => {
                  const tx = digitStartX + idx * digitPitch;
                  const ty = 13;
                  const activeSegs = slot.digit ? SEGMENT_MAP[slot.digit] ?? [] : [];

                  return (
                    <g key={idx} transform={`translate(${tx}, ${ty})`}>
                      {/* Ghost inactive segments */}
                      {ALL_SEGS.map((seg) => (
                        <path
                          key={`ghost-${seg}`}
                          d={SEG_PATHS[seg]}
                          fill="#2c3029"
                          opacity={0.032}
                        />
                      ))}

                      {/* Faint inactive decimal & apostrophe */}
                      <rect x="27.8" y="48.2" width="3.8" height="3.8" fill="#2c3029" opacity={0.032} />
                      {idx < 7 && (
                        <polygon
                          points="29.4,-3.5 32.3,-3.5 30.2,6.2 28.4,6.2"
                          fill="#2c3029"
                          opacity={0.025}
                        />
                      )}

                      {/* Active segment drop-shadow cast onto LCD mirror backing */}
                      {lcd.isOn &&
                        activeSegs.map((seg) => (
                          <path
                            key={`shadow-${seg}`}
                            d={SEG_PATHS[seg]}
                            fill="#232620"
                            opacity={0.14}
                            transform="translate(1.1, 1.45)"
                          />
                        ))}

                      {/* Active liquid-crystal dark segments */}
                      {lcd.isOn &&
                        activeSegs.map((seg) => (
                          <path
                            key={`on-${seg}`}
                            d={SEG_PATHS[seg]}
                            fill="#30342d"
                            opacity={0.92}
                          />
                        ))}

                      {/* Active decimal point */}
                      {lcd.isOn && slot.decimal && (
                        <>
                          <rect
                            x="28.8"
                            y="49.5"
                            width="3.9"
                            height="3.9"
                            fill="#232620"
                            opacity={0.14}
                          />
                          <rect
                            x="27.8"
                            y="48.2"
                            width="3.9"
                            height="3.9"
                            fill="#30342d"
                            opacity={0.92}
                          />
                        </>
                      )}

                      {/* Active upper apostrophe thousands separator (matching reference photo) */}
                      {lcd.isOn && slot.apostrophe && idx < 7 && (
                        <>
                          <polygon
                            points="30.4,-2.2 33.3,-2.2 31.2,7.5 29.4,7.5"
                            fill="#232620"
                            opacity={0.13}
                          />
                          <polygon
                            points="29.4,-3.5 32.3,-3.5 30.2,6.2 28.4,6.2"
                            fill="#30342d"
                            opacity={0.9}
                          />
                        </>
                      )}
                    </g>
                  );
                })}
              </g>
            </svg>

            {/* Quiet unobtrusive copy feedback on click */}
            {copied && (
              <span className="pointer-events-none absolute right-2 top-1 text-[10px] font-medium tracking-wide text-[#2c3029]/80">
                Copiato
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
