import React, { useEffect, useState } from 'react';
import type { CircuitWaveformResult, RpsState } from '../types/lab';

interface PowerSupplyProps {
  rps: RpsState;
  setRps: React.Dispatch<React.SetStateAction<RpsState>>;
  simResult: CircuitWaveformResult;
}

interface ChannelPanelProps {
  channel: 'ch1' | 'ch2';
  label: string;
  voltage: number;
  currentLimit: number;
  inverted: boolean;
  onToggleInvert: () => void;
  onChangeVoltage: (v: number, inverted?: boolean) => void;
  onChangeCurrentLimit: (a: number) => void;
}

const ChannelPanel: React.FC<ChannelPanelProps> = ({
  channel,
  label,
  voltage,
  currentLimit,
  inverted,
  onToggleInvert,
  onChangeVoltage,
  onChangeCurrentLimit,
}) => {
  const coarse = Math.floor(voltage);
  const fine = Number((voltage - coarse).toFixed(2));
  const chTag = channel === 'ch1' ? 'CH1' : 'CH2';

  const signedVal = inverted && voltage > 0 ? -voltage : voltage;
  const [draft, setDraft] = useState<string>(signedVal.toFixed(2));
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!editing) {
      setDraft(signedVal.toFixed(2));
    }
  }, [signedVal, editing]);

  const handleDirectInput = (raw: string) => {
    setDraft(raw);
    const parsed = parseFloat(raw);
    if (Number.isNaN(parsed)) return;
    const isNeg = parsed < 0 || raw.trim().startsWith('-');
    const clamped = Math.min(30, Math.max(0, Number(Math.abs(parsed).toFixed(2))));
    onChangeVoltage(clamped, isNeg ? true : false);
  };

  return (
    <div className="col-span-4 bg-[#dfe3e6] border border-slate-400 rounded-lg p-2 flex flex-col justify-between gap-1.5 text-[10px]">
      <div className="flex items-center justify-between gap-1">
        <span className="font-bold text-slate-700">{label}</span>
        <button
          onClick={onToggleInvert}
          title={`Swap ${chTag} + / - output polarity`}
          className={`px-1.5 py-0.5 rounded font-bold text-[9px] border ${
            inverted
              ? 'bg-purple-700 text-white border-purple-900'
              : 'bg-white/70 text-slate-700 border-slate-400'
          }`}
        >
          {inverted ? 'POL: −V (INV)' : 'POL: +V'}
        </button>
      </div>

      {/* Direct Decimal Voltage Input */}
      <div className="flex items-center justify-between gap-1 bg-white/70 border border-slate-400 rounded px-1.5 py-0.5">
        <label className="font-bold text-slate-700 text-[9px]">VOLT (DEC):</label>
        <div className="flex items-center gap-0.5">
          <input
            type="number"
            min={-30}
            max={30}
            step={0.01}
            value={draft}
            onFocus={() => setEditing(true)}
            onBlur={() => {
              setEditing(false);
              setDraft(signedVal.toFixed(2));
            }}
            onChange={(e) => handleDirectInput(e.target.value)}
            className="w-16 bg-white border border-slate-400 rounded px-1 py-0.5 font-mono text-[11px] font-bold text-right text-slate-900"
          />
          <span className="font-bold text-slate-700">V</span>
        </div>
      </div>

      <div>
        <div className="flex justify-between font-semibold text-slate-600">
          <span>CURRENT LIMIT</span>
          <span className="font-mono">{currentLimit.toFixed(2)}A</span>
        </div>
        <input
          type="range"
          min={0.05}
          max={1.0}
          step={0.05}
          value={currentLimit}
          onChange={(e) => onChangeCurrentLimit(Number(e.target.value))}
          className="w-full accent-slate-700"
        />
      </div>

      <div>
        <div className="flex justify-between font-semibold text-slate-600">
          <span>VOLTAGE - COARSE</span>
          <span className="font-mono">{coarse}V</span>
        </div>
        <input
          type="range"
          min={0}
          max={30}
          step={1}
          value={coarse}
          onChange={(e) => onChangeVoltage(Math.min(30, Number((Number(e.target.value) + fine).toFixed(2))))}
          className="w-full accent-slate-800"
        />
      </div>

      <div>
        <div className="flex justify-between font-semibold text-slate-600">
          <span>VOLTAGE - FINE (0.01V)</span>
          <span className="font-mono">+{fine.toFixed(2)}V</span>
        </div>
        <input
          type="range"
          min={0}
          max={0.99}
          step={0.01}
          value={fine}
          onChange={(e) => onChangeVoltage(Math.min(30, Number((coarse + Number(e.target.value)).toFixed(2))))}
          className="w-full accent-slate-600"
        />
      </div>

      <div className="flex items-center justify-center gap-3 pt-1">
        <div className="flex flex-col items-center">
          <div className="w-5 h-5 rounded-full bg-red-600 border-2 border-red-900 flex items-center justify-center">
            <div className="w-2 h-2 rounded-full bg-black" />
          </div>
          <span className="font-bold text-[9px]">{chTag} +</span>
        </div>
        <div className="flex flex-col items-center">
          <div className="w-5 h-5 rounded-full bg-slate-900 border-2 border-slate-700 flex items-center justify-center">
            <div className="w-2 h-2 rounded-full bg-black" />
          </div>
          <span className="font-bold text-[9px]">{chTag} −</span>
        </div>
      </div>
    </div>
  );
};

export const PowerSupply: React.FC<PowerSupplyProps> = ({ rps, setRps, simResult }) => {
  const activeVCh = rps.ch1DisplayMode;
  const activeRawV = activeVCh === 'CH1' ? rps.ch1Voltage : rps.ch2Voltage;
  const activeInv = activeVCh === 'CH1' ? Boolean(rps.ch1Inverted) : Boolean(rps.ch2Inverted);
  const dispV = !rps.powerOn
    ? '00.00'
    : `${activeInv && activeRawV > 0 ? '-' : ''}${activeRawV.toFixed(2).padStart(5, '0')}`;

  const dispA =
    !rps.powerOn
      ? '0.00'
      : rps.ch2DisplayMode === 'CH1'
      ? Math.min(rps.ch1CurrentLimit, simResult.rpsCh1CurrentA).toFixed(2)
      : Math.min(rps.ch2CurrentLimit, simResult.rpsCh2CurrentA).toFixed(2);

  return (
    <div className="bg-[#cfd4d8] border-2 border-[#7b838a] rounded-xl p-3 shadow-lg text-slate-900 select-none">
      {/* Top Plate */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-400">
        <div className="flex items-center gap-2.5">
          <div className="px-2.5 py-0.5 rounded-full border-2 border-[#1e40af] text-[#1e40af] font-black text-xs tracking-wider bg-white/70">
            SS LAB
          </div>
          <span className="font-bold text-xs sm:text-sm tracking-tight text-slate-800">
            DUAL CHANNEL REGULATED POWER SUPPLY <span className="font-mono">SRPS-30V-1A</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setRps((s) => ({ ...s, trackingSplitRail: !s.trackingSplitRail }))}
            title="Internally links CH1(-) to CH2(+) to provide ±VCC / ±VEE split rail"
            className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
              rps.trackingSplitRail
                ? 'bg-purple-700 text-white border-purple-900'
                : 'bg-slate-200 text-slate-700 border-slate-400'
            }`}
          >
            {rps.trackingSplitRail ? '± SPLIT LINK: ON' : 'INDEP MODE'}
          </button>
          <button
            onClick={() => setRps((s) => ({ ...s, powerOn: !s.powerOn }))}
            className={`px-2.5 py-0.5 rounded text-[11px] font-bold border flex items-center gap-1.5 ${
              rps.powerOn
                ? 'bg-emerald-700 text-white border-emerald-950'
                : 'bg-slate-600 text-slate-200 border-slate-800'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${rps.powerOn ? 'bg-lime-300 shadow-[0_0_6px_#bef264]' : 'bg-slate-400'}`} />
            {rps.powerOn ? 'OUTPUT ON' : 'OUTPUT OFF'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-2 items-stretch">
        <ChannelPanel
          channel="ch1"
          label="CHANNEL 1"
          voltage={rps.ch1Voltage}
          currentLimit={rps.ch1CurrentLimit}
          inverted={Boolean(rps.ch1Inverted)}
          onToggleInvert={() => setRps((s) => ({ ...s, ch1Inverted: !s.ch1Inverted }))}
          onChangeVoltage={(v, inv) =>
            setRps((s) => ({ ...s, ch1Voltage: v, ...(inv !== undefined ? { ch1Inverted: inv } : {}) }))
          }
          onChangeCurrentLimit={(a) => setRps((s) => ({ ...s, ch1CurrentLimit: a }))}
        />

        {/* CENTER: Dual 7-Seg LED Displays & Overload LEDs */}
        <div className="col-span-4 bg-[#dfe3e6] border border-slate-400 rounded-lg p-2 flex flex-col justify-between items-center gap-2">
          <div className="grid grid-cols-2 gap-2 w-full">
            <div className="flex flex-col items-center">
              <div className="w-full bg-[#1a2210] border-2 border-slate-700 rounded px-1 py-1 text-center font-mono text-base font-bold tracking-wider text-[#d9f920] shadow-inner">
                {dispV}
              </div>
              <span className="text-[10px] font-bold text-slate-700 mt-0.5">VOLTAGE (V)</span>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-full bg-[#1a2210] border-2 border-slate-700 rounded px-1 py-1 text-center font-mono text-base font-bold tracking-wider text-[#d9f920] shadow-inner">
                {dispA}
              </div>
              <span className="text-[10px] font-bold text-slate-700 mt-0.5">CURRENT (A)</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 w-full text-[10px]">
            <div className="flex flex-col items-center gap-1 border border-slate-400 rounded p-1 bg-white/40">
              <div className="flex items-center gap-1">
                <span
                  className={`w-2.5 h-2.5 rounded-full border border-red-950 ${
                    simResult.rpsCh1Overload ? 'bg-red-500 shadow-[0_0_8px_#ef4444]' : 'bg-red-950/60'
                  }`}
                />
                <span className="font-semibold text-[9px]">OVER LOAD</span>
              </div>
              <button
                onClick={() =>
                  setRps((s) => ({ ...s, ch1DisplayMode: s.ch1DisplayMode === 'CH1' ? 'CH2' : 'CH1' }))
                }
                className="px-2 py-0.5 rounded bg-slate-700 text-white font-bold"
              >
                V-MET: {rps.ch1DisplayMode}
              </button>
            </div>
            <div className="flex flex-col items-center gap-1 border border-slate-400 rounded p-1 bg-white/40">
              <div className="flex items-center gap-1">
                <span
                  className={`w-2.5 h-2.5 rounded-full border border-red-950 ${
                    simResult.rpsCh2Overload ? 'bg-red-500 shadow-[0_0_8px_#ef4444]' : 'bg-red-950/60'
                  }`}
                />
                <span className="font-semibold text-[9px]">OVER LOAD</span>
              </div>
              <button
                onClick={() =>
                  setRps((s) => ({ ...s, ch2DisplayMode: s.ch2DisplayMode === 'CH1' ? 'CH2' : 'CH1' }))
                }
                className="px-2 py-0.5 rounded bg-slate-700 text-white font-bold"
              >
                A-MET: {rps.ch2DisplayMode}
              </button>
            </div>
          </div>

          <div className="text-[9px] font-bold text-slate-600 text-center">
            4-TERMINAL OUTPUT: CH1 (+ / −) &amp; CH2 (+ / −)
          </div>
        </div>

        <ChannelPanel
          channel="ch2"
          label="CHANNEL 2"
          voltage={rps.ch2Voltage}
          currentLimit={rps.ch2CurrentLimit}
          inverted={Boolean(rps.ch2Inverted)}
          onToggleInvert={() => setRps((s) => ({ ...s, ch2Inverted: !s.ch2Inverted }))}
          onChangeVoltage={(v, inv) =>
            setRps((s) => ({ ...s, ch2Voltage: v, ...(inv !== undefined ? { ch2Inverted: inv } : {}) }))
          }
          onChangeCurrentLimit={(a) => setRps((s) => ({ ...s, ch2CurrentLimit: a }))}
        />
      </div>
    </div>
  );
};
