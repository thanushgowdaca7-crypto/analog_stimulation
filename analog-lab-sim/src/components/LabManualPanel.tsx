import React, { useState } from 'react';
import { BookOpen, Calculator, ClipboardList, HelpCircle, PlayCircle, PlusCircle, Trash2 } from 'lucide-react';
import type {
  CircuitWaveformResult,
  DrbState,
  ExperimentId,
  ObservationRow,
  PresetCircuit,
  RpsState,
} from '../types/lab';
import { EXPERIMENTS_META } from '../data/presets';

interface LabManualPanelProps {
  experiment: ExperimentId;
  presets: PresetCircuit[];
  activePresetId: string | null;
  onLoadPreset: (preset: PresetCircuit) => void;
  simResult: CircuitWaveformResult;
  rps: RpsState;
  drb: DrbState;
}

export const LabManualPanel: React.FC<LabManualPanelProps> = ({
  experiment,
  presets,
  activePresetId,
  onLoadPreset,
  simResult,
  rps,
  drb,
}) => {
  const [tab, setTab] = useState<'circuits' | 'design' | 'observations' | 'viva'>('circuits');
  const [obsRows, setObsRows] = useState<ObservationRow[]>([]);

  // Design Calculator states
  const [clipTargetPos, setClipTargetPos] = useState(2.3);
  const [clipTargetNeg, setClipTargetNeg] = useState(-3.6);
  const [rpsVo, setRpsVo] = useState(5.0);
  const [rpsRload, setRpsRload] = useState(100);
  const [rpsVrms, setRpsVrms] = useState(12);
  const [rpsBeta, setRpsBeta] = useState(150);
  const [rpsIzMa, setRpsIzMa] = useState(10);
  const [classBPoMw, setClassBPoMw] = useState(500);
  const [classBRL, setClassBRL] = useState(10);

  const meta = EXPERIMENTS_META[experiment];
  const expPresets = presets.filter((p) => p.experiment === experiment);

  const drbOhms =
    drb.dials[0] * 10000 + drb.dials[1] * 1000 + drb.dials[2] * 100 + drb.dials[3] * 10 + drb.dials[4];

  // Exp 6 calculations
  const calcVz = rpsVo + 0.7;
  const calcVrPeak = Math.SQRT2 * rpsVrms;
  const calcILoadMa = (rpsVo / Math.max(1, rpsRload)) * 1000;
  const calcIBMa = calcILoadMa / Math.max(1, rpsBeta);
  const calcIMa = calcIBMa + rpsIzMa;
  const calcIFMa = calcIMa + calcILoadMa;
  const calcR = ((calcVrPeak - calcVz) / (calcIMa / 1000));
  const calcVripple = 0.1 * calcVrPeak;
  const calcCfUf = ((calcIFMa / 1000) / (2 * 50 * calcVripple)) * 1e6;

  // Exp 8 calculations
  const calcVoPeak = Math.sqrt(2 * (classBPoMw / 1000) * classBRL);
  const calcViPeak = calcVoPeak + 0.7;
  const liveIdcNpn = Math.abs(simResult.ammeter1DcMa) / 1000;
  const liveIdcPnp = Math.abs(simResult.ammeter2DcMa) / 1000;
  const livePiDc = liveIdcNpn * rps.ch1Voltage + liveIdcPnp * rps.ch2Voltage;
  const liveIRms = simResult.ammeterAcMa / 1000;
  const liveVRms = simResult.drbVoltageRms;
  const livePoAc = liveIRms * liveVRms;
  const liveEff = livePiDc > 1e-6 ? (livePoAc / livePiDc) * 100 : 0;

  const captureObservation = () => {
    if (experiment === 'power_supply') {
      setObsRows((prev) => [
        ...prev,
        {
          id: `${Date.now()}`,
          label: `${drbOhms} Ω`,
          values: {
            rLoad: `${drbOhms} Ω`,
            vo: simResult.drbVoltageDc.toFixed(3),
            iLoad: Math.abs(simResult.ammeter1DcMa).toFixed(1),
          },
        },
      ]);
    } else if (experiment === 'class_b_push_pull') {
      setObsRows((prev) => [
        ...prev,
        {
          id: `${Date.now()}`,
          label: `${drbOhms} Ω`,
          values: {
            rl: `${drbOhms} Ω`,
            pi: (livePiDc * 1000).toFixed(1),
            po: (livePoAc * 1000).toFixed(1),
            eff: liveEff.toFixed(1),
          },
        },
      ]);
    } else {
      let ch1Min = 0, ch1Max = 0, ch2Min = 0, ch2Max = 0;
      if (simResult.ch1.length > 0) {
        ch1Min = Math.min(...simResult.ch1);
        ch1Max = Math.max(...simResult.ch1);
        ch2Min = Math.min(...simResult.ch2);
        ch2Max = Math.max(...simResult.ch2);
      }
      setObsRows((prev) => [
        ...prev,
        {
          id: `${Date.now()}`,
          label: `Run ${prev.length + 1}`,
          values: {
            vin: `${ch1Min.toFixed(2)} to +${ch1Max.toFixed(2)} V`,
            vo: `${ch2Min.toFixed(2)} to +${ch2Max.toFixed(2)} V`,
            vref: `${rps.ch1Voltage.toFixed(1)} V / ${rps.ch2Voltage.toFixed(1)} V`,
          },
        },
      ]);
    }
  };

  // Compute Load Regulation if >=2 RPS rows exist
  const rpsLoadReg = (() => {
    if (experiment !== 'power_supply' || obsRows.length < 2) return null;
    const sorted = [...obsRows].sort((a, b) => parseFloat(a.values.iLoad) - parseFloat(b.values.iLoad));
    const voNoLoad = parseFloat(sorted[0].values.vo);
    const voRated = parseFloat(sorted[sorted.length - 1].values.vo);
    if (!voRated) return null;
    return ((voNoLoad - voRated) / voRated) * 100;
  })();

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-xl p-3 text-slate-200 flex flex-col gap-3">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div>
          <div className="text-xs font-bold text-amber-400">{meta.number} • BECAC302</div>
          <h2 className="text-sm font-bold text-white">{meta.title}</h2>
        </div>
        <div className="flex flex-wrap gap-1 text-xs">
          {[
            { id: 'circuits', label: 'Presets & Schematic', icon: BookOpen },
            { id: 'design', label: 'Design Calc', icon: Calculator },
            { id: 'observations', label: 'Observations', icon: ClipboardList },
            { id: 'viva', label: 'Exam & Viva', icon: HelpCircle },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as typeof tab)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium border ${
                  tab === t.id
                    ? 'bg-amber-500 text-slate-950 border-amber-300 font-bold'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'circuits' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-7 flex flex-col gap-1.5">
            <div className="text-xs text-slate-400">
              Click any lab-manual circuit below to auto-wire it on the breadboard, or clear the board and wire it yourself!
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[260px] overflow-y-auto pr-1">
              {expPresets.map((p) => (
                <button
                  key={p.id}
                  onClick={() => onLoadPreset(p)}
                  className={`p-2.5 rounded-lg border text-left transition flex flex-col justify-between gap-1 ${
                    activePresetId === p.id
                      ? 'bg-emerald-950/70 border-emerald-500 ring-1 ring-emerald-400'
                      : 'bg-slate-800/80 border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <span className="text-xs font-bold text-white">{p.title}</span>
                    <PlayCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                  </div>
                  <div className="text-[11px] text-amber-300 font-mono">{p.figureRef}</div>
                  <div className="text-[11px] text-slate-400 line-clamp-2">{p.subtitle}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Live Transfer Characteristics (Vo vs Vin) + Aim Summary Card */}
          <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-400">Live Transfer Characteristics (Vo vs Vin)</span>
              <span className="text-[10px] font-mono text-slate-400">X = CH1 (Vin) • Y = CH2 (Vo)</span>
            </div>
            {(() => {
              const xVals = simResult.ch1;
              const yVals = simResult.ch2;
              const maxAbs = Math.max(
                4,
                ...xVals.map((v) => Math.abs(v)),
                ...yVals.map((v) => Math.abs(v))
              );
              const range = Math.ceil(maxAbs);
              const W = 280;
              const H = 160;
              const mx = W / 2;
              const my = H / 2;
              const sx = (W - 28) / (2 * range);
              const sy = (H - 24) / (2 * range);
              const step = Math.max(1, Math.floor(xVals.length / 220));
              let pts = '';
              for (let i = 0; i < xVals.length; i += step) {
                const px = mx + xVals[i] * sx;
                const py = my - yVals[i] * sy;
                pts += `${px.toFixed(1)},${py.toFixed(1)} `;
              }
              return (
                <svg viewBox={`0 0 ${W} ${H}`} className="w-full bg-white rounded border border-slate-700">
                  {/* Grid */}
                  {[-range, -range / 2, range / 2, range].map((v, idx) => (
                    <g key={idx}>
                      <line x1={mx + v * sx} y1={8} x2={mx + v * sx} y2={H - 8} stroke="#e2e8f0" strokeDasharray="3 3" />
                      <line x1={10} y1={my - v * sy} x2={W - 10} y2={my - v * sy} stroke="#e2e8f0" strokeDasharray="3 3" />
                    </g>
                  ))}
                  {/* Axes */}
                  <line x1={10} y1={my} x2={W - 10} y2={my} stroke="#334155" strokeWidth={1.2} />
                  <line x1={mx} y1={8} x2={mx} y2={H - 8} stroke="#334155" strokeWidth={1.2} />
                  {/* Vo = Vin reference */}
                  <line
                    x1={mx - range * sx}
                    y1={my + range * sy}
                    x2={mx + range * sx}
                    y2={my - range * sy}
                    stroke="#cbd5e1"
                    strokeDasharray="4 3"
                  />
                  {/* Transfer Curve */}
                  {pts && <polyline fill="none" stroke="#dc2626" strokeWidth={2.2} points={pts} />}
                  <text x={W - 26} y={my - 4} fontSize={9} fill="#0f172a" fontWeight="bold">Vin</text>
                  <text x={mx + 5} y={16} fontSize={9} fill="#0f172a" fontWeight="bold">Vo</text>
                  <text x={mx + (range / 2) * sx - 8} y={my + 11} fontSize={8} fill="#475569">+{range / 2}V</text>
                  <text x={mx - (range / 2) * sx - 10} y={my + 11} fontSize={8} fill="#475569">-{range / 2}V</text>
                  <text x={mx + 4} y={my - (range / 2) * sy + 3} fontSize={8} fill="#475569">+{range / 2}V</text>
                  <text x={mx + 4} y={my + (range / 2) * sy + 3} fontSize={8} fill="#475569">-{range / 2}V</text>
                </svg>
              );
            })()}
            <p className="text-[11px] text-slate-300 leading-relaxed">{meta.aim}</p>
            <ul className="text-[11px] text-slate-400 list-disc pl-4 space-y-0.5 max-h-[84px] overflow-y-auto">
              {meta.components.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === 'design' && (
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs">
          {experiment === 'clippers_clampers' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="font-bold text-amber-300">Shunt Clipper Threshold Calculator (1N4007 VK = 0.7V)</div>
                <div className="flex items-center gap-2">
                  <label className="w-44 text-slate-300">Positive Clip Level (V):</label>
                  <input
                    type="number"
                    step={0.1}
                    value={clipTargetPos}
                    onChange={(e) => setClipTargetPos(Number(e.target.value))}
                    className="w-24 bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono"
                  />
                </div>
                <div className="p-2 rounded bg-slate-900 font-mono text-emerald-300">
                  Required Vref1 = {clipTargetPos.toFixed(2)} − 0.7 = {(clipTargetPos - 0.7).toFixed(2)} V
                </div>
                <div className="flex items-center gap-2">
                  <label className="w-44 text-slate-300">Negative Clip Level (V):</label>
                  <input
                    type="number"
                    step={0.1}
                    value={clipTargetNeg}
                    onChange={(e) => setClipTargetNeg(Number(e.target.value))}
                    className="w-24 bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono"
                  />
                </div>
                <div className="p-2 rounded bg-slate-900 font-mono text-purple-300">
                  Required Vref2 = {clipTargetNeg.toFixed(2)} + 0.7 = {(clipTargetNeg + 0.7).toFixed(2)} V
                </div>
              </div>
              <div className="space-y-2 text-[11px] text-slate-300">
                <div className="font-bold text-sky-300">Clamper Design Equations (p. 13–16)</div>
                <p>• Positive Clamper without ref: valley at −0.7V, peak at 2·Vp − 0.7V.</p>
                <p>• Positive Clamper with Vref: Vomin = Vref − 0.7V → Vref = Vomin + 0.7V.</p>
                <p>• Negative Clamper with Vref: Vomax = −Vref + 0.7V (set RPS CH1− to Cathode).</p>
                <p className="text-amber-300">Tip: Set CRO Coupling to DC and try X-Y mode for Clipper transfer curves!</p>
              </div>
            </div>
          )}

          {experiment === 'power_supply' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-400">Desired Vo (V)</label>
                  <input
                    type="number"
                    step={0.5}
                    value={rpsVo}
                    onChange={(e) => setRpsVo(Number(e.target.value) || 5)}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-slate-400">Rated RLoad (Ω)</label>
                  <input
                    type="number"
                    step={10}
                    value={rpsRload}
                    onChange={(e) => setRpsRload(Number(e.target.value) || 100)}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-slate-400">Xfmr Vrms (V)</label>
                  <input
                    type="number"
                    value={rpsVrms}
                    onChange={(e) => setRpsVrms(Number(e.target.value) || 12)}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-slate-400">BJT β / Iz (mA)</label>
                  <div className="flex gap-1 mt-0.5">
                    <input
                      type="number"
                      value={rpsBeta}
                      onChange={(e) => setRpsBeta(Number(e.target.value) || 150)}
                      className="w-1/2 bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono"
                    />
                    <input
                      type="number"
                      value={rpsIzMa}
                      onChange={(e) => setRpsIzMa(Number(e.target.value) || 10)}
                      className="w-1/2 bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono"
                    />
                  </div>
                </div>
              </div>
              <div className="bg-slate-900 rounded-lg p-2.5 font-mono text-[11px] space-y-1 text-emerald-300">
                <div>1. Required Zener Vz = Vo + 0.7V = <span className="text-white">{calcVz.toFixed(2)} V</span></div>
                <div>2. Vr(peak) = √2 · Vrms = <span className="text-white">{calcVrPeak.toFixed(2)} V</span></div>
                <div>3. ILoad = {calcILoadMa.toFixed(1)} mA | IB = {calcIBMa.toFixed(2)} mA | IF = {calcIFMa.toFixed(1)} mA</div>
                <div>4. Current-Limit R = (Vr(peak) − Vz)/I = <span className="text-amber-300">{calcR.toFixed(0)} Ω</span></div>
                <div>5. Vripple (10%) = {calcVripple.toFixed(2)} V → Cf = <span className="text-sky-300">{calcCfUf.toFixed(0)} µF</span></div>
              </div>
            </div>
          )}

          {experiment === 'class_b_push_pull' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="font-bold text-amber-300">Class B Design Calculator (p. 56–57)</div>
                <div className="flex items-center gap-2">
                  <label className="w-40 text-slate-300">Target Po(ac) (mW):</label>
                  <input
                    type="number"
                    step={50}
                    value={classBPoMw}
                    onChange={(e) => setClassBPoMw(Number(e.target.value) || 500)}
                    className="w-24 bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label className="w-40 text-slate-300">Load RL (Ω):</label>
                  <input
                    type="number"
                    step={1}
                    value={classBRL}
                    onChange={(e) => setClassBRL(Number(e.target.value) || 10)}
                    className="w-24 bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono"
                  />
                </div>
                <div className="p-2 bg-slate-900 rounded font-mono text-[11px] text-emerald-300 space-y-0.5">
                  <div>Vo(peak) = √(2·Po·RL) = {calcVoPeak.toFixed(2)} V</div>
                  <div>Vi(peak) = Vo(peak) + 0.7 = {calcViPeak.toFixed(2)} V ({(calcViPeak * 2).toFixed(2)} Vp-p)</div>
                  <div>Supply: VCC = +{(calcViPeak + 0.2).toFixed(1)}V, VEE = −{(calcViPeak + 0.2).toFixed(1)}V</div>
                </div>
              </div>
              <div className="bg-slate-900 rounded-lg p-2.5 font-mono text-[11px] space-y-1">
                <div className="font-bold text-cyan-300">LIVE SIMULATED METER COMPUTATION</div>
                <div>IDCnpn = {(liveIdcNpn * 1000).toFixed(1)} mA | IDCpnp = {(liveIdcPnp * 1000).toFixed(1)} mA</div>
                <div>Pi(dc) = |IDCnpn·VCC| + |IDCpnp·VEE| = <span className="text-amber-300">{(livePiDc * 1000).toFixed(1)} mW</span></div>
                <div>IRMS = {(liveIRms * 1000).toFixed(1)} mA | VRMS = {liveVRms.toFixed(2)} V</div>
                <div>Po(ac) = IRMS · VRMS = <span className="text-emerald-300">{(livePoAc * 1000).toFixed(1)} mW</span></div>
                <div className="text-sm font-bold text-lime-400 pt-1">
                  Efficiency %η = {liveEff.toFixed(1)}% <span className="text-[10px] text-slate-400">(Theoretical max: 78.5%)</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'observations' && (
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="font-bold text-emerald-300">Observation Table</div>
            <div className="flex items-center gap-2">
              <button
                onClick={captureObservation}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
              >
                <PlusCircle className="w-3.5 h-3.5" /> Record Current Reading
              </button>
              <button
                onClick={() => setObsRows([])}
                className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </button>
            </div>
          </div>

          {obsRows.length === 0 ? (
            <div className="text-slate-400 py-4 text-center">
              Adjust DRB / Signal Generator / RPS, then click <span className="text-emerald-400 font-semibold">Record Current Reading</span> to log points.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono border-collapse">
                <thead>
                  <tr className="border-b border-slate-700 text-slate-400">
                    <th className="py-1 px-2">#</th>
                    {Object.keys(obsRows[0].values).map((k) => (
                      <th key={k} className="py-1 px-2 uppercase">{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {obsRows.map((row, idx) => (
                    <tr key={row.id} className="border-b border-slate-800/80">
                      <td className="py-1 px-2 text-slate-500">{idx + 1}</td>
                      {Object.values(row.values).map((v, i) => (
                        <td key={i} className="py-1 px-2 text-slate-100">{v}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {rpsLoadReg !== null && (
            <div className="mt-1 p-2 rounded bg-emerald-950/60 border border-emerald-700/60 font-mono text-emerald-300">
              Calculated % Load Regulation = {rpsLoadReg.toFixed(2)}%
            </div>
          )}
        </div>
      )}

      {tab === 'viva' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
            <div className="font-bold text-amber-300 mb-1.5">Sample Exam Questions (from Lab Manual)</div>
            <ol className="list-decimal pl-4 space-y-1.5 text-slate-300 text-[11px]">
              {meta.examQuestions.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ol>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
            <div className="font-bold text-sky-300 mb-1.5">Sample Viva Questions</div>
            <ol className="list-decimal pl-4 space-y-1.5 text-slate-300 text-[11px]">
              {meta.vivaQuestions.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
};
