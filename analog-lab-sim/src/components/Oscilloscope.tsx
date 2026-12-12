import React, { useEffect, useMemo, useRef } from 'react';
import type { CircuitWaveformResult, CouplingMode, CroDisplayMode, CroState } from '../types/lab';

interface OscilloscopeProps {
  cro: CroState;
  setCro: React.Dispatch<React.SetStateAction<CroState>>;
  simResult: CircuitWaveformResult;
}

const VOLTS_STEPS = [0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10];
const TIME_STEPS = [2e-6, 5e-6, 1e-5, 2e-5, 5e-5, 0.0001, 0.0002, 0.0005, 0.001, 0.002, 0.005, 0.01, 0.02];

function formatTimeDiv(sec: number): string {
  if (sec < 0.001) return `${Math.round(sec * 1e6)} µs`;
  return `${Number((sec * 1000).toFixed(1))} ms`;
}

function formatFreq(hz: number | null): string {
  if (hz === null || !Number.isFinite(hz)) return '--- Hz';
  if (hz >= 1e6) return `${(hz / 1e6).toFixed(3)} MHz`;
  if (hz >= 1e3) return `${(hz / 1e3).toFixed(3)} kHz`;
  return `${hz.toFixed(1)} Hz`;
}

function applyCoupling(samples: number[], mode: CouplingMode): number[] {
  if (mode === 'GND') return samples.map(() => 0);
  if (mode === 'DC' || samples.length === 0) return samples;
  // AC coupling removes DC mean
  let sum = 0;
  for (const s of samples) sum += s;
  const mean = sum / samples.length;
  return samples.map((s) => s - mean);
}

function computeStats(samples: number[]) {
  if (samples.length === 0) return { min: 0, max: 0, vpp: 0, avg: 0, rms: 0 };
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  let sq = 0;
  for (const v of samples) {
    if (v < min) min = v;
    if (v > max) max = v;
    sum += v;
    sq += v * v;
  }
  return {
    min,
    max,
    vpp: max - min,
    avg: sum / samples.length,
    rms: Math.sqrt(sq / samples.length),
  };
}

export const Oscilloscope: React.FC<OscilloscopeProps> = ({ cro, setCro, simResult }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const ch1Processed = useMemo(
    () => applyCoupling(simResult.ch1, cro.ch1Coupling),
    [simResult.ch1, cro.ch1Coupling]
  );
  const ch2Processed = useMemo(
    () => applyCoupling(simResult.ch2, cro.ch2Coupling),
    [simResult.ch2, cro.ch2Coupling]
  );

  const ch1Stats = useMemo(() => computeStats(ch1Processed), [ch1Processed]);
  const ch2Stats = useMemo(() => computeStats(ch2Processed), [ch2Processed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const divsX = 10;
    const divsY = 8;
    const pxPerDivX = W / divsX;
    const pxPerDivY = H / divsY;

    // Dark CRT Phosphor Background
    ctx.fillStyle = cro.powerOn ? '#061912' : '#0b1012';
    ctx.fillRect(0, 0, W, H);

    // Subtle radial CRT vignette
    if (cro.powerOn) {
      const grad = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.65);
      grad.addColorStop(0, 'rgba(16, 185, 129, 0.08)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // Graticule grid
    ctx.strokeStyle = cro.powerOn ? 'rgba(110, 231, 183, 0.22)' : 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 1; i < divsX; i++) {
      const x = i * pxPerDivX;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let j = 1; j < divsY; j++) {
      const y = j * pxPerDivY;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Center crosshair sub-ticks
    ctx.strokeStyle = cro.powerOn ? 'rgba(110, 231, 183, 0.42)' : 'rgba(148, 163, 184, 0.2)';
    const midX = W / 2;
    const midY = H / 2;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(W, midY);
    ctx.moveTo(midX, 0);
    ctx.lineTo(midX, H);
    ctx.stroke();

    for (let i = 0; i <= divsX * 5; i++) {
      const x = (i / (divsX * 5)) * W;
      ctx.beginPath();
      ctx.moveTo(x, midY - 3);
      ctx.lineTo(x, midY + 3);
      ctx.stroke();
    }
    for (let j = 0; j <= divsY * 5; j++) {
      const y = (j / (divsY * 5)) * H;
      ctx.beginPath();
      ctx.moveTo(midX - 3, y);
      ctx.lineTo(midX + 3, y);
      ctx.stroke();
    }

    if (!cro.powerOn || simResult.times.length < 2) return;

    const times = simResult.times;
    const totalSpan = cro.timePerDiv * divsX;

    // Trigger search on rising edge
    const trigSrc = cro.triggerSource === 'CH1' ? ch1Processed : ch2Processed;
    let trigIdx = 0;
    const maxStartIdx = Math.max(0, times.length - 10);
    for (let i = 1; i < maxStartIdx; i++) {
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
      ctx.lineWidth = 2.2;
      ctx.shadowColor = glow;
      ctx.shadowBlur = 7 * cro.intensity;
      ctx.beginPath();
      let started = false;
      for (let i = trigIdx; i < times.length; i++) {
        const dt = times[i] - t0;
        if (dt > totalSpan) break;
        const x = (dt / totalSpan + cro.xPos / divsX) * W;
        const y = midY - (samples[i] / vDiv + yPos) * pxPerDivY;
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
      // Reference diagonal Vo = Vin (dashed)
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      const refMax = Math.max(cro.ch1VoltsPerDiv * 5, cro.ch2VoltsPerDiv * 4);
      ctx.moveTo(
        midX + (-refMax / cro.ch1VoltsPerDiv + cro.xPos) * pxPerDivX,
        midY - (-refMax / cro.ch2VoltsPerDiv + cro.ch2YPos) * pxPerDivY
      );
      ctx.lineTo(
        midX + (refMax / cro.ch1VoltsPerDiv + cro.xPos) * pxPerDivX,
        midY - (refMax / cro.ch2VoltsPerDiv + cro.ch2YPos) * pxPerDivY
      );
      ctx.stroke();
      ctx.restore();

      // X-Y Transfer Characteristics (CH1 = X axis, CH2 = Y axis)
      ctx.save();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2.8;
      ctx.shadowColor = '#22c55e';
      ctx.shadowBlur = 9 * cro.intensity;
      ctx.beginPath();
      for (let i = 0; i < ch1Processed.length; i++) {
        const x = midX + (ch1Processed[i] / cro.ch1VoltsPerDiv + cro.xPos) * pxPerDivX;
        const y = midY - (ch2Processed[i] / cro.ch2VoltsPerDiv + cro.ch2YPos) * pxPerDivY;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // Axis labels & scale ticks
      ctx.fillStyle = 'rgba(134, 239, 172, 0.92)';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(`X-Y TRANSFER (X=Vin ${cro.ch1VoltsPerDiv}V/div, Y=Vo ${cro.ch2VoltsPerDiv}V/div)`, 8, 16);
      ctx.fillStyle = 'rgba(187, 247, 208, 0.8)';
      ctx.font = '10px monospace';
      ctx.fillText('Vin →', W - 40, midY - 6);
      ctx.fillText('Vo ↑', midX + 6, 30);
      for (let d = -4; d <= 4; d += 2) {
        if (d === 0) continue;
        const vx = d * cro.ch1VoltsPerDiv;
        ctx.fillText(`${vx > 0 ? '+' : ''}${vx}V`, midX + d * pxPerDivX - 12, midY + 13);
      }
      for (let d = -2; d <= 2; d += 2) {
        if (d === 0) continue;
        const vy = d * cro.ch2VoltsPerDiv;
        ctx.fillText(`${vy > 0 ? '+' : ''}${vy}V`, midX + 6, midY - d * pxPerDivY + 3);
      }
      return;
    }

    if (cro.mode === 'CH1' || cro.mode === 'DUAL') {
      drawTrace(ch1Processed, cro.ch1VoltsPerDiv, cro.ch1YPos, '#38bdf8', '#0ea5e9');
    }
    if (cro.mode === 'CH2' || cro.mode === 'DUAL') {
      drawTrace(ch2Processed, cro.ch2VoltsPerDiv, cro.ch2YPos, '#4ade80', '#22c55e');
    }
    if (cro.mode === 'ADD') {
      const sumTrace = ch1Processed.map((v, i) => v + (ch2Processed[i] ?? 0));
      drawTrace(sumTrace, cro.ch1VoltsPerDiv, cro.ch1YPos, '#facc15', '#eab308');
    }
  }, [cro, simResult, ch1Processed, ch2Processed]);

  return (
    <div className="bg-[#d6ceb8] border-2 border-[#9e947d] rounded-xl p-3 shadow-lg text-slate-900">
      {/* Header matching GW INSTEK GOS-630FC */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#b3aa93] pb-1.5 mb-2.5">
        <div className="flex items-center gap-2">
          <span className="font-black tracking-tight text-sm text-slate-800">GW INSTEK GOS-630FC</span>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
            30MHz Dual-Trace CRT Oscilloscope
          </span>
        </div>
        {cro.powerOn && (
          <div className="bg-[#f59e0b] border-2 border-[#92400e] rounded px-2 py-0.5 font-mono text-[11px] font-black text-slate-950 shadow-inner flex items-center gap-2">
            <span>TB: {formatTimeDiv(cro.timePerDiv)}</span>
            <span>|</span>
            <span>CH1: {cro.ch1VoltsPerDiv >= 1 ? `${cro.ch1VoltsPerDiv}V` : `${cro.ch1VoltsPerDiv * 1000}mV`}</span>
            <span>CH2: {cro.ch2VoltsPerDiv >= 1 ? `${cro.ch2VoltsPerDiv}V` : `${cro.ch2VoltsPerDiv * 1000}mV`}</span>
            <span>|</span>
            <span>f: {formatFreq(simResult.measuredFreqCh2Hz ?? simResult.measuredFreqCh1Hz)}</span>
          </div>
        )}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCro((c) => ({ ...c, showMeasurements: !c.showMeasurements }))}
            className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
              cro.showMeasurements
                ? 'bg-emerald-700 text-white border-emerald-900'
                : 'bg-[#e7e1cf] text-slate-700 border-[#a89f88]'
            }`}
          >
            {cro.showMeasurements ? 'Hide Readout' : 'Show Readout'}
          </button>
          <button
            onClick={() => setCro((c) => ({ ...c, powerOn: !c.powerOn }))}
            className={`px-2.5 py-0.5 rounded text-[11px] font-bold border flex items-center gap-1.5 ${
              cro.powerOn
                ? 'bg-red-700 text-white border-red-900'
                : 'bg-slate-600 text-slate-200 border-slate-800'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${cro.powerOn ? 'bg-lime-400 shadow-[0_0_6px_#84cc16]' : 'bg-slate-400'}`} />
            POWER {cro.powerOn ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left: CRT Screen */}
        <div className="lg:col-span-6 flex flex-col gap-1.5">
          <div className="bg-[#2c2a26] p-2 rounded-xl border-4 border-[#8e856f] shadow-inner">
            <canvas
              ref={canvasRef}
              width={440}
              height={320}
              className="w-full h-auto rounded-lg block"
            />
          </div>
          {cro.showMeasurements && cro.powerOn && (
            <div className="grid grid-cols-2 gap-1.5 bg-slate-900 text-xs font-mono p-2 rounded-lg border border-slate-700">
              <div className="text-sky-400">
                <div className="font-bold">CH1 (Blue) • {cro.ch1Coupling} • {formatFreq(simResult.measuredFreqCh1Hz)}</div>
                <div>
                  Vpp: {ch1Stats.vpp < 0.5 ? `${(ch1Stats.vpp * 1000).toFixed(1)}mV` : `${ch1Stats.vpp.toFixed(2)}V`} | DC:{' '}
                  {ch1Stats.avg.toFixed(2)}V
                </div>
                <div>Max: {ch1Stats.max.toFixed(3)}V | Min: {ch1Stats.min.toFixed(3)}V</div>
              </div>
              <div className="text-emerald-400">
                <div className="font-bold">CH2 (Green) • {cro.ch2Coupling} • {formatFreq(simResult.measuredFreqCh2Hz)}</div>
                <div>
                  Vpp: {ch2Stats.vpp < 0.5 ? `${(ch2Stats.vpp * 1000).toFixed(1)}mV` : `${ch2Stats.vpp.toFixed(2)}V`} | DC:{' '}
                  {ch2Stats.avg.toFixed(2)}V
                </div>
                <div>
                  {ch1Stats.vpp > 0.001 && ch2Stats.vpp > 0.001
                    ? `Av = ${(ch2Stats.vpp / ch1Stats.vpp).toFixed(2)} (${(20 * Math.log10(ch2Stats.vpp / ch1Stats.vpp)).toFixed(1)} dB)`
                    : `Max: ${ch2Stats.max.toFixed(2)}V | Min: ${ch2Stats.min.toFixed(2)}V`}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Authentic Knobs & Switches */}
        <div className="lg:col-span-6 grid grid-cols-3 gap-2 text-[11px]">
          {/* CH1 Panel */}
          <div className="bg-[#e8e2d2] border border-[#b4ab96] rounded-lg p-2 flex flex-col gap-2">
            <div className="font-bold text-center text-sky-900 border-b border-[#c5bca7] pb-1">
              CH1 (X)
            </div>
            <div>
              <div className="text-[10px] font-semibold text-slate-600 mb-0.5">VOLTS/DIV</div>
              <select
                value={cro.ch1VoltsPerDiv}
                onChange={(e) => setCro((c) => ({ ...c, ch1VoltsPerDiv: Number(e.target.value) }))}
                className="w-full bg-white border border-slate-400 rounded px-1 py-0.5 font-mono font-bold text-red-700"
              >
                {VOLTS_STEPS.map((v) => (
                  <option key={v} value={v}>
                    {v >= 1 ? `${v} V` : `${v * 1000} mV`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-slate-600 mb-0.5">COUPLING</div>
              <div className="grid grid-cols-3 gap-0.5">
                {(['AC', 'GND', 'DC'] as CouplingMode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => setCro((c) => ({ ...c, ch1Coupling: m }))}
                    className={`py-0.5 rounded font-bold border ${
                      cro.ch1Coupling === m
                        ? 'bg-slate-800 text-amber-300 border-slate-900'
                        : 'bg-[#d8d0be] text-slate-700 border-[#a59c87]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[10px] font-semibold text-slate-600">
                <span>Y-POS</span>
                <span className="font-mono">{cro.ch1YPos.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={-3}
                max={3}
                step={0.2}
                value={cro.ch1YPos}
                onChange={(e) => setCro((c) => ({ ...c, ch1YPos: Number(e.target.value) }))}
                className="w-full accent-sky-700"
              />
            </div>
          </div>

          {/* MODE & TRIGGER */}
          <div className="bg-[#e8e2d2] border border-[#b4ab96] rounded-lg p-2 flex flex-col gap-2">
            <div className="font-bold text-center text-slate-800 border-b border-[#c5bca7] pb-1">
              MODE / TRIG
            </div>
            <div>
              <div className="text-[10px] font-semibold text-slate-600 mb-0.5">VERT MODE</div>
              <div className="grid grid-cols-2 gap-1">
                {(['CH1', 'CH2', 'DUAL', 'ADD', 'XY'] as CroDisplayMode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => setCro((c) => ({ ...c, mode: m }))}
                    className={`py-0.5 rounded font-bold border ${
                      cro.mode === m
                        ? 'bg-emerald-800 text-white border-emerald-950'
                        : 'bg-[#d8d0be] text-slate-700 border-[#a59c87]'
                    } ${m === 'XY' ? 'col-span-2' : ''}`}
                  >
                    {m === 'XY' ? 'X-Y (Transfer)' : m}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[10px] font-semibold text-slate-600">
                <span>TRIG LVL</span>
                <span className="font-mono">{cro.triggerLevel.toFixed(1)}V</span>
              </div>
              <input
                type="range"
                min={-5}
                max={5}
                step={0.2}
                value={cro.triggerLevel}
                onChange={(e) => setCro((c) => ({ ...c, triggerLevel: Number(e.target.value) }))}
                className="w-full accent-slate-800"
              />
            </div>
          </div>

          {/* CH2 & TIMEBASE */}
          <div className="bg-[#e8e2d2] border border-[#b4ab96] rounded-lg p-2 flex flex-col gap-2">
            <div className="font-bold text-center text-emerald-900 border-b border-[#c5bca7] pb-1">
              CH2 (Y) & TIME
            </div>
            <div>
              <div className="text-[10px] font-semibold text-slate-600 mb-0.5">VOLTS/DIV</div>
              <select
                value={cro.ch2VoltsPerDiv}
                onChange={(e) => setCro((c) => ({ ...c, ch2VoltsPerDiv: Number(e.target.value) }))}
                className="w-full bg-white border border-slate-400 rounded px-1 py-0.5 font-mono font-bold text-red-700"
              >
                {VOLTS_STEPS.map((v) => (
                  <option key={v} value={v}>
                    {v >= 1 ? `${v} V` : `${v * 1000} mV`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-slate-600 mb-0.5">COUPLING</div>
              <div className="grid grid-cols-3 gap-0.5">
                {(['AC', 'GND', 'DC'] as CouplingMode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => setCro((c) => ({ ...c, ch2Coupling: m }))}
                    className={`py-0.5 rounded font-bold border ${
                      cro.ch2Coupling === m
                        ? 'bg-slate-800 text-amber-300 border-slate-900'
                        : 'bg-[#d8d0be] text-slate-700 border-[#a59c87]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-slate-600 mb-0.5">TIME/DIV</div>
              <select
                value={cro.timePerDiv}
                onChange={(e) => setCro((c) => ({ ...c, timePerDiv: Number(e.target.value) }))}
                className="w-full bg-white border border-slate-400 rounded px-1 py-0.5 font-mono font-bold text-slate-900"
              >
                {TIME_STEPS.map((t) => (
                  <option key={t} value={t}>
                    {formatTimeDiv(t)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="flex justify-between text-[10px] font-semibold text-slate-600">
                <span>Y-POS</span>
                <span className="font-mono">{cro.ch2YPos.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={-3}
                max={3}
                step={0.2}
                value={cro.ch2YPos}
                onChange={(e) => setCro((c) => ({ ...c, ch2YPos: Number(e.target.value) }))}
                className="w-full accent-emerald-700"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
