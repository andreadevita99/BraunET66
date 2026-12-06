import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { KeyId, LcdViewModel } from '../lib/et66Engine';
import {
  BODY_H,
  buildET66Model,
  ET66ModelHandle,
  INTERACTIVE_LAYER,
} from '../three/buildET66Model';
import { createContactShadowTexture } from '../three/textures';
import { BraunET66 } from './BraunET66';

export type CameraPreset = 'hero' | 'front' | 'profile' | 'back';

export interface PressedSignal {
  key: KeyId;
  seq: number;
}

interface BraunET66SceneProps {
  lcd: LcdViewModel;
  copied: boolean;
  darkMode: boolean;
  cameraPreset: CameraPreset;
  presetSeq: number;
  autoRotate: boolean;
  pressedSignal: PressedSignal | null;
  activeKey: KeyId | null;
  onPress: (key: KeyId) => void;
  onCopy: () => void;
  onManualOrbit?: () => void;
}

// Reusable module-scope math objects (zero GC in render loop)
const _ndc = new THREE.Vector2();
const _targetCamPos = new THREE.Vector3();
const _origin = new THREE.Vector3(0, 0, 0);

const BASE_PRESETS: Record<CameraPreset, [number, number, number]> = {
  hero: [6.4, 2.2, 19.4],
  front: [0, 0, 21.0],
  profile: [14.8, -1.6, 8.8],
  back: [-4.6, 1.4, -20.0],
};

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function getResponsivePresetPos(preset: CameraPreset, aspect: number, out: THREE.Vector3) {
  const [x, y, z] = BASE_PRESETS[preset];
  // Scale distance slightly up on narrow portrait mobile viewports so the full model stays framed
  const scale = aspect < 0.72 ? 1.24 / Math.max(0.46, aspect * 1.38) : aspect < 1 ? 1.12 : 1.0;
  out.set(x * scale, y * scale, z * scale);
}

export function BraunET66Scene({
  lcd,
  copied,
  darkMode,
  cameraPreset,
  presetSeq,
  autoRotate,
  pressedSignal,
  activeKey,
  onPress,
  onCopy,
  onManualOrbit,
}: BraunET66SceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  // Latest callbacks & state refs so React updates never tear down WebGL
  const onPressRef = useRef(onPress);
  const onCopyRef = useRef(onCopy);
  const onManualOrbitRef = useRef(onManualOrbit);
  const autoRotateRef = useRef(autoRotate);
  const lcdRef = useRef(lcd);
  const copiedRef = useRef(copied);
  const darkModeRef = useRef(darkMode);

  useEffect(() => {
    onPressRef.current = onPress;
  }, [onPress]);
  useEffect(() => {
    onCopyRef.current = onCopy;
  }, [onCopy]);
  useEffect(() => {
    onManualOrbitRef.current = onManualOrbit;
  }, [onManualOrbit]);
  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  // Imperative bridge into the WebGL effect
  const bridgeRef = useRef<{
    requestRender: () => void;
    updateTheme: (isDark: boolean) => void;
    updateLcd: (nextLcd: LcdViewModel, isCopied: boolean) => void;
    triggerKeyDip: (key: KeyId) => void;
    flyToPreset: (preset: CameraPreset) => void;
    setAutoRotate: (enabled: boolean) => void;
  } | null>(null);

  // Sync dynamic LCD texture
  useEffect(() => {
    lcdRef.current = lcd;
    copiedRef.current = copied;
    bridgeRef.current?.updateLcd(lcd, copied);
  }, [lcd, copied]);

  // Sync light/dark studio backdrop
  useEffect(() => {
    darkModeRef.current = darkMode;
    bridgeRef.current?.updateTheme(darkMode);
  }, [darkMode]);

  // Sync physical key depression when triggered via keyboard or external sequence
  useEffect(() => {
    if (pressedSignal) {
      bridgeRef.current?.triggerKeyDip(pressedSignal.key);
    }
  }, [pressedSignal]);

  // Sync camera preset fly-to transitions
  useEffect(() => {
    if (presetSeq > 0) {
      bridgeRef.current?.flyToPreset(cameraPreset);
    }
  }, [cameraPreset, presetSeq]);

  // Sync auto-rotate toggle
  useEffect(() => {
    bridgeRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = Math.max(1, container.clientWidth);
    const initH = Math.max(1, container.clientHeight);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.cursor = 'grab';
    container.appendChild(renderer.domElement);

    // Scene + horizon-matched fog & studio backdrop
    const scene = new THREE.Scene();
    const lightBg = new THREE.Color('#eeede8');
    const darkBg = new THREE.Color('#131312');
    const initialBg = darkModeRef.current ? darkBg : lightBg;
    scene.background = initialBg.clone();
    scene.fog = new THREE.FogExp2(initialBg.getHex(), 0.014);

    // Mandatory procedural RoomEnvironment for realistic clearcoat & glass reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = darkModeRef.current ? 0.72 : 0.92;
    pmremGenerator.dispose();

    // Camera
    const camera = new THREE.PerspectiveCamera(36, initW / initH, 0.2, 120);
    getResponsivePresetPos('hero', initW / initH, _targetCamPos);
    camera.position.copy(_targetCamPos);
    camera.lookAt(_origin);

    // OrbitControls — full 360° rotatable inspection
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.minDistance = 10.5;
    controls.maxDistance = 36;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI - 0.08;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 0.85;
    controls.autoRotate = !isSoftwareGl && autoRotateRef.current;
    controls.autoRotateSpeed = 1.6;
    controls.target.set(0, 0, 0);

    // Warm/cool 3-point studio lighting rig
    const hemiLight = new THREE.HemisphereLight(0xf5f7ff, 0x3a3731, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6e9, 1.85);
    keyLight.position.set(-9, 13, 14);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 42;
      const d = 10;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdce8ff, 0.65);
    fillLight.position.set(12, -4, 9);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 1.05);
    rimLight.position.set(8, 10, -14);
    scene.add(rimLight);

    // Overhead studio softbox for crisp elongated specular highlights on convex key domes
    let softbox: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      softbox = new THREE.RectAreaLight(0xfffcf5, 2.2, 10, 14);
      softbox.position.set(-5.5, 9.5, 11.5);
      softbox.lookAt(0, 0, 0);
      scene.add(softbox);
    }

    // Build composite 3D Braun ET66 model
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
    const model: ET66ModelHandle = buildET66Model(maxAnisotropy, isSoftwareGl);
    // Subtle heroic rest tilt backward so the model feels posed in studio space
    model.root.rotation.x = -0.04;
    scene.add(model.root);
    model.lcdController.update(lcdRef.current, copiedRef.current);

    // Soft radial contact shadow plane floating cleanly below the calculator
    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: darkModeRef.current ? 0.55 : 0.34,
    });
    const shadowPlaneGeo = new THREE.PlaneGeometry(11.8, 11.8);
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, -BODY_H / 2 - 0.9, 0);
    scene.add(shadowPlane);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Animation & coalesced on-demand rendering state
    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();
    let flyingToPreset = false;
    const keyReleaseTimers = new Map<KeyId, number>();
    const activeDampingKeys = new Set<KeyId>();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (st === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;

        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        let needsAnotherFrame = false;

        // Smooth camera preset transition
        if (flyingToPreset) {
          const lambda = 7.5;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, lambda, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, lambda, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, lambda, dt);
          if (camera.position.distanceToSquared(_targetCamPos) < 0.0012 || isSoftwareGl) {
            camera.position.copy(_targetCamPos);
            flyingToPreset = false;
          } else {
            needsAnotherFrame = true;
          }
        }

        // Physical key depression springs
        if (activeDampingKeys.size > 0) {
          for (const keyId of Array.from(activeDampingKeys)) {
            const kRef = model.keys.get(keyId);
            if (!kRef) {
              activeDampingKeys.delete(keyId);
              continue;
            }
            if (isSoftwareGl) {
              kRef.currentOffset = kRef.targetOffset;
            } else {
              const lambda = kRef.targetOffset < kRef.currentOffset ? 34 : 18;
              kRef.currentOffset = THREE.MathUtils.damp(
                kRef.currentOffset,
                kRef.targetOffset,
                lambda,
                dt
              );
            }
            kRef.group.position.z = kRef.restZ + kRef.currentOffset;

            if (Math.abs(kRef.currentOffset - kRef.targetOffset) < 0.0015) {
              kRef.currentOffset = kRef.targetOffset;
              kRef.group.position.z = kRef.restZ + kRef.currentOffset;
              if (kRef.targetOffset === 0) {
                activeDampingKeys.delete(keyId);
              }
            } else {
              needsAnotherFrame = true;
            }
          }
        }

        // OrbitControls update (damping or auto-rotate)
        const didOrbitMove = controls.update();
        if (didOrbitMove && controls.enableDamping) {
          needsAnotherFrame = true;
        }
        if (controls.autoRotate && !isSoftwareGl) {
          needsAnotherFrame = true;
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (disposed) return;
          if (renderDirty || needsAnotherFrame) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    const triggerKeyDip = (key: KeyId) => {
      const kRef = model.keys.get(key);
      if (!kRef) return;
      const isPower = key === 'ON' || key === 'OFF';
      kRef.targetOffset = isPower ? -0.09 : -0.14;
      activeDampingKeys.add(key);
      requestRender();

      const prevTimer = keyReleaseTimers.get(key);
      if (prevTimer) window.clearTimeout(prevTimer);
      const timer = window.setTimeout(() => {
        kRef.targetOffset = 0;
        activeDampingKeys.add(key);
        keyReleaseTimers.delete(key);
        requestRender();
      }, 105);
      keyReleaseTimers.set(key, timer);
    };

    bridgeRef.current = {
      requestRender,
      updateTheme: (isDark: boolean) => {
        const bg = isDark ? darkBg : lightBg;
        scene.background = bg.clone();
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.copy(bg);
        }
        scene.environmentIntensity = isDark ? 0.72 : 0.92;
        shadowMat.opacity = isDark ? 0.55 : 0.34;
        requestRender();
      },
      updateLcd: (nextLcd: LcdViewModel, isCopied: boolean) => {
        model.lcdController.update(nextLcd, isCopied);
        requestRender();
      },
      triggerKeyDip,
      flyToPreset: (preset: CameraPreset) => {
        getResponsivePresetPos(preset, camera.aspect, _targetCamPos);
        flyingToPreset = true;
        lastTime = performance.now();
        requestRender();
      },
      setAutoRotate: (enabled: boolean) => {
        controls.autoRotate = !isSoftwareGl && enabled;
        lastTime = performance.now();
        requestRender();
      },
    };

    // Cancel camera fly-to when user grabs the model
    const onControlStart = () => {
      flyingToPreset = false;
      renderer.domElement.style.cursor = 'grabbing';
      if (autoRotateRef.current) {
        onManualOrbitRef.current?.();
      }
      requestRender();
    };
    const onControlEnd = () => {
      renderer.domElement.style.cursor = 'grab';
    };
    const onControlChange = () => {
      requestRender();
    };

    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);
    controls.addEventListener('change', onControlChange);

    // Raycasting on dedicated interactive layer (keys + LCD copy)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(INTERACTIVE_LAYER);

    let downX = 0;
    let downY = 0;
    let isPointerDown = false;
    let lastHoverTime = 0;

    const getHit = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_ndc, camera);
      const hits = raycaster.intersectObjects(model.interactiveMeshes, false);
      return hits.length > 0 ? hits[0].object : null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      downX = e.clientX;
      downY = e.clientY;
      isPointerDown = true;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isPointerDown) return;
      isPointerDown = false;
      const dx = e.clientX - downX;
      const dy = e.clientY - downY;
      // Treat pointer press with < 6px travel as a crisp key press (not an orbit drag)
      if (dx * dx + dy * dy < 36) {
        const hit = getHit(e.clientX, e.clientY);
        if (hit) {
          const keyId = hit.userData?.keyId as KeyId | undefined;
          if (keyId) {
            triggerKeyDip(keyId);
            onPressRef.current(keyId);
            return;
          }
          if (hit.userData?.action === 'COPY_LCD') {
            onCopyRef.current();
          }
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isPointerDown || e.pointerType !== 'mouse') return;
      const now = performance.now();
      if (now - lastHoverTime < 45) return; // throttled hover raycast
      lastHoverTime = now;
      const hit = getHit(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    // WebGL context loss safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    const onContextRestored = () => {
      model.lcdController.update(lcdRef.current, copiedRef.current);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // ResizeObserver for crisp responsive viewport updates
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    // Initial render
    requestRender();

    return () => {
      disposed = true;
      bridgeRef.current = null;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      keyReleaseTimers.forEach((t) => window.clearTimeout(t));
      keyReleaseTimers.clear();
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      model.dispose();
      shadowTex.dispose();
      shadowMat.dispose();
      shadowPlaneGeo.dispose();
      envTarget.dispose();
      if (softbox) scene.remove(softbox);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <div className="flex h-full w-full items-center justify-center p-6">
        <BraunET66
          lcd={lcd}
          activeKey={activeKey}
          onPress={onPress}
          onCopy={onCopy}
          copied={copied}
        />
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className="h-full w-full"
      role="application"
      aria-label="Calcolatrice Braun ET66 interattiva in 3D. Trascina per ruotare, tocca i tasti per calcolare."
    />
  );
}
