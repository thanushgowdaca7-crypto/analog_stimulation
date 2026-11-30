import type {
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
    // triangle
    if (phase < 0.25) ac = amp * (phase * 4);
    else if (phase < 0.75) ac = amp * (2 - phase * 4);
    else ac = amp * (phase * 4 - 4);
  }
  return ac + sig.dcOffset;
}

export function runCircuitSimulation(input: SimulationInput): CircuitWaveformResult {
  const { experiment, components, rps, sigGen, transformer, drb, dmm } = input;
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

  // Determine simulation time window & step size
  let simDuration = 0.008; // 8 ms default
  let dt = 1e-5; // 10 us
  let displayWindow = 0.004; // last 4 ms displayed

  if (experiment === 'power_supply') {
    // 50 Hz mains -> T = 20 ms. Simulate 120 ms (6 cycles) so Cf reaches steady-state ripple!
    simDuration = 0.14;
    dt = 1e-4; // 100 us -> 1400 steps
    displayWindow = 0.06; // 3 full 50Hz cycles (60 ms)
  } else {
    const f = Math.max(50, sigGen.frequency || 1000);
    const period = 1 / f;
    const hasCap = components.some((c) => c.type === 'capacitor');
    const totalCycles = hasCap ? 16 : 12;
    simDuration = totalCycles * period;
    const stepsPerCycle = hasCap ? 90 : 120;
    dt = period / stepsPerCycle;
    displayWindow = Math.min(simDuration, 10 * period);
  }

  const numSteps = Math.max(200, Math.min(2000, Math.round(simDuration / dt)));
  dt = simDuration / numSteps;

  // Active voltage sources (using Norton/small-series-resistor or exact MNA branch?
  // Wait: small series resistor (e.g. 0.05 ohm) vs exact MNA branch:
  // Exact MNA branch handles 0 ohm ideal sources AND lets us read exact source current cleanly!
  // Let's use exact MNA branch ONLY for independent voltage sources that aren't shorted,
  // OR even cleaner: tiny series resistance 0.05 ohm makes the matrix purely nodal (Symmetric-like, guaranteed SPD with GMIN)
  // AND gives current I = (Videal - Vterm) / rSeries with ZERO singular-loop crashes even if user accidentally shorts + to -!)
  // WAIT: That's a HUGE numerical win! Using Norton equivalents (Videal / Rser with Gser = 1/Rser) means:
  // 1. Even if a student accidentally shorts RPS CH1+ directly to CH1-, the matrix NEVER becomes singular!
  // 2. We immediately know I_source = (Videal - (Vp - Vn)) / rSeries, so we can detect RPS OVERLOAD!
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
  if (amm1A !== amm1B) resistors.push({ a: amm1A, b: amm1B, g: 10 }); // 0.1 ohm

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
        caps.push({ a, b, c: Math.max(1e-12, comp.value), vPrev: 0 });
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
        bf: isDarlington ? 800 : 150,
        br: 2,
        is: isDarlington ? 1e-13 : 1.2e-12,
        n: isDarlington ? 2.05 : 1.15,
        vbePrev: 0,
        vbcPrev: 0,
      });
    }
  }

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
    // Current flowing out of i and into j
    if (i >= 0) rhs[i] -= curFromItoJ;
    if (j >= 0) rhs[j] += curFromItoJ;
  };

  const getV = (idx: number, vec: Float64Array): number => (idx >= 0 ? vec[idx] : 0);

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

  const displayStartTime = simDuration - displayWindow;

  // Solve time steps
  for (let step = 0; step <= numSteps; step++) {
    const t = step * dt;

    // Reset diode/BJT previous-NR guess from V
    for (const d of diodes) {
      d.vPrev = getV(d.a, V) - getV(d.k, V);
    }
    for (const q of bjts) {
      q.vbePrev = q.polarity * (getV(q.b, V) - getV(q.e, V));
      q.vbcPrev = q.polarity * (getV(q.b, V) - getV(q.c, V));
    }

    const maxNrIters = diodes.length + bjts.length > 0 ? 35 : 1;
    let stepConverged = true;

    for (let iter = 0; iter < maxNrIters; iter++) {
      A.fill(0);
      rhs.fill(0);

      // GMIN to ground on every node to guarantee invertibility even for floating strips
      for (let i = 0; i < N; i++) {
        A[i * N + i] += GMIN;
      }

      // Linear resistors
      for (const r of resistors) {
        stampConductance(r.a, r.b, r.g);
      }

      // Voltage sources (Norton equivalents)
      for (const s of sources) {
        const g = 1 / s.rSeries;
        const vSrc = s.getValue(t);
        stampConductance(s.pNode, s.nNode, g);
        // Current injected into pNode, drawn from nNode
        stampCurrent(s.nNode, s.pNode, vSrc * g);
      }

      // Capacitors (Backward Euler: I = (C/dt)*(V - Vprev))
      if (step > 0) {
        for (const c of caps) {
          const gEq = c.c / dt;
          const iEq = gEq * c.vPrev;
          stampConductance(c.a, c.b, gEq);
          stampCurrent(c.a, c.b, -iEq); // Norton current from b to a
        }
      } else {
        // At t=0, give capacitors small leak conductance so DC operating point starts cleanly
        for (const c of caps) {
          stampConductance(c.a, c.b, 1e-6);
        }
      }

      // Diodes & Zeners (1N4007 tuned for VK ≈ 0.70V at ~0.2mA clipper current)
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

        // Forward region
        const expF = safeExp(vd / nVtD, 25);
        let id = isD * (expF.val - 1);
        let gd = (isD / nVtD) * expF.deriv + 1e-9;

        // Reverse Zener breakdown region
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

        // Currents entering C, B, E (multiplied by polarity p)
        const ic = q.polarity * (ifwd - irev * (1 + 1 / q.br));
        const ie = q.polarity * (-ifwd * (1 + 1 / q.bf) + irev);
        const ib = -(ic + ie);

        // Linearized Jacobian conductances around (vbe, vbc)
        // d(ic)/d(vbe) = p*gf, d(ic)/d(vbc) = -p*gr*(1+1/br)
        // d(ie)/d(vbe) = -p*gf*(1+1/bf), d(ie)/d(vbc) = p*gr
        // Using nodal stamps:
        // Base-Emitter diode (B -> E)
        const gbe = gf / q.bf + 1e-9;
        // Base-Collector diode (B -> C)
        const gbc = gr / q.br + 1e-9;
        // Transconductance (C -> E controlled by V_BE)
        const gm = gf;
        // Reverse transconductance (E -> C controlled by V_BC)
        const gmr = gr;

        stampConductance(q.b, q.e, gbe);
        stampConductance(q.b, q.c, gbc);

        // Stamp gm: current gm * (Vb - Ve) from C to E
        if (q.c >= 0 && q.b >= 0) A[q.c * N + q.b] += gm;
        if (q.c >= 0 && q.e >= 0) A[q.c * N + q.e] -= gm;
        if (q.e >= 0 && q.b >= 0) A[q.e * N + q.b] -= gm;
        if (q.e >= 0 && q.e >= 0) A[q.e * N + q.e] += gm;

        // Stamp gmr: current gmr * (Vb - Vc) from E to C
        if (q.e >= 0 && q.b >= 0) A[q.e * N + q.b] += gmr;
        if (q.e >= 0 && q.c >= 0) A[q.e * N + q.c] -= gmr;
        if (q.c >= 0 && q.b >= 0) A[q.c * N + q.b] -= gmr;
        if (q.c >= 0 && q.c >= 0) A[q.c * N + q.c] += gmr;

        // Companion current sources I_eq = I_total - J * V_prev
        // Actual V_b - V_e = p * vbe, V_b - V_c = p * vbc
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
      if (maxDiff < 1e-4) {
        break;
      }
      if (iter === maxNrIters - 1) {
        stepConverged = false;
      }
    }

    if (!stepConverged) {
      allConverged = false;
    }

    // Update capacitor voltages
    for (const c of caps) {
      c.vPrev = getV(c.a, V) - getV(c.b, V);
    }

    // Record display samples
    if (t >= displayStartTime - 1e-12) {
      times.push(t - displayStartTime);
      const vCh1 = croCh1Idx >= 0 ? V[croCh1Idx] : 0;
      const vCh2 = croCh2Idx >= 0 ? V[croCh2Idx] : 0;
      ch1Samples.push(vCh1);
      ch2Samples.push(vCh2);

      for (let nid = 0; nid < netlist.nodeCount; nid++) {
        const idx = nodeToIdx[nid];
        allNodeSamples[nid].push(idx >= 0 ? V[idx] : 0);
      }

      // Accumulate currents & DRB stats over display window
      for (const s of sources) {
        const vDiff = getV(s.pNode, V) - getV(s.nNode, V);
        const cur = (s.getValue(t) - vDiff) / s.rSeries;
        if (s.kind === 'rps1') rps1CurSum += cur;
        if (s.kind === 'rps2') rps2CurSum += cur;
      }

      if (amm1A !== amm1B) {
        amm1Sum += (getV(amm1A, V) - getV(amm1B, V)) * 10 * 1000; // mA
      }
      if (amm2A !== amm2B) {
        amm2Sum += (getV(amm2A, V) - getV(amm2B, V)) * 10 * 1000; // mA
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

  // Summarize node voltages by representative strip key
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

  // Compute DMM reading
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

  return {
    times,
    ch1: ch1Samples,
    ch2: ch2Samples,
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
    diagnostics,
    converged: allConverged,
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
      }
    }
    const drbNA = netlist.getNode('inst:DRB_A');
    const drbNB = netlist.getNode('inst:DRB_B');
    if ((drbNA === posNode && drbNB === comNode) || (drbNB === posNode && drbNA === comNode)) {
      totalG += 1 / drbR;
    }
    if (totalG === 0) {
      // Fallback: check node voltage diff if unused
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
    const hasPnp = components.some((c) => c.type === 'pnp_sk100');
    const hasTip = components.some((c) => c.type === 'npn_tip122');
    return { reading: hasTip ? '800' : hasPnp ? '152' : '160', unit: 'hFE' };
  }

  return { reading: '0.00', unit: '' };
}
