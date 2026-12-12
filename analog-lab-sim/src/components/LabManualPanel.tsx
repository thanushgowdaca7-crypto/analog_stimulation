import React, { useState } from 'react';
import { BookOpen, Calculator, ClipboardList, HelpCircle, Image as ImageIcon, PlayCircle, PlusCircle, Trash2 } from 'lucide-react';
import type {
  CircuitWaveformResult,
  DrbState,
  ExperimentId,
  ObservationRow,
  PresetCircuit,
  RpsState,
  SigGenState,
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
  sigGen: SigGenState;
}

function fmtHz(hz: number | null | undefined): string {
  if (hz === null || hz === undefined || !Number.isFinite(hz)) return '—';
  if (hz >= 1e6) return `${(hz / 1e6).toFixed(2)} MHz`;
  if (hz >= 1e3) return `${(hz / 1e3).toFixed(2)} kHz`;
  return `${hz.toFixed(1)} Hz`;
}

function fmtOhms(ohms: number | null | undefined): string {
  if (ohms === null || ohms === undefined || !Number.isFinite(ohms)) return '—';
  if (ohms >= 1e6) return `${(ohms / 1e6).toFixed(2)} MΩ`;
  if (ohms >= 1e3) return `${(ohms / 1e3).toFixed(2)} kΩ`;
  return `${ohms.toFixed(1)} Ω`;
}

export const LabManualPanel: React.FC<LabManualPanelProps> = ({
  experiment,
  presets,
  activePresetId,
  onLoadPreset,
  simResult,
  rps,
  drb,
  sigGen,
}) => {
  const [tab, setTab] = useState<'circuits' | 'design' | 'observations' | 'viva'>('circuits');
  const [obsByExp, setObsByExp] = useState<Partial<Record<ExperimentId, ObservationRow[]>>>({});
  const [showRefGallery, setShowRefGallery] = useState(false);

  // Exp 1 Design Calculator states
  const [clipTargetPos, setClipTargetPos] = useState(2.3);
  const [clipTargetNeg, setClipTargetNeg] = useState(-3.6);

  // Exp 6 Design Calculator states
  const [rpsVo, setRpsVo] = useState(5.0);
  const [rpsRload, setRpsRload] = useState(100);
  const [rpsVrms, setRpsVrms] = useState(12);
  const [rpsBeta, setRpsBeta] = useState(150);
  const [rpsIzMa, setRpsIzMa] = useState(10);

  // Exp 8 Design Calculator states
  const [classBPoMw, setClassBPoMw] = useState(500);
  const [classBRL, setClassBRL] = useState(10);

  // Exp 3 (CE & Negative Feedback Amplifier) Calculator states
  const [ceBeta, setCeBeta] = useState(280);
  const [ceVcc, setCeVcc] = useState(15);
  const [ceIcMa, setCeIcMa] = useState(2);
  const [ceAvf, setCeAvf] = useState(35);
  const [ceFls, setCeFls] = useState(150);

  // Exp 4 (RC Phase Shift Oscillator) Calculator states
  const [rcBeta, setRcBeta] = useState(240);
  const [rcVcc, setRcVcc] = useState(12);
  const [rcIcMa, setRcIcMa] = useState(2);
  const [rcFls, setRcFls] = useState(100);
  const [rcFreqHz, setRcFreqHz] = useState(1000);
  const [rcCapNf, setRcCapNf] = useState(10); // 0.01 uF

  // Exp 7 (Hartley Oscillator) Calculator states
  const [hartFreqKhz, setHartFreqKhz] = useState(100);
  const [hartL1Uh, setHartL1Uh] = useState(220);
  const [hartL2Uh, setHartL2Uh] = useState(22);
  const [hartBeta, setHartBeta] = useState(250);
  const [hartAvReq, setHartAvReq] = useState(15);
  const [hartVcc, setHartVcc] = useState(12);
  const [hartIcMa, setHartIcMa] = useState(2);
  const [hartFls, setHartFls] = useState(150);

  const meta = EXPERIMENTS_META[experiment];
  const expPresets = presets.filter((p) => p.experiment === experiment);
  const obsRows = obsByExp[experiment] ?? [];

  const setExpObsRows = (updater: (prev: ObservationRow[]) => ObservationRow[]) => {
    setObsByExp((prev) => ({
      ...prev,
      [experiment]: updater(prev[experiment] ?? []),
    }));
  };

  const drbOhms =
    drb.dials[0] * 10000 + drb.dials[1] * 1000 + drb.dials[2] * 100 + drb.dials[3] * 10 + drb.dials[4];

  // Exp 6 calculations
  const calcVz = rpsVo + 0.7;
  const calcVrPeak = Math.SQRT2 * rpsVrms;
  const calcILoadMa = (rpsVo / Math.max(1, rpsRload)) * 1000;
  const calcIBMa = calcILoadMa / Math.max(1, rpsBeta);
  const calcIMa = calcIBMa + rpsIzMa;
  const calcIFMa = calcIMa + calcILoadMa;
  const calcR = (calcVrPeak - calcVz) / (calcIMa / 1000);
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

  // Exp 3 (CE & Negative Feedback) exact calculations matching manual Steps 1..16
  const ceVc = ceVcc / 2;
  const ceVe = ceVcc / 10;
  const ceVb = ceVe + 0.7;
  const ceVce = ceVc - ceVe;
  const cePdMw = ceVce * ceIcMa;
  const ceIbUa = (ceIcMa * 1000) / Math.max(1, ceBeta);
  const ceIeMa = ceIcMa + ceIbUa / 1000;
  const ceRc = (ceVcc - ceVc) / (ceIcMa / 1000);
  const ceRe = ceVe / (ceIeMa / 1000);
  const ceR2Max = (ceBeta * ceRe) / 10;
  const ceR2 = ceR2Max >= 18000 ? 18000 : ceR2Max >= 12000 ? 12000 : Number((ceR2Max * 0.8).toFixed(0));
  const ceR1 = ((ceVcc - ceVb) * ceR2) / Math.max(0.1, ceVb);
  const ceSmallRe = 26 / ceIeMa;
  const ceAvMax = ceRc / ceSmallRe;
  const ceBetaF = Math.max(0, 1 / Math.max(1, ceAvf) - 1 / ceAvMax);
  const ceRe1 = ceBetaF * ceRc;
  const ceRe2 = Math.max(1, ceRe - ceRe1);
  const ceR1ParR2 = (ceR1 * ceR2) / (ceR1 + ceR2);
  const ceZi = (ceR1ParR2 * ((1 + ceBeta) * ceSmallRe)) / (ceR1ParR2 + (1 + ceBeta) * ceSmallRe);
  const ceLoopGain = ceAvMax * ceBetaF;
  const ceZif = ceZi * (1 + ceLoopGain);
  const ceZof = ceRc / (1 + ceLoopGain);
  const ceCeUf = (1 / (2 * Math.PI * ceFls * (ceRe2 / 10))) * 1e6;
  const ceCiNf = (1 / (2 * Math.PI * ceFls * ceZif)) * 1e9;
  const ceCoUf = (1 / (2 * Math.PI * ceFls * ceZof)) * 1e6;

  // Exp 4 (RC Phase Shift Oscillator) exact calculations matching manual Steps 1..14
  const rcVc = rcVcc / 2;
  const rcVe = rcVcc / 10;
  const rcVb = rcVe + 0.7;
  const rcIbUa = (rcIcMa * 1000) / Math.max(1, rcBeta);
  const rcIeMa = rcIcMa + rcIbUa / 1000;
  const rcRc = (rcVcc - rcVc) / (rcIcMa / 1000);
  const rcRe = rcVe / (rcIeMa / 1000);
  const rcSmallRe = 26 / rcIeMa;
  const rcAvMag = rcRc / rcSmallRe;
  const rcR2Max = (rcBeta * rcRe) / 10;
  const rcR2 = rcR2Max >= 12000 ? 12000 : Number((rcR2Max * 0.85).toFixed(0));
  const rcR1 = ((rcVcc - rcVb) * rcR2) / Math.max(0.1, rcVb);
  const rcXce = rcRe / 10;
  const rcCeUf = (1 / (2 * Math.PI * rcFls * rcXce)) * 1e6;
  const rcC = rcCapNf * 1e-9;
  const rcA = 24 * Math.PI * Math.PI * rcFreqHz * rcFreqHz * rcC * rcC;
  const rcB = 16 * Math.PI * Math.PI * rcFreqHz * rcFreqHz * rcC * rcC * rcRc;
  const rcROhms = rcA > 0 ? (-rcB + Math.sqrt(rcB * rcB + 4 * rcA)) / (2 * rcA) : 0;
  const rcK = rcROhms > 0 ? rcRc / rcROhms : 0;
  const rcRfOhms = rcROhms - rcBeta * rcSmallRe;

  // Exp 7 (Hartley Oscillator) exact calculations matching manual Steps a.1..5 & b.1..12
  const hartLeqUh = hartL1Uh + hartL2Uh;
  const hartFHz = hartFreqKhz * 1000;
  const hartCapNf =
    hartFHz > 0 && hartLeqUh > 0
      ? (1 / (4 * Math.PI * Math.PI * hartFHz * hartFHz * (hartLeqUh * 1e-6))) * 1e9
      : 0;
  const hartBetaF = hartL1Uh > 0 ? hartL2Uh / hartL1Uh : 0;
  const hartAvMin = hartBetaF > 0 ? 1 / hartBetaF : 0;
  const hartVc = hartVcc / 2;
  const hartVe = hartVcc / 10;
  const hartVb = hartVe + 0.7;
  const hartIbUa = (hartIcMa * 1000) / Math.max(1, hartBeta);
  const hartIeMa = hartIcMa + hartIbUa / 1000;
  const hartSmallRe = 26 / hartIeMa;
  const hartRc = (hartVcc - hartVc) / (hartIcMa / 1000);
  const hartRe = hartVe / (hartIeMa / 1000);
  const hartRe1 = hartRc / Math.max(1, hartAvReq) - hartSmallRe;
  const hartRe2 = Math.max(1, hartRe - hartRe1);
  const hartR2Max = (hartBeta * (hartRe1 + hartRe2)) / 10;
  const hartR2 = hartR2Max >= 12000 ? 12000 : Number((hartR2Max * 0.8).toFixed(0));
  const hartR1 = ((hartVcc - hartVb) * hartR2) / Math.max(0.1, hartVb);
  const hartR1ParR2 = (hartR1 * hartR2) / (hartR1 + hartR2);
  const hartBetaRe = hartBeta * (hartSmallRe + hartRe1);
  const hartZi = (hartR1ParR2 * hartBetaRe) / (hartR1ParR2 + hartBetaRe);
  const hartZo = hartRc;
  const hartCeUf = (1 / (2 * Math.PI * hartFls * (hartRe2 / 10))) * 1e6;
  const hartCiUf = (1 / (2 * Math.PI * hartFls * hartZi)) * 1e6;
  const hartCoUf = (1 / (2 * Math.PI * hartFls * hartZo)) * 1e6;

  // Live CRO Vpp helpers for Observation capture
  const ch1Vpp = simResult.ch1.length > 0 ? Math.max(...simResult.ch1) - Math.min(...simResult.ch1) : 0;
  const ch2Vpp = simResult.ch2.length > 0 ? Math.max(...simResult.ch2) - Math.min(...simResult.ch2) : 0;
  const liveOscFreq = simResult.measuredFreqCh2Hz ?? simResult.measuredFreqCh1Hz;

  const captureObservation = () => {
    if (experiment === 'power_supply') {
      setExpObsRows((prev) => [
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
      setExpObsRows((prev) => [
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
    } else if (experiment === 'ce_amplifier') {
      const gain = ch1Vpp > 1e-5 ? ch2Vpp / ch1Vpp : 0;
      const gainDb = gain > 1e-5 ? 20 * Math.log10(gain) : -60;
      setExpObsRows((prev) => [
        ...prev,
        {
          id: `${Date.now()}`,
          label: `${sigGen.frequency} Hz`,
          values: {
            freq: fmtHz(sigGen.frequency),
            vinPp: ch1Vpp < 1 ? `${(ch1Vpp * 1000).toFixed(1)} mV` : `${ch1Vpp.toFixed(2)} V`,
            voPp: `${ch2Vpp.toFixed(2)} V`,
            gain: gain.toFixed(2),
            gainDb: `${gainDb.toFixed(2)} dB`,
          },
        },
      ]);
    } else if (experiment === 'rc_phase_shift' || experiment === 'hartley_oscillator') {
      const desired = experiment === 'rc_phase_shift' ? rcFreqHz : hartFreqKhz * 1000;
      const meas = liveOscFreq ?? 0;
      const errPct = desired > 0 && meas > 0 ? (Math.abs(desired - meas) / desired) * 100 : 0;
      setExpObsRows((prev) => [
        ...prev,
        {
          id: `${Date.now()}`,
          label: `Run ${prev.length + 1}`,
          values: {
            desiredF: fmtHz(desired),
            measuredF: meas > 0 ? fmtHz(meas) : 'No Osc',
            voPp: `${ch2Vpp.toFixed(2)} V`,
            errorPct: meas > 0 ? `${errPct.toFixed(2)}%` : '—',
          },
        },
      ]);
    } else {
      let ch1Min = 0,
        ch1Max = 0,
        ch2Min = 0,
        ch2Max = 0;
      if (simResult.ch1.length > 0) {
        ch1Min = Math.min(...simResult.ch1);
        ch1Max = Math.max(...simResult.ch1);
        ch2Min = Math.min(...simResult.ch2);
        ch2Max = Math.max(...simResult.ch2);
      }
      setExpObsRows((prev) => [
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

  const rpsLoadReg = (() => {
    if (experiment !== 'power_supply' || obsRows.length < 2) return null;
    const sorted = [...obsRows].sort((a, b) => parseFloat(a.values.iLoad) - parseFloat(b.values.iLoad));
    const voNoLoad = parseFloat(sorted[0].values.vo);
    const voRated = parseFloat(sorted[sorted.length - 1].values.vo);
    if (!voRated) return null;
    return ((voNoLoad - voRated) / voRated) * 100;
  })();

  const renderRightPlotOrSchematic = () => {
    // Experiment 3: Live Small-Signal Frequency Response Bode Plot!
    if (experiment === 'ce_amplifier') {
      const ac = simResult.acResponse;
      const W = 320;
      const H = 170;
      const padL = 34;
      const padR = 12;
      const padT = 14;
      const padB = 24;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;

      let polyPts = '';
      let minDb = 0;
      let maxDb = 60;
      if (ac && ac.freqs.length > 1) {
        maxDb = Math.max(40, Math.ceil((ac.midbandGainDb + 6) / 10) * 10);
        minDb = Math.max(-20, maxDb - 60);
        polyPts = ac.freqs
          .map((f, i) => {
            const x = padL + ((Math.log10(f) - 1) / 7) * plotW;
            const db = Math.max(minDb, Math.min(maxDb, ac.gainDb[i]));
            const y = padT + ((maxDb - db) / (maxDb - minDb)) * plotH;
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(' ');
      }

      const xForF = (f: number) => padL + ((Math.log10(f) - 1) / 7) * plotW;

      return (
        <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-emerald-400">Live Frequency Response (Bode Plot)</span>
            <button
              onClick={() => setShowRefGallery((s) => !s)}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[10px] font-semibold border border-slate-700"
            >
              <ImageIcon className="w-3 h-3" /> {showRefGallery ? 'Hide Bench Photos' : 'Circuit & Lab Photos'}
            </button>
          </div>

          <svg viewBox={`0 0 ${W} ${H}`} className="w-full bg-white rounded border border-slate-700">
            {[10, 100, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8].map((f, idx) => {
              const x = xForF(f);
              const lbl =
                f >= 1e6 ? `${f / 1e6}M` : f >= 1e3 ? `${f / 1e3}k` : `${f}`;
              return (
                <g key={idx}>
                  <line x1={x} y1={padT} x2={x} y2={H - padB} stroke="#e2e8f0" strokeWidth={0.8} />
                  <text x={x} y={H - 8} textAnchor="middle" fontSize={7.5} fill="#475569">
                    {lbl}
                  </text>
                </g>
              );
            })}
            {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
              const y = padT + frac * plotH;
              const val = maxDb - frac * (maxDb - minDb);
              return (
                <g key={idx}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#e2e8f0" strokeDasharray="2 2" />
                  <text x={padL - 4} y={y + 3} textAnchor="end" fontSize={7.5} fill="#475569">
                    {val.toFixed(0)}dB
                  </text>
                </g>
              );
            })}
            {ac?.fL && (
              <line x1={xForF(ac.fL)} y1={padT} x2={xForF(ac.fL)} y2={H - padB} stroke="#2563eb" strokeDasharray="3 2" />
            )}
            {ac?.fH && (
              <line x1={xForF(ac.fH)} y1={padT} x2={xForF(ac.fH)} y2={H - padB} stroke="#2563eb" strokeDasharray="3 2" />
            )}
            {polyPts && <polyline fill="none" stroke="#dc2626" strokeWidth={2} points={polyPts} />}
            {!polyPts && (
              <text x={W / 2} y={H / 2} textAnchor="middle" fontSize={10} fill="#64748b">
                Wire SIG+, CRO CH2 &amp; RPS to plot Bode response
              </text>
            )}
          </svg>

          {ac && (
            <div className="grid grid-cols-3 gap-1.5 bg-slate-900 rounded p-2 font-mono text-[10px]">
              <div>
                <div className="text-slate-400">Midband |Av|</div>
                <div className="text-emerald-300 font-bold">
                  {ac.midbandGain.toFixed(1)} ({ac.midbandGainDb.toFixed(1)} dB)
                </div>
              </div>
              <div>
                <div className="text-slate-400">fL / fH</div>
                <div className="text-sky-300 font-bold">
                  {fmtHz(ac.fL)} / {fmtHz(ac.fH)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">GBW / Zin</div>
                <div className="text-amber-300 font-bold">
                  {fmtHz(ac.gbw)} / {fmtOhms(ac.zinOhms)}
                </div>
              </div>
            </div>
          )}

          {showRefGallery && (
            <div className="grid grid-cols-2 gap-1.5 bg-slate-900 p-2 rounded border border-slate-700">
              <a href="/circuits/ce_amp_circuit.png" target="_blank" rel="noreferrer" className="block">
                <img src="/circuits/ce_amp_circuit.png" alt="CE Amp Circuit" className="rounded border border-slate-700 w-full h-24 object-cover" />
                <div className="text-[9px] text-center text-slate-400 mt-0.5">Fig 1 Schematic</div>
              </a>
              <a href="/circuits/lab_bench_photo.jpg" target="_blank" rel="noreferrer" className="block">
                <img src="/circuits/lab_bench_photo.jpg" alt="Lab Bench" className="rounded border border-slate-700 w-full h-24 object-cover" />
                <div className="text-[9px] text-center text-slate-400 mt-0.5">Lab Bench Setup</div>
              </a>
            </div>
          )}

          <p className="text-[11px] text-slate-300 leading-relaxed">{meta.aim}</p>
        </div>
      );
    }

    // Experiment 4 & 7: Oscillator Schematic & Live Frequency Verification Card
    if (experiment === 'rc_phase_shift' || experiment === 'hartley_oscillator') {
      const targetHz =
        activePresetId === 'rc_osc_1_2khz'
          ? 1200
          : activePresetId === 'rc_osc_1_5khz'
          ? 1500
          : activePresetId === 'hartley_200khz'
          ? 200000
          : experiment === 'rc_phase_shift'
          ? 1000
          : 100000;
      const errPct = liveOscFreq ? (Math.abs(targetHz - liveOscFreq) / targetHz) * 100 : null;

      return (
        <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-emerald-400">
              {experiment === 'rc_phase_shift' ? 'BJT RC Phase Shift Schematic' : 'Hartley LC Oscillator Schematic'}
            </span>
            <span className="text-[10px] font-mono text-amber-300">
              {liveOscFreq ? `Live: ${fmtHz(liveOscFreq)}` : 'No Sustained Osc'}
            </span>
          </div>

          {/* Crisp Schematic SVG matching Lab Manual Fig 1 */}
          <svg viewBox="0 0 320 155" className="w-full bg-white rounded border border-slate-700">
            <line x1={30} y1={14} x2={250} y2={14} stroke="#dc2626" strokeWidth={1.6} />
            <text x={24} y={17} fontSize={8} fill="#dc2626" fontWeight="bold">+VCC</text>
            {/* R1, R2 */}
            <line x1={65} y1={14} x2={65} y2={70} stroke="#334155" strokeWidth={1.2} />
            <rect x={59} y={28} width={12} height={24} fill="#fef3c7" stroke="#b45309" />
            <text x={45} y={44} fontSize={8} fill="#0f172a">R1</text>
            <line x1={65} y1={70} x2={65} y2={132} stroke="#334155" strokeWidth={1.2} />
            <rect x={59} y={88} width={12} height={24} fill="#fef3c7" stroke="#b45309" />
            <text x={45} y={104} fontSize={8} fill="#0f172a">R2</text>
            {/* Q1 */}
            <line x1={65} y1={70} x2={108} y2={70} stroke="#334155" strokeWidth={1.3} />
            <circle cx={116} cy={70} r={11} fill="none" stroke="#0284c7" strokeWidth={1.5} />
            <line x1={112} y1={63} x2={112} y2={77} stroke="#0284c7" strokeWidth={2} />
            <line x1={112} y1={66} x2={124} y2={58} stroke="#0284c7" strokeWidth={1.5} />
            <line x1={112} y1={74} x2={124} y2={82} stroke="#0284c7" strokeWidth={1.5} />
            {/* Rc & RE */}
            <line x1={124} y1={14} x2={124} y2={58} stroke="#334155" strokeWidth={1.2} />
            <rect x={118} y={24} width={12} height={22} fill="#fef3c7" stroke="#b45309" />
            <text x={134} y={38} fontSize={8} fill="#0f172a">Rc</text>
            <line x1={124} y1={82} x2={124} y2={132} stroke="#334155" strokeWidth={1.2} />
            <rect x={118} y={94} width={12} height={22} fill="#fef3c7" stroke="#b45309" />
            <text x={134} y={108} fontSize={8} fill="#0f172a">RE</text>
            <line x1={124} y1={88} x2={152} y2={88} stroke="#334155" strokeWidth={1} />
            <line x1={152} y1={88} x2={152} y2={132} stroke="#334155" strokeWidth={1} />
            <line x1={145} y1={105} x2={159} y2={105} stroke="#2563eb" strokeWidth={2} />
            <line x1={145} y1={110} x2={159} y2={110} stroke="#2563eb" strokeWidth={2} />
            <text x={161} y={110} fontSize={7.5} fill="#1d4ed8">CE</text>
            {/* Co & Output */}
            <line x1={124} y1={52} x2={182} y2={52} stroke="#334155" strokeWidth={1.2} />
            <line x1={182} y1={45} x2={182} y2={59} stroke="#2563eb" strokeWidth={2} />
            <line x1={187} y1={45} x2={187} y2={59} stroke="#2563eb" strokeWidth={2} />
            <text x={180} y={41} fontSize={7.5} fill="#1d4ed8">Co</text>
            <line x1={187} y1={52} x2={298} y2={52} stroke="#16a34a" strokeWidth={1.3} />
            <circle cx={300} cy={52} r={3} fill="#16a34a" />
            <text x={294} y={45} fontSize={8} fill="#15803d" fontWeight="bold">Vo</text>

            {/* Feedback network */}
            {experiment === 'rc_phase_shift' ? (
              <g>
                {/* 3-stage C-R network */}
                <line x1={168} y1={52} x2={168} y2={76} stroke="#334155" strokeWidth={1.1} />
                {[188, 224, 260].map((cx, i) => (
                  <g key={i}>
                    <line x1={cx - 20} y1={76} x2={cx - 3} y2={76} stroke="#334155" strokeWidth={1.1} />
                    <line x1={cx - 3} y1={69} x2={cx - 3} y2={83} stroke="#2563eb" strokeWidth={2} />
                    <line x1={cx + 3} y1={69} x2={cx + 3} y2={83} stroke="#2563eb" strokeWidth={2} />
                    <text x={cx - 4} y={66} fontSize={7} fill="#1d4ed8">C</text>
                    <line x1={cx + 3} y1={76} x2={cx + 16} y2={76} stroke="#334155" strokeWidth={1.1} />
                    <line x1={cx + 16} y1={76} x2={cx + 16} y2={132} stroke="#334155" strokeWidth={1.1} />
                    <rect x={cx + 11} y={90} width={10} height={22} fill="#fef3c7" stroke="#b45309" />
                    <text x={cx + 23} y={104} fontSize={7} fill="#0f172a">{i === 2 ? 'Rf' : 'R'}</text>
                  </g>
                ))}
                <polyline points="276,140 50,140 50,70 65,70" fill="none" stroke="#eab308" strokeWidth={1.4} />
                <text x={150} y={149} fontSize={7.5} fill="#a16207" fontWeight="bold">Feedback to Base via Rf</text>
              </g>
            ) : (
              <g>
                {/* Hartley LC Tank */}
                <line x1={215} y1={52} x2={215} y2={122} stroke="#334155" strokeWidth={1.2} />
                <line x1={209} y1={84} x2={221} y2={84} stroke="#2563eb" strokeWidth={2} />
                <line x1={209} y1={89} x2={221} y2={89} stroke="#2563eb" strokeWidth={2} />
                <text x={197} y={90} fontSize={7.5} fill="#1d4ed8">C</text>
                <line x1={215} y1={52} x2={265} y2={52} stroke="#334155" strokeWidth={1.2} />
                <rect x={259} y={60} width={12} height={22} fill="#dcfce7" stroke="#15803d" />
                <text x={274} y={74} fontSize={7.5} fill="#15803d">L1</text>
                <line x1={265} y1={52} x2={265} y2={122} stroke="#334155" strokeWidth={1.2} />
                <line x1={265} y1={87} x2={292} y2={87} stroke="#0f172a" strokeWidth={1.2} />
                <text x={294} y={90} fontSize={7} fill="#0f172a">GND Tap</text>
                <rect x={259} y={94} width={12} height={22} fill="#dcfce7" stroke="#15803d" />
                <text x={274} y={108} fontSize={7.5} fill="#15803d">L2</text>
                <polyline points="215,122 265,122 265,140 50,140 50,70 65,70" fill="none" stroke="#eab308" strokeWidth={1.4} />
                <text x={140} y={149} fontSize={7.5} fill="#a16207" fontWeight="bold">Tank Feedback via Ci to Base</text>
              </g>
            )}
            <line x1={56} y1={132} x2={252} y2={132} stroke="#0f172a" strokeWidth={1.5} />
            <text x={32} y={135} fontSize={7.5} fill="#0f172a" fontWeight="bold">GND</text>
          </svg>

          <div className="grid grid-cols-3 gap-1.5 bg-slate-900 rounded p-2 font-mono text-[10px]">
            <div>
              <div className="text-slate-400">Target Freq</div>
              <div className="text-amber-300 font-bold">{fmtHz(targetHz)}</div>
            </div>
            <div>
              <div className="text-slate-400">Measured Freq</div>
              <div className="text-emerald-300 font-bold">{fmtHz(liveOscFreq)}</div>
            </div>
            <div>
              <div className="text-slate-400">% Error / Vo(pp)</div>
              <div className="text-sky-300 font-bold">
                {errPct !== null ? `${errPct.toFixed(2)}%` : '—'} / {ch2Vpp.toFixed(1)}V
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-300 leading-relaxed">{meta.aim}</p>
        </div>
      );
    }

    // Default: Original Transfer Characteristics (Vo vs Vin) for Clippers/Clampers/RPS/Class-B
    return (
      <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="font-bold text-emerald-400">Live Transfer Characteristics (Vo vs Vin)</span>
          <span className="text-[10px] font-mono text-slate-400">X = CH1 (Vin) • Y = CH2 (Vo)</span>
        </div>
        {(() => {
          const xVals = simResult.ch1;
          const yVals = simResult.ch2;
          const maxAbs = Math.max(4, ...xVals.map((v) => Math.abs(v)), ...yVals.map((v) => Math.abs(v)));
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
              {[-range, -range / 2, range / 2, range].map((v, idx) => (
                <g key={idx}>
                  <line x1={mx + v * sx} y1={8} x2={mx + v * sx} y2={H - 8} stroke="#e2e8f0" strokeDasharray="3 3" />
                  <line x1={10} y1={my - v * sy} x2={W - 10} y2={my - v * sy} stroke="#e2e8f0" strokeDasharray="3 3" />
                </g>
              ))}
              <line x1={10} y1={my} x2={W - 10} y2={my} stroke="#334155" strokeWidth={1.2} />
              <line x1={mx} y1={8} x2={mx} y2={H - 8} stroke="#334155" strokeWidth={1.2} />
              <line
                x1={mx - range * sx}
                y1={my + range * sy}
                x2={mx + range * sx}
                y2={my - range * sy}
                stroke="#cbd5e1"
                strokeDasharray="4 3"
              />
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
    );
  };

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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[300px] overflow-y-auto pr-1">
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

          {renderRightPlotOrSchematic()}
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

          {experiment === 'ce_amplifier' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-300">CE &amp; Feedback Design (Steps 1–16)</span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => {
                        setCeBeta(280);
                        setCeVcc(15);
                        setCeIcMa(2);
                        setCeAvf(35);
                        setCeFls(150);
                      }}
                      className="px-1.5 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-bold"
                    >
                      Case 1 (β=280, 15V)
                    </button>
                    <button
                      onClick={() => {
                        setCeBeta(250);
                        setCeVcc(12);
                        setCeIcMa(2);
                        setCeAvf(35);
                        setCeFls(150);
                      }}
                      className="px-1.5 py-0.5 rounded bg-sky-700 text-white text-[10px] font-bold"
                    >
                      Case 2 (β=250, 12V)
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-400">β (hfe)</label>
                    <input
                      type="number"
                      value={ceBeta}
                      onChange={(e) => setCeBeta(Number(e.target.value) || 280)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400">VCC (V)</label>
                    <input
                      type="number"
                      value={ceVcc}
                      onChange={(e) => setCeVcc(Number(e.target.value) || 15)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400">IC (mA)</label>
                    <input
                      type="number"
                      step={0.5}
                      value={ceIcMa}
                      onChange={(e) => setCeIcMa(Number(e.target.value) || 2)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400">Target |Avf| / fLS (Hz)</label>
                    <div className="flex gap-1 mt-0.5">
                      <input
                        type="number"
                        value={ceAvf}
                        onChange={(e) => setCeAvf(Number(e.target.value) || 35)}
                        className="w-1/2 bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono"
                      />
                      <input
                        type="number"
                        value={ceFls}
                        onChange={(e) => setCeFls(Number(e.target.value) || 150)}
                        className="w-1/2 bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>
              <div className="md:col-span-7 bg-slate-900 rounded-lg p-2.5 font-mono text-[11px] grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-emerald-300">
                <div>VC = {ceVc.toFixed(2)}V | VE = {ceVe.toFixed(2)}V | VB = {ceVb.toFixed(2)}V</div>
                <div>VCE = {ceVce.toFixed(2)}V | PD = {cePdMw.toFixed(1)} mW</div>
                <div>IB = {ceIbUa.toFixed(2)} µA | IE = {ceIeMa.toFixed(3)} mA | re = {ceSmallRe.toFixed(2)} Ω</div>
                <div>RC = {fmtOhms(ceRc)} | RE = {ceRe.toFixed(1)} Ω</div>
                <div>R2 = {fmtOhms(ceR2)} (≤{fmtOhms(ceR2Max)}) | R1 = {fmtOhms(ceR1)}</div>
                <div>Av(max) = −{ceAvMax.toFixed(1)} | βF = {ceBetaF.toFixed(5)}</div>
                <div className="text-amber-300 font-bold">RE1 = {ceRe1.toFixed(1)} Ω | RE2 = {ceRe2.toFixed(1)} Ω</div>
                <div className="text-sky-300">Zif = {fmtOhms(ceZif)} | Zof = {fmtOhms(ceZof)}</div>
                <div className="sm:col-span-2 text-cyan-300">
                  CE = {ceCeUf.toFixed(2)} µF | Ci = {ceCiNf.toFixed(1)} nF | Co = {ceCoUf.toFixed(2)} µF
                </div>
              </div>
            </div>
          )}

          {experiment === 'rc_phase_shift' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-1">
                  <span className="font-bold text-amber-300">RC Phase Shift Design</span>
                  <div className="flex gap-1">
                    {[1000, 1200, 1500].map((f) => (
                      <button
                        key={f}
                        onClick={() => setRcFreqHz(f)}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          rcFreqHz === f ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {(f / 1000).toFixed(1)}kHz
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-slate-400">Freq f (Hz)</label>
                    <input
                      type="number"
                      value={rcFreqHz}
                      onChange={(e) => setRcFreqHz(Number(e.target.value) || 1000)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400">C (nF)</label>
                    <input
                      type="number"
                      value={rcCapNf}
                      onChange={(e) => setRcCapNf(Number(e.target.value) || 10)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400">β (&gt;44.5)</label>
                    <input
                      type="number"
                      value={rcBeta}
                      onChange={(e) => setRcBeta(Number(e.target.value) || 240)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400">VCC (V)</label>
                    <input
                      type="number"
                      value={rcVcc}
                      onChange={(e) => setRcVcc(Number(e.target.value) || 12)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400">IC (mA)</label>
                    <input
                      type="number"
                      value={rcIcMa}
                      onChange={(e) => setRcIcMa(Number(e.target.value) || 2)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400">fLS (Hz)</label>
                    <input
                      type="number"
                      value={rcFls}
                      onChange={(e) => setRcFls(Number(e.target.value) || 100)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono mt-0.5"
                    />
                  </div>
                </div>
              </div>
              <div className="md:col-span-7 bg-slate-900 rounded-lg p-2.5 font-mono text-[11px] space-y-1 text-emerald-300">
                <div>VC = {rcVc.toFixed(1)}V | VE = {rcVe.toFixed(1)}V | VB = {rcVb.toFixed(1)}V | IB = {rcIbUa.toFixed(2)} µA | IE = {rcIeMa.toFixed(3)} mA</div>
                <div>RC = {fmtOhms(rcRc)} | RE = {rcRe.toFixed(1)} Ω | re = {rcSmallRe.toFixed(2)} Ω | |Av| = {rcAvMag.toFixed(1)} (&gt;29 {rcAvMag > 29 ? '✓' : '✗'})</div>
                <div>R2 = {fmtOhms(rcR2)} | R1 = {fmtOhms(rcR1)} | XCE = {rcXce.toFixed(2)} Ω | CE = {rcCeUf.toFixed(2)} µF | Co = 10 µF</div>
                <div className="text-amber-300 font-bold pt-1 border-t border-slate-800">
                  Feedback (a={rcA.toExponential(3)}, b={rcB.toExponential(3)}): R = {fmtOhms(rcROhms)} | k = Rc/R = {rcK.toFixed(3)} (&lt;2.7 {rcK < 2.7 ? '✓' : '✗'})
                </div>
                <div className="text-sky-300 font-bold">
                  Rf = R − β·re = {fmtOhms(rcRfOhms)} ({rcRfOhms > 0 ? 'Valid > 0 ✓' : 'Invalid ≤ 0 ✗'})
                </div>
              </div>
            </div>
          )}

          {experiment === 'hartley_oscillator' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-300">Hartley Oscillator Design</span>
                  <div className="flex gap-1">
                    {[100, 200].map((fk) => (
                      <button
                        key={fk}
                        onClick={() => setHartFreqKhz(fk)}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          hartFreqKhz === fk ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {fk}kHz
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-slate-400">Freq (kHz)</label>
                    <input
                      type="number"
                      value={hartFreqKhz}
                      onChange={(e) => setHartFreqKhz(Number(e.target.value) || 100)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400">L1 (µH)</label>
                    <input
                      type="number"
                      value={hartL1Uh}
                      onChange={(e) => setHartL1Uh(Number(e.target.value) || 220)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400">L2 (µH)</label>
                    <input
                      type="number"
                      value={hartL2Uh}
                      onChange={(e) => setHartL2Uh(Number(e.target.value) || 22)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400">β / |Av|</label>
                    <div className="flex gap-1 mt-0.5">
                      <input
                        type="number"
                        value={hartBeta}
                        onChange={(e) => setHartBeta(Number(e.target.value) || 250)}
                        className="w-1/2 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 font-mono"
                      />
                      <input
                        type="number"
                        value={hartAvReq}
                        onChange={(e) => setHartAvReq(Number(e.target.value) || 15)}
                        className="w-1/2 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-slate-400">VCC / IC(mA)</label>
                    <div className="flex gap-1 mt-0.5">
                      <input
                        type="number"
                        value={hartVcc}
                        onChange={(e) => setHartVcc(Number(e.target.value) || 12)}
                        className="w-1/2 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 font-mono"
                      />
                      <input
                        type="number"
                        value={hartIcMa}
                        onChange={(e) => setHartIcMa(Number(e.target.value) || 2)}
                        className="w-1/2 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-slate-400">fLS (Hz)</label>
                    <input
                      type="number"
                      value={hartFls}
                      onChange={(e) => setHartFls(Number(e.target.value) || 150)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono mt-0.5"
                    />
                  </div>
                </div>
              </div>
              <div className="md:col-span-7 bg-slate-900 rounded-lg p-2.5 font-mono text-[11px] space-y-1 text-emerald-300">
                <div className="text-amber-300 font-bold">
                  Tank: Leq = {hartLeqUh} µH | C = {hartCapNf.toFixed(2)} nF | βF = L2/L1 = {hartBetaF.toFixed(3)} | AVmin = {hartAvMin.toFixed(1)}
                </div>
                <div>VC = {hartVc.toFixed(1)}V | VE = {hartVe.toFixed(1)}V | VB = {hartVb.toFixed(1)}V | IB = {hartIbUa.toFixed(1)} µA | IE = {hartIeMa.toFixed(3)} mA</div>
                <div>re = {hartSmallRe.toFixed(2)} Ω | RC = {fmtOhms(hartRc)} | RE = {hartRe.toFixed(1)} Ω</div>
                <div className="text-sky-300 font-bold">
                  RE1 = {hartRe1.toFixed(1)} Ω | RE2 = {hartRe2.toFixed(1)} Ω | R2 = {fmtOhms(hartR2)} | R1 = {fmtOhms(hartR1)}
                </div>
                <div className="text-cyan-300">
                  Zi = {fmtOhms(hartZi)} | Zo = {fmtOhms(hartZo)} | CE = {hartCeUf.toFixed(2)} µF | Ci = {hartCiUf.toFixed(3)} µF | Co = {hartCoUf.toFixed(3)} µF
                </div>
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
            <div className="font-bold text-emerald-300">Observation Table — {meta.number}</div>
            <div className="flex items-center gap-2">
              <button
                onClick={captureObservation}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
              >
                <PlusCircle className="w-3.5 h-3.5" /> Record Current Reading
              </button>
              <button
                onClick={() => setExpObsRows(() => [])}
                className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </button>
            </div>
          </div>

          {obsRows.length === 0 ? (
            <div className="text-slate-400 py-4 text-center">
              Adjust Function Generator / DRB / RPS / Components, then click{' '}
              <span className="text-emerald-400 font-semibold">Record Current Reading</span> to log points.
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
