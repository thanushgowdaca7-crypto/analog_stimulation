import React from 'react';
import { MousePointer, RotateCw, Trash2, Cable, ArrowLeftRight } from 'lucide-react';
import type { PlacedComponent, WireColor } from '../types/lab';
import { formatComponentValue, type ActiveTool } from './Breadboard';
import { formatHoleLabel } from '../engine/netlist';

interface ComponentTrayProps {
  activeTool: ActiveTool;
  setActiveTool: (tool: ActiveTool) => void;
  selectedComponent: PlacedComponent | null;
  onUpdateComponent: (id: string, patch: Partial<PlacedComponent>) => void;
  onFlipComponent: (id: string) => void;
  onDeleteComponent: (id: string) => void;
  onClearBreadboard: () => void;
}

const WIRE_COLORS: { hex: WireColor; name: string }[] = [
  { hex: '#ef4444', name: '+V (Red)' },
  { hex: '#1e293b', name: 'GND (Blk)' },
  { hex: '#eab308', name: 'Sig (Yel)' },
  { hex: '#3b82f6', name: 'CH1 (Blu)' },
  { hex: '#22c55e', name: 'CH2 (Grn)' },
  { hex: '#a855f7', name: '-V (Pur)' },
  { hex: '#f97316', name: 'Amp (Org)' },
];

export const ComponentTray: React.FC<ComponentTrayProps> = ({
  activeTool,
  setActiveTool,
  selectedComponent,
  onUpdateComponent,
  onFlipComponent,
  onDeleteComponent,
  onClearBreadboard,
}) => {
  const isPlace = (type: string) => activeTool.kind === 'place' && activeTool.type === type;

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-xl p-3 flex flex-col gap-3 text-slate-200">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400">Component Tray & Tools</h3>
        <button
          onClick={onClearBreadboard}
          className="text-[11px] px-2 py-0.5 rounded bg-rose-950/70 hover:bg-rose-800/80 text-rose-300 border border-rose-800/50"
        >
          Clear Board
        </button>
      </div>

      {/* Mode Buttons */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          onClick={() => setActiveTool({ kind: 'select' })}
          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium border transition ${
            activeTool.kind === 'select'
              ? 'bg-sky-600 border-sky-400 text-white'
              : 'bg-slate-800 border-slate-700 hover:bg-slate-700'
          }`}
        >
          <MousePointer className="w-3.5 h-3.5" /> Select / Probe
        </button>
        <button
          onClick={() =>
            setActiveTool({
              kind: 'wire',
              color: activeTool.kind === 'wire' ? activeTool.color : '#eab308',
            })
          }
          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium border transition ${
            activeTool.kind === 'wire'
              ? 'bg-amber-600 border-amber-400 text-white'
              : 'bg-slate-800 border-slate-700 hover:bg-slate-700'
          }`}
        >
          <Cable className="w-3.5 h-3.5" /> Jumper Wire
        </button>
      </div>

      {/* Wire color picker when wire mode */}
      {activeTool.kind === 'wire' && (
        <div className="bg-slate-800/80 rounded-lg p-2 border border-slate-700">
          <div className="text-[11px] text-slate-400 mb-1.5">Wire Color (click 2 holes or jacks):</div>
          <div className="flex flex-wrap gap-1.5">
            {WIRE_COLORS.map((c) => (
              <button
                key={c.hex}
                title={c.name}
                onClick={() => setActiveTool({ kind: 'wire', color: c.hex })}
                className={`w-6 h-6 rounded-full border-2 transition ${
                  activeTool.color === c.hex ? 'border-white scale-110' : 'border-slate-600'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Click-and-Place Components */}
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mt-0.5">
        Click to Select → Click Breadboard to Place
      </div>
      <div className="grid grid-cols-2 gap-1.5 text-xs">
        <button
          onClick={() =>
            setActiveTool({ kind: 'place', type: 'diode', value: 0.7, partNumber: '1N4007', span: 6, rotation: 0 })
          }
          className={`p-2 rounded-lg border text-left transition ${
            isPlace('diode') ? 'bg-sky-700/80 border-sky-400' : 'bg-slate-800/80 border-slate-700 hover:bg-slate-800'
          }`}
        >
          <div className="font-semibold text-white">1N4007 Diode</div>
          <div className="text-[10px] text-slate-400">Si Rectifier (0.7V)</div>
        </button>

        <button
          onClick={() =>
            setActiveTool({ kind: 'place', type: 'zener', value: 5.6, partNumber: '1N4734A', span: 6, rotation: 270 })
          }
          className={`p-2 rounded-lg border text-left transition ${
            isPlace('zener') ? 'bg-sky-700/80 border-sky-400' : 'bg-slate-800/80 border-slate-700 hover:bg-slate-800'
          }`}
        >
          <div className="font-semibold text-orange-300">Zener Diode</div>
          <div className="text-[10px] text-slate-400">5.1V / 5.6V / 9.1V</div>
        </button>

        <button
          onClick={() =>
            setActiveTool({ kind: 'place', type: 'resistor', value: 10000, span: 6, rotation: 0 })
          }
          className={`p-2 rounded-lg border text-left transition ${
            isPlace('resistor') ? 'bg-sky-700/80 border-sky-400' : 'bg-slate-800/80 border-slate-700 hover:bg-slate-800'
          }`}
        >
          <div className="font-semibold text-amber-200">Resistor</div>
          <div className="text-[10px] text-slate-400">150Ω, 1kΩ, 10kΩ...</div>
        </button>

        <button
          onClick={() =>
            setActiveTool({ kind: 'place', type: 'capacitor', value: 1e-6, span: 6, rotation: 0 })
          }
          className={`p-2 rounded-lg border text-left transition ${
            isPlace('capacitor') ? 'bg-sky-700/80 border-sky-400' : 'bg-slate-800/80 border-slate-700 hover:bg-slate-800'
          }`}
        >
          <div className="font-semibold text-blue-300">Capacitor (Pol.)</div>
          <div className="text-[10px] text-slate-400">1µF / 470µF / 1000µF</div>
        </button>

        <button
          onClick={() =>
            setActiveTool({ kind: 'place', type: 'npn_sl100', value: 150, partNumber: 'SL100', span: 4, rotation: 0 })
          }
          className={`p-2 rounded-lg border text-left transition ${
            isPlace('npn_sl100') ? 'bg-sky-700/80 border-sky-400' : 'bg-slate-800/80 border-slate-700 hover:bg-slate-800'
          }`}
        >
          <div className="font-semibold text-cyan-300">SL100 (NPN)</div>
          <div className="text-[10px] text-slate-400">TO-39 C-B-E (50V 0.5A)</div>
        </button>

        <button
          onClick={() =>
            setActiveTool({ kind: 'place', type: 'pnp_sk100', value: 150, partNumber: 'SK100', span: 4, rotation: 0 })
          }
          className={`p-2 rounded-lg border text-left transition ${
            isPlace('pnp_sk100') ? 'bg-sky-700/80 border-sky-400' : 'bg-slate-800/80 border-slate-700 hover:bg-slate-800'
          }`}
        >
          <div className="font-semibold text-purple-300">SK100 (PNP)</div>
          <div className="text-[10px] text-slate-400">TO-39 C-B-E (50V 0.5A)</div>
        </button>

        <button
          onClick={() =>
            setActiveTool({ kind: 'place', type: 'npn_tip122', value: 800, partNumber: 'TIP122', span: 4, rotation: 0 })
          }
          className={`col-span-2 p-2 rounded-lg border text-left transition ${
            isPlace('npn_tip122') ? 'bg-sky-700/80 border-sky-400' : 'bg-slate-800/80 border-slate-700 hover:bg-slate-800'
          }`}
        >
          <div className="font-semibold text-emerald-300">TIP122 Power NPN Darlington (TO-220)</div>
          <div className="text-[10px] text-slate-400">100V 5A Power Pass Transistor (B-C-E / C-B-E)</div>
        </button>
      </div>

      {/* Placement Options */}
      {activeTool.kind === 'place' && (
        <div className="bg-slate-800/90 border border-sky-700/60 rounded-lg p-2.5 flex flex-col gap-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-sky-300 font-semibold">Placement Settings</span>
            <button
              onClick={() => setActiveTool({ ...activeTool, rotation: (activeTool.rotation + 90) % 360 })}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white"
            >
              <RotateCw className="w-3 h-3" /> {activeTool.rotation}°
            </button>
          </div>

          {activeTool.type === 'resistor' && (
            <div className="flex flex-wrap gap-1">
              {[100, 150, 220, 470, 1000, 4700, 10000, 47000].map((v) => (
                <button
                  key={v}
                  onClick={() => setActiveTool({ ...activeTool, value: v })}
                  className={`px-1.5 py-0.5 rounded text-[11px] font-mono ${
                    activeTool.value === v ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  {v >= 1000 ? `${v / 1000}k` : v}Ω
                </button>
              ))}
            </div>
          )}

          {activeTool.type === 'capacitor' && (
            <div className="flex flex-wrap gap-1">
              {[
                { v: 1e-6, l: '1µF' },
                { v: 10e-6, l: '10µF' },
                { v: 100e-6, l: '100µF' },
                { v: 470e-6, l: '470µF' },
                { v: 1000e-6, l: '1000µF' },
              ].map((c) => (
                <button
                  key={c.l}
                  onClick={() => setActiveTool({ ...activeTool, value: c.v })}
                  className={`px-1.5 py-0.5 rounded text-[11px] font-mono ${
                    activeTool.value === c.v ? 'bg-blue-500 text-white font-bold' : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  {c.l}
                </button>
              ))}
            </div>
          )}

          {activeTool.type === 'zener' && (
            <div className="flex flex-wrap gap-1">
              {[5.1, 5.6, 6.2, 6.8, 9.1, 12].map((v) => (
                <button
                  key={v}
                  onClick={() => setActiveTool({ ...activeTool, value: v })}
                  className={`px-1.5 py-0.5 rounded text-[11px] font-mono ${
                    activeTool.value === v ? 'bg-orange-500 text-white font-bold' : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  {v}V
                </button>
              ))}
            </div>
          )}

          {activeTool.type !== 'npn_sl100' && activeTool.type !== 'pnp_sk100' && activeTool.type !== 'npn_tip122' && (
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Lead Span (holes):</span>
              <input
                type="range"
                min={3}
                max={12}
                value={activeTool.span}
                onChange={(e) => setActiveTool({ ...activeTool, span: Number(e.target.value) })}
                className="w-24 accent-sky-400"
              />
              <span className="font-mono">{activeTool.span}</span>
            </div>
          )}
        </div>
      )}

      {/* Selected Component Inspector */}
      {selectedComponent && (
        <div className="bg-slate-800 border border-emerald-600/60 rounded-lg p-2.5 flex flex-col gap-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-emerald-300">
              {selectedComponent.label} ({formatComponentValue(selectedComponent)})
            </span>
            <button
              onClick={() => onDeleteComponent(selectedComponent.id)}
              className="p-1 rounded bg-rose-900/70 hover:bg-rose-700 text-rose-200"
              title="Delete (Del)"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            Pins: {selectedComponent.pins.map(formatHoleLabel).join(' → ')}
          </div>

          {selectedComponent.type === 'resistor' && (
            <div className="flex items-center gap-2">
              <label className="text-[11px] text-slate-300">Ohms:</label>
              <input
                type="number"
                min={1}
                step={10}
                value={selectedComponent.value}
                onChange={(e) =>
                  onUpdateComponent(selectedComponent.id, { value: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-0.5 font-mono text-white"
              />
            </div>
          )}

          {selectedComponent.type === 'capacitor' && (
            <div className="flex items-center gap-2">
              <label className="text-[11px] text-slate-300">µF:</label>
              <input
                type="number"
                min={0.01}
                step={1}
                value={Number((selectedComponent.value * 1e6).toFixed(3))}
                onChange={(e) =>
                  onUpdateComponent(selectedComponent.id, {
                    value: Math.max(1e-9, (Number(e.target.value) || 1) * 1e-6),
                  })
                }
                className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-0.5 font-mono text-white"
              />
            </div>
          )}

          {selectedComponent.type === 'zener' && (
            <div className="flex items-center gap-2">
              <label className="text-[11px] text-slate-300">Vz (V):</label>
              <input
                type="number"
                min={1.8}
                max={30}
                step={0.1}
                value={selectedComponent.value}
                onChange={(e) =>
                  onUpdateComponent(selectedComponent.id, { value: Math.max(1.8, Number(e.target.value) || 5.6) })
                }
                className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-0.5 font-mono text-white"
              />
            </div>
          )}

          {selectedComponent.type !== 'wire' && selectedComponent.pins.length === 2 && (
            <button
              onClick={() => onFlipComponent(selectedComponent.id)}
              className="flex items-center justify-center gap-1.5 py-1 px-2 rounded bg-slate-700 hover:bg-slate-600 text-slate-100"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" /> Flip Polarity / Pins
            </button>
          )}
        </div>
      )}
    </div>
  );
};
