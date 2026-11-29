import React from 'react';
import type { CircuitWaveformResult, DmmMode, DmmState } from '../types/lab';

interface MultimeterProps {
  dmm: DmmState;
  setDmm: React.Dispatch<React.SetStateAction<DmmState>>;
  simResult: CircuitWaveformResult;
}

const DIAL_ITEMS: { mode: DmmMode; label: string; group: string }[] = [
  { mode: 'OFF', label: 'OFF', group: 'OFF' },
  { mode: 'DCV_200m', label: '200m', group: 'DC V' },
  { mode: 'DCV_2', label: '2V', group: 'DC V' },
  { mode: 'DCV_20', label: '20V', group: 'DC V' },
  { mode: 'DCV_200', label: '200V', group: 'DC V' },
  { mode: 'ACV_20', label: '20V~', group: 'AC V' },
  { mode: 'ACV_200', label: '200V~', group: 'AC V' },
  { mode: 'DCA_200m', label: '200mA', group: 'DC A' },
  { mode: 'ACA_200m', label: '200mA~', group: 'AC A' },
  { mode: 'OHM_2k', label: '2kΩ', group: 'Ω' },
  { mode: 'OHM_20k', label: '20kΩ', group: 'Ω' },
  { mode: 'OHM_200k', label: '200kΩ', group: 'Ω' },
  { mode: 'DIODE', label: 'DIODE', group: 'TEST' },
  { mode: 'HFE', label: 'hFE', group: 'TEST' },
];

export const Multimeter: React.FC<MultimeterProps> = ({ dmm, setDmm, simResult }) => {
  const isOff = dmm.mode === 'OFF';
  const togglePower = () => {
    setDmm((s) => ({ ...s, mode: s.mode === 'OFF' ? 'DCV_20' : 'OFF', hold: false, heldValue: null }));
  };

  const toggleHold = () => {
    if (isOff) return;
    setDmm((s) => ({
      ...s,
      hold: !s.hold,
      heldValue: !s.hold ? simResult.dmmReading : null,
    }));
  };

  return (
    <div className="bg-amber-400 p-2 rounded-2xl border-2 border-amber-600 shadow-lg select-none">
      <div className="bg-zinc-900 rounded-xl p-2.5 text-slate-100 flex flex-col gap-2 border border-zinc-700">
        {/* Top Brand + LCD */}
        <div className="flex items-center justify-between text-[10px]">
          <span className="font-black tracking-wider text-amber-400">DT9205A</span>
          <span className="text-zinc-400 font-semibold">DIGITAL MULTIMETER</span>
        </div>

        {/* LCD Display */}
        <div className="bg-[#9aa893] border-2 border-zinc-700 rounded-md px-2.5 py-1.5 shadow-inner min-h-[52px] flex flex-col justify-between">
          <div className="flex justify-between text-[9px] font-bold text-zinc-800">
            <span>{dmm.hold ? 'HOLD' : isOff ? '' : dmm.mode.replace('_', ' ')}</span>
            <span>{isOff ? '' : simResult.dmmUnit}</span>
          </div>
          <div className="font-mono text-2xl font-black tracking-widest text-zinc-900 text-right leading-none">
            {isOff ? '' : simResult.dmmReading || '0.00'}
          </div>
        </div>

        {/* Blue ON/OFF & HOLD Buttons */}
        <div className="flex items-center justify-between gap-2 px-1">
          <button
            onClick={togglePower}
            className="px-2.5 py-1 rounded-full bg-sky-500 hover:bg-sky-400 text-slate-950 text-[10px] font-bold shadow"
          >
            ON/OFF
          </button>
          <span className="text-[9px] text-zinc-400 text-center">Shift+Click / Alt+Click holes to probe</span>
          <button
            onClick={toggleHold}
            className={`px-2.5 py-1 rounded-full text-[10px] font-bold shadow ${
              dmm.hold ? 'bg-amber-400 text-slate-950' : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
            }`}
          >
            HOLD
          </button>
        </div>

        {/* Rotary Range Selector Grid */}
        <div className="bg-zinc-800/90 border border-zinc-700 rounded-lg p-1.5">
          <div className="grid grid-cols-4 gap-1 text-[10px]">
            {DIAL_ITEMS.map((item) => {
              const active = dmm.mode === item.mode;
              return (
                <button
                  key={item.mode}
                  onClick={() => setDmm((s) => ({ ...s, mode: item.mode, hold: false, heldValue: null }))}
                  className={`py-1 px-1 rounded font-mono font-bold transition ${
                    active
                      ? 'bg-amber-400 text-zinc-950 ring-1 ring-white'
                      : 'bg-zinc-900/80 text-zinc-300 hover:bg-zinc-700'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Probe Sockets */}
        <div className="grid grid-cols-4 gap-1 pt-1 border-t border-zinc-800 text-[9px] text-center font-bold">
          <div className="flex flex-col items-center">
            <div className="w-4 h-4 rounded-full bg-black border-2 border-zinc-500" />
            <span className="text-zinc-400">20A</span>
          </div>
          <div className="flex flex-col items-center">
            <div className="w-4 h-4 rounded-full bg-black border-2 border-zinc-500" />
            <span className="text-zinc-400">mA</span>
          </div>
          <div className="flex flex-col items-center">
            <div className="w-4 h-4 rounded-full bg-black border-2 border-slate-300" />
            <span className="text-slate-200">COM</span>
          </div>
          <div className="flex flex-col items-center">
            <div className="w-4 h-4 rounded-full bg-red-600 border-2 border-red-300" />
            <span className="text-red-400">V/Ω/mA</span>
          </div>
        </div>
      </div>
    </div>
  );
};
