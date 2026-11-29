import * as THREE from 'three';
import {
  BB_CENTER,
  BB_DEPTH,
  BB_HEIGHT,
  BB_WIDTH,
  BENCH_POSITIONS,
  INSTRUMENT_JACK_WORLD,
} from './labCoordinates';
import {
  createBreadboardTexture,
  createEsdMatTexture,
  createWoodTexture,
} from './instrumentTextures';
import type { InstrumentTerminalId } from '../types/lab';

export type BenchInstrumentFocus = 'cro' | 'rps' | 'dmm' | 'sigGen' | 'drb' | 'xfmr' | 'ammeters';

export interface BenchSceneHandles {
  breadboardHitMesh: THREE.Mesh;
  jackHitMeshes: THREE.Mesh[];
  instrumentHitMeshes: THREE.Object3D[];
  croCanvas: HTMLCanvasElement;
  croTex: THREE.CanvasTexture;
  rpsCanvas: HTMLCanvasElement;
  rpsTex: THREE.CanvasTexture;
  dmmCanvas: HTMLCanvasElement;
  dmmTex: THREE.CanvasTexture;
  sigCanvas: HTMLCanvasElement;
  sigTex: THREE.CanvasTexture;
  drbCanvas: HTMLCanvasElement;
  drbTex: THREE.CanvasTexture;
  ammCanvas: HTMLCanvasElement;
  ammTex: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvasTex(w: number, h: number): { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { canvas, tex };
}

function createBindingPost(color: number, anchorId: string): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.12, 0.14, 16),
    new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.2 })
  );
  base.rotation.x = Math.PI / 2;
  const hole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.16, 12),
    new THREE.MeshStandardMaterial({ color: 0x09090b, metalness: 0.6 })
  );
  hole.rotation.x = Math.PI / 2;

  // Invisible bigger click sphere for easy 3D wire clicking
  const hit = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hit.userData.anchorId = anchorId;

  g.add(base, hole, hit);
  return g;
}

function createKnob(radius: number, depth: number, capColor = 0x94a3b8, pointerColor = 0xfef08a): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 1.05, depth, 18),
    new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.45, metalness: 0.15 })
  );
  body.rotation.x = Math.PI / 2;
  const line = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, radius * 0.8, 0.04),
    new THREE.MeshStandardMaterial({ color: pointerColor })
  );
  line.position.set(0, radius * 0.35, depth / 2 + 0.01);
  g.add(body, line);
  return g;
}

export function buildLabBench(scene: THREE.Scene): BenchSceneHandles {
  const jackHitMeshes: THREE.Mesh[] = [];
  const instrumentHitMeshes: THREE.Object3D[] = [];
  const disposables: { dispose: () => void }[] = [];

  // 1. WOODEN LAB TABLE + STEEL FRAME + BACKDROP WALL
  const woodTex = createWoodTexture();
  disposables.push(woodTex);
  const tableTop = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.45, 13.5),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.72, metalness: 0.05 })
  );
  tableTop.position.set(0, -0.225, -0.2);
  tableTop.receiveShadow = true;
  scene.add(tableTop);

  // Steel edge trim & legs
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.7 });
  const backSplash = new THREE.Mesh(new THREE.BoxGeometry(24, 5.8, 0.3), new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.9 }));
  backSplash.position.set(0, 2.5, -6.8);
  backSplash.receiveShadow = true;
  scene.add(backSplash);

  // Lab Bench Power Strip / AC Rail along back wall
  const powerRail = new THREE.Mesh(new THREE.BoxGeometry(19, 0.36, 0.25), metalMat);
  powerRail.position.set(0, 0.35, -5.6);
  scene.add(powerRail);

  // 2. GREEN ESD ANTI-STATIC MAT
  const esdTex = createEsdMatTexture();
  disposables.push(esdTex);
  const esdMat = new THREE.Mesh(
    new THREE.BoxGeometry(14.8, 0.03, 6.4),
    new THREE.MeshStandardMaterial({ map: esdTex, roughness: 0.85 })
  );
  esdMat.position.set(0, 0.015, 2.35);
  esdMat.receiveShadow = true;
  scene.add(esdMat);

  // 3. 830-POINT SOLDERLESS BREADBOARD
  const bbTex = createBreadboardTexture();
  disposables.push(bbTex);
  const bbSideMat = new THREE.MeshStandardMaterial({ color: 0xe7e1d4, roughness: 0.5 });
  const bbTopMat = new THREE.MeshStandardMaterial({ map: bbTex, roughness: 0.45 });
  const breadboard = new THREE.Mesh(new THREE.BoxGeometry(BB_WIDTH, BB_HEIGHT, BB_DEPTH), [
    bbSideMat,
    bbSideMat,
    bbTopMat,
    bbSideMat,
    bbSideMat,
    bbSideMat,
  ]);
  breadboard.position.copy(BB_CENTER);
  breadboard.castShadow = true;
  breadboard.receiveShadow = true;
  scene.add(breadboard);

  // Invisible crisp raycast plane right on top of the breadboard
  const bbHit = new THREE.Mesh(
    new THREE.PlaneGeometry(BB_WIDTH, BB_DEPTH),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  bbHit.rotation.x = -Math.PI / 2;
  bbHit.position.set(BB_CENTER.x, BB_CENTER.y + BB_HEIGHT / 2 + 0.005, BB_CENTER.z);
  scene.add(bbHit);

  // 4. BK-LAB 20MHz CRT OSCILLOSCOPE (CRO)
  const { canvas: croCanvas, tex: croTex } = makeCanvasTex(512, 384);
  disposables.push(croTex);
  const croGroup = new THREE.Group();
  croGroup.position.copy(BENCH_POSITIONS.cro);
  croGroup.rotation.y = BENCH_POSITIONS.croRotY;
  croGroup.userData.instrumentId = 'cro' as BenchInstrumentFocus;

  const croCase = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 2.8, 3.85),
    new THREE.MeshStandardMaterial({ color: 0xd6ceb8, roughness: 0.55, metalness: 0.08 })
  );
  croCase.position.set(0, 1.4, 0);
  croCase.castShadow = true;
  croCase.receiveShadow = true;
  croGroup.add(croCase);

  // Carrying handle
  const handle = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.14, 0.25), new THREE.MeshStandardMaterial({ color: 0xc2b9a3 }));
  handle.position.set(0, 0.18, 2.05);
  croGroup.add(handle);

  // CRT Bezel & Glowing Phosphor Screen
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.75, 0.12), new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.7 }));
  bezel.position.set(-1.05, 1.65, 1.92);
  croGroup.add(bezel);

  const crtScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.88, 1.48),
    new THREE.MeshBasicMaterial({ map: croTex })
  );
  crtScreen.position.set(-1.05, 1.65, 1.99);
  croGroup.add(crtScreen);

  // CRO Knobs on right side of front panel
  [
    { x: 0.45, y: 2.25, r: 0.18, c: 0xb91c1c },
    { x: 1.15, y: 2.25, r: 0.18, c: 0xb91c1c },
    { x: 1.78, y: 2.25, r: 0.14, c: 0x94a3b8 },
    { x: 0.45, y: 1.62, r: 0.2, c: 0xb91c1c },
    { x: 1.15, y: 1.62, r: 0.2, c: 0xb91c1c },
    { x: 1.78, y: 1.55, r: 0.24, c: 0xe2e8f0 },
    { x: 0.45, y: 1.02, r: 0.13, c: 0x64748b },
    { x: 1.15, y: 1.02, r: 0.13, c: 0x64748b },
    { x: 1.78, y: 0.98, r: 0.16, c: 0x64748b },
  ].forEach((k) => {
    const knob = createKnob(k.r, 0.2, k.c);
    knob.position.set(k.x, k.y, 1.96);
    croGroup.add(knob);
  });

  scene.add(croGroup);
  instrumentHitMeshes.push(croGroup);

  // 5. SS LAB DUAL CHANNEL REGULATED POWER SUPPLY (SRPS-30V-1A)
  const { canvas: rpsCanvas, tex: rpsTex } = makeCanvasTex(560, 280);
  disposables.push(rpsTex);
  const rpsGroup = new THREE.Group();
  rpsGroup.position.copy(BENCH_POSITIONS.rps);
  rpsGroup.rotation.y = BENCH_POSITIONS.rpsRotY;
  rpsGroup.userData.instrumentId = 'rps' as BenchInstrumentFocus;

  const rpsChassis = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 2.2, 3.05),
    new THREE.MeshStandardMaterial({ color: 0xb0b8bf, roughness: 0.45, metalness: 0.35 })
  );
  rpsChassis.position.set(0, 1.1, 0);
  rpsChassis.castShadow = true;
  rpsChassis.receiveShadow = true;
  rpsGroup.add(rpsChassis);

  const rpsFront = new THREE.Mesh(
    new THREE.PlaneGeometry(4.32, 2.12),
    new THREE.MeshBasicMaterial({ map: rpsTex })
  );
  rpsFront.position.set(0, 1.1, 1.535);
  rpsGroup.add(rpsFront);

  // 6 Knobs (Left CH1: Current, Coarse, Fine; Right CH2: Current, Coarse, Fine)
  [-1.78, 1.78].forEach((kx) => {
    [1.68, 1.24, 0.8].forEach((ky) => {
      const k = createKnob(0.14, 0.2, 0x94a3b8, 0x1e293b);
      k.position.set(kx, ky, 1.56);
      rpsGroup.add(k);
    });
  });

  scene.add(rpsGroup);
  instrumentHitMeshes.push(rpsGroup);

  // 6. 1 MHz SIGNAL GENERATOR
  const { canvas: sigCanvas, tex: sigTex } = makeCanvasTex(420, 220);
  disposables.push(sigTex);
  const sigGroup = new THREE.Group();
  sigGroup.position.copy(BENCH_POSITIONS.sigGen);
  sigGroup.rotation.y = BENCH_POSITIONS.sigGenRotY;
  sigGroup.userData.instrumentId = 'sigGen' as BenchInstrumentFocus;

  const sigChassis = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 1.7, 2.65),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.4 })
  );
  sigChassis.position.set(0, 0.85, 0);
  sigChassis.castShadow = true;
  sigChassis.receiveShadow = true;
  sigGroup.add(sigChassis);

  const sigFace = new THREE.Mesh(new THREE.PlaneGeometry(3.45, 1.55), new THREE.MeshBasicMaterial({ map: sigTex }));
  sigFace.position.set(0, 0.88, 1.335);
  sigGroup.add(sigFace);

  [-1.1, -0.35].forEach((kx) => {
    const k = createKnob(0.18, 0.22, 0x475569, 0x38bdf8);
    k.position.set(kx, 0.48, 1.36);
    sigGroup.add(k);
  });

  scene.add(sigGroup);
  instrumentHitMeshes.push(sigGroup);

  // 7. DT9205A DIGITAL MULTIMETER (angled on kickstand)
  const { canvas: dmmCanvas, tex: dmmTex } = makeCanvasTex(340, 480);
  disposables.push(dmmTex);
  const dmmGroup = new THREE.Group();
  dmmGroup.position.copy(BENCH_POSITIONS.dmm);
  dmmGroup.rotation.y = BENCH_POSITIONS.dmmRotY;
  dmmGroup.userData.instrumentId = 'dmm' as BenchInstrumentFocus;

  const dmmTilt = new THREE.Group();
  dmmTilt.position.set(0, 0.55, 0);
  dmmTilt.rotation.x = -0.82; // Tilted toward viewer
  const dmmBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 2.6, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 })
  );
  dmmBody.castShadow = true;
  const dmmFace = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 2.46), new THREE.MeshBasicMaterial({ map: dmmTex }));
  dmmFace.position.set(0, 0, 0.22);
  const dmmDial = createKnob(0.36, 0.14, 0x27272a, 0xfacc15);
  dmmDial.position.set(0, -0.22, 0.25);
  dmmTilt.add(dmmBody, dmmFace, dmmDial);
  dmmGroup.add(dmmTilt);

  scene.add(dmmGroup);
  instrumentHitMeshes.push(dmmGroup);

  // 8. 5-DIAL DECADE RESISTANCE BOX (DRB)
  const { canvas: drbCanvas, tex: drbTex } = makeCanvasTex(440, 220);
  disposables.push(drbTex);
  const drbGroup = new THREE.Group();
  drbGroup.position.copy(BENCH_POSITIONS.drb);
  drbGroup.rotation.y = BENCH_POSITIONS.drbRotY;
  drbGroup.userData.instrumentId = 'drb' as BenchInstrumentFocus;

  const drbBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.9, 1.1, 2.0),
    new THREE.MeshStandardMaterial({ color: 0x4a3425, roughness: 0.6 })
  );
  drbBox.position.set(0, 0.55, 0);
  drbBox.castShadow = true;
  drbBox.receiveShadow = true;
  const drbTop = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 1.85), new THREE.MeshBasicMaterial({ map: drbTex }));
  drbTop.rotation.x = -Math.PI / 2;
  drbTop.position.set(0, 1.11, 0);
  drbGroup.add(drbBox, drbTop);

  scene.add(drbGroup);
  instrumentHitMeshes.push(drbGroup);

  // 9. 230V / 50Hz STEP-DOWN TRANSFORMER
  const xfmrGroup = new THREE.Group();
  xfmrGroup.position.copy(BENCH_POSITIONS.xfmr);
  xfmrGroup.rotation.y = BENCH_POSITIONS.xfmrRotY;
  xfmrGroup.userData.instrumentId = 'xfmr' as BenchInstrumentFocus;

  const xfmrBase = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.3, 1.8),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.5 })
  );
  xfmrBase.position.set(0, 0.15, 0);
  xfmrBase.castShadow = true;
  const ironCore = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.25, 1.1),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.75 })
  );
  ironCore.position.set(0, 0.85, 0);
  ironCore.castShadow = true;
  const copperCoil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 1.22, 20),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.8 })
  );
  copperCoil.rotation.z = Math.PI / 2;
  copperCoil.position.set(0, 0.85, 0);
  xfmrGroup.add(xfmrBase, ironCore, copperCoil);

  scene.add(xfmrGroup);
  instrumentHitMeshes.push(xfmrGroup);

  // 10. BENCH AMMETER POD (DC mA1, DC mA2, AC mA)
  const { canvas: ammCanvas, tex: ammTex } = makeCanvasTex(512, 160);
  disposables.push(ammTex);
  const ammGroup = new THREE.Group();
  ammGroup.position.copy(BENCH_POSITIONS.ammeters);
  ammGroup.rotation.y = BENCH_POSITIONS.ammetersRotY;
  ammGroup.userData.instrumentId = 'ammeters' as BenchInstrumentFocus;

  const ammBox = new THREE.Mesh(
    new THREE.BoxGeometry(3.0, 0.85, 1.45),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 })
  );
  ammBox.position.set(0, 0.425, 0);
  ammBox.castShadow = true;
  const ammFace = new THREE.Mesh(new THREE.PlaneGeometry(2.85, 0.78), new THREE.MeshBasicMaterial({ map: ammTex }));
  ammFace.rotation.x = -0.35;
  ammFace.position.set(0, 0.56, 0.7);
  ammGroup.add(ammBox, ammFace);

  scene.add(ammGroup);
  instrumentHitMeshes.push(ammGroup);

  // 11. PLACE PHYSICAL 3D JACKS AT EXACT WORLD COORDINATES
  const jackColors: Record<InstrumentTerminalId, number> = {
    CRO_CH1: 0x3b82f6,
    CRO_CH2: 0x22c55e,
    CRO_GND: 0x18181b,
    RPS_CH1_POS: 0xef4444,
    RPS_CH1_NEG: 0x18181b,
    RPS_GND: 0x16a34a,
    RPS_CH2_POS: 0xef4444,
    RPS_CH2_NEG: 0x7c3aed,
    SIG_POS: 0xeab308,
    SIG_GND: 0x18181b,
    XFMR_A: 0xf59e0b,
    XFMR_B: 0x3b82f6,
    DRB_A: 0x10b981,
    DRB_B: 0x475569,
    DMM_POS: 0xdc2626,
    DMM_COM: 0x18181b,
    AMM1_POS: 0xf97316,
    AMM1_NEG: 0xc2410c,
    AMM2_POS: 0xa855f7,
    AMM2_NEG: 0x7e22ce,
    AMM_AC_POS: 0x06b6d4,
    AMM_AC_NEG: 0x0e7490,
  };

  for (const [tid, pos] of Object.entries(INSTRUMENT_JACK_WORLD) as [InstrumentTerminalId, THREE.Vector3][]) {
    const post = createBindingPost(jackColors[tid], `inst:${tid}`);
    post.position.copy(pos);
    if (tid === 'DRB_A' || tid === 'DRB_B') {
      post.rotation.x = -Math.PI / 2;
    }
    scene.add(post);
    const hitMesh = post.children[2] as THREE.Mesh;
    jackHitMeshes.push(hitMesh);
  }

  return {
    breadboardHitMesh: bbHit,
    jackHitMeshes,
    instrumentHitMeshes,
    croCanvas,
    croTex,
    rpsCanvas,
    rpsTex,
    dmmCanvas,
    dmmTex,
    sigCanvas,
    sigTex,
    drbCanvas,
    drbTex,
    ammCanvas,
    ammTex,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
