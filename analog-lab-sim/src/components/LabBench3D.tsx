import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { AlertTriangle, Camera, Eraser, Maximize2, Minimize2, RotateCcw, Wrench, X } from 'lucide-react';
import type {
  AnchorId,
  CircuitWaveformResult,
  CroState,
  DmmState,
  DrbState,
  PlacedComponent,
  RpsState,
  SigGenState,
  TransformerState,
} from '../types/lab';
import type { ActiveTool } from './Breadboard';
import { buildLabBench, type BenchInstrumentFocus, type BenchSceneHandles } from '../scene3d/buildBenchMeshes';
import { buildComponentMesh } from '../scene3d/buildComponents3D';
import {
  paintAmmetersCanvas,
  paintCroCanvas,
  paintDmmFaceCanvas,
  paintDrbFaceCanvas,
  paintRpsFaceCanvas,
  paintSigGenFaceCanvas,
} from '../scene3d/instrumentTextures';
import {
  BB_CENTER,
  BB_TOP_Y,
  BENCH_POSITIONS,
  computeCandidatePins3D,
  getHoleWorldPos,
  worldPointToNearestHole,
} from '../scene3d/labCoordinates';
import { formatHoleLabel, getStripKey } from '../engine/netlist';
import { Oscilloscope } from './Oscilloscope';
import { PowerSupply } from './PowerSupply';
import { Multimeter } from './Multimeter';
import { BenchSources } from './BenchSources';
import { AmmetersPanel } from './AmmetersPanel';

interface LabBench3DProps {
  components: PlacedComponent[];
  activeTool: ActiveTool;
  selectedId: string | null;
  pendingAnchor: AnchorId | null;
  simResult: CircuitWaveformResult;
  cro: CroState;
  setCro: React.Dispatch<React.SetStateAction<CroState>>;
  rps: RpsState;
  setRps: React.Dispatch<React.SetStateAction<RpsState>>;
  dmm: DmmState;
  setDmm: React.Dispatch<React.SetStateAction<DmmState>>;
  sigGen: SigGenState;
  setSigGen: React.Dispatch<React.SetStateAction<SigGenState>>;
  transformer: TransformerState;
  setTransformer: React.Dispatch<React.SetStateAction<TransformerState>>;
  drb: DrbState;
  setDrb: React.Dispatch<React.SetStateAction<DrbState>>;
  onSelectComponent: (id: string | null) => void;
  onPlaceComponent: (pins: AnchorId[]) => void;
  onAnchorClickForWire: (anchor: AnchorId) => void;
  onQuickDmmProbe: (anchor: AnchorId, probe: 'pos' | 'com') => void;
  onRotateTool: () => void;
  componentTray?: React.ReactNode;
  onClearBreadboard?: () => void;
  onResetPreset?: () => void;
}

type CameraPresetId = 'overview' | 'breadboard' | 'cro' | 'rps' | 'dmm' | 'drb' | 'ammeters';

const CAMERA_PRESETS: Record<CameraPresetId, { label: string; pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { label: 'Bench Overview', pos: [-0.2, 8.2, 12.2], target: [-0.35, 0.6, 0.3] },
  breadboard: { label: 'Breadboard Top', pos: [0, 5.2, 4.9], target: [0, 0.25, 2.55] },
  cro: { label: 'CRO Screen', pos: [-4.1, 2.2, 2.2], target: [-4.9, 1.5, -2.1] },
  rps: { label: 'SS LAB RPS', pos: [0.35, 2.1, 1.8], target: [0.35, 1.15, -2.0] },
  dmm: { label: 'DT9205A DMM', pos: [5.4, 2.8, 5.1], target: [5.65, 0.65, 2.15] },
  drb: { label: 'DRB & Xfmr', pos: [-5.8, 4.0, 4.8], target: [-6.6, 0.7, 0.8] },
  ammeters: { label: 'Ammeters', pos: [-4.6, 3.0, 6.2], target: [-5.8, 0.55, 3.85] },
};

export const LabBench3D: React.FC<LabBench3DProps> = ({
  components,
  activeTool,
  selectedId,
  pendingAnchor,
  simResult,
  cro,
  setCro,
  rps,
  setRps,
  dmm,
  setDmm,
  sigGen,
  setSigGen,
  transformer,
  setTransformer,
  drb,
  setDrb,
  onSelectComponent,
  onPlaceComponent,
  onAnchorClickForWire,
  onQuickDmmProbe,
  onRotateTool,
  componentTray,
  onClearBreadboard,
  onResetPreset,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hoveredAnchor, setHoveredAnchor] = useState<AnchorId | null>(null);
  const [focusedInstrument, setFocusedInstrument] = useState<BenchInstrumentFocus | null>(null);
  const [activeCam, setActiveCam] = useState<CameraPresetId>('overview');
  const [isMaximized, setIsMaximized] = useState(false);
  const [showTrayOverlay, setShowTrayOverlay] = useState(true);

  // Latest props ref so 3D event listeners always read fresh React state
  const latestRef = useRef({
    activeTool,
    pendingAnchor,
    selectedId,
    components,
    onSelectComponent,
    onPlaceComponent,
    onAnchorClickForWire,
    onQuickDmmProbe,
  });
  latestRef.current = {
    activeTool,
    pendingAnchor,
    selectedId,
    components,
    onSelectComponent,
    onPlaceComponent,
    onAnchorClickForWire,
    onQuickDmmProbe,
  };

  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    handles: BenchSceneHandles;
    compGroup: THREE.Group;
    ghostGroup: THREE.Group;
    hoverRing: THREE.Mesh;
    pendingRing: THREE.Mesh;
    tweenTarget: { pos: THREE.Vector3; look: THREE.Vector3 } | null;
    requestRender: () => void;
  } | null>(null);

  // Initialize Three.js WebGL scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1120);
    scene.fog = new THREE.Fog(0x0b1120, 22, 42);

    const width = container.clientWidth || 1000;
    const height = container.clientHeight || 580;
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.minDistance = 2.0;
    controls.maxDistance = 20;
    controls.maxPolarAngle = Math.PI / 2 - 0.04; // Don't dip under the wooden table

    // Warm overhead lab bench lighting + cool fill
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.8);
    keyLight.position.set(4, 12, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.6);
    rimLight.position.set(-8, 6, -5);
    scene.add(rimLight);

    const handles = buildLabBench(scene);

    const compGroup = new THREE.Group();
    const ghostGroup = new THREE.Group();
    scene.add(compGroup, ghostGroup);

    const hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.055, 0.085, 20),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    hoverRing.rotation.x = -Math.PI / 2;
    hoverRing.visible = false;
    scene.add(hoverRing);

    const pendingRing = new THREE.Mesh(
      new THREE.RingGeometry(0.065, 0.1, 20),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    pendingRing.rotation.x = -Math.PI / 2;
    pendingRing.visible = false;
    scene.add(pendingRing);

    let rafId = 0;
    let renderScheduled = false;
    const renderLoop = () => {
      renderScheduled = false;
      const ref = sceneRef.current;
      let keepGoing = false;
      if (ref?.tweenTarget) {
        camera.position.lerp(ref.tweenTarget.pos, 0.14);
        controls.target.lerp(ref.tweenTarget.look, 0.14);
        if (camera.position.distanceTo(ref.tweenTarget.pos) < 0.04) {
          ref.tweenTarget = null;
        } else {
          keepGoing = true;
        }
      }
      if (controls.update()) {
        keepGoing = true;
      }
      renderer.render(scene, camera);
      if (keepGoing) {
        scheduleRender();
      }
    };

    const scheduleRender = () => {
      if (!renderScheduled) {
        renderScheduled = true;
        rafId = requestAnimationFrame(renderLoop);
      }
    };

    sceneRef.current = {
      scene,
      camera,
      controls,
      handles,
      compGroup,
      ghostGroup,
      hoverRing,
      pendingRing,
      tweenTarget: null,
      requestRender: scheduleRender,
    };

    const onControlsChange = () => scheduleRender();
    controls.addEventListener('change', onControlsChange);

    // Raycasting
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };
    let prevHovered: AnchorId | null = null;
    let lockedOrbitForClick = false;

    const updateHovered = (next: AnchorId | null) => {
      if (next !== prevHovered) {
        prevHovered = next;
        setHoveredAnchor(next);
      }
    };

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (ev: PointerEvent) => {
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);

      const { activeTool: tool } = latestRef.current;

      // Check instrument jacks first when wiring
      if (tool.kind === 'wire') {
        const jackHits = raycaster.intersectObjects(handles.jackHitMeshes, false);
        if (jackHits.length > 0) {
          const aid = jackHits[0].object.userData.anchorId as AnchorId;
          updateHovered(aid);
          hoverRing.position.copy(getHoleWorldPos(aid));
          hoverRing.position.y += 0.05;
          hoverRing.visible = true;
          renderer.domElement.style.cursor = 'crosshair';
          scheduleRender();
          return;
        }
      }

      // Check breadboard top hit plane
      const bbHits = raycaster.intersectObject(handles.breadboardHitMesh, false);
      if (bbHits.length > 0) {
        const hole = worldPointToNearestHole(bbHits[0].point);
        if (hole) {
          updateHovered(hole);
          const pos = getHoleWorldPos(hole);
          hoverRing.position.set(pos.x, BB_TOP_Y + 0.012, pos.z);
          hoverRing.visible = true;
          renderer.domElement.style.cursor = tool.kind === 'select' ? 'pointer' : 'crosshair';
          scheduleRender();
          return;
        }
      }

      updateHovered(null);
      if (hoverRing.visible) {
        hoverRing.visible = false;
        scheduleRender();
      }
      renderer.domElement.style.cursor = 'grab';
    };

    const onPointerDown = (ev: PointerEvent) => {
      downPos = { x: ev.clientX, y: ev.clientY };
      if (sceneRef.current) sceneRef.current.tweenTarget = null;
      const tool = latestRef.current.activeTool;
      if (tool.kind === 'wire' || tool.kind === 'place') {
        updatePointer(ev);
        raycaster.setFromCamera(pointer, camera);
        const overJack = tool.kind === 'wire' && raycaster.intersectObjects(handles.jackHitMeshes, false).length > 0;
        const bbHits = raycaster.intersectObject(handles.breadboardHitMesh, false);
        const overHole = bbHits.length > 0 && worldPointToNearestHole(bbHits[0].point) !== null;
        if (overJack || overHole) {
          controls.enabled = false;
          lockedOrbitForClick = true;
        }
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      const wasLocked = lockedOrbitForClick;
      if (lockedOrbitForClick) {
        controls.enabled = true;
        lockedOrbitForClick = false;
      }
      // Distinguish click from orbit drag (allow slightly larger jitter if orbit was locked on a pin)
      if (Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y) > (wasLocked ? 14 : 6)) return;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);

      const state = latestRef.current;

      // 1. Check instrument jacks
      const jackHits = raycaster.intersectObjects(handles.jackHitMeshes, false);
      if (jackHits.length > 0 && state.activeTool.kind === 'wire') {
        const aid = jackHits[0].object.userData.anchorId as AnchorId;
        state.onAnchorClickForWire(aid);
        return;
      }

      // 2. Check breadboard holes
      const bbHits = raycaster.intersectObject(handles.breadboardHitMesh, false);
      if (bbHits.length > 0) {
        const hole = worldPointToNearestHole(bbHits[0].point);
        if (hole) {
          if (ev.shiftKey) {
            state.onQuickDmmProbe(hole, 'pos');
            return;
          }
          if (ev.altKey) {
            state.onQuickDmmProbe(hole, 'com');
            return;
          }
          if (state.activeTool.kind === 'wire') {
            state.onAnchorClickForWire(hole);
            return;
          }
          if (state.activeTool.kind === 'place') {
            const pins = computeCandidatePins3D(hole, state.activeTool);
            if (pins) state.onPlaceComponent(pins);
            return;
          }
        }
      }

      // 3. In select mode, check placed 3D components on the breadboard
      if (state.activeTool.kind === 'select') {
        const compHits = raycaster.intersectObjects(compGroup.children, true);
        if (compHits.length > 0) {
          const cid = compHits[0].object.userData.componentId as string | undefined;
          if (cid) {
            state.onSelectComponent(cid);
            return;
          }
        }
      }

      // 4. Check clicking any 3D instrument on the lab table to open its control dock
      const instHits = raycaster.intersectObjects(handles.instrumentHitMeshes, true);
      if (instHits.length > 0) {
        let obj: THREE.Object3D | null = instHits[0].object;
        while (obj && !obj.userData.instrumentId) {
          obj = obj.parent;
        }
        if (obj?.userData.instrumentId) {
          setFocusedInstrument(obj.userData.instrumentId as BenchInstrumentFocus);
          return;
        }
      }

      if (state.activeTool.kind === 'select') {
        state.onSelectComponent(null);
      }
    };

    const onPointerCancel = () => {
      if (lockedOrbitForClick) {
        controls.enabled = true;
        lockedOrbitForClick = false;
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerCancel);

    const resizeObs = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        scheduleRender();
      }
    });
    resizeObs.observe(container);

    // Initial render
    scheduleRender();

    return () => {
      cancelAnimationFrame(rafId);
      controls.removeEventListener('change', onControlsChange);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
      controls.dispose();
      handles.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
    };
  }, []);

  // Sync 3D placed components & wires
  useEffect(() => {
    const ref = sceneRef.current;
    if (!ref) return;
    while (ref.compGroup.children.length > 0) {
      ref.compGroup.remove(ref.compGroup.children[0]);
    }
    for (const c of components) {
      ref.compGroup.add(buildComponentMesh(c, { isSelected: c.id === selectedId }));
    }
    ref.requestRender();
  }, [components, selectedId]);

  // Sync 3D ghost placement preview & pending wire ring
  useEffect(() => {
    const ref = sceneRef.current;
    if (!ref) return;
    while (ref.ghostGroup.children.length > 0) {
      ref.ghostGroup.remove(ref.ghostGroup.children[0]);
    }
    if (activeTool.kind === 'place' && hoveredAnchor) {
      const pins = computeCandidatePins3D(hoveredAnchor, activeTool);
      if (pins) {
        ref.ghostGroup.add(
          buildComponentMesh(
            {
              id: '__ghost3d__',
              type: activeTool.type,
              pins,
              value: activeTool.value,
              rotation: activeTool.rotation,
              label: 'NEW',
              partNumber: activeTool.partNumber,
            },
            { isGhost: true }
          )
        );
      }
    }

    if (pendingAnchor) {
      const p = getHoleWorldPos(pendingAnchor);
      ref.pendingRing.position.set(p.x, p.y + 0.015, p.z);
      ref.pendingRing.visible = true;
    } else {
      ref.pendingRing.visible = false;
    }
    ref.requestRender();
  }, [activeTool, hoveredAnchor, pendingAnchor]);

  // Sync live CanvasTextures on 3D CRO, RPS, DMM, SigGen, DRB, Ammeters
  useEffect(() => {
    const ref = sceneRef.current;
    if (!ref) return;
    const h = ref.handles;

    paintCroCanvas(h.croCanvas, cro, simResult);
    h.croTex.needsUpdate = true;

    paintRpsFaceCanvas(h.rpsCanvas, rps, simResult);
    h.rpsTex.needsUpdate = true;

    paintDmmFaceCanvas(h.dmmCanvas, dmm, simResult);
    h.dmmTex.needsUpdate = true;

    paintSigGenFaceCanvas(h.sigCanvas, sigGen);
    h.sigTex.needsUpdate = true;

    paintDrbFaceCanvas(h.drbCanvas, drb);
    h.drbTex.needsUpdate = true;

    paintAmmetersCanvas(h.ammCanvas, simResult);
    h.ammTex.needsUpdate = true;
    ref.requestRender();
  }, [cro, rps, dmm, sigGen, drb, simResult]);

  const moveCamera = (presetId: CameraPresetId) => {
    setActiveCam(presetId);
    const ref = sceneRef.current;
    if (!ref) return;
    const p = CAMERA_PRESETS[presetId];
    ref.tweenTarget = {
      pos: new THREE.Vector3(...p.pos),
      look: new THREE.Vector3(...p.target),
    };
    ref.requestRender();
  };

  const hoveredStrip = hoveredAnchor ? getStripKey(hoveredAnchor) : null;
  const hoveredV = hoveredStrip ? simResult.nodeVoltages[hoveredStrip] : undefined;

  void BB_CENTER;
  void BENCH_POSITIONS;

  return (
    <div
      className={
        isMaximized
          ? 'fixed inset-0 z-50 bg-slate-950 flex flex-col overflow-hidden'
          : 'relative bg-slate-950 border border-slate-700 rounded-xl overflow-hidden shadow-2xl'
      }
    >
      {/* Top Camera Preset Bar (fixed layout, never shifts height on hover) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-900/95 border-b border-slate-800 text-xs shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="flex items-center gap-1 font-bold text-emerald-400">
            <Camera className="w-3.5 h-3.5" /> Camera:
          </span>
          {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((cid) => (
            <button
              key={cid}
              onClick={() => moveCamera(cid)}
              className={`px-2 py-0.5 rounded font-medium border transition ${
                activeCam === cid
                  ? 'bg-sky-600 text-white border-sky-400'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              {CAMERA_PRESETS[cid].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {activeTool.kind === 'place' && (
            <button
              onClick={onRotateTool}
              className="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-semibold shrink-0"
            >
              Rotate (R) {activeTool.rotation}°
            </button>
          )}
          {isMaximized && componentTray && (
            <button
              onClick={() => setShowTrayOverlay((s) => !s)}
              className={`flex items-center gap-1 px-2.5 py-0.5 rounded font-semibold border transition ${
                showTrayOverlay
                  ? 'bg-amber-500 text-slate-950 border-amber-300'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" /> {showTrayOverlay ? 'Hide Tray' : 'Component Tray'}
            </button>
          )}
          {isMaximized && onClearBreadboard && (
            <button
              onClick={onClearBreadboard}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-semibold"
            >
              <Eraser className="w-3.5 h-3.5" /> Blank Board
            </button>
          )}
          {isMaximized && onResetPreset && (
            <button
              onClick={onResetPreset}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-sky-700 hover:bg-sky-600 text-white font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Preset
            </button>
          )}
          <button
            onClick={() => setIsMaximized((m) => !m)}
            className={`flex items-center gap-1 px-2.5 py-0.5 rounded font-bold border transition ${
              isMaximized
                ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-400'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400'
            }`}
            title={isMaximized ? 'Exit Full-Page 3D View' : 'Maximize 3D View to Full Page'}
          >
            {isMaximized ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" /> Exit Full Page
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" /> Maximize Full Page
              </>
            )}
          </button>
        </div>
      </div>

      {/* Diagnostics Banner inside Full-Page Mode */}
      {isMaximized && simResult.diagnostics.length > 0 && (
        <div className="bg-amber-950/90 border-b border-amber-600/60 px-3 py-1.5 flex items-center gap-2 text-xs text-amber-200 shrink-0">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="flex flex-wrap gap-x-4 gap-y-0.5">
            {simResult.diagnostics.map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
        </div>
      )}

      {/* 3D WebGL Canvas with Optional Left Component Tray in Full-Page Mode */}
      <div className={isMaximized ? 'relative flex-1 min-h-0 flex' : 'relative w-full h-[540px] sm:h-[600px] [contain:layout_paint]'}>
        {isMaximized && showTrayOverlay && componentTray && (
          <div className="w-[300px] sm:w-[320px] h-full overflow-y-auto bg-slate-950/95 border-r border-slate-800 p-2.5 shrink-0 z-10">
            {componentTray}
          </div>
        )}

        <div className="relative flex-1 h-full min-w-0">
          <div ref={mountRef} className="w-full h-full" />
          <div className="pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-slate-950/90 border border-slate-700/80 text-[11px] font-mono">
            {hoveredAnchor ? (
              <span className="text-sky-300">
                {formatHoleLabel(hoveredAnchor)}
                {hoveredV && ` • DC ${hoveredV.dc.toFixed(2)}V | Vpp ${(hoveredV.max - hoveredV.min).toFixed(2)}V`}
              </span>
            ) : (
              <span className="text-slate-400 font-sans">
                Drag to orbit • Scroll to zoom • Click any 3D instrument to open controls
              </span>
            )}
          </div>
          {pendingAnchor && (
            <div className="pointer-events-none absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-amber-950/90 border border-amber-500/70 text-[11px] font-mono text-amber-200">
              Wiring from {formatHoleLabel(pendingAnchor)} → click destination hole or jack (Esc to cancel)
            </div>
          )}
        </div>
      </div>

      {/* Quick Instrument Strip along bottom of 3D view */}
      <div className="bg-slate-900/95 border-t border-slate-800 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-slate-400 text-[11px] font-semibold mr-1">Open Equipment Panel:</span>
          {(
            [
              { id: 'cro', label: 'GW INSTEK GOS-630FC' },
              { id: 'rps', label: 'Aplab TD3202M RPS' },
              { id: 'ammeters', label: 'Ammeters & Output' },
              { id: 'dmm', label: 'DT9205A Multimeter' },
              { id: 'sigGen', label: 'Physitech 3MHz Gen' },
              { id: 'drb', label: 'DRB Decade Box' },
              { id: 'xfmr', label: '230V Transformer' },
            ] as { id: BenchInstrumentFocus; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setFocusedInstrument((curr) => (curr === item.id ? null : item.id))}
              className={`px-2 py-1 rounded text-[11px] font-semibold border transition flex items-center gap-1 ${
                focusedInstrument === item.id
                  ? 'bg-amber-500 text-slate-950 border-amber-300'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
              }`}
            >
              <Maximize2 className="w-3 h-3" /> {item.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-slate-400">Shift+Click / Alt+Click holes for DMM probes</span>
      </div>

      {/* Floating Tactile Instrument Popout when an instrument on the 3D table is clicked */}
      {focusedInstrument && (
        <div className="absolute top-12 right-3 w-[94%] sm:w-[560px] max-h-[500px] overflow-y-auto bg-slate-950 border-2 border-amber-500/70 rounded-xl p-3 shadow-2xl z-10">
          <div className="flex items-center justify-between mb-2 pb-1 border-b border-slate-800">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
              Equipment Controls — {focusedInstrument.toUpperCase()}
            </span>
            <button
              onClick={() => setFocusedInstrument(null)}
              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {focusedInstrument === 'cro' && <Oscilloscope cro={cro} setCro={setCro} simResult={simResult} />}
          {focusedInstrument === 'rps' && <PowerSupply rps={rps} setRps={setRps} simResult={simResult} />}
          {focusedInstrument === 'dmm' && <Multimeter dmm={dmm} setDmm={setDmm} simResult={simResult} />}
          {focusedInstrument === 'ammeters' && <AmmetersPanel simResult={simResult} rps={rps} drb={drb} />}
          {(focusedInstrument === 'sigGen' ||
            focusedInstrument === 'drb' ||
            focusedInstrument === 'xfmr') && (
            <BenchSources
              sigGen={sigGen}
              setSigGen={setSigGen}
              transformer={transformer}
              setTransformer={setTransformer}
              drb={drb}
              setDrb={setDrb}
              simResult={simResult}
            />
          )}
        </div>
      )}
    </div>
  );
};
