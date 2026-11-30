import React from 'react';
import type { CircuitWaveformResult, DrbState, RpsState } from '../types/lab';

interface AmmetersPanelProps {
  simResult: CircuitWaveformResult;
  rps: RpsState;
  drb: DrbState;
}

function MeterCard({
  title,
  rangeLabel,
  terminals,
  valueMa,
  accentClass,
  barColor,
}: {
  title: string;
  rangeLabel: string;
  terminals: string;
  valueMa: number;
  accentClass: string;
  barColor: string;
}) {
  const absMa = Math.abs(valueMa);
  const pct = Math.min(100, (absMa / 200) * 100);
  const overRange = absMa > 200;

  return (
    <div className="bg-slate-950 border border-slate-700 rounded-xl p-2.5 flex flex-col justify-between gap-1.5 shadow-inner">
      <div className="flex items-center justify-between text-[10px]">
        <span className={`font-bold ${accentClass}`}>{title}</span>
        <span className="text-slate-400 font-mono">{rangeLabel}</span>
      </div>

      {/* Analog meter scale bar + Digital mA readout */}
      <div className="bg-[#0b131e] border border-slate-800 rounded-lg px-2 py-1.5">
        <div className="font-mono text-xl font-black text-white text-right leading-none">
          {absMa.toFixed(1)} <span className="text-xs text-slate-400">mA</span>
        </div>
        <div className="mt-1.5 h-2 w-full bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full transition-all duration-150"
            style={{ width: `${pct}%`, backgroundColor: overRange ? '#ef4444' : barColor }}
          />
        </div>
        <div className="flex justify-between text-[8px] font-mono text-slate-500 mt-0.5">
          <span>0</span>
          <span>100</span>
          <span>200 mA</span>
        </div>
      </div>

      <div className="flex items-center justify-between text-[9px] text-slate-400 font-mono">
        <span>{terminals}</span>
        {overRange && <span className="text-rose-400 font-bold">MAX 200mA</span>}
      </div>
    </div>
  );
}

export const AmmetersPanel: React.FC<AmmetersPanelProps> = ({ simResult, rps, drb }) => {
  const drbOhms =
    drb.dials[0] * 10000 + drb.dials[1] * 1000 + drb.dials[2] * 100 + drb.dials[3] * 10 + drb.dials[4];

  const vcc = rps.powerOn ? rps.ch1Voltage : 0;
  const vee = rps.powerOn ? rps.ch2Voltage : 0;
  const idcNpnMa = Math.abs(simResult.ammeter1DcMa);
  const idcPnpMa = Math.abs(simResult.ammeter2DcMa);
  const iRmsMa = simResult.ammeterAcMa;
  const vRms = simResult.drbVoltageRms;

  const piDcMw = idcNpnMa * vcc + idcPnpMa * vee;
  const poAcMw = iRmsMa * vRms;
  const effPct = piDcMw > 1e-4 ? (poAcMw / piDcMw) * 100 : 0;

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-xl p-3 flex flex-col gap-2.5 text-slate-100 shadow-lg">
      <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400">
            DC Ammeters &amp; Output Calculations (2 DC + DMM AC)
          </h3>
          <p className="text-[10px] text-slate-400">
            2 × (0–200 mA DC, +Red / −Black) for IDCnpn &amp; IDCpnp • DT9205A Multimeter (200mA~) for Load IRMS
          </p>
        </div>
      </div>

      {/* 2 DC Ammeters + Multimeter AC Ammeter Readout */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <MeterCard
          title="DC Ammeter 1 (IDCnpn)"
          rangeLabel="0–200 mA DC"
          terminals="+Red (mA1+) / −Blk (mA1-)"
          valueMa={idcNpnMa}
          accentClass="text-red-400"
          barColor="#ef4444"
        />
        <MeterCard
          title="DC Ammeter 2 (IDCpnp)"
          rangeLabel="0–200 mA DC"
          terminals="+Red (mA2+) / −Blk (mA2-)"
          valueMa={idcPnpMa}
          accentClass="text-red-400"
          barColor="#ef4444"
        />
        <MeterCard
          title="Multimeter AC (IRMS)"
          rangeLabel="DT9205A 200mA~"
          terminals="+Red (DMM+) / −Blk (COM)"
          valueMa={iRmsMa}
          accentClass="text-amber-300"
          barColor="#eab308"
        />
      </div>

      {/* Live Output & Efficiency Observations Display (Matching Lab Manual Observations) */}
      <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 font-mono text-[11px] grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div>
          <div className="text-slate-400 text-[10px]">VCC / VEE / RL</div>
          <div className="text-white font-bold">
            {vcc.toFixed(1)}V / {vee.toFixed(1)}V / {drbOhms}Ω
          </div>
        </div>
        <div>
          <div className="text-slate-400 text-[10px]">Vo (RMS) &amp; Vo (DC)</div>
          <div className="text-emerald-300 font-bold">
            {vRms.toFixed(2)}V RMS ({simResult.drbVoltageDc.toFixed(2)}V DC)
          </div>
        </div>
        <div>
          <div className="text-slate-400 text-[10px]">Pi(dc) / Po(ac)</div>
          <div className="text-amber-300 font-bold">
            {piDcMw.toFixed(1)} mW / {poAcMw.toFixed(1)} mW
          </div>
        </div>
        <div>
          <div className="text-slate-400 text-[10px]">Efficiency %η = Po/Pi</div>
          <div className="text-lime-400 text-sm font-black">{effPct.toFixed(1)}%</div>
        </div>
      </div>
    </div>
  );
};
