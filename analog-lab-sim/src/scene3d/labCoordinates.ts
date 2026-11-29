import * as THREE from 'three';
import type { AnchorId, InstrumentTerminalId } from '../types/lab';
import type { ActiveTool } from '../components/Breadboard';

export const BB_CENTER = new THREE.Vector3(0, 0.14, 2.55);
export const BB_WIDTH = 7.8;
export const BB_DEPTH = 2.75;
export const BB_HEIGHT = 0.24;
export const BB_TOP_Y = BB_CENTER.y + BB_HEIGHT / 2; // 0.26

export const BB_COLS = 52;
export const BB_RAIL_COLS = 50;
const PITCH_X = 0.132;
const START_X = -((BB_COLS - 1) * PITCH_X) / 2; // ~ -3.366

const ROW_Z_OFFSETS: Record<string, number> = {
  'top+': -1.12,
  'top-': -0.96,
  a: -0.66,
  b: -0.52,
  c: -0.38,
  d: -0.24,
  e: -0.10,
  f: 0.22,
  g: 0.36,
  h: 0.50,
  i: 0.64,
  j: 0.78,
  'bot+': 1.04,
  'bot-': 1.18,
};

export const ALL_BB_ROWS = Object.keys(ROW_Z_OFFSETS);

// Instrument placements on the 3D wooden lab bench
export const BENCH_POSITIONS = {
  cro: new THREE.Vector3(-4.9, 0, -2.55),
  croRotY: 0.16,
  rps: new THREE.Vector3(0.35, 0, -2.6),
  rpsRotY: 0,
  sigGen: new THREE.Vector3(5.3, 0, -2.5),
  sigGenRotY: -0.18,
  drb: new THREE.Vector3(-6.1, 0.01, 1.55),
  drbRotY: 0.38,
  xfmr: new THREE.Vector3(-8.4, 0, -0.55),
  xfmrRotY: 0.48,
  dmm: new THREE.Vector3(5.65, 0.02, 2.15),
  dmmRotY: -0.28,
  ammeters: new THREE.Vector3(-5.9, 0.01, 3.85),
  ammetersRotY: 0.32,
};

function localToWorld(origin: THREE.Vector3, rotY: number, lx: number, ly: number, lz: number): THREE.Vector3 {
  const v = new THREE.Vector3(lx, ly, lz);
  v.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  v.add(origin);
  return v;
}

// World coordinates of every instrument terminal jack (matching the physical 3D jacks on each bench unit)
export const INSTRUMENT_JACK_WORLD: Record<InstrumentTerminalId, THREE.Vector3> = {
  // CRO front-bottom BNC jacks (CRO chassis front is at local z = +1.95)
  CRO_CH1: localToWorld(BENCH_POSITIONS.cro, BENCH_POSITIONS.croRotY, -0.75, 0.48, 1.98),
  CRO_CH2: localToWorld(BENCH_POSITIONS.cro, BENCH_POSITIONS.croRotY, 0.75, 0.48, 1.98),
  CRO_GND: localToWorld(BENCH_POSITIONS.cro, BENCH_POSITIONS.croRotY, 0.0, 0.42, 1.98),

  // SS LAB RPS front-bottom binding posts (local z = +1.58)
  RPS_CH1_POS: localToWorld(BENCH_POSITIONS.rps, BENCH_POSITIONS.rpsRotY, -1.45, 0.42, 1.58),
  RPS_CH1_NEG: localToWorld(BENCH_POSITIONS.rps, BENCH_POSITIONS.rpsRotY, -0.95, 0.42, 1.58),
  RPS_GND: localToWorld(BENCH_POSITIONS.rps, BENCH_POSITIONS.rpsRotY, 0.0, 0.42, 1.58),
  RPS_CH2_POS: localToWorld(BENCH_POSITIONS.rps, BENCH_POSITIONS.rpsRotY, 0.95, 0.42, 1.58),
  RPS_CH2_NEG: localToWorld(BENCH_POSITIONS.rps, BENCH_POSITIONS.rpsRotY, 1.45, 0.42, 1.58),

  // Signal Generator front terminals (local z = +1.38)
  SIG_POS: localToWorld(BENCH_POSITIONS.sigGen, BENCH_POSITIONS.sigGenRotY, 0.85, 0.45, 1.38),
  SIG_GND: localToWorld(BENCH_POSITIONS.sigGen, BENCH_POSITIONS.sigGenRotY, 1.35, 0.45, 1.38),

  // Step-down Transformer secondary binding posts (local z = +0.92)
  XFMR_A: localToWorld(BENCH_POSITIONS.xfmr, BENCH_POSITIONS.xfmrRotY, -0.42, 0.45, 0.92),
  XFMR_B: localToWorld(BENCH_POSITIONS.xfmr, BENCH_POSITIONS.xfmrRotY, 0.42, 0.45, 0.92),

  // Decade Resistance Box brass binding posts (top-front edge)
  DRB_A: localToWorld(BENCH_POSITIONS.drb, BENCH_POSITIONS.drbRotY, -0.85, 1.18, 0.78),
  DRB_B: localToWorld(BENCH_POSITIONS.drb, BENCH_POSITIONS.drbRotY, 0.85, 1.18, 0.78),

  // DT9205A Multimeter front-bottom probe sockets
  DMM_POS: localToWorld(BENCH_POSITIONS.dmm, BENCH_POSITIONS.dmmRotY, 0.42, 0.34, 0.82),
  DMM_COM: localToWorld(BENCH_POSITIONS.dmm, BENCH_POSITIONS.dmmRotY, 0.14, 0.34, 0.82),

  // Panel Ammeter Pod binding posts
  AMM1_POS: localToWorld(BENCH_POSITIONS.ammeters, BENCH_POSITIONS.ammetersRotY, -1.05, 0.42, 0.72),
  AMM1_NEG: localToWorld(BENCH_POSITIONS.ammeters, BENCH_POSITIONS.ammetersRotY, -0.65, 0.42, 0.72),
  AMM2_POS: localToWorld(BENCH_POSITIONS.ammeters, BENCH_POSITIONS.ammetersRotY, -0.18, 0.42, 0.72),
  AMM2_NEG: localToWorld(BENCH_POSITIONS.ammeters, BENCH_POSITIONS.ammetersRotY, 0.22, 0.42, 0.72),
  AMM_AC_POS: localToWorld(BENCH_POSITIONS.ammeters, BENCH_POSITIONS.ammetersRotY, 0.68, 0.42, 0.72),
  AMM_AC_NEG: localToWorld(BENCH_POSITIONS.ammeters, BENCH_POSITIONS.ammetersRotY, 1.08, 0.42, 0.72),
};

export function getHoleWorldPos(anchor: AnchorId): THREE.Vector3 {
  if (anchor.startsWith('inst:')) {
    const tid = anchor.slice(5) as InstrumentTerminalId;
    return (INSTRUMENT_JACK_WORLD[tid] ?? new THREE.Vector3(0, 0.5, 0)).clone();
  }
  if (!anchor.startsWith('bb:')) {
    return new THREE.Vector3(0, BB_TOP_Y, BB_CENTER.z);
  }
  const [, row, colStr] = anchor.split(':');
  const col = parseInt(colStr, 10) || 1;
  const dz = ROW_Z_OFFSETS[row] ?? 0;

  let x = START_X + (col - 1) * PITCH_X;
  if (row === 'top+' || row === 'top-' || row === 'bot+' || row === 'bot-') {
    // 10 groups of 5 holes centered
    const group = Math.floor((col - 1) / 5);
    const totalRailSpan = (BB_RAIL_COLS - 1) * PITCH_X + 9 * 0.05;
    x = -totalRailSpan / 2 + (col - 1) * PITCH_X + group * 0.05;
  }
  return new THREE.Vector3(BB_CENTER.x + x, BB_TOP_Y, BB_CENTER.z + dz);
}

/**
 * Given a world intersection point on the breadboard top surface, snaps to nearest hole ID.
 */
export function worldPointToNearestHole(pt: THREE.Vector3): AnchorId | null {
  const localX = pt.x - BB_CENTER.x;
  const localZ = pt.z - BB_CENTER.z;

  // Find closest row
  let bestRow = '';
  let bestDz = Infinity;
  for (const [r, rz] of Object.entries(ROW_Z_OFFSETS)) {
    const d = Math.abs(localZ - rz);
    if (d < bestDz) {
      bestDz = d;
      bestRow = r;
    }
  }
  if (!bestRow || bestDz > 0.14) return null;

  const isRail = bestRow.includes('+') || bestRow.includes('-');
  const maxCols = isRail ? BB_RAIL_COLS : BB_COLS;
  let bestCol = 1;
  let bestDx = Infinity;
  for (let c = 1; c <= maxCols; c++) {
    const holePos = getHoleWorldPos(`bb:${bestRow}:${c}`);
    const dx = Math.abs(pt.x - holePos.x);
    if (dx < bestDx) {
      bestDx = dx;
      bestCol = c;
    }
  }
  if (bestDx > 0.14 || Math.abs(localX) > BB_WIDTH / 2) return null;
  return `bb:${bestRow}:${bestCol}`;
}

export function computeCandidatePins3D(
  hole: AnchorId,
  tool: Extract<ActiveTool, { kind: 'place' }>
): AnchorId[] | null {
  if (!hole.startsWith('bb:')) return null;
  const [, row, colStr] = hole.split(':');
  const col = parseInt(colStr, 10);
  const mainRows = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
  const rowIdx = mainRows.indexOf(row);
  if (rowIdx === -1) return null;

  const isBjt = tool.type === 'npn_sl100' || tool.type === 'pnp_sk100' || tool.type === 'npn_tip122';
  if (isBjt) {
    const step = 2;
    if (tool.rotation === 0) {
      if (col + 2 * step > BB_COLS) return null;
      return [`bb:${row}:${col}`, `bb:${row}:${col + step}`, `bb:${row}:${col + 2 * step}`];
    }
    if (tool.rotation === 180) {
      if (col + 2 * step > BB_COLS) return null;
      return [`bb:${row}:${col + 2 * step}`, `bb:${row}:${col + step}`, `bb:${row}:${col}`];
    }
    if (rowIdx + 2 >= mainRows.length) return null;
    if (tool.rotation === 90) {
      return [`bb:${mainRows[rowIdx]}:${col}`, `bb:${mainRows[rowIdx + 1]}:${col}`, `bb:${mainRows[rowIdx + 2]}:${col}`];
    }
    return [`bb:${mainRows[rowIdx + 2]}:${col}`, `bb:${mainRows[rowIdx + 1]}:${col}`, `bb:${mainRows[rowIdx]}:${col}`];
  }

  const span = Math.max(2, tool.span);
  if (tool.rotation === 0 || tool.rotation === 180) {
    if (col + span > BB_COLS) return null;
    const p1 = `bb:${row}:${col}`;
    const p2 = `bb:${row}:${col + span}`;
    return tool.rotation === 0 ? [p1, p2] : [p2, p1];
  } else {
    let r2Idx = rowIdx + 3;
    if (row === 'd') r2Idx = mainRows.indexOf('g');
    else if (row === 'e') r2Idx = mainRows.indexOf('f');
    if (r2Idx >= mainRows.length) r2Idx = rowIdx - 3;
    if (r2Idx < 0) return null;
    const p1 = `bb:${row}:${col}`;
    const p2 = `bb:${mainRows[r2Idx]}:${col}`;
    return tool.rotation === 90 ? [p1, p2] : [p2, p1];
  }
}
