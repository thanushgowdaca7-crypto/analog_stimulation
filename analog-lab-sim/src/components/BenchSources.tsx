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

  const freqMax =
    sigGen.frequency <= 30
      ? 30
      : sigGen.frequency <= 300
      ? 300
      : sigGen.frequency <= 3000
      ? 3000
      : sigGen.frequency <= 30000
      ? 30000
      : sigGen.frequency <= 300000
      ? 300000
      : 3000000;
  const freqMin = Math.max(10, Math.round(freqMax / 30));
  const freqStep = Math.max(1, Math.round(freqMax / 300));
  const isMvAmp = sigGen.amplitudeVpp < 1;

  return (
    <div className="flex flex-col gap-3">
      {/* PHYSITECH 3 MHz FUNCTION GENERATOR */}
      <div className="bg-slate-800 border border-slate-600 rounded-xl p-3 text-slate-100 shadow-md">
        <div className="flex items-center justify-between border-b border-slate-700 pb-1.5 mb-2">
          <div>
            <div className="text-xs font-bold text-amber-300">PHYSITECH 3 MHz FUNCTION GENERATOR</div>
            <div className="text-[10px] text-slate-400">PHY 304FGT • Terminals: SIG + / SIG GND</div>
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

        {/* Yellow-green backlit LCD matching Physitech PHY 304FGT */}
        <div className="bg-[#a3b82e] border-2 border-slate-900 rounded px-2.5 py-1.5 mb-2 font-mono text-slate-950 shadow-inner">
          <div className="flex items-center justify-between text-xs font-black">
            <span>
              FREQ:{' '}
              {sigGen.frequency >= 1e6
                ? `${(sigGen.frequency / 1e6).toFixed(3)} MHz`
                : sigGen.frequency >= 1e3
                ? `${(sigGen.frequency / 1e3).toFixed(3)} kHz`
                : `${sigGen.frequency} Hz`}
            </span>
            <span className="uppercase">{sigGen.waveform}</span>
          </div>
          <div className="flex items-center justify-between text-xs font-black mt-0.5">
            <span>
              AMP: {isMvAmp ? `${Math.round(sigGen.amplitudeVpp * 1000)} mVp-p` : `${sigGen.amplitudeVpp.toFixed(2)} Vp-p`}
            </span>
            <span className="text-[10px]">
              Vp = {sigGen.amplitudeVpp < 2 ? `${(sigGen.amplitudeVpp * 500).toFixed(0)} mV` : `${(sigGen.amplitudeVpp / 2).toFixed(2)} V`}
            </span>
          </div>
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

        {/* Range Switch Buttons matching 30 / 300 / 3K / 30K / 300K / 3M */}
        <div className="mb-2">
          <div className="text-[10px] text-slate-400 mb-1">RANGE SWITCH:</div>
          <div className="grid grid-cols-6 gap-1 text-[10px] font-mono">
            {[
              { max: 30, def: 20, label: '30' },
              { max: 300, def: 150, label: '300' },
              { max: 3000, def: 1000, label: '3K' },
              { max: 30000, def: 5000, label: '30K' },
              { max: 300000, def: 100000, label: '300K' },
              { max: 3000000, def: 1000000, label: '3M' },
            ].map((r) => (
              <button
                key={r.label}
                onClick={() => setSigGen((s) => ({ ...s, frequency: r.def }))}
                className={`py-0.5 rounded font-bold border ${
                  freqMax === r.max
                    ? 'bg-emerald-600 text-white border-emerald-400'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5 text-[11px]">
          <div>
            <div className="flex items-center justify-between text-slate-300 gap-2">
              <span>Frequency (Hz)</span>
              <input
                type="number"
                min={10}
                max={3000000}
                step={freqStep}
                value={sigGen.frequency}
                onChange={(e) =>
                  setSigGen((s) => ({
                    ...s,
                    frequency: Math.max(10, Math.min(3000000, Number(e.target.value) || 1000)),
                  }))
                }
                className="w-24 bg-slate-900 border border-slate-600 rounded px-1.5 py-0.5 font-mono text-right text-emerald-300"
              />
            </div>
            <input
              type="range"
              min={freqMin}
              max={freqMax}
              step={freqStep}
              value={Math.min(freqMax, Math.max(freqMin, sigGen.frequency))}
              onChange={(e) => setSigGen((s) => ({ ...s, frequency: Number(e.target.value) }))}
              className="w-full accent-emerald-400"
            />
          </div>
          <div>
            <div className="flex items-center justify-between text-slate-300 gap-2">
              <span>Amplitude (Vp-p)</span>
              <input
                type="number"
                min={0.005}
                max={20}
                step={sigGen.amplitudeVpp < 0.5 ? 0.005 : 0.1}
                value={Number(sigGen.amplitudeVpp.toFixed(3))}
                onChange={(e) =>
                  setSigGen((s) => ({
                    ...s,
                    amplitudeVpp: Math.max(0.002, Math.min(20, Number(e.target.value) || 0.1)),
                  }))
                }
                className="w-24 bg-slate-900 border border-slate-600 rounded px-1.5 py-0.5 font-mono text-right text-sky-300"
              />
            </div>
            <div className="flex flex-wrap gap-1 my-1">
              {[
                { v: 0.01, l: '10mV' },
                { v: 0.05, l: '50mV' },
                { v: 0.114, l: '114mV' },
                { v: 0.5, l: '0.5V' },
                { v: 2, l: '2V' },
                { v: 7.72, l: '7.72V' },
                { v: 8, l: '8V' },
              ].map((a) => (
                <button
                  key={a.l}
                  onClick={() => setSigGen((s) => ({ ...s, amplitudeVpp: a.v }))}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                    Math.abs(sigGen.amplitudeVpp - a.v) < 0.002
                      ? 'bg-sky-500 text-slate-950 font-bold'
                      : 'bg-slate-900 text-slate-300 border border-slate-700'
                  }`}
                >
                  {a.l}
                </button>
              ))}
            </div>
            <input
              type="range"
              min={sigGen.amplitudeVpp <= 0.5 ? 0.005 : 0.1}
              max={sigGen.amplitudeVpp <= 0.5 ? 0.5 : 20}
              step={sigGen.amplitudeVpp <= 0.5 ? 0.005 : 0.1}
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
    </div>
  );
};
