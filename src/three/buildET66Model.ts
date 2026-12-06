import * as THREE from 'three';
import { KeyId } from '../lib/et66Engine';
import {
  createAbsGrainTexture,
  createBackPlateTexture,
  createBraunLogoTexture,
  createDynamicLcdTexture,
  createKeyLegendTexture,
  createPowerSymbolTexture,
  DynamicLcdTexture,
} from './textures';

/** Physical proportions: 1 Three.js unit = 10 mm (real Braun ET66 is 77 × 138 × 12 mm) */
export const BODY_W = 7.7;
export const BODY_H = 13.8;
export const BODY_DEPTH = 0.88; // + bevels = ~1.16 total thickness (~11.6mm)
const BEVEL_T = 0.13;
const BEVEL_S = 0.12;
export const FRONT_Z = BODY_DEPTH / 2 + BEVEL_T; // exact outer front plane (+0.57)
export const BACK_Z = -(BODY_DEPTH / 2 + BEVEL_T); // exact outer back plane (-0.57)

/** Interactive raycast layer (dedicated layer 1 for fast raycasting) */
export const INTERACTIVE_LAYER = 1;

export interface AnimatedKeyRef {
  group: THREE.Group;
  restZ: number;
  currentOffset: number;
  targetOffset: number;
  keyId: KeyId;
}

export interface ET66ModelHandle {
  root: THREE.Group;
  keys: Map<KeyId, AnimatedKeyRef>;
  lcdController: DynamicLcdTexture;
  interactiveMeshes: THREE.Object3D[];
  dispose: () => void;
}

type KeyFinish = 'green' | 'brown' | 'black' | 'yellow';

const KEY_GRID: Array<Array<{ id: KeyId; finish: KeyFinish }>> = [
  [
    { id: 'M+', finish: 'green' },
    { id: 'M-', finish: 'green' },
    { id: 'MR', finish: 'green' },
    { id: 'MC', finish: 'green' },
    { id: 'SIGN', finish: 'green' },
  ],
  [
    { id: 'DELTA_PCT', finish: 'brown' },
    { id: '7', finish: 'black' },
    { id: '8', finish: 'black' },
    { id: '9', finish: 'black' },
    { id: 'DIV', finish: 'brown' },
  ],
  [
    { id: 'SQRT', finish: 'brown' },
    { id: '4', finish: 'black' },
    { id: '5', finish: 'black' },
    { id: '6', finish: 'black' },
    { id: 'MUL', finish: 'brown' },
  ],
  [
    { id: 'PCT', finish: 'brown' },
    { id: '1', finish: 'black' },
    { id: '2', finish: 'black' },
    { id: '3', finish: 'black' },
    { id: 'SUB', finish: 'brown' },
  ],
  [
    { id: 'CEC', finish: 'brown' },
    { id: '0', finish: 'black' },
    { id: 'DOT', finish: 'brown' },
    { id: 'EQ', finish: 'yellow' },
    { id: 'ADD', finish: 'brown' },
  ],
];

/** Asymmetric rounded rectangle shape: tight top corners, sweeping iconic bottom corners */
function createChassisShape(w: number, h: number, rTop: number, rBot: number): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + rBot, -hh);
  s.lineTo(hw - rBot, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rBot);
  s.lineTo(hw, hh - rTop);
  s.quadraticCurveTo(hw, hh, hw - rTop, hh);
  s.lineTo(-hw + rTop, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rTop);
  s.lineTo(-hw, -hh + rBot);
  s.quadraticCurveTo(-hw, -hh, -hw + rBot, -hh);
  return s;
}

/** True convex ("bubble") circular key dome built with LatheGeometry, rotated so dome faces +Z */
function createConvexKeyGeometry(radius: number, skirtHeight: number, domeHeight: number): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  // Bottom inner anchor & outer skirt base
  pts.push(new THREE.Vector2(radius, 0));
  pts.push(new THREE.Vector2(radius, skirtHeight));

  // Smooth elliptical-spherical cap profile
  const domeSteps = 14;
  for (let i = 1; i <= domeSteps; i++) {
    const t = i / domeSteps; // 0 -> edge, 1 -> apex
    const angle = t * (Math.PI / 2);
    const r = Math.cos(angle) * radius;
    // Slightly fuller Braun shoulder curve (pow 0.82)
    const y = skirtHeight + Math.pow(Math.sin(angle), 0.85) * domeHeight;
    pts.push(new THREE.Vector2(Math.max(0.0005, r), y));
  }

  const geo = new THREE.LatheGeometry(pts, 36);
  // Rotate so Lathe +Y points along +Z (out of the calculator face)
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Curved multi-ring decal cap sitting cleanly above a convex key dome with planar top-down UVs */
function createKeyLegendCapGeometry(
  radius: number,
  skirtHeight: number,
  domeHeight: number
): THREE.BufferGeometry {
  const capRadius = radius * 0.84;
  const rings = 6;
  const segs = 32;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const evalZ = (r: number) => {
    const ratio = Math.min(1, r / radius);
    const sinA = Math.sqrt(Math.max(0, 1 - ratio * ratio));
    return skirtHeight + Math.pow(sinA, 0.85) * domeHeight + 0.012;
  };

  // Center vertex (index 0)
  positions.push(0, 0, evalZ(0));
  uvs.push(0.5, 0.5);

  for (let ri = 1; ri <= rings; ri++) {
    const r = (ri / rings) * capRadius;
    const z = evalZ(r);
    for (let si = 0; si < segs; si++) {
      const a = (si / segs) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      positions.push(x, y, z);
      uvs.push(x / (capRadius * 2) + 0.5, y / (capRadius * 2) + 0.5);
    }
  }

  // Inner fan triangles
  for (let si = 0; si < segs; si++) {
    const next = (si + 1) % segs;
    indices.push(0, 1 + si, 1 + next);
  }

  // Outer quad rings
  for (let ri = 1; ri < rings; ri++) {
    const innerStart = 1 + (ri - 1) * segs;
    const outerStart = 1 + ri * segs;
    for (let si = 0; si < segs; si++) {
      const next = (si + 1) % segs;
      const a = innerStart + si;
      const b = outerStart + si;
      const c = outerStart + next;
      const d = innerStart + next;
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Mitered 4-sided sloped trapezoid wall geometry around the recessed LCD display */
function createMiteredBezelGeometry(
  outW: number,
  outH: number,
  inW: number,
  inH: number,
  depth: number,
  topShiftY: number
): THREE.BufferGeometry {
  const ow = outW / 2;
  const oh = outH / 2;
  const iw = inW / 2;
  const ih = inH / 2;

  // Outer vertices at z = 0, inner vertices at z = -depth (shifted slightly up like real ET66)
  const oTL = [-ow, oh, 0];
  const oTR = [ow, oh, 0];
  const oBR = [ow, -oh, 0];
  const oBL = [-ow, -oh, 0];

  const iTL = [-iw, ih + topShiftY, -depth];
  const iTR = [iw, ih + topShiftY, -depth];
  const iBR = [iw, -ih + topShiftY, -depth];
  const iBL = [-iw, -ih + topShiftY, -depth];

  const positions: number[] = [];
  const pushQuad = (a: number[], b: number[], c: number[], d: number[]) => {
    positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  };

  // Top, Right, Bottom, Left inward-sloped mitered walls (CCW facing viewer/cavity)
  pushQuad(oTL, iTL, iTR, oTR);
  pushQuad(oTR, iTR, iBR, oBR);
  pushQuad(oBR, iBR, iBL, oBL);
  pushQuad(oBL, iBL, iTL, oTL);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

export function buildET66Model(maxAnisotropy: number, isSoftwareGl: boolean): ET66ModelHandle {
  const root = new THREE.Group();
  root.name = 'BraunET66';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const interactiveMeshes: THREE.Object3D[] = [];
  const keys = new Map<KeyId, AnimatedKeyRef>();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // 1. Primary Matte ABS Molded Chassis (with fine procedural pebble grain)
  const absGrain = trackTex(createAbsGrainTexture());
  const chassisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e1e1d,
      roughness: 0.72,
      metalness: 0.05,
      bumpMap: absGrain,
      bumpScale: 0.008,
      roughnessMap: absGrain,
    })
  );

  // Cutout rectangular window for the LCD on the front body via Shape hole?
  // Using a solid core + recessed cavity gives crisp true physical depth without interior backfaces showing!
  const outerShape = createChassisShape(
    BODY_W - BEVEL_S * 2,
    BODY_H - BEVEL_S * 2,
    0.26,
    0.96
  );

  const lcdCenterY = 3.55;
  const lcdOutW = 6.08;
  const lcdOutH = 2.02;

  // Main rear-to-mid solid body (stops behind LCD cavity so LCD is genuinely recessed inside the chassis)
  const recessDepth = 0.24;
  const backBodyDepth = BODY_DEPTH - recessDepth;
  const backBodyGeo = trackGeo(
    new THREE.ExtrudeGeometry(outerShape, {
      depth: backBodyDepth,
      bevelEnabled: true,
      bevelThickness: BEVEL_T,
      bevelSize: BEVEL_S,
      bevelSegments: 5,
      curveSegments: 24,
    })
  );
  backBodyGeo.translate(0, 0, -BODY_DEPTH / 2);
  const backBodyMesh = new THREE.Mesh(backBodyGeo, chassisMat);
  backBodyMesh.castShadow = !isSoftwareGl;
  backBodyMesh.receiveShadow = !isSoftwareGl;
  root.add(backBodyMesh);

  // Front shell slab WITH a genuine rectangular hole for the recessed LCD bezel!
  const frontShellShape = createChassisShape(
    BODY_W - BEVEL_S * 2,
    BODY_H - BEVEL_S * 2,
    0.26,
    0.96
  );
  const lcdHole = new THREE.Path();
  const lhw = lcdOutW / 2;
  const lhh = lcdOutH / 2;
  lcdHole.moveTo(-lhw, lcdCenterY - lhh);
  lcdHole.lineTo(lhw, lcdCenterY - lhh);
  lcdHole.lineTo(lhw, lcdCenterY + lhh);
  lcdHole.lineTo(-lhw, lcdCenterY + lhh);
  lcdHole.closePath();
  frontShellShape.holes.push(lcdHole);

  const frontSlabGeo = trackGeo(
    new THREE.ExtrudeGeometry(frontShellShape, {
      depth: recessDepth + 0.04,
      bevelEnabled: true,
      bevelThickness: BEVEL_T,
      bevelSize: BEVEL_S * 0.99,
      bevelSegments: 5,
      curveSegments: 24,
    })
  );
  frontSlabGeo.translate(0, 0, BODY_DEPTH / 2 - recessDepth - 0.04);
  const frontSlabMesh = new THREE.Mesh(frontSlabGeo, chassisMat);
  frontSlabMesh.castShadow = !isSoftwareGl;
  frontSlabMesh.receiveShadow = !isSoftwareGl;
  root.add(frontSlabMesh);

  // 2. Side Parting Line Seam & Protective Cover Slide Grooves (subtle dark accent trim)
  const seamMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b0b0a,
      roughness: 0.9,
      metalness: 0.05,
    })
  );
  const railGeo = trackGeo(new THREE.BoxGeometry(0.055, BODY_H - 2.3, 0.08));
  const leftRail = new THREE.Mesh(railGeo, seamMat);
  leftRail.position.set(-BODY_W / 2 + 0.012, 0.35, -0.04);
  const rightRail = new THREE.Mesh(railGeo, seamMat);
  rightRail.position.set(BODY_W / 2 - 0.012, 0.35, -0.04);
  root.add(leftRail, rightRail);

  // 3. Recessed Mitered LCD Bezel + Metallic Silver-Grey Surround + Live LCD + Clear Acrylic Cover
  const bezelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x191918,
      roughness: 0.48,
      metalness: 0.08,
    })
  );
  const lcdInW = 5.66;
  const lcdInH = 1.62;
  const bezelGeo = trackGeo(
    createMiteredBezelGeometry(lcdOutW + 0.14, lcdOutH + 0.14, lcdInW, lcdInH, recessDepth + 0.07, 0.07)
  );
  const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
  bezelMesh.position.set(0, lcdCenterY, FRONT_Z - 0.01);
  root.add(bezelMesh);

  const lcdBaseZ = FRONT_Z - recessDepth - 0.065;
  const surroundMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x959790,
      roughness: 0.42,
      metalness: 0.18,
    })
  );
  const surroundMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(lcdInW + 0.06, lcdInH + 0.06)),
    surroundMat
  );
  surroundMesh.position.set(0, lcdCenterY + 0.07, lcdBaseZ);
  root.add(surroundMesh);

  // Dynamic live 8-digit LCD texture plane
  const lcdController = createDynamicLcdTexture(maxAnisotropy);
  const lcdMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: lcdController.texture,
      roughness: 0.52,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const lcdW = 4.72;
  const lcdH = 1.04;
  const lcdMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(lcdW, lcdH)), lcdMat);
  lcdMesh.position.set(0, lcdCenterY + 0.07, lcdBaseZ + 0.018);
  lcdMesh.userData = { action: 'COPY_LCD' };
  lcdMesh.layers.enable(INTERACTIVE_LAYER);
  interactiveMeshes.push(lcdMesh);
  root.add(lcdMesh);

  // Clear glossy acrylic protective cover window over the LCD
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.06,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      reflectivity: 0.9,
    })
  );
  const glassMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(lcdInW, lcdInH)),
    glassMat
  );
  glassMesh.position.set(0, lcdCenterY + 0.07, lcdBaseZ + 0.055);
  glassMesh.renderOrder = 2;
  root.add(glassMesh);

  // 4. Front BRAUN Wordmark Decal (top-left aligned above LCD)
  const logoTex = trackTex(createBraunLogoTexture(maxAnisotropy));
  const logoMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: logoTex,
      transparent: true,
      roughness: 0.35,
      metalness: 0.02,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const logoMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.42, 0.4)), logoMat);
  logoMesh.position.set(-lcdOutW / 2 + 0.78, 5.42, FRONT_Z + 0.008);
  logoMesh.renderOrder = 1;
  root.add(logoMesh);

  // Shared dark circular socket well ring geometry
  const wellMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x070706,
      roughness: 0.85,
      metalness: 0.05,
    })
  );

  // Keypad column X positions (5 columns matching exact photo proportions)
  const colSpacing = 1.24;
  const colX = (c: number) => (c - 2) * colSpacing;

  // 5. Small Glossy Convex Power Buttons (ON green & OFF red-orange)
  const powerY = 1.38;
  const powerRadius = 0.285;
  const powerGeo = trackGeo(createConvexKeyGeometry(powerRadius, 0.08, 0.175));
  const powerWellGeo = trackGeo(new THREE.CylinderGeometry(powerRadius + 0.042, powerRadius + 0.032, 0.05, 28));
  powerWellGeo.rotateX(Math.PI / 2);

  const powerOnMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x2f6c37,
      roughness: 0.16,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.07,
    })
  );
  const powerOffMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe8381d,
      roughness: 0.15,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    })
  );

  const addPowerButton = (id: 'ON' | 'OFF', col: number, mat: THREE.Material, filledSymbol: boolean) => {
    const x = colX(col);
    const well = new THREE.Mesh(powerWellGeo, wellMat);
    well.position.set(x, powerY, FRONT_Z - 0.012);
    root.add(well);

    const keyGroup = new THREE.Group();
    const restZ = FRONT_Z - 0.02;
    keyGroup.position.set(x, powerY, restZ);

    const mesh = new THREE.Mesh(powerGeo, mat);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = !isSoftwareGl;
    mesh.userData = { keyId: id };
    mesh.layers.enable(INTERACTIVE_LAYER);
    interactiveMeshes.push(mesh);
    keyGroup.add(mesh);
    root.add(keyGroup);

    keys.set(id, {
      group: keyGroup,
      restZ,
      currentOffset: 0,
      targetOffset: 0,
      keyId: id,
    });

    // Silk-screened dot + circle symbol below power button
    const symTex = trackTex(createPowerSymbolTexture(filledSymbol, maxAnisotropy));
    const symMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: symTex,
        transparent: true,
        roughness: 0.4,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const symMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.42, 0.63)), symMat);
    symMesh.position.set(x, powerY - 0.59, FRONT_Z + 0.008);
    symMesh.renderOrder = 1;
    root.add(symMesh);
  };

  addPowerButton('ON', 0, powerOnMat, true);
  addPowerButton('OFF', 1, powerOffMat, false);

  // 6. 25 Main Convex Circular Keys (5 × 5 grid)
  const keyRadius = 0.495;
  const keySkirt = 0.12;
  const keyDome = 0.21;
  const keyGeo = trackGeo(createConvexKeyGeometry(keyRadius, keySkirt, keyDome));
  const legendCapGeo = trackGeo(createKeyLegendCapGeometry(keyRadius, keySkirt, keyDome));
  const keyWellGeo = trackGeo(new THREE.CylinderGeometry(keyRadius + 0.048, keyRadius + 0.036, 0.055, 32));
  keyWellGeo.rotateX(Math.PI / 2);

  const finishMats: Record<KeyFinish, THREE.MeshPhysicalMaterial> = {
    green: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x243428,
        roughness: 0.22,
        metalness: 0.04,
        clearcoat: 0.9,
        clearcoatRoughness: 0.09,
      })
    ),
    brown: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x3b2619,
        roughness: 0.23,
        metalness: 0.03,
        clearcoat: 0.88,
        clearcoatRoughness: 0.09,
      })
    ),
    black: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x10100f,
        roughness: 0.16,
        metalness: 0.04,
        clearcoat: 0.98,
        clearcoatRoughness: 0.06,
      })
    ),
    yellow: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xde9e30,
        roughness: 0.22,
        metalness: 0.02,
        clearcoat: 0.86,
        clearcoatRoughness: 0.09,
      })
    ),
  };

  const rowTopY = -0.32;
  const rowSpacing = 1.32;

  for (let r = 0; r < KEY_GRID.length; r++) {
    const y = rowTopY - r * rowSpacing;
    for (let c = 0; c < KEY_GRID[r].length; c++) {
      const { id, finish } = KEY_GRID[r][c];
      const x = colX(c);

      // Recessed dark collar well
      const well = new THREE.Mesh(keyWellGeo, wellMat);
      well.position.set(x, y, FRONT_Z - 0.015);
      root.add(well);

      // Animated key assembly
      const keyGroup = new THREE.Group();
      const restZ = FRONT_Z - 0.04;
      keyGroup.position.set(x, y, restZ);

      const domeMesh = new THREE.Mesh(keyGeo, finishMats[finish]);
      domeMesh.castShadow = !isSoftwareGl;
      domeMesh.receiveShadow = !isSoftwareGl;
      domeMesh.userData = { keyId: id };
      domeMesh.layers.enable(INTERACTIVE_LAYER);
      interactiveMeshes.push(domeMesh);
      keyGroup.add(domeMesh);

      // Crisp silk-screened legend curving across the top of the dome
      const legendTex = trackTex(createKeyLegendTexture(id, maxAnisotropy));
      const legendMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: legendTex,
          transparent: true,
          roughness: 0.3,
          metalness: 0.0,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      const legendMesh = new THREE.Mesh(legendCapGeo, legendMat);
      legendMesh.renderOrder = 1;
      keyGroup.add(legendMesh);

      root.add(keyGroup);
      keys.set(id, {
        group: keyGroup,
        restZ,
        currentOffset: 0,
        targetOffset: 0,
        keyId: id,
      });
    }
  }

  // 7. Authentic Rear Details (visible when rotated 180°!)
  const backPlateTex = trackTex(createBackPlateTexture(maxAnisotropy));
  const backPlateMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: backPlateTex,
      transparent: true,
      roughness: 0.72,
      metalness: 0.02,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const backPlateMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(6.8, 9.1)),
    backPlateMat
  );
  backPlateMesh.rotation.y = Math.PI;
  backPlateMesh.position.set(0, 0.3, BACK_Z - 0.008);
  root.add(backPlateMesh);

  // Molded battery compartment door outline & slight step on back
  const doorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1a19,
      roughness: 0.66,
      metalness: 0.05,
      bumpMap: absGrain,
      bumpScale: 0.006,
    })
  );
  const doorShape = createChassisShape(3.5, 2.55, 0.16, 0.16);
  const doorGeo = trackGeo(
    new THREE.ExtrudeGeometry(doorShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    })
  );
  const doorOutline = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.62, 2.66, 0.02)),
    seamMat
  );
  doorOutline.position.set(0, -2.2, BACK_Z - 0.002);
  root.add(doorOutline);

  const doorMesh = new THREE.Mesh(doorGeo, doorMat);
  doorMesh.rotation.y = Math.PI;
  doorMesh.position.set(0, -2.2, BACK_Z + 0.018);
  root.add(doorMesh);

  // 4 soft rubber corner feet on back
  const footMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x10100f,
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  const footGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.06, 20));
  footGeo.rotateX(Math.PI / 2);
  const footPositions: Array<[number, number]> = [
    [-2.85, 5.7],
    [2.85, 5.7],
    [-2.55, -5.65],
    [2.55, -5.65],
  ];
  for (const [fx, fy] of footPositions) {
    const foot = new THREE.Mesh(footGeo, footMat);
    foot.position.set(fx, fy, BACK_Z - 0.028);
    root.add(foot);
  }

  // 4 recessed miniature metallic Philips screws on back (using InstancedMesh pattern)
  const screwGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 14));
  screwGeo.rotateX(Math.PI / 2);
  const screwMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x454644,
      roughness: 0.32,
      metalness: 0.85,
    })
  );
  const screwPositions: Array<[number, number]> = [
    [-2.95, 4.75],
    [2.95, 4.75],
    [-2.95, -4.45],
    [2.95, -4.45],
  ];
  const screwInst = new THREE.InstancedMesh(screwGeo, screwMat, screwPositions.length);
  const dummy = new THREE.Object3D();
  screwPositions.forEach(([sx, sy], idx) => {
    dummy.position.set(sx, sy, BACK_Z + 0.004);
    dummy.updateMatrix();
    screwInst.setMatrixAt(idx, dummy.matrix);
  });
  screwInst.instanceMatrix.needsUpdate = true;
  screwInst.computeBoundingSphere();
  root.add(screwInst);

  const dispose = () => {
    lcdController.dispose();
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return {
    root,
    keys,
    lcdController,
    interactiveMeshes,
    dispose,
  };
}
