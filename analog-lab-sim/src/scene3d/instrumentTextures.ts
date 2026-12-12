import * as THREE from 'three';
import type {
  CircuitWaveformResult,
  CouplingMode,
  CroState,
  DmmState,
  DrbState,
  RpsState,
  SigGenState,
} from '../types/lab';
import { ALL_BB_ROWS, BB_COLS, BB_DEPTH, BB_RAIL_COLS, BB_WIDTH, getHoleWorldPos, BB_CENTER } from './labCoordinates';

export function createWoodTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#5c3c24';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 2) {
    const shade = Math.sin(y * 0.05) * 10 + (Math.random() - 0.5) * 8;
    ctx.fillStyle = `rgb(${94 + shade}, ${61 + shade * 0.7}, ${36 + shade * 0.5})`;
    ctx.fillRect(0, y, 512, 2);
  }
  ctx.strokeStyle = 'rgba(35, 20, 10, 0.25)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 45; i++) {
    const y0 = Math.random() * 512;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(170, y0 + (Math.random() - 0.5) * 18, 340, y0 + (Math.random() - 0.5) * 18, 512, y0);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createEsdMatTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#164e3f';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = 'rgba(110, 231, 183, 0.12)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(167, 243, 208, 0.45)';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('ESD SAFE WORKSTATION MAT • BECAC302 ANALOG LAB', 16, 242);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBreadboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1560;
  canvas.height = 550;
  const ctx = canvas.getContext('2d')!;

  // Warm cream ABS plastic
  ctx.fillStyle = '#f3efe6';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const mapX = (wx: number) => ((wx - (BB_CENTER.x - BB_WIDTH / 2)) / BB_WIDTH) * canvas.width;
  const mapZ = (wz: number) => ((wz - (BB_CENTER.z - BB_DEPTH / 2)) / BB_DEPTH) * canvas.height;

  // Center DIP channel
  const yE = mapZ(getHoleWorldPos('bb:e:1').z);
  const yF = mapZ(getHoleWorldPos('bb:f:1').z);
  ctx.fillStyle = '#dfd9cd';
  ctx.fillRect(35, (yE + yF) / 2 - 12, canvas.width - 70, 24);

  // Power rail stripes
  const drawStripe = (row: string, dy: number, color: string) => {
    const z = mapZ(getHoleWorldPos(`bb:${row}:1`).z) + dy;
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(55, z);
    ctx.lineTo(canvas.width - 55, z);
    ctx.stroke();
  };
  drawStripe('top+', -15, '#ef4444');
  drawStripe('top-', 15, '#3b82f6');
  drawStripe('bot+', -15, '#ef4444');
  drawStripe('bot-', 15, '#3b82f6');

  // Row letters & column numbers
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const row of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j']) {
    const y = mapZ(getHoleWorldPos(`bb:${row}:1`).z);
    ctx.fillText(row, 25, y);
    ctx.fillText(row, canvas.width - 25, y);
  }

  for (let c = 1; c <= BB_COLS; c++) {
    if (c === 1 || c % 5 === 0) {
      const x = mapX(getHoleWorldPos(`bb:a:${c}`).x);
      ctx.fillText(String(c), x, mapZ(getHoleWorldPos('bb:a:1').z) - 24);
      ctx.fillText(String(c), x, mapZ(getHoleWorldPos('bb:j:1').z) + 24);
    }
  }

  // Holes
  for (const row of ALL_BB_ROWS) {
    const isRail = row.includes('+') || row.includes('-');
    const maxC = isRail ? BB_RAIL_COLS : BB_COLS;
    for (let c = 1; c <= maxC; c++) {
      const pos = getHoleWorldPos(`bb:${row}:${c}`);
      const x = mapX(pos.x);
      const y = mapZ(pos.z);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x - 6, y - 6, 12, 12);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - 4.5, y - 4.5, 9, 9);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function applyCoupling(samples: number[], mode: CouplingMode): number[] {
  if (mode === 'GND') return samples.map(() => 0);
  if (mode === 'DC' || samples.length === 0) return samples;
  let sum = 0;
  for (const s of samples) sum += s;
  const mean = sum / samples.length;
  return samples.map((s) => s - mean);
}

export function paintCroCanvas(canvas: HTMLCanvasElement, cro: CroState, simResult: CircuitWaveformResult): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  const divsX = 10;
  const divsY = 8;
  const pxX = W / divsX;
  const pxY = H / divsY;

  ctx.fillStyle = cro.powerOn ? '#061a12' : '#0b1012';
  ctx.fillRect(0, 0, W, H);

  if (cro.powerOn) {
    const grad = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.65);
    grad.addColorStop(0, 'rgba(16, 185, 129, 0.12)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  ctx.strokeStyle = cro.powerOn ? 'rgba(110, 231, 183, 0.25)' : 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 1; i < divsX; i++) {
    ctx.beginPath();
    ctx.moveTo(i * pxX, 0);
    ctx.lineTo(i * pxX, H);
    ctx.stroke();
  }
  for (let j = 1; j < divsY; j++) {
    ctx.beginPath();
    ctx.moveTo(0, j * pxY);
    ctx.lineTo(W, j * pxY);
    ctx.stroke();
  }

  const midX = W / 2;
  const midY = H / 2;
  ctx.strokeStyle = cro.powerOn ? 'rgba(110, 231, 183, 0.45)' : 'rgba(148, 163, 184, 0.22)';
  ctx.beginPath();
  ctx.moveTo(0, midY);
  ctx.lineTo(W, midY);
  ctx.moveTo(midX, 0);
  ctx.lineTo(midX, H);
  ctx.stroke();

  if (!cro.powerOn || simResult.times.length < 2) return;

  const ch1 = applyCoupling(simResult.ch1, cro.ch1Coupling);
  const ch2 = applyCoupling(simResult.ch2, cro.ch2Coupling);
  const times = simResult.times;
  const totalSpan = cro.timePerDiv * divsX;

  const trigSrc = cro.triggerSource === 'CH1' ? ch1 : ch2;
  let trigIdx = 0;
  for (let i = 1; i < times.length - 10; i++) {
    if (trigSrc[i - 1] < cro.triggerLevel && trigSrc[i] >= cro.triggerLevel) {
      if (times[times.length - 1] - times[i] >= totalSpan * 0.5) {
        trigIdx = i;
        break;
      }
    }
  }
  const t0 = times[trigIdx];

  const drawTrace = (samples: number[], vDiv: number, yPos: number, color: string, glow: string) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.8;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    let started = false;
    for (let i = trigIdx; i < times.length; i++) {
      const dt = times[i] - t0;
      if (dt > totalSpan) break;
      const x = (dt / totalSpan + cro.xPos / divsX) * W;
      const y = midY - (samples[i] / vDiv + yPos) * pxY;
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    ctx.restore();
  };

  if (cro.mode === 'XY') {
    // Dashed Vo = Vin reference line
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const refMax = Math.max(cro.ch1VoltsPerDiv * 5, cro.ch2VoltsPerDiv * 4);
    ctx.moveTo(midX + (-refMax / cro.ch1VoltsPerDiv + cro.xPos) * pxX, midY - (-refMax / cro.ch2VoltsPerDiv + cro.ch2YPos) * pxY);
    ctx.lineTo(midX + (refMax / cro.ch1VoltsPerDiv + cro.xPos) * pxX, midY - (refMax / cro.ch2VoltsPerDiv + cro.ch2YPos) * pxY);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 3.2;
    ctx.shadowColor = '#22c55e';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    for (let i = 0; i < ch1.length; i++) {
      const x = midX + (ch1[i] / cro.ch1VoltsPerDiv + cro.xPos) * pxX;
      const y = midY - (ch2[i] / cro.ch2VoltsPerDiv + cro.ch2YPos) * pxY;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = 'rgba(134, 239, 172, 0.9)';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('X-Y TRANSFER (Vo vs Vin)', 12, 22);
  } else {
    if (cro.mode === 'CH1' || cro.mode === 'DUAL') drawTrace(ch1, cro.ch1VoltsPerDiv, cro.ch1YPos, '#38bdf8', '#0ea5e9');
    if (cro.mode === 'CH2' || cro.mode === 'DUAL') drawTrace(ch2, cro.ch2VoltsPerDiv, cro.ch2YPos, '#4ade80', '#22c55e');
    if (cro.mode === 'ADD') {
      drawTrace(
        ch1.map((v, i) => v + (ch2[i] ?? 0)),
        cro.ch1VoltsPerDiv,
        cro.ch1YPos,
        '#facc15',
        '#eab308'
      );
    }
    const f = simResult.measuredFreqCh2Hz ?? simResult.measuredFreqCh1Hz;
    if (f) {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.92)';
      ctx.fillRect(W - 148, 8, 140, 22);
      ctx.fillStyle = '#09090b';
      ctx.font = 'bold 12px monospace';
      const fLabel = f >= 1e3 ? `${(f / 1e3).toFixed(2)} kHz` : `${f.toFixed(1)} Hz`;
      ctx.fillText(`GOS-630FC ${fLabel}`, W - 142, 23);
    }
  }
}

export function paintRpsFaceCanvas(
  canvas: HTMLCanvasElement,
  rps: RpsState,
  simResult: CircuitWaveformResult
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;

  ctx.fillStyle = '#cfd4d8';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  // Aplab green oval
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(66, 38, 40, 15, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#15803d';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Aplab', 66, 39);

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('REGULATED DC POWER SUPPLY  TD3202M (0–32V, 2A)', 345, 39);

  // Inner meter frame
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  ctx.strokeRect(145, 70, 270, 145);

  const activeRawV = rps.ch1DisplayMode === 'CH1' ? rps.ch1Voltage : rps.ch2Voltage;
  const activeInv = rps.ch1DisplayMode === 'CH1' ? Boolean(rps.ch1Inverted) : Boolean(rps.ch2Inverted);
  const dispV = !rps.powerOn
    ? '00.00'
    : `${activeInv && activeRawV > 0 ? '-' : ''}${activeRawV.toFixed(2).padStart(5, '0')}`;
  const dispA = !rps.powerOn
    ? '0.00'
    : Math.min(
        rps.ch2DisplayMode === 'CH1' ? rps.ch1CurrentLimit : rps.ch2CurrentLimit,
        rps.ch2DisplayMode === 'CH1' ? simResult.rpsCh1CurrentA : simResult.rpsCh2CurrentA
      ).toFixed(2);

  // 7-seg boxes
  ctx.fillStyle = '#1a2210';
  ctx.fillRect(162, 82, 106, 48);
  ctx.fillRect(292, 82, 106, 48);

  ctx.fillStyle = rps.powerOn ? '#d9f920' : '#364516';
  ctx.font = 'bold 28px monospace';
  ctx.fillText(dispV, 215, 108);
  ctx.fillText(dispA, 345, 108);

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('VOLTAGE (V)', 215, 142);
  ctx.fillText('CURRENT (A)', 345, 142);

  // Overload LEDs
  const drawLed = (x: number, y: number, on: boolean, label: string) => {
    ctx.fillStyle = on ? '#ef4444' : '#450a0a';
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(label, x, y + 18);
  };
  drawLed(215, 174, simResult.rpsCh1Overload, 'CH1 OVLD');
  drawLed(345, 174, simResult.rpsCh2Overload, 'CH2 OVLD');

  ctx.fillStyle = '#334155';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(`CH1: ${rps.ch1Inverted ? '-' : ''}${rps.ch1Voltage.toFixed(2)}V`, 72, 240);
  ctx.fillText(`CH2: ${rps.ch2Inverted ? '-' : ''}${rps.ch2Voltage.toFixed(2)}V`, 488, 240);
  ctx.fillText(rps.trackingSplitRail ? '± SPLIT ON' : 'INDEP', 280, 240);
}

export function paintDmmFaceCanvas(canvas: HTMLCanvasElement, dmm: DmmState, simResult: CircuitWaveformResult): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;

  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, W, H);

  // Yellow holster frame
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);

  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DT9205A DIGITAL MULTIMETER', 24, 34);

  // LCD
  ctx.fillStyle = '#9aa893';
  ctx.fillRect(24, 48, W - 48, 86);
  ctx.strokeStyle = '#3f3f46';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 48, W - 48, 86);

  if (dmm.mode !== 'OFF') {
    ctx.fillStyle = '#18181b';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(dmm.hold ? `HOLD • ${dmm.mode}` : dmm.mode.replace('_', ' '), 34, 68);
    ctx.textAlign = 'right';
    ctx.fillText(simResult.dmmUnit, W - 34, 68);
    ctx.font = 'bold 46px monospace';
    ctx.fillText(simResult.dmmReading || '0.00', W - 34, 118);
  }
}

export function paintSigGenFaceCanvas(canvas: HTMLCanvasElement, sig: SigGenState): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, W - 12, H - 12);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('PHYSITECH 3 MHz FUNCTION GEN', 22, 34);

  ctx.fillStyle = '#a3b82e';
  ctx.fillRect(22, 48, W - 44, 78);
  ctx.fillStyle = sig.powerOn ? '#0f172a' : '#365314';
  ctx.font = 'bold 24px monospace';
  const fTxt =
    sig.frequency >= 1e6
      ? `${(sig.frequency / 1e6).toFixed(3)} MHz`
      : sig.frequency >= 1e3
      ? `${(sig.frequency / 1e3).toFixed(3)} kHz`
      : `${sig.frequency} Hz`;
  ctx.fillText(`FREQ: ${fTxt}`, 34, 82);
  ctx.font = 'bold 18px monospace';
  const aTxt = sig.amplitudeVpp < 1 ? `${Math.round(sig.amplitudeVpp * 1000)}mV` : `${sig.amplitudeVpp.toFixed(2)}V`;
  ctx.fillText(`AMP: ${aTxt}  ${sig.waveform.toUpperCase()}`, 34, 110);
}

export function paintDrbFaceCanvas(canvas: HTMLCanvasElement, drb: DrbState): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;

  ctx.fillStyle = '#2b2019';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#785c47';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, W - 16, H - 16);

  const total = drb.dials[0] * 10000 + drb.dials[1] * 1000 + drb.dials[2] * 100 + drb.dials[3] * 10 + drb.dials[4];
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('DECADE RESISTANCE BOX (DRB)', 22, 34);

  ctx.fillStyle = '#09090b';
  ctx.fillRect(22, 46, W - 44, 42);
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(total >= 1000 ? `${(total / 1000).toFixed(2)} kΩ` : `${total} Ω`, 34, 76);

  const labels = ['×10k', '×1k', '×100', '×10', '×1'];
  drb.dials.forEach((d, idx) => {
    const cx = 56 + idx * 80;
    const cy = 148;
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d6d3d1';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(d), cx, cy + 7);
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#fde68a';
    ctx.fillText(labels[idx], cx, cy + 44);
  });
  ctx.textAlign = 'left';
}

export function paintAmmetersCanvas(canvas: HTMLCanvasElement, simResult: CircuitWaveformResult): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  const cards = [
    { label: '0-200mA DC1', sub: 'IDCnpn (+Red/-Blk)', val: `${Math.abs(simResult.ammeter1DcMa).toFixed(1)}mA`, color: '#ef4444' },
    { label: '0-200mA DC2', sub: 'IDCpnp (+Red/-Blk)', val: `${Math.abs(simResult.ammeter2DcMa).toFixed(1)}mA`, color: '#ef4444' },
    { label: '0-200mA AC', sub: 'IRMS', val: `${simResult.ammeterAcMa.toFixed(1)}mA`, color: '#22d3ee' },
  ];

  cards.forEach((c, i) => {
    const x = 14 + i * 164;
    ctx.fillStyle = '#020617';
    ctx.fillRect(x, 12, 150, H - 46);
    ctx.strokeStyle = c.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 12, 150, H - 46);
    ctx.fillStyle = c.color;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(c.label, x + 75, 34);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(c.sub, x + 75, 52);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(c.val, x + 75, 92);
  });
  ctx.fillStyle = '#a3e635';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`Vo(RMS DMM): ${simResult.drbVoltageRms.toFixed(2)}V   |   Po(ac): ${(simResult.ammeterAcMa * simResult.drbVoltageRms).toFixed(1)} mW`, W / 2, H - 14);
  ctx.textAlign = 'left';
}
