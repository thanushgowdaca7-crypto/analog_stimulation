import React from 'react';
import type { CircuitWaveformResult, DrbState, SigGenState, TransformerState } from '../types/lab';

interface BenchSourcesProps {
  sigGen: SigGenState;
  setSigGen: React.Dispatch<React.SetStateAction<SigGenState>>;
  transformer: TransformerState;
  setTransformer: React.Dispatch<React.SetStateAction<TransformerState>>;
  drb: DrbState;
  setDrb: React.Dispatch<React.SetStateAction<DrbState>>;
  simResult: CircuitWaveformResult;
}

const DIAL_LABELS = ['×10kΩ', '×1kΩ', '×100Ω', '×10Ω', '×1Ω'];

export const BenchSources: React.FC<BenchSourcesProps> = ({
  sigGen,
  setSigGen,
  transformer,
  setTransformer,
  drb,
  setDrb,
  simResult,
}) => {
  const drbTotal =
    drb.dials[0] * 10000 + drb.dials[1] * 1000 + drb.dials[2] * 100 + drb.dials[3] * 10 + drb.dials[4];

  const cycleDial = (idx: number, delta: number) => {
    setDrb((prev) => {
      const next = [...prev.dials] as [number, number, number, number, number];
      next[idx] = (next[idx] + delta + 10) % 10;
      return { dials: next };
    });
  };

  const setDrbOhms = (ohms: number) => {
    const clamped = Math.max(0, Math.min(99999, Math.round(ohms)));
    const d4 = Math.floor(clamped / 10000) % 10;
    const d3 = Math.floor(clamped / 1000) % 10;
    const d2 = Math.floor(clamped / 100) % 10;
    const d1 = Math.floor(clamped / 10) % 10;
    const d0 = clamped % 10;
    setDrb({ dials: [d4, d3, d2, d1, d0] });
  };

  return (
    <div className="flex flex-col gap-3">
      {/* SIGNAL GENERATOR */}
      <div className="bg-slate-800 border border-slate-600 rounded-xl p-3 text-slate-100 shadow-md">
        <div className="flex items-center justify-between border-b border-slate-700 pb-1.5 mb-2">
          <div>
            <div className="text-xs font-bold text-amber-300">SIGNAL GENERATOR (1 MHz)</div>
            <div className="text-[10px] text-slate-400">Terminals: SIG + / SIG GND</div>
          </div>
          <button
            onClick={() => setSigGen((s) => ({ ...s, powerOn: !s.powerOn }))}
            className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
              sigGen.powerOn
                ? 'bg-emerald-600 border-emerald-400 text-white'
                : 'bg-slate-700 border-slate-600 text-slate-300'
            }`}
          >
            {sigGen.powerOn ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="bg-[#0a1e16] border border-slate-700 rounded px-2.5 py-1.5 mb-2 font-mono flex items-center justify-between">
          <span className="text-emerald-400 font-bold text-sm">{sigGen.frequency} Hz</span>
          <span className="text-sky-300 font-bold text-sm">{sigGen.amplitudeVpp.toFixed(2)} Vp-p</span>
          <span className="text-amber-300 text-xs uppercase">{sigGen.waveform}</span>
        </div>

        <div className="grid grid-cols-3 gap-1 mb-2 text-[11px]">
          {(['sine', 'square', 'triangle'] as const).map((w) => (
            <button
              key={w}
              onClick={() => setSigGen((s) => ({ ...s, waveform: w }))}
              className={`py-0.5 rounded font-semibold capitalize border ${
                sigGen.waveform === w
                  ? 'bg-amber-500 text-slate-950 border-amber-300'
                  : 'bg-slate-900 text-slate-300 border-slate-700'
              }`}
            >
              {w}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-1.5 text-[11px]">
          <div>
            <div className="flex justify-between text-slate-300">
              <span>Frequency (Hz)</span>
              <span className="font-mono">{sigGen.frequency} Hz</span>
            </div>
            <input
              type="range"
              min={100}
              max={10000}
              step={100}
              value={sigGen.frequency}
              onChange={(e) => setSigGen((s) => ({ ...s, frequency: Number(e.target.value) }))}
              className="w-full accent-emerald-400"
            />
          </div>
          <div>
            <div className="flex justify-between text-slate-300">
              <span>Amplitude (Vp-p)</span>
              <span className="font-mono">{sigGen.amplitudeVpp.toFixed(2)} Vp-p (Vp={(sigGen.amplitudeVpp / 2).toFixed(2)}V)</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={20}
              step={0.1}
              value={sigGen.amplitudeVpp}
              onChange={(e) => setSigGen((s) => ({ ...s, amplitudeVpp: Number(e.target.value) }))}
              className="w-full accent-sky-400"
            />
          </div>
        </div>
      </div>

      {/* STEP-DOWN TRANSFORMER & DECADE RESISTANCE BOX */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Step-Down Transformer */}
        <div className="bg-slate-800 border border-slate-600 rounded-xl p-3 text-slate-100 shadow-md flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-slate-700 pb-1.5 mb-2">
            <div>
              <div className="text-xs font-bold text-orange-300">230V / 50Hz TRANSFORMER</div>
              <div className="text-[10px] text-slate-400">Sec: XFMR A / XFMR B</div>
            </div>
            <button
              onClick={() => setTransformer((t) => ({ ...t, powerOn: !t.powerOn }))}
              className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                transformer.powerOn
                  ? 'bg-orange-600 border-orange-400 text-white'
                  : 'bg-slate-700 border-slate-600 text-slate-300'
              }`}
            >
              {transformer.powerOn ? 'MAINS ON' : 'OFF'}
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1 my-1">
            {[9, 12, 15, 18].map((v) => (
              <button
                key={v}
                onClick={() => setTransformer((t) => ({ ...t, secondaryVrms: v }))}
                className={`py-1 rounded text-xs font-mono font-bold border ${
                  transformer.secondaryVrms === v
                    ? 'bg-orange-500 text-slate-950 border-orange-300'
                    : 'bg-slate-900 text-slate-300 border-slate-700'
                }`}
              >
                {v}V
              </button>
            ))}
          </div>
          <div className="text-[11px] font-mono text-slate-300 mt-1">
            Vrms = {transformer.powerOn ? `${transformer.secondaryVrms} V` : '0 V'} • Vr(peak) ≈{' '}
            {transformer.powerOn ? `${(transformer.secondaryVrms * Math.SQRT2).toFixed(2)} V` : '0 V'}
          </div>
        </div>

        {/* Decade Resistance Box (DRB) */}
        <div className="bg-[#3b2f26] border-2 border-[#785c47] rounded-xl p-3 text-amber-50 shadow-md">
          <div className="flex items-center justify-between border-b border-[#634c3a] pb-1 mb-2">
            <div>
              <div className="text-xs font-bold text-amber-300">DECADE RESISTANCE BOX (DRB)</div>
              <div className="text-[10px] text-amber-200/70">Terminals: DRB A / DRB B</div>
            </div>
            <div className="font-mono text-sm font-black bg-black/50 px-2 py-0.5 rounded text-emerald-300">
              {drbTotal >= 1000 ? `${(drbTotal / 1000).toFixed(2)} kΩ` : `${drbTotal} Ω`}
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1.5 text-center">
            {drb.dials.map((val, idx) => (
              <div key={idx} className="bg-black/35 rounded-lg p-1 border border-[#785c47]">
                <button
                  onClick={() => cycleDial(idx, 1)}
                  className="w-full text-[10px] bg-[#5c4636] hover:bg-[#755945] rounded py-0.5"
                >
                  ▲
                </button>
                <div className="font-mono text-base font-black text-white my-0.5">{val}</div>
                <button
                  onClick={() => cycleDial(idx, -1)}
                  className="w-full text-[10px] bg-[#5c4636] hover:bg-[#755945] rounded py-0.5"
                >
                  ▼
                </button>
                <div className="text-[9px] text-amber-200 mt-0.5">{DIAL_LABELS[idx]}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-1 mt-2">
            {[10, 12, 15, 50, 100, 500, 1000, 10000].map((v) => (
              <button
                key={v}
                onClick={() => setDrbOhms(v)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                  drbTotal === v ? 'bg-amber-400 text-slate-950 font-bold' : 'bg-black/40 text-amber-100'
                }`}
              >
                {v >= 1000 ? `${v / 1000}k` : `${v}Ω`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* PANEL AMMETERS (Exp 6 & Exp 8) */}
      <div className="bg-slate-900 border border-slate-700 rounded-xl p-2.5 grid grid-cols-3 gap-2 text-center">
        <div className="bg-slate-950 border border-orange-800/60 rounded-lg p-2">
          <div className="text-[10px] font-bold text-orange-400">DC mA1 (IDCnpn / ILoad)</div>
          <div className="font-mono text-lg font-black text-orange-300">
            {Math.abs(simResult.ammeter1DcMa).toFixed(1)} <span className="text-xs">mA</span>
          </div>
        </div>
        <div className="bg-slate-950 border border-purple-800/60 rounded-lg p-2">
          <div className="text-[10px] font-bold text-purple-400">DC mA2 (IDCpnp)</div>
          <div className="font-mono text-lg font-black text-purple-300">
            {Math.abs(simResult.ammeter2DcMa).toFixed(1)} <span className="text-xs">mA</span>
          </div>
        </div>
        <div className="bg-slate-950 border border-cyan-800/60 rounded-lg p-2">
          <div className="text-[10px] font-bold text-cyan-400">AC mA (IRMS Load)</div>
          <div className="font-mono text-lg font-black text-cyan-300">
            {simResult.ammeterAcMa.toFixed(1)} <span className="text-xs">mA</span>
          </div>
        </div>
      </div>
    </div>
  );
};
