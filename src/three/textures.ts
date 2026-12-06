import * as THREE from 'three';
import { KeyId, LcdViewModel } from '../lib/et66Engine';

const SEGMENT_MAP: Record<string, string[]> = {
  '0': ['a', 'b', 'c', 'd', 'e', 'f'],
  '1': ['b', 'c'],
  '2': ['a', 'b', 'g', 'e', 'd'],
  '3': ['a', 'b', 'g', 'c', 'd'],
  '4': ['f', 'g', 'b', 'c'],
  '5': ['a', 'f', 'g', 'c', 'd'],
  '6': ['a', 'f', 'g', 'e', 'd', 'c'],
  '7': ['a', 'b', 'c', 'f'], // Authentic Braun ET66 hooked 7
  '8': ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
  '9': ['a', 'b', 'c', 'd', 'f', 'g'],
};

const ALL_SEGS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

// 7-segment polygon coordinates in a 28 × 54 local cell
const SEG_POLYS: Record<string, Array<[number, number]>> = {
  a: [[4.4, 2.0], [23.6, 2.0], [20.5, 5.4], [7.5, 5.4]],
  b: [[25.0, 3.3], [25.0, 24.7], [22.8, 26.2], [21.1, 24.4], [21.1, 6.7]],
  c: [[25.0, 29.3], [25.0, 50.7], [21.1, 47.3], [21.1, 29.6], [22.8, 27.8]],
  d: [[4.4, 52.0], [23.6, 52.0], [20.5, 48.6], [7.5, 48.6]],
  e: [[3.0, 29.3], [3.0, 50.7], [6.9, 47.3], [6.9, 29.6], [5.2, 27.8]],
  f: [[3.0, 3.3], [3.0, 24.7], [5.2, 26.2], [6.9, 24.4], [6.9, 6.7]],
  g: [[5.8, 27.0], [8.1, 25.0], [19.9, 25.0], [22.2, 27.0], [19.9, 29.0], [8.1, 29.0]],
};

function tracePoly(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
  ox: number,
  oy: number,
  scale: number
) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const x = ox + pts[i][0] * scale;
    const y = oy + pts[i][1] * scale;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

/** Procedural fine matte ABS plastic micro-grain bump texture (linear space) */
export function createAbsGrainTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Deterministic pseudo-random pebble grain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < data.length; i += 4) {
    const v = 112 + Math.floor((rand() - 0.5) * 64);
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 16);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Crisp white BRAUN wordmark decal with iconic taller arched A */
export function createBraunLogoTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.scale(512 / 116, 144 / 32);
  ctx.fillStyle = '#f2f1eb';

  const drawPath = (d: string, rule: CanvasFillRule = 'evenodd') => {
    ctx.fill(new Path2D(d), rule);
  };

  // B
  drawPath(
    'M2 7H14.2C18.2 7 20.6 9.1 20.6 12.6C20.6 15.0 19.3 16.8 17.2 17.6C19.8 18.4 21.2 20.4 21.2 23.3C21.2 27.3 18.4 29.8 14.0 29.8H2V7ZM7.2 15.8H12.9C14.5 15.8 15.4 14.9 15.4 13.5C15.4 12.0 14.5 11.2 12.9 11.2H7.2V15.8ZM7.2 25.5H13.1C14.9 25.5 15.9 24.5 15.9 22.8C15.9 21.1 14.9 20.1 13.1 20.1H7.2V25.5Z'
  );
  // R
  drawPath(
    'M24.8 7H36.6C41.1 7 43.9 9.7 43.9 14.0C43.9 17.0 42.3 19.2 39.7 20.1C42.2 20.8 43.6 22.7 43.6 25.6V29.8H38.4V25.7C38.4 23.4 37.3 22.2 35.1 22.2H30.0V29.8H24.8V7ZM30.0 17.9H35.4C37.4 17.9 38.6 16.7 38.6 14.6C38.6 12.5 37.4 11.3 35.4 11.3H30.0V17.9Z'
  );
  // A (iconic taller arched Braun A)
  drawPath(
    'M47.6 11.2C47.6 5.2 51.6 1.6 57.6 1.6C63.6 1.6 67.6 5.2 67.6 11.2V29.8H62.3V21.5H52.9V29.8H47.6V11.2ZM52.9 17.2H62.3V11.4C62.3 8.0 60.5 6.1 57.6 6.1C54.7 6.1 52.9 8.0 52.9 11.4V17.2Z'
  );
  // U
  drawPath(
    'M71.5 7H76.8V21.6C76.8 24.3 78.4 25.8 81.1 25.8C83.8 25.8 85.4 24.3 85.4 21.6V7H90.7V21.8C90.7 27.1 87.0 30.2 81.1 30.2C75.2 30.2 71.5 27.1 71.5 21.8V7Z',
    'nonzero'
  );
  // n
  drawPath(
    'M94.7 14.8C94.7 9.6 98.4 6.6 104.3 6.6C110.2 6.6 113.9 9.6 113.9 14.8V29.8H108.6V15.1C108.6 12.4 107.0 10.9 104.3 10.9C101.6 10.9 100.0 12.4 100.0 15.1V29.8H94.7V14.8Z',
    'nonzero'
  );
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/** Crisp power indicator symbol decal (micro-dot + solid/hollow circle) */
export function createPowerSymbolTexture(
  filled: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#f0efe9';
  ctx.strokeStyle = '#f0efe9';

  // Tiny upper alignment dot
  ctx.beginPath();
  ctx.arc(64, 34, 8, 0, Math.PI * 2);
  ctx.fill();

  // Lower ON (filled) or OFF (hollow ring) circle
  ctx.beginPath();
  ctx.arc(64, 126, 28, 0, Math.PI * 2);
  if (filled) {
    ctx.fill();
  } else {
    ctx.lineWidth = 10;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/** High-resolution transparent legend texture mapped cleanly over each convex key cap */
export function createKeyLegendTexture(
  keyId: KeyId,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const isYellow = keyId === 'EQ';
  const ink = isYellow ? '#1d1912' : '#f4f3ef';
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const cx = size / 2;
  const cy = size / 2;

  switch (keyId) {
    case 'M+':
    case 'M-':
    case 'MR':
    case 'MC': {
      const label = keyId === 'M-' ? 'M−' : keyId;
      ctx.font = '500 76px "DM Sans", "Helvetica Neue", Arial, sans-serif';
      ctx.fillText(label, cx, cy + 3);
      break;
    }
    case 'SIGN': {
      ctx.lineCap = 'round';
      // Diagonal slash
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(cx + 38, cy - 42);
      ctx.lineTo(cx - 38, cy + 42);
      ctx.stroke();
      // Upper-left plus
      ctx.lineWidth = 9.5;
      ctx.beginPath();
      ctx.moveTo(cx - 34, cy - 42);
      ctx.lineTo(cx - 34, cy - 6);
      ctx.moveTo(cx - 52, cy - 24);
      ctx.lineTo(cx - 16, cy - 24);
      ctx.stroke();
      // Lower-right minus
      ctx.beginPath();
      ctx.moveTo(cx + 14, cy + 28);
      ctx.lineTo(cx + 52, cy + 28);
      ctx.stroke();
      break;
    }
    case 'DELTA_PCT': {
      // Triangle (Δ)
      ctx.lineWidth = 8.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 34, cy - 28);
      ctx.lineTo(cx - 4, cy + 26);
      ctx.lineTo(cx - 64, cy + 26);
      ctx.closePath();
      ctx.stroke();
      // %
      ctx.font = '500 74px "DM Sans", "Helvetica Neue", Arial, sans-serif';
      ctx.fillText('%', cx + 34, cy + 3);
      break;
    }
    case 'SQRT': {
      ctx.lineWidth = 10.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 58, cy + 2);
      ctx.lineTo(cx - 38, cy + 2);
      ctx.lineTo(cx - 18, cy + 42);
      ctx.lineTo(cx + 8, cy - 36);
      ctx.lineTo(cx + 58, cy - 36);
      ctx.stroke();
      break;
    }
    case 'PCT': {
      ctx.font = '500 84px "DM Sans", "Helvetica Neue", Arial, sans-serif';
      ctx.fillText('%', cx, cy + 3);
      break;
    }
    case 'CEC': {
      ctx.font = '500 58px "DM Sans", "Helvetica Neue", Arial, sans-serif';
      ctx.fillText('CE', cx, cy - 30);
      ctx.fillText('C', cx, cy + 33);
      break;
    }
    case 'DOT': {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'DIV': {
      ctx.fillRect(cx - 42, cy - 5.5, 84, 11);
      ctx.beginPath();
      ctx.arc(cx, cy - 30, 9.5, 0, Math.PI * 2);
      ctx.arc(cx, cy + 30, 9.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'MUL': {
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 32, cy - 32);
      ctx.lineTo(cx + 32, cy + 32);
      ctx.moveTo(cx + 32, cy - 32);
      ctx.lineTo(cx - 32, cy + 32);
      ctx.stroke();
      break;
    }
    case 'SUB': {
      ctx.fillRect(cx - 40, cy - 5.5, 80, 11);
      break;
    }
    case 'ADD': {
      ctx.fillRect(cx - 40, cy - 5.5, 80, 11);
      ctx.fillRect(cx - 5.5, cy - 40, 11, 80);
      break;
    }
    case 'EQ': {
      ctx.fillRect(cx - 40, cy - 20, 80, 11);
      ctx.fillRect(cx - 40, cy + 9, 80, 11);
      break;
    }
    default: {
      // Digits 0-9
      ctx.font = '400 100px "DM Sans", "Helvetica Neue", Arial, sans-serif';
      ctx.fillText(keyId, cx, cy + 4);
      break;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/** Dynamic high-resolution 8-digit reflective LCD CanvasTexture controller */
export interface DynamicLcdTexture {
  texture: THREE.CanvasTexture;
  update: (lcd: LcdViewModel, copied: boolean) => void;
  dispose: () => void;
}

export function createDynamicLcdTexture(maxAnisotropy: number): DynamicLcdTexture {
  const width = 1024;
  const height = 224;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  const update = (lcd: LcdViewModel, copied: boolean) => {
    // Reflective olive-silver LCD backing gradient
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#afb1a5');
    bg.addColorStop(0.24, '#c2c4b7');
    bg.addColorStop(0.7, '#c7c9bc');
    bg.addColorStop(1, '#b8bab0');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Subtle inset aperture shadows
    const topSh = ctx.createLinearGradient(0, 0, 0, 26);
    topSh.addColorStop(0, 'rgba(34, 37, 30, 0.34)');
    topSh.addColorStop(1, 'rgba(34, 37, 30, 0)');
    ctx.fillStyle = topSh;
    ctx.fillRect(0, 0, width, 26);

    const leftSh = ctx.createLinearGradient(0, 0, 24, 0);
    leftSh.addColorStop(0, 'rgba(34, 37, 30, 0.22)');
    leftSh.addColorStop(1, 'rgba(34, 37, 30, 0)');
    ctx.fillStyle = leftSh;
    ctx.fillRect(0, 0, 24, height);

    const rightSh = ctx.createLinearGradient(width, 0, width - 22, 0);
    rightSh.addColorStop(0, 'rgba(34, 37, 30, 0.18)');
    rightSh.addColorStop(1, 'rgba(34, 37, 30, 0)');
    ctx.fillStyle = rightSh;
    ctx.fillRect(width - 22, 0, 22, height);

    // Scale from 348 × 76 design grid
    const sx = width / 348;
    const digitStartX = 48 * sx;
    const digitPitch = 36.5 * sx;
    const digitY = 13 * sx;

    // Indicators column (M, -, E)
    ctx.font = `700 ${12.5 * sx}px "DM Sans", "Helvetica Neue", Arial, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // M
    ctx.fillStyle = `rgba(44, 48, 41, ${lcd.isOn && lcd.memory ? 0.88 : 0.032})`;
    ctx.fillText('M', 13 * sx, 24 * sx);
    if (lcd.isOn && lcd.memory) {
      ctx.fillStyle = 'rgba(35, 38, 32, 0.14)';
      ctx.fillText('M', 14.1 * sx, 25.4 * sx);
    }

    // Minus
    if (lcd.isOn && lcd.minus) {
      ctx.fillStyle = 'rgba(35, 38, 32, 0.14)';
      ctx.fillRect(14.1 * sx, 38.4 * sx, 12.5 * sx, 3.6 * sx);
    }
    ctx.fillStyle = `rgba(44, 48, 41, ${lcd.isOn && lcd.minus ? 0.9 : 0.032})`;
    ctx.fillRect(13 * sx, 37 * sx, 12.5 * sx, 3.6 * sx);

    // Error
    ctx.fillStyle = `rgba(44, 48, 41, ${lcd.isOn && lcd.error ? 0.9 : 0.032})`;
    ctx.fillText('E', 14 * sx, 62 * sx);

    // 8 digit cells
    for (let i = 0; i < lcd.slots.length; i++) {
      const slot = lcd.slots[i];
      const ox = digitStartX + i * digitPitch;
      const activeSegs = slot.digit ? SEGMENT_MAP[slot.digit] ?? [] : [];

      // Faint ghost segments
      ctx.fillStyle = 'rgba(44, 48, 41, 0.034)';
      for (const seg of ALL_SEGS) {
        tracePoly(ctx, SEG_POLYS[seg], ox, digitY, sx);
      }
      ctx.fillRect(ox + 27.8 * sx, digitY + 48.2 * sx, 3.8 * sx, 3.8 * sx);

      if (lcd.isOn) {
        // Subtle mirror-backing drop shadow
        ctx.fillStyle = 'rgba(32, 35, 29, 0.15)';
        for (const seg of activeSegs) {
          tracePoly(ctx, SEG_POLYS[seg], ox + 1.15 * sx, digitY + 1.5 * sx, sx);
        }

        // Active dark olive-charcoal segments
        ctx.fillStyle = 'rgba(46, 50, 43, 0.94)';
        for (const seg of activeSegs) {
          tracePoly(ctx, SEG_POLYS[seg], ox, digitY, sx);
        }

        // Decimal point
        if (slot.decimal) {
          ctx.fillStyle = 'rgba(32, 35, 29, 0.14)';
          ctx.fillRect(ox + 28.9 * sx, digitY + 49.6 * sx, 3.9 * sx, 3.9 * sx);
          ctx.fillStyle = 'rgba(46, 50, 43, 0.94)';
          ctx.fillRect(ox + 27.8 * sx, digitY + 48.2 * sx, 3.9 * sx, 3.9 * sx);
        }

        // Upper-right apostrophe thousands separator
        if (slot.apostrophe && i < 7) {
          const apo: Array<[number, number]> = [
            [29.4, -3.5],
            [32.3, -3.5],
            [30.2, 6.2],
            [28.4, 6.2],
          ];
          ctx.fillStyle = 'rgba(32, 35, 29, 0.14)';
          tracePoly(ctx, apo, ox + 1.1 * sx, digitY + 1.3 * sx, sx);
          ctx.fillStyle = 'rgba(46, 50, 43, 0.92)';
          tracePoly(ctx, apo, ox, digitY, sx);
        }
      }
    }

    if (copied && lcd.isOn) {
      ctx.font = '600 22px "DM Sans", sans-serif';
      ctx.fillStyle = 'rgba(44, 48, 41, 0.72)';
      ctx.textAlign = 'right';
      ctx.fillText('COPIATO', width - 20, 32);
    }

    // Fine border line around LCD aperture
    ctx.strokeStyle = 'rgba(42, 44, 38, 0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, width - 4, height - 4);

    texture.needsUpdate = true;
  };

  return {
    texture,
    update,
    dispose: () => texture.dispose(),
  };
}

/** Authentic Braun ET66 rear embossed specification plate texture */
export function createBackPlateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Subtle recessed light-grey silkscreen ink on matte black ABS
  ctx.fillStyle = 'rgba(218, 217, 210, 0.56)';
  ctx.strokeStyle = 'rgba(218, 217, 210, 0.35)';
  ctx.textAlign = 'left';

  // Top specification block
  ctx.font = '700 42px "DM Sans", "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('BRAUN', 96, 200);

  ctx.font = '500 30px "IBM Plex Mono", monospace';
  ctx.fillText('control ET 66', 274, 200);

  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, 232);
  ctx.lineTo(672, 232);
  ctx.stroke();

  ctx.font = '400 21px "DM Sans", "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle = 'rgba(208, 207, 200, 0.46)';
  ctx.fillText('Type 4776', 96, 276);
  ctx.fillText('DC 1,5 V  (1 × LR54 / AG10)', 96, 312);
  ctx.fillText('Braun AG · Kronberg / Ts.', 96, 348);
  ctx.fillText('Made in Germany', 96, 384);

  // Design credit subtly embossed in lower-middle
  ctx.font = '400 18px "IBM Plex Mono", monospace';
  ctx.fillStyle = 'rgba(200, 199, 192, 0.34)';
  ctx.fillText('DESIGN  D. RAMS · D. LUBS  1987', 96, 444);

  // Battery polarity graphic near lower battery bay
  ctx.fillStyle = 'rgba(208, 207, 200, 0.42)';
  ctx.font = '500 20px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('OPEN ▲', 384, 712);

  // Grip ridges on battery door
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(304, 742 + i * 16, 160, 6);
  }

  // Serial stamp bottom
  ctx.fillStyle = 'rgba(200, 199, 192, 0.32)';
  ctx.font = '400 17px "IBM Plex Mono", monospace';
  ctx.fillText('SER. NO. 87-04776-019', 384, 922);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/** Soft radial contact shadow decal texture placed under the calculator */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.16)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
