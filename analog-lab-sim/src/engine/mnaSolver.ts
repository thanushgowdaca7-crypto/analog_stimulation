import type {
  AcResponseResult,
  CircuitWaveformResult,
  DmmState,
  DrbState,
  ExperimentId,
  PlacedComponent,
  RpsState,
  SigGenState,
  TransformerState,
} from '../types/lab';
import { buildNetlist, getStripKey } from './netlist';

const VT = 0.02585;
const GMIN = 1e-8;
const MAX_EXP_ARG = 38;

function safeExp(arg: number, maxArg = MAX_EXP_ARG): { val: number; deriv: number } {
  if (arg > maxArg) {
    const e = Math.exp(maxArg);
    return { val: e * (1 + (arg - maxArg)), deriv: e };
  }
  if (arg < -40) {
    return { val: Math.exp(-40), deriv: Math.exp(-40) };
  }
  const e = Math.exp(arg);
  return { val: e, deriv: e };
}

function pnjlim(vnew: number, vold: number, vt: number, vcrit: number): number {
  if (vnew > vcrit && Math.abs(vnew - vold) > 2 * vt) {
    if (vold > 0) {
      const arg = (vnew - vold) / vt;
      if (arg > 0) {
        return vold + vt * (2 + Math.log(arg - 2 > 0 ? arg - 2 : 1e-6));
      }
      return vcrit;
    }
    return vt * Math.log(Math.max(1e-6, vnew / vt));
  }
  return vnew;
}

/** Solves A * x = b using Gaussian elimination with partial pivoting */
function solveLinearSystem(A: Float64Array, b: Float64Array, n: number): Float64Array | null {
  // Copy A and b
  const M = new Float64Array(A);
  const rhs = new Float64Array(b);

  for (let col = 0; col < n; col++) {
    let maxRow = col;
    let maxVal = Math.abs(M[col * n + col]);
    for (let row = col + 1; row < n; row++) {
      const v = Math.abs(M[row * n + col]);
      if (v > maxVal) {
        maxVal = v;
        maxRow = row;
      }
    }
    if (maxVal < 1e-15) {
      return null;
    }
    if (maxRow !== col) {
      for (let k = col; k < n; k++) {
        const tmp = M[col * n + k];
        M[col * n + k] = M[maxRow * n + k];
        M[maxRow * n + k] = tmp;
      }
      const tb = rhs[col];
      rhs[col] = rhs[maxRow];
      rhs[maxRow] = tb;
    }

    const pivot = M[col * n + col];
    for (let row = col + 1; row < n; row++) {
      const factor = M[row * n + col] / pivot;
      if (factor === 0) continue;
      M[row * n + col] = 0;
      for (let k = col + 1; k < n; k++) {
        M[row * n + k] -= factor * M[col * n + k];
      }
      rhs[row] -= factor * rhs[col];
    }
  }

  const x = new Float64Array(n);
  for (let row = n - 1; row >= 0; row--) {
    let sum = rhs[row];
    for (let k = row + 1; k < n; k++) {
      sum -= M[row * n + k] * x[k];
    }
    x[row] = sum / M[row * n + row];
  }
  return x;
}

export interface SimulationInput {
  experiment: ExperimentId;
  components: PlacedComponent[];
  rps: RpsState;
  sigGen: SigGenState;
  transformer: TransformerState;
  drb: DrbState;
  dmm: DmmState;
  croTimePerDiv?: number;
}

interface VoltageSourceDef {
  pNode: number;
  nNode: number;
  getValue: (t: number) => number;
  rSeries: number;
  kind: 'rps1' | 'rps2' | 'sig' | 'xfmr' | 'dmm_test';
}

function getDrbResistance(drb: DrbState): number {
  const [d4, d3, d2, d1, d0] = drb.dials;
  return Math.max(0.5, d4 * 10000 + d3 * 1000 + d2 * 100 + d1 * 10 + d0 * 1);
}

function sampleSigGen(sig: SigGenState, t: number): number {
  if (!sig.powerOn) return 0;
  const amp = sig.amplitudeVpp / 2;
  const f = Math.max(1, sig.frequency);
  const phase = (t * f) % 1;
  let ac = 0;
  if (sig.waveform === 'sine') {
    ac = amp * Math.sin(2 * Math.PI * f * t);
  } else if (sig.waveform === 'square') {
    ac = phase < 0.5 ? amp : -amp;
  } else {
    if (phase < 0.25) ac = amp * (phase * 4);
    else if (phase < 0.75) ac = amp * (2 - phase * 4);
    else ac = amp * (phase * 4 - 4);
  }
  return ac + sig.dcOffset;
}

/** Measures dominant frequency (Hz) from AC-coupled rising zero-crossings */
function measureFrequencyHz(times: number[], samples: number[]): number | null {
  if (times.length < 16 || samples.length !== times.length) return null;
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  for (const v of samples) {
    if (v < min) min = v;
    if (v > max) max = v;
    sum += v;
  }
  if (max - min < 0.015) return null;
  const mean = sum / samples.length;
  const crossings: number[] = [];
  for (let i = 1; i < samples.length; i++) {
    const prev = samples[i - 1] - mean;
    const curr = samples[i] - mean;
    if (prev < 0 && curr >= 0) {
      const frac = -prev / Math.max(1e-12, curr - prev);
      crossings.push(times[i - 1] + frac * (times[i] - times[i - 1]));
    }
  }
  if (crossings.length < 2) return null;
  const totalDt = crossings[crossings.length - 1] - crossings[0];
  if (totalDt <= 0) return null;
  return (crossings.length - 1) / totalDt;
}

/** Solves complex linear system (Ar + j*Ai) * x = (br + j*bi) */
function solveComplexLinear(
  Ar: Float64Array,
  Ai: Float64Array,
  br: Float64Array,
  bi: Float64Array,
  n: number
): { xr: Float64Array; xi: Float64Array } | null {
  const Mr = new Float64Array(Ar);
  const Mi = new Float64Array(Ai);
  const rr = new Float64Array(br);
  const ri = new Float64Array(bi);

  for (let col = 0; col < n; col++) {
    let maxRow = col;
    let maxMag2 = 0;
    for (let row = col; row < n; row++) {
      const vr = Mr[row * n + col];
      const vi = Mi[row * n + col];
      const mag2 = vr * vr + vi * vi;
      if (mag2 > maxMag2) {
        maxMag2 = mag2;
        maxRow = row;
      }
    }
    if (maxMag2 < 1e-28) return null;
    if (maxRow !== col) {
      for (let k = col; k < n; k++) {
        let t = Mr[col * n + k];
        Mr[col * n + k] = Mr[maxRow * n + k];
        Mr[maxRow * n + k] = t;
        t = Mi[col * n + k];
        Mi[col * n + k] = Mi[maxRow * n + k];
        Mi[maxRow * n + k] = t;
      }
      let tb = rr[col];
      rr[col] = rr[maxRow];
      rr[maxRow] = tb;
      tb = ri[col];
      ri[col] = ri[maxRow];
      ri[maxRow] = tb;
    }

    const pr = Mr[col * n + col];
    const pi = Mi[col * n + col];
    const pMag2 = pr * pr + pi * pi;

    for (let row = col + 1; row < n; row++) {
      const ar = Mr[row * n + col];
      const ai = Mi[row * n + col];
      if (ar === 0 && ai === 0) continue;
      // factor = a / p
      const fr = (ar * pr + ai * pi) / pMag2;
      const fi = (ai * pr - ar * pi) / pMag2;
      Mr[row * n + col] = 0;
      Mi[row * n + col] = 0;
      for (let k = col + 1; k < n; k++) {
        const cr = Mr[col * n + k];
        const ci = Mi[col * n + k];
        Mr[row * n + k] -= fr * cr - fi * ci;
        Mi[row * n + k] -= fr * ci + fi * cr;
      }
      rr[row] -= fr * rr[col] - fi * ri[col];
      ri[row] -= fr * ri[col] + fi * rr[col];
    }
  }

  const xr = new Float64Array(n);
  const xi = new Float64Array(n);
  for (let row = n - 1; row >= 0; row--) {
    let sr = rr[row];
    let si = ri[row];
    for (let k = row + 1; k < n; k++) {
      const mr = Mr[row * n + k];
      const mi = Mi[row * n + k];
      sr -= mr * xr[k] - mi * xi[k];
      si -= mr * xi[k] + mi * xr[k];
    }
    const pr = Mr[row * n + row];
    const pi = Mi[row * n + row];
    const pMag2 = pr * pr + pi * pi;
    if (pMag2 < 1e-28) return null;
    xr[row] = (sr * pr + si * pi) / pMag2;
    xi[row] = (si * pr - sr * pi) / pMag2;
  }
  return { xr, xi };
}

export function runCircuitSimulation(input: SimulationInput): CircuitWaveformResult {
  const { experiment, components, rps, sigGen, transformer, drb, dmm, croTimePerDiv } = input;
  const netlist = buildNetlist(components, { rpsSplitRail: rps.trackingSplitRail });
  const gnd = netlist.groundNode;

  // Map original node index -> compact unknown index (excluding groundNode)
  const nodeToIdx = new Int32Array(netlist.nodeCount);
  let numVoltUnknowns = 0;
  for (let i = 0; i < netlist.nodeCount; i++) {
    if (i === gnd) {
      nodeToIdx[i] = -1;
    } else {
      nodeToIdx[i] = numVoltUnknowns++;
    }
  }

  const getIdx = (anchor: string): number => {
    const n = netlist.getNode(anchor);
    return nodeToIdx[n];
  };

  // Diagnostics
  const diagnostics: string[] = [];
  const activeComps = components.filter((c) => c.type !== 'wire');
  if (activeComps.length === 0) {
    diagnostics.push('Breadboard is empty. Select a component from the tray and click on the breadboard to place it, or load a preset.');
  }

  const croCh1Idx = getIdx('inst:CRO_CH1');
  const croCh2Idx = getIdx('inst:CRO_CH2');
  const croGndNode = netlist.getNode('inst:CRO_GND');
  const croGndStrips = netlist.netStrips.get(croGndNode) ?? [];
  if (activeComps.length > 0 && croGndStrips.length <= 1) {
    diagnostics.push('CRO GND clip is not wired to the circuit reference (- rail).');
  }

  // Warn if user wired components to both top- and bot- rails without bridging them
  const usesTopNeg = components.some((c) => c.pins.some((p) => p.startsWith('bb:top-:')));
  const usesBotNeg = components.some((c) => c.pins.some((p) => p.startsWith('bb:bot-:')));
  if (usesTopNeg && usesBotNeg && netlist.getNode('bb:top-:1') !== netlist.getNode('bb:bot-:1')) {
    diagnostics.push('Top (−) and Bottom (−) rails are separate! Add a black jumper wire between Top (−) and Bottom (−) if both are used as GND.');
  }

  const sources: VoltageSourceDef[] = [];

  const rps1P = getIdx('inst:RPS_CH1_POS');
  const rps1N = getIdx('inst:RPS_CH1_NEG');
  if (rps1P !== rps1N) {
    sources.push({
      pNode: rps1P,
      nNode: rps1N,
      getValue: () => (rps.powerOn ? (rps.ch1Inverted ? -rps.ch1Voltage : rps.ch1Voltage) : 0),
      rSeries: 0.05,
      kind: 'rps1',
    });
  }

  const rps2P = getIdx('inst:RPS_CH2_POS');
  const rps2N = getIdx('inst:RPS_CH2_NEG');
  if (rps2P !== rps2N) {
    sources.push({
      pNode: rps2P,
      nNode: rps2N,
      getValue: () => (rps.powerOn ? (rps.ch2Inverted ? -rps.ch2Voltage : rps.ch2Voltage) : 0),
      rSeries: 0.05,
      kind: 'rps2',
    });
  }

  const sigP = getIdx('inst:SIG_POS');
  const sigN = getIdx('inst:SIG_GND');
  const sigConnected = sigP !== sigN && (netlist.netStrips.get(netlist.getNode('inst:SIG_POS'))?.length ?? 0) > 1;
  if (sigP !== sigN) {
    sources.push({
      pNode: sigP,
      nNode: sigN,
      getValue: (t) => sampleSigGen(sigGen, t),
      rSeries: 0.5,
      kind: 'sig',
    });
  }

  const xfmrA = getIdx('inst:XFMR_A');
  const xfmrB = getIdx('inst:XFMR_B');
  const xfmrConnected = xfmrA !== xfmrB && (netlist.netStrips.get(netlist.getNode('inst:XFMR_A'))?.length ?? 0) > 1;
  if (xfmrA !== xfmrB) {
    const vPeak = Math.SQRT2 * transformer.secondaryVrms;
    sources.push({
      pNode: xfmrA,
      nNode: xfmrB,
      getValue: (t) => (transformer.powerOn ? vPeak * Math.sin(2 * Math.PI * 50 * t) : 0),
      rSeries: 0.6,
      kind: 'xfmr',
    });
  }

  // Passive elements resolved to node indices
  const resistors: { a: number; b: number; g: number }[] = [];
  const drbA = getIdx('inst:DRB_A');
  const drbB = getIdx('inst:DRB_B');
  const drbR = getDrbResistance(drb);
  if (drbA !== drbB) {
    resistors.push({ a: drbA, b: drbB, g: 1 / drbR });
  }

  // Ammeters (0.1 ohm sense shunts)
  const amm1A = getIdx('inst:AMM1_POS');
  const amm1B = getIdx('inst:AMM1_NEG');
  if (amm1A !== amm1B) resistors.push({ a: amm1A, b: amm1B, g: 10 });

  const amm2A = getIdx('inst:AMM2_POS');
  const amm2B = getIdx('inst:AMM2_NEG');
  if (amm2A !== amm2B) resistors.push({ a: amm2A, b: amm2B, g: 10 });

  const ammAcA = getIdx('inst:AMM_AC_POS');
  const ammAcB = getIdx('inst:AMM_AC_NEG');
  if (ammAcA !== ammAcB) resistors.push({ a: ammAcA, b: ammAcB, g: 10 });

  // DMM in Ammeter mode acts as 0.1 ohm shunt between DMM_POS & DMM_COM
  const dmmP = getIdx('inst:DMM_POS');
  const dmmC = getIdx('inst:DMM_COM');
  if ((dmm.mode === 'DCA_20m' || dmm.mode === 'DCA_200m' || dmm.mode === 'ACA_200m') && dmmP !== dmmC) {
    resistors.push({ a: dmmP, b: dmmC, g: 10 });
  }

  interface CapDef {
    a: number;
    b: number;
    c: number;
    vPrev: number;
    iPrev: number;
  }
  interface IndDef {
    a: number;
    b: number;
    l: number;
    vPrev: number;
    iPrev: number;
  }
  interface DiodeDef {
    a: number;
    k: number;
    vz: number; // > 0 if Zener
    vPrev: number;
  }
  interface BjtDef {
    c: number;
    b: number;
    e: number;
    polarity: 1 | -1; // 1 = NPN, -1 = PNP
    bf: number;
    br: number;
    is: number;
    n: number;
    vbePrev: number;
    vbcPrev: number;
  }

  const caps: CapDef[] = [];
  const inds: IndDef[] = [];
  const diodes: DiodeDef[] = [];
  const bjts: BjtDef[] = [];

  for (const comp of components) {
    if (comp.type === 'resistor' && comp.pins.length >= 2) {
      const a = getIdx(comp.pins[0]);
      const b = getIdx(comp.pins[1]);
      if (a !== b) {
        resistors.push({ a, b, g: 1 / Math.max(0.1, comp.value) });
      }
    } else if (comp.type === 'capacitor' && comp.pins.length >= 2) {
      const a = getIdx(comp.pins[0]);
      const b = getIdx(comp.pins[1]);
      if (a !== b) {
        caps.push({ a, b, c: Math.max(1e-12, comp.value), vPrev: 0, iPrev: 0 });
      }
    } else if (comp.type === 'inductor' && comp.pins.length >= 2) {
      const a = getIdx(comp.pins[0]);
      const b = getIdx(comp.pins[1]);
      if (a !== b) {
        inds.push({ a, b, l: Math.max(1e-9, comp.value), vPrev: 0, iPrev: 0 });
      }
    } else if (comp.type === 'diode' && comp.pins.length >= 2) {
      const a = getIdx(comp.pins[0]);
      const k = getIdx(comp.pins[1]);
      if (a !== k) {
        diodes.push({ a, k, vz: 0, vPrev: 0 });
      }
    } else if (comp.type === 'zener' && comp.pins.length >= 2) {
      const a = getIdx(comp.pins[0]);
      const k = getIdx(comp.pins[1]);
      if (a !== k) {
        diodes.push({ a, k, vz: Math.max(1.5, comp.value || 5.6), vPrev: 0 });
      }
    } else if (
      (comp.type === 'npn_sl100' || comp.type === 'pnp_sk100' || comp.type === 'npn_tip122') &&
      comp.pins.length >= 3
    ) {
      const c = getIdx(comp.pins[0]);
      const b = getIdx(comp.pins[1]);
      const e = getIdx(comp.pins[2]);
      const isDarlington = comp.type === 'npn_tip122';
      bjts.push({
        c,
        b,
        e,
        polarity: comp.type === 'pnp_sk100' ? -1 : 1,
        bf: comp.value > 0 ? comp.value : isDarlington ? 800 : 150,
        br: 2,
        is: isDarlington ? 1e-13 : 1e-14,
        n: isDarlington ? 2.05 : 1.02,
        vbePrev: 0,
        vbcPrev: 0,
      });
    }
  }

  // Determine simulation time window & step size purely from circuit topology + active sources
  let simDuration = 0.008;
  let dt = 1e-5;
  let displayWindow = 0.004;
  let numSteps = 800;
  let isAutonomousOsc = false;
  const croSpan = (croTimePerDiv || 0.0005) * 10;

  if ((xfmrConnected && transformer.powerOn) || experiment === 'power_supply') {
    simDuration = 0.14;
    dt = 1e-4;
    displayWindow = 0.06;
    numSteps = 1400;
  } else if (sigConnected && sigGen.powerOn && sigGen.amplitudeVpp > 0.0001) {
    const f = Math.max(10, sigGen.frequency || 1000);
    const period = 1 / f;
    const hasCap = caps.length > 0;
    const cyclesForCro = Math.min(28, Math.ceil((croSpan * 1.15) / period) + 1);
    const totalCycles = Math.max(hasCap ? 14 : 10, cyclesForCro);
    simDuration = totalCycles * period;
    const stepsPerCycle = hasCap ? 80 : 100;
    numSteps = Math.max(200, Math.min(3000, totalCycles * stepsPerCycle));
    dt = simDuration / numSteps;
    displayWindow = Math.min(simDuration, Math.max(4 * period, croSpan * 1.15));
  } else if (bjts.length > 0 && (inds.length > 0 || caps.length >= 2) && rps.powerOn) {
    isAutonomousOsc = true;
    if (inds.length > 0) {
      // LC Oscillator (e.g. Hartley): estimate f0 = 1 / (2*pi*sqrt(Lsum * C_tank))
      const totalL = inds.reduce((acc, item) => acc + item.l, 0);
      const smallCaps = caps.filter((c) => c.c <= 0.5e-6).map((c) => c.c);
      const tankC = smallCaps.length > 0 ? Math.min(...smallCaps) : caps[0]?.c ?? 10e-9;
      const fEst = Math.max(500, Math.min(2e6, 1 / (2 * Math.PI * Math.sqrt(totalL * tankC))));
      const period = 1 / fEst;
      const totalCycles = 120;
      simDuration = totalCycles * period;
      numSteps = 5400; // 45 steps/cycle -> crisp LC tank & fast solve
      dt = simDuration / numSteps;
      displayWindow = Math.min(simDuration * 0.45, Math.max(8 * period, croSpan * 1.25));
    } else {
      // RC Oscillator (e.g. RC Phase Shift): estimate f0 from small timing caps & feedback resistors
      const smallCaps = caps.filter((c) => c.c <= 0.5e-6).map((c) => c.c);
      const tankC = smallCaps.length > 0 ? Math.min(...smallCaps) : 10e-9;
      const fbRes = resistors
        .map((r) => 1 / r.g)
        .filter((rv) => rv >= 200 && rv <= 30000)
        .sort((a, b) => a - b);
      const rMid = fbRes.length > 0 ? fbRes[Math.floor(fbRes.length / 2)] : 4700;
      const fEst = Math.max(80, Math.min(25000, 1 / (2 * Math.PI * rMid * tankC * Math.sqrt(10))));
      const period = 1 / fEst;
      const totalCycles = 55;
      simDuration = totalCycles * period;
      numSteps = 3300; // 60 steps/cycle
      dt = simDuration / numSteps;
      displayWindow = Math.min(simDuration * 0.45, Math.max(8 * period, croSpan * 1.25));
    }
  } else {
    const f = Math.max(50, sigGen.frequency || 1000);
    const period = 1 / f;
    const hasCap = caps.length > 0;
    const totalCycles = hasCap ? 14 : 10;
    simDuration = totalCycles * period;
    numSteps = Math.max(200, Math.min(2000, totalCycles * 90));
    dt = simDuration / numSteps;
    displayWindow = Math.min(simDuration, 10 * period);
  }

  // Trapezoidal rule avoids numerical damping in autonomous oscillators; Backward Euler eliminates step-to-step ringing on driven/switching circuits.
  const useTrapezoidal = isAutonomousOsc && diodes.length === 0;

  const N = numVoltUnknowns;
  const A = new Float64Array(N * N);
  const rhs = new Float64Array(N);
  let V: Float64Array = new Float64Array(N);

  const stampConductance = (i: number, j: number, g: number) => {
    if (i >= 0) A[i * N + i] += g;
    if (j >= 0) A[j * N + j] += g;
    if (i >= 0 && j >= 0) {
      A[i * N + j] -= g;
      A[j * N + i] -= g;
    }
  };

  const stampCurrent = (i: number, j: number, curFromItoJ: number) => {
    if (i >= 0) rhs[i] -= curFromItoJ;
    if (j >= 0) rhs[j] += curFromItoJ;
  };

  const getV = (idx: number, vec: Float64Array): number => (idx >= 0 ? vec[idx] : 0);

  const allTimes: number[] = [];
  const allCh1: number[] = [];
  const allCh2: number[] = [];
  const times: number[] = [];
  const ch1Samples: number[] = [];
  const ch2Samples: number[] = [];
  const allNodeSamples: number[][] = Array.from({ length: netlist.nodeCount }, () => []);

  let rps1CurSum = 0;
  let rps2CurSum = 0;
  let amm1Sum = 0;
  let amm2Sum = 0;
  let ammAcSqSum = 0;
  let drbSum = 0;
  let drbSqSum = 0;
  let displayCount = 0;
  let allConverged = true;

  let acResponse: AcResponseResult | null = null;
  const displayStartTime = simDuration - displayWindow;

  // Solve time steps
  for (let step = 0; step <= numSteps; step++) {
    const t = step * dt;

    for (const d of diodes) {
      d.vPrev = getV(d.a, V) - getV(d.k, V);
    }
    for (const q of bjts) {
      q.vbePrev = q.polarity * (getV(q.b, V) - getV(q.e, V));
      q.vbcPrev = q.polarity * (getV(q.b, V) - getV(q.c, V));
    }

    const maxNrIters = diodes.length + bjts.length > 0 ? 50 : 1;
    let stepConverged = true;

    for (let iter = 0; iter < maxNrIters; iter++) {
      A.fill(0);
      rhs.fill(0);

      for (let i = 0; i < N; i++) {
        A[i * N + i] += GMIN;
      }

      for (const r of resistors) {
        stampConductance(r.a, r.b, r.g);
      }

      for (const s of sources) {
        const g = 1 / s.rSeries;
        const vSrc = s.getValue(t);
        stampConductance(s.pNode, s.nNode, g);
        stampCurrent(s.nNode, s.pNode, vSrc * g);
      }

      // Power-on collector surge shock-excitation on step === 1 for autonomous oscillators
      if (step === 1 && isAutonomousOsc) {
        for (const q of bjts) {
          stampCurrent(q.c, q.e, q.polarity * 0.006); // 6 mA startup surge
        }
      }

      // Capacitors
      if (step > 0) {
        for (const c of caps) {
          if (useTrapezoidal && step > 1) {
            const gEq = (2 * c.c) / dt;
            const iEq = gEq * c.vPrev + c.iPrev;
            stampConductance(c.a, c.b, gEq);
            stampCurrent(c.a, c.b, -iEq);
          } else {
            const gEq = c.c / dt;
            const iEq = gEq * c.vPrev;
            stampConductance(c.a, c.b, gEq);
            stampCurrent(c.a, c.b, -iEq);
          }
        }
      } else {
        for (const c of caps) {
          stampConductance(c.a, c.b, 1e-9);
        }
      }

      // Inductors
      if (step > 0) {
        for (const l of inds) {
          if (useTrapezoidal && step > 1) {
            const gEq = 1 / ((2 * l.l) / dt + 0.05);
            const iEq = l.iPrev + gEq * l.vPrev;
            stampConductance(l.a, l.b, gEq);
            stampCurrent(l.a, l.b, iEq);
          } else {
            const gEq = 1 / (l.l / dt + 0.05);
            const iEq = l.iPrev;
            stampConductance(l.a, l.b, gEq);
            stampCurrent(l.a, l.b, iEq);
          }
        }
      } else {
        for (const l of inds) {
          stampConductance(l.a, l.b, 20); // 0.05 ohm DC winding resistance
        }
      }

      // Diodes & Zeners
      const isD = 1.5e-11;
      const nVtD = 1.65 * VT;
      const vcritD = nVtD * Math.log(nVtD / (Math.SQRT2 * isD));
      for (const d of diodes) {
        let vd = getV(d.a, V) - getV(d.k, V);
        if (iter > 0) {
          vd = pnjlim(vd, d.vPrev, nVtD, vcritD);
          if (d.vz > 0) {
            const vrevNew = -vd - (d.vz - 0.82);
            const vrevOld = -d.vPrev - (d.vz - 0.82);
            const vrevLim = pnjlim(vrevNew, vrevOld, nVtD, vcritD);
            if (vrevNew > 0.3) {
              vd = -(vrevLim + (d.vz - 0.82));
            }
          }
        }
        d.vPrev = vd;

        const expF = safeExp(vd / nVtD, 25);
        let id = isD * (expF.val - 1);
        let gd = (isD / nVtD) * expF.deriv + 1e-9;

        if (d.vz > 0) {
          const vrev = -vd - (d.vz - 0.82);
          const expR = safeExp(vrev / nVtD, 20);
          const irev = isD * (expR.val - 1);
          const grev = (isD / nVtD) * expR.deriv;
          id -= irev;
          gd += grev;
        }

        const iEq = id - gd * vd;
        stampConductance(d.a, d.k, gd);
        stampCurrent(d.a, d.k, iEq);
      }

      // BJTs (Ebers-Moll)
      for (const q of bjts) {
        const nVtQ = q.n * VT;
        const vcritQ = nVtQ * Math.log(nVtQ / (Math.SQRT2 * q.is));
        let vbe = q.polarity * (getV(q.b, V) - getV(q.e, V));
        let vbc = q.polarity * (getV(q.b, V) - getV(q.c, V));
        if (iter > 0) {
          vbe = pnjlim(vbe, q.vbePrev, nVtQ, vcritQ);
          vbc = pnjlim(vbc, q.vbcPrev, nVtQ, vcritQ);
        }
        q.vbePrev = vbe;
        q.vbcPrev = vbc;

        const expBe = safeExp(vbe / nVtQ);
        const expBc = safeExp(vbc / nVtQ);

        const ifwd = q.is * (expBe.val - 1);
        const irev = q.is * (expBc.val - 1);
        const gf = (q.is / nVtQ) * expBe.deriv;
        const gr = (q.is / nVtQ) * expBc.deriv;

        const ic = q.polarity * (ifwd - irev * (1 + 1 / q.br));
        const ie = q.polarity * (-ifwd * (1 + 1 / q.bf) + irev);
        const ib = -(ic + ie);

        const gbe = gf / q.bf + 1e-9;
        const gbc = gr / q.br + 1e-9;
        const gm = gf;
        const gmr = gr;

        stampConductance(q.b, q.e, gbe);
        stampConductance(q.b, q.c, gbc);

        if (q.c >= 0 && q.b >= 0) A[q.c * N + q.b] += gm;
        if (q.c >= 0 && q.e >= 0) A[q.c * N + q.e] -= gm;
        if (q.e >= 0 && q.b >= 0) A[q.e * N + q.b] -= gm;
        if (q.e >= 0 && q.e >= 0) A[q.e * N + q.e] += gm;

        if (q.e >= 0 && q.b >= 0) A[q.e * N + q.b] += gmr;
        if (q.e >= 0 && q.c >= 0) A[q.e * N + q.c] -= gmr;
        if (q.c >= 0 && q.b >= 0) A[q.c * N + q.b] -= gmr;
        if (q.c >= 0 && q.c >= 0) A[q.c * N + q.c] += gmr;

        const vb_e = q.polarity * vbe;
        const vb_c = q.polarity * vbc;
        const icLin = gbc * -vb_c + gm * vb_e - gmr * vb_c;
        const ieLin = gbe * -vb_e - gm * vb_e + gmr * vb_c;
        const ibLin = -(icLin + ieLin);

        if (q.c >= 0) rhs[q.c] -= ic - icLin;
        if (q.b >= 0) rhs[q.b] -= ib - ibLin;
        if (q.e >= 0) rhs[q.e] -= ie - ieLin;
      }

      const nextV = N > 0 ? solveLinearSystem(A, rhs, N) : new Float64Array(0);
      if (!nextV) {
        allConverged = false;
        stepConverged = false;
        break;
      }

      let maxDiff = 0;
      for (let i = 0; i < N; i++) {
        const diff = Math.abs(nextV[i] - V[i]);
        if (diff > maxDiff) maxDiff = diff;
      }
      V.set(nextV);
      if (maxDiff < 1e-6) {
        break;
      }
      if (iter === maxNrIters - 1) {
        stepConverged = false;
      }
    }

    if (!stepConverged) {
      allConverged = false;
    }

    // At step === 0 (DC operating point), compute small-signal AC Frequency Response if signal input & BJTs exist
    if (step === 0 && sigConnected && croCh2Idx >= 0 && bjts.length > 0 && N > 0) {
      acResponse = computeAcFrequencyResponse(N, sigP, sigN, croCh2Idx, resistors, caps, inds, sources, bjts, V);
    }

    // Update capacitor & inductor states
    for (const c of caps) {
      const vNow = getV(c.a, V) - getV(c.b, V);
      if (step === 1) {
        c.iPrev = (c.c / dt) * (vNow - c.vPrev);
      } else if (step > 1 && useTrapezoidal) {
        const gEq = (2 * c.c) / dt;
        c.iPrev = gEq * (vNow - c.vPrev) - c.iPrev;
      }
      c.vPrev = vNow;
    }
    for (const l of inds) {
      const vNow = getV(l.a, V) - getV(l.b, V);
      if (step === 0) {
        l.iPrev = vNow * 20;
      } else if (useTrapezoidal && step > 1) {
        const gEq = 1 / ((2 * l.l) / dt + 0.05);
        l.iPrev = gEq * (vNow + l.vPrev) + l.iPrev;
      } else {
        const gEq = 1 / (l.l / dt + 0.05);
        l.iPrev = gEq * vNow + l.iPrev;
      }
      l.vPrev = vNow;
    }

    const vCh1Now = croCh1Idx >= 0 ? V[croCh1Idx] : 0;
    const vCh2Now = croCh2Idx >= 0 ? V[croCh2Idx] : 0;
    allTimes.push(t);
    allCh1.push(vCh1Now);
    allCh2.push(vCh2Now);

    // Record display samples
    if (t >= displayStartTime - 1e-12) {
      times.push(t - displayStartTime);
      ch1Samples.push(vCh1Now);
      ch2Samples.push(vCh2Now);

      for (let nid = 0; nid < netlist.nodeCount; nid++) {
        const idx = nodeToIdx[nid];
        allNodeSamples[nid].push(idx >= 0 ? V[idx] : 0);
      }

      for (const s of sources) {
        const vDiff = getV(s.pNode, V) - getV(s.nNode, V);
        const cur = (s.getValue(t) - vDiff) / s.rSeries;
        if (s.kind === 'rps1') rps1CurSum += cur;
        if (s.kind === 'rps2') rps2CurSum += cur;
      }

      if (amm1A !== amm1B) {
        amm1Sum += (getV(amm1A, V) - getV(amm1B, V)) * 10 * 1000;
      }
      if (amm2A !== amm2B) {
        amm2Sum += (getV(amm2A, V) - getV(amm2B, V)) * 10 * 1000;
      }
      if (ammAcA !== ammAcB) {
        const iAc = (getV(ammAcA, V) - getV(ammAcB, V)) * 10 * 1000;
        ammAcSqSum += iAc * iAc;
      } else if (dmm.mode === 'ACA_200m' && dmmP !== dmmC) {
        const iAc = (getV(dmmP, V) - getV(dmmC, V)) * 10 * 1000;
        ammAcSqSum += iAc * iAc;
      }
      if (drbA !== drbB) {
        const vDrb = getV(drbA, V) - getV(drbB, V);
        drbSum += vDrb;
        drbSqSum += vDrb * vDrb;
      }
      displayCount++;
    }
  }

  // If autonomous oscillator started ringing at t>0 and damped out before displayWindow, show ring-down transient!
  let finalTimes = times;
  let finalCh1 = ch1Samples;
  let finalCh2 = ch2Samples;
  if (isAutonomousOsc && ch2Samples.length > 10 && allCh2.length > 40) {
    const endVpp = Math.max(...ch2Samples) - Math.min(...ch2Samples);
    const earlySlice = allCh2.slice(1, Math.min(allCh2.length, Math.floor(allCh2.length * 0.35)));
    const earlyVpp = Math.max(...earlySlice) - Math.min(...earlySlice);
    if (endVpp < 0.04 && earlyVpp > 0.02) {
      const earlyEnd = Math.min(allTimes.length, Math.floor(allTimes.length * 0.35));
      finalTimes = allTimes.slice(1, earlyEnd);
      finalCh1 = allCh1.slice(1, earlyEnd);
      finalCh2 = allCh2.slice(1, earlyEnd);
      diagnostics.push(
        'Damped oscillations detected (loop gain |Av·βF| < 1): decrease RE1 or increase amplifier gain to achieve sustained oscillations.'
      );
    }
  }

  const count = Math.max(1, displayCount);
  const rpsCh1CurrentA = Math.abs(rps1CurSum / count);
  const rpsCh2CurrentA = Math.abs(rps2CurSum / count);
  const rpsCh1Overload = rps.powerOn && rpsCh1CurrentA > rps.ch1CurrentLimit;
  const rpsCh2Overload = rps.powerOn && rpsCh2CurrentA > rps.ch2CurrentLimit;

  const ammeter1DcMa = amm1Sum / count;
  const ammeter2DcMa = amm2Sum / count;
  const ammeterAcMa = Math.sqrt(ammAcSqSum / count);
  const drbVoltageDc = drbSum / count;
  const drbVoltageRms = Math.sqrt(drbSqSum / count);
  const drbCurrentMa = (drbVoltageRms / drbR) * 1000;

  const nodeVoltages: CircuitWaveformResult['nodeVoltages'] = {};
  for (let nid = 0; nid < netlist.nodeCount; nid++) {
    const samples = allNodeSamples[nid];
    let sum = 0;
    let sq = 0;
    let min = Infinity;
    let max = -Infinity;
    for (const s of samples) {
      sum += s;
      sq += s * s;
      if (s < min) min = s;
      if (s > max) max = s;
    }
    const stat = {
      dc: sum / Math.max(1, samples.length),
      rms: Math.sqrt(sq / Math.max(1, samples.length)),
      min: min === Infinity ? 0 : min,
      max: max === -Infinity ? 0 : max,
      samples,
    };
    for (const sk of netlist.netStrips.get(nid) ?? []) {
      nodeVoltages[sk] = stat;
    }
  }

  const { reading: dmmReading, unit: dmmUnit } = computeDmmReading(
    dmm,
    components,
    netlist,
    nodeVoltages,
    drbR,
    ammeter1DcMa,
    ammeterAcMa,
    V,
    nodeToIdx
  );

  if (rpsCh1Overload) {
    diagnostics.push(`RPS CH1 OVERLOAD: Current (${(rpsCh1CurrentA * 1000).toFixed(0)} mA) exceeds limit (${(rps.ch1CurrentLimit * 1000).toFixed(0)} mA).`);
  }
  if (rpsCh2Overload) {
    diagnostics.push(`RPS CH2 OVERLOAD: Current (${(rpsCh2CurrentA * 1000).toFixed(0)} mA) exceeds limit (${(rps.ch2CurrentLimit * 1000).toFixed(0)} mA).`);
  }
  if (
    experiment === 'class_b_push_pull' &&
    bjts.length >= 2 &&
    sigGen.powerOn &&
    drbVoltageRms > 0.1 &&
    Math.abs(ammeter1DcMa) < 0.05 &&
    Math.abs(ammeter2DcMa) < 0.05
  ) {
    diagnostics.push(
      'DC Ammeters read 0 mA: ensure DC mA1 (+/−) is wired in series between RPS1+ and Q1 Collector, and DC mA2 (+/−) between Q2 Collector and RPS2−.'
    );
  }

  const measuredFreqCh1Hz = measureFrequencyHz(finalTimes, finalCh1);
  const measuredFreqCh2Hz = measureFrequencyHz(finalTimes, finalCh2);

  return {
    times: finalTimes,
    ch1: finalCh1,
    ch2: finalCh2,
    nodeVoltages,
    rpsCh1CurrentA,
    rpsCh2CurrentA,
    rpsCh1Overload,
    rpsCh2Overload,
    ammeter1DcMa,
    ammeter2DcMa,
    ammeterAcMa,
    drbVoltageRms,
    drbVoltageDc,
    drbCurrentMa,
    dmmReading,
    dmmUnit,
    measuredFreqCh1Hz,
    measuredFreqCh2Hz,
    acResponse,
    diagnostics,
    converged: allConverged,
  };
}

/** Small-signal AC frequency response sweep (10 Hz – 100 MHz) around DC operating point */
function computeAcFrequencyResponse(
  N: number,
  sigP: number,
  sigN: number,
  outIdx: number,
  resistors: { a: number; b: number; g: number }[],
  caps: { a: number; b: number; c: number }[],
  inds: { a: number; b: number; l: number }[],
  sources: VoltageSourceDef[],
  bjts: { c: number; b: number; e: number; polarity: 1 | -1; bf: number; br: number; is: number; n: number }[],
  V_dc: Float64Array
): AcResponseResult | null {
  const G = new Float64Array(N * N);
  const Cmat = new Float64Array(N * N);
  const getV = (idx: number) => (idx >= 0 ? V_dc[idx] : 0);

  const stampG = (i: number, j: number, g: number) => {
    if (i >= 0) G[i * N + i] += g;
    if (j >= 0) G[j * N + j] += g;
    if (i >= 0 && j >= 0) {
      G[i * N + j] -= g;
      G[j * N + i] -= g;
    }
  };
  const stampC = (i: number, j: number, c: number) => {
    if (i >= 0) Cmat[i * N + i] += c;
    if (j >= 0) Cmat[j * N + j] += c;
    if (i >= 0 && j >= 0) {
      Cmat[i * N + j] -= c;
      Cmat[j * N + i] -= c;
    }
  };

  for (let i = 0; i < N; i++) G[i * N + i] += GMIN;
  for (const r of resistors) stampG(r.a, r.b, r.g);
  for (const s of sources) {
    if (s.kind !== 'sig') stampG(s.pNode, s.nNode, 1 / s.rSeries);
  }
  for (const c of caps) stampC(c.a, c.b, c.c);

  // Linearized BJT small-signal model + parasitic junction capacitances (Cpi=25pF, Cmu=4pF -> fT ~ 120-200MHz)
  for (const q of bjts) {
    const nVtQ = q.n * VT;
    const vbe = q.polarity * (getV(q.b) - getV(q.e));
    const vbc = q.polarity * (getV(q.b) - getV(q.c));
    const expBe = safeExp(vbe / nVtQ);
    const expBc = safeExp(vbc / nVtQ);
    const gf = (q.is / nVtQ) * expBe.deriv;
    const gr = (q.is / nVtQ) * expBc.deriv;
    const gbe = gf / q.bf + 1e-9;
    const gbc = gr / q.br + 1e-9;
    stampG(q.b, q.e, gbe);
    stampG(q.b, q.c, gbc);
    if (q.c >= 0 && q.b >= 0) G[q.c * N + q.b] += gf;
    if (q.c >= 0 && q.e >= 0) G[q.c * N + q.e] -= gf;
    if (q.e >= 0 && q.b >= 0) G[q.e * N + q.b] -= gf;
    if (q.e >= 0 && q.e >= 0) G[q.e * N + q.e] += gf;
    if (q.e >= 0 && q.b >= 0) G[q.e * N + q.b] += gr;
    if (q.e >= 0 && q.c >= 0) G[q.e * N + q.c] -= gr;
    if (q.c >= 0 && q.b >= 0) G[q.c * N + q.b] -= gr;
    if (q.c >= 0 && q.c >= 0) G[q.c * N + q.c] += gr;

    stampC(q.b, q.e, 25e-12);
    stampC(q.b, q.c, 4e-12);
  }

  const freqs: number[] = [];
  const gainLinear: number[] = [];
  const gainDb: number[] = [];
  const Ar = new Float64Array(N * N);
  const Ai = new Float64Array(N * N);
  const br = new Float64Array(N);
  const bi = new Float64Array(N);

  const numPts = 49; // 10 Hz to 100 MHz (7 decades)
  for (let p = 0; p < numPts; p++) {
    const f = Math.pow(10, 1 + (7 * p) / (numPts - 1));
    const w = 2 * Math.PI * f;
    Ar.set(G);
    for (let i = 0; i < N * N; i++) Ai[i] = w * Cmat[i];

    // Add inductors as jwL -> admittance 1/(R_w + jwL)
    for (const l of inds) {
      const rw = 0.05;
      const xl = w * l.l;
      const denom = rw * rw + xl * xl;
      const grL = rw / denom;
      const giL = -xl / denom;
      if (l.a >= 0) {
        Ar[l.a * N + l.a] += grL;
        Ai[l.a * N + l.a] += giL;
      }
      if (l.b >= 0) {
        Ar[l.b * N + l.b] += grL;
        Ai[l.b * N + l.b] += giL;
      }
      if (l.a >= 0 && l.b >= 0) {
        Ar[l.a * N + l.b] -= grL;
        Ar[l.b * N + l.a] -= grL;
        Ai[l.a * N + l.b] -= giL;
        Ai[l.b * N + l.a] -= giL;
      }
    }

    br.fill(0);
    bi.fill(0);
    if (sigP >= 0) br[sigP] += 1;
    if (sigN >= 0) br[sigN] -= 1;

    const sol = solveComplexLinear(Ar, Ai, br, bi, N);
    if (!sol) continue;

    const vinR = (sigP >= 0 ? sol.xr[sigP] : 0) - (sigN >= 0 ? sol.xr[sigN] : 0);
    const vinI = (sigP >= 0 ? sol.xi[sigP] : 0) - (sigN >= 0 ? sol.xi[sigN] : 0);
    const voutR = sol.xr[outIdx];
    const voutI = sol.xi[outIdx];
    const vinMag = Math.hypot(vinR, vinI);
    const voutMag = Math.hypot(voutR, voutI);
    const gain = vinMag > 1e-12 ? voutMag / vinMag : 0;

    freqs.push(f);
    gainLinear.push(gain);
    gainDb.push(gain > 1e-6 ? 20 * Math.log10(gain) : -120);
  }

  if (freqs.length === 0) return null;

  let maxIdx = 0;
  for (let i = 1; i < gainLinear.length; i++) {
    if (gainLinear[i] > gainLinear[maxIdx]) maxIdx = i;
  }
  const midbandGain = gainLinear[maxIdx];
  const midbandGainDb = gainDb[maxIdx];
  const cutoffDb = midbandGainDb - 3.0103;

  // Interpolate fL and fH
  let fL: number | null = null;
  for (let i = maxIdx; i > 0; i--) {
    if (gainDb[i] >= cutoffDb && gainDb[i - 1] < cutoffDb) {
      const frac = (cutoffDb - gainDb[i - 1]) / Math.max(1e-6, gainDb[i] - gainDb[i - 1]);
      fL = Math.pow(10, Math.log10(freqs[i - 1]) + frac * (Math.log10(freqs[i]) - Math.log10(freqs[i - 1])));
      break;
    }
  }
  let fH: number | null = null;
  for (let i = maxIdx; i < freqs.length - 1; i++) {
    if (gainDb[i] >= cutoffDb && gainDb[i + 1] < cutoffDb) {
      const frac = (cutoffDb - gainDb[i + 1]) / Math.max(1e-6, gainDb[i] - gainDb[i + 1]);
      fH = Math.pow(10, Math.log10(freqs[i + 1]) + frac * (Math.log10(freqs[i]) - Math.log10(freqs[i + 1])));
      break;
    }
  }

  // Zin and Zout at midband frequency
  const wMid = 2 * Math.PI * freqs[maxIdx];
  Ar.set(G);
  for (let i = 0; i < N * N; i++) Ai[i] = wMid * Cmat[i];
  br.fill(0);
  bi.fill(0);
  if (sigP >= 0) br[sigP] += 1;
  if (sigN >= 0) br[sigN] -= 1;
  let zinOhms: number | null = null;
  const solZin = solveComplexLinear(Ar, Ai, br, bi, N);
  if (solZin) {
    const vr = (sigP >= 0 ? solZin.xr[sigP] : 0) - (sigN >= 0 ? solZin.xr[sigN] : 0);
    const vi = (sigP >= 0 ? solZin.xi[sigP] : 0) - (sigN >= 0 ? solZin.xi[sigN] : 0);
    zinOhms = Math.hypot(vr, vi);
  }

  let zoutOhms: number | null = null;
  Ar.set(G);
  for (let i = 0; i < N * N; i++) Ai[i] = wMid * Cmat[i];
  // Short sigP to sigN with 1000 S so input source is zeroed
  const gShort = 1000;
  if (sigP >= 0) Ar[sigP * N + sigP] += gShort;
  if (sigN >= 0) Ar[sigN * N + sigN] += gShort;
  if (sigP >= 0 && sigN >= 0) {
    Ar[sigP * N + sigN] -= gShort;
    Ar[sigN * N + sigP] -= gShort;
  }
  br.fill(0);
  bi.fill(0);
  br[outIdx] = 1;
  const solZout = solveComplexLinear(Ar, Ai, br, bi, N);
  if (solZout) {
    zoutOhms = Math.hypot(solZout.xr[outIdx], solZout.xi[outIdx]);
  }

  const bandwidth = fL !== null && fH !== null ? fH - fL : fH;
  const gbw = bandwidth !== null ? midbandGain * bandwidth : null;

  return {
    freqs,
    gainDb,
    gainLinear,
    midbandGain,
    midbandGainDb,
    fL,
    fH,
    bandwidth,
    gbw,
    zinOhms,
    zoutOhms,
  };
}

function computeDmmReading(
  dmm: DmmState,
  components: PlacedComponent[],
  netlist: ReturnType<typeof buildNetlist>,
  nodeVoltages: CircuitWaveformResult['nodeVoltages'],
  drbR: number,
  _ammDc: number,
  _ammAc: number,
  lastV: Float64Array,
  nodeToIdx: Int32Array
): { reading: string; unit: string } {
  if (dmm.mode === 'OFF') return { reading: '', unit: '' };
  if (dmm.hold && dmm.heldValue !== null) {
    return { reading: dmm.heldValue, unit: '' };
  }

  const posSk = getStripKey('inst:DMM_POS');
  const comSk = getStripKey('inst:DMM_COM');
  const posNode = netlist.getNode('inst:DMM_POS');
  const comNode = netlist.getNode('inst:DMM_COM');

  const posStat = nodeVoltages[posSk];
  const comStat = nodeVoltages[comSk];

  if (dmm.mode.startsWith('DCV_')) {
    const samplesP = posStat?.samples ?? [];
    const samplesC = comStat?.samples ?? [];
    let sum = 0;
    const len = Math.min(samplesP.length, samplesC.length);
    for (let i = 0; i < len; i++) sum += samplesP[i] - samplesC[i];
    const v = len > 0 ? sum / len : 0;
    const limit =
      dmm.mode === 'DCV_200m' ? 0.2 : dmm.mode === 'DCV_2' ? 2 : dmm.mode === 'DCV_20' ? 20 : dmm.mode === 'DCV_200' ? 200 : 1000;
    if (Math.abs(v) > limit) return { reading: '1   ', unit: 'V DC' };
    if (dmm.mode === 'DCV_200m') return { reading: (v * 1000).toFixed(1), unit: 'mV DC' };
    return { reading: v.toFixed(dmm.mode === 'DCV_2' ? 3 : 2), unit: 'V DC' };
  }

  if (dmm.mode.startsWith('ACV_')) {
    const samplesP = posStat?.samples ?? [];
    const samplesC = comStat?.samples ?? [];
    const len = Math.min(samplesP.length, samplesC.length);
    let sum = 0;
    for (let i = 0; i < len; i++) sum += samplesP[i] - samplesC[i];
    const mean = len > 0 ? sum / len : 0;
    let acSq = 0;
    for (let i = 0; i < len; i++) {
      const ac = samplesP[i] - samplesC[i] - mean;
      acSq += ac * ac;
    }
    const vrms = len > 0 ? Math.sqrt(acSq / len) : 0;
    return { reading: vrms.toFixed(2), unit: 'V AC' };
  }

  if (dmm.mode === 'DCA_20m' || dmm.mode === 'DCA_200m' || dmm.mode === 'ACA_200m') {
    const samplesP = posStat?.samples ?? [];
    const samplesC = comStat?.samples ?? [];
    const len = Math.min(samplesP.length, samplesC.length);
    if (posNode === comNode) return { reading: '0.00', unit: 'mA' };
    let sum = 0;
    let sq = 0;
    for (let i = 0; i < len; i++) {
      const ma = (samplesP[i] - samplesC[i]) * 10 * 1000;
      sum += ma;
      sq += ma * ma;
    }
    const val = dmm.mode === 'ACA_200m' ? Math.sqrt(sq / Math.max(1, len)) : sum / Math.max(1, len);
    return { reading: val.toFixed(1), unit: dmm.mode === 'ACA_200m' ? 'mA AC' : 'mA DC' };
  }

  if (dmm.mode === 'DIODE') {
    if (posNode === comNode) return { reading: '0.000', unit: 'V (SHORT)' };
    // Check if a diode or BJT junction sits directly across DMM_POS & DMM_COM
    for (const c of components) {
      if (c.type === 'diode' || c.type === 'zener') {
        const na = netlist.getNode(c.pins[0]);
        const nk = netlist.getNode(c.pins[1]);
        if (na === posNode && nk === comNode) return { reading: '0.684', unit: 'V (FWD)' };
        if (nk === posNode && na === comNode) return { reading: '1   ', unit: 'OL (REV)' };
      }
      if (c.type === 'npn_sl100' || c.type === 'npn_tip122') {
        const nc = netlist.getNode(c.pins[0]);
        const nb = netlist.getNode(c.pins[1]);
        const ne = netlist.getNode(c.pins[2]);
        if (nb === posNode && (ne === comNode || nc === comNode)) {
          return { reading: c.type === 'npn_tip122' ? '1.280' : '0.692', unit: 'V (B-E/C)' };
        }
      }
      if (c.type === 'pnp_sk100') {
        const nc = netlist.getNode(c.pins[0]);
        const nb = netlist.getNode(c.pins[1]);
        const ne = netlist.getNode(c.pins[2]);
        if (nb === comNode && (ne === posNode || nc === posNode)) {
          return { reading: '0.688', unit: 'V (E/C-B)' };
        }
      }
    }
    return { reading: '1   ', unit: 'OL' };
  }

  if (dmm.mode.startsWith('OHM_')) {
    if (posNode === comNode) return { reading: '0.0', unit: 'Ω' };
    // Solve passive resistive network with 1V test source across DMM_POS & DMM_COM
    let totalG = 0;
    for (const c of components) {
      if (c.type === 'resistor' && c.pins.length >= 2) {
        const na = netlist.getNode(c.pins[0]);
        const nb = netlist.getNode(c.pins[1]);
        if ((na === posNode && nb === comNode) || (nb === posNode && na === comNode)) {
          totalG += 1 / Math.max(0.1, c.value);
        }
      } else if (c.type === 'inductor' && c.pins.length >= 2) {
        const na = netlist.getNode(c.pins[0]);
        const nb = netlist.getNode(c.pins[1]);
        if ((na === posNode && nb === comNode) || (nb === posNode && na === comNode)) {
          totalG += 20; // 0.05 ohm DC winding resistance
        }
      }
    }
    const drbNA = netlist.getNode('inst:DRB_A');
    const drbNB = netlist.getNode('inst:DRB_B');
    if ((drbNA === posNode && drbNB === comNode) || (drbNB === posNode && drbNA === comNode)) {
      totalG += 1 / drbR;
    }
    if (totalG === 0) {
      void lastV;
      void nodeToIdx;
      return { reading: '1   ', unit: 'Ω OL' };
    }
    const rEq = 1 / totalG;
    if (rEq >= 1000) {
      return { reading: (rEq / 1000).toFixed(2), unit: 'kΩ' };
    }
    return { reading: rEq.toFixed(1), unit: 'Ω' };
  }

  if (dmm.mode === 'HFE') {
    const placedBjt = components.find((c) => c.type === 'npn_sl100' || c.type === 'pnp_sk100' || c.type === 'npn_tip122');
    if (placedBjt) {
      return { reading: String(Math.round(placedBjt.value || 150)), unit: 'hFE' };
    }
    return { reading: '0', unit: 'hFE' };
  }

  return { reading: '0.00', unit: '' };
}
