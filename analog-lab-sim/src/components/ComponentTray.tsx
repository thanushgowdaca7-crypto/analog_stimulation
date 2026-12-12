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
          <div className="font-semibold text-blue-300">Capacitor (nF / µF)</div>
          <div className="text-[10px] text-slate-400">10nF, 0.1µF, 1µF, 22µF...</div>
        </button>

        <button
          onClick={() =>
            setActiveTool({ kind: 'place', type: 'inductor', value: 220e-6, span: 6, rotation: 0 })
          }
          className={`p-2 rounded-lg border text-left transition ${
            isPlace('inductor') ? 'bg-sky-700/80 border-sky-400' : 'bg-slate-800/80 border-slate-700 hover:bg-slate-800'
          }`}
        >
          <div className="font-semibold text-lime-300">Inductor (DIB / Choke)</div>
          <div className="text-[10px] text-slate-400">22µH, 220µH, 1mH...</div>
        </button>

        <button
          onClick={() =>
            setActiveTool({ kind: 'place', type: 'npn_sl100', value: 250, partNumber: 'SL100', span: 4, rotation: 0 })
          }
          className={`p-2 rounded-lg border text-left transition ${
            isPlace('npn_sl100') ? 'bg-sky-700/80 border-sky-400' : 'bg-slate-800/80 border-slate-700 hover:bg-slate-800'
          }`}
        >
          <div className="font-semibold text-cyan-300">NPN BJT (BC107/SL100)</div>
          <div className="text-[10px] text-slate-400">Pins: C–B–E (β selectable)</div>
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
          <div className="text-[10px] text-slate-400">TO-39 C–B–E (50V 0.5A)</div>
        </button>

        <button
          onClick={() =>
            setActiveTool({ kind: 'place', type: 'npn_tip122', value: 800, partNumber: 'TIP122', span: 4, rotation: 0 })
          }
          className={`p-2 rounded-lg border text-left transition ${
            isPlace('npn_tip122') ? 'bg-sky-700/80 border-sky-400' : 'bg-slate-800/80 border-slate-700 hover:bg-slate-800'
          }`}
        >
          <div className="font-semibold text-emerald-300">TIP122 Power NPN</div>
          <div className="text-[10px] text-slate-400">TO-220 Darlington (5A)</div>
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
            <div className="space-y-1.5">
              <div className="flex flex-wrap gap-1">
                {[100, 150, 220, 470, 598, 1000, 2470, 3000, 3750, 4510, 5570, 10000, 12000, 18000, 63800, 104700].map((v) => (
                  <button
                    key={v}
                    onClick={() => setActiveTool({ ...activeTool, value: v })}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                      activeTool.value === v ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-slate-700 text-slate-200'
                    }`}
                  >
                    {v >= 1000 ? `${Number((v / 1000).toFixed(2))}k` : v}Ω
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-400">Custom (Ω):</span>
                <input
                  type="number"
                  min={1}
                  step="any"
                  value={activeTool.value}
                  onChange={(e) => setActiveTool({ ...activeTool, value: Math.max(0.5, Number(e.target.value) || 1) })}
                  className="w-24 bg-slate-900 border border-slate-600 rounded px-1.5 py-0.5 font-mono text-[11px] text-white"
                />
              </div>
            </div>
          )}

          {activeTool.type === 'capacitor' && (
            <div className="space-y-1.5">
              <div className="flex flex-wrap gap-1">
                {[
                  { v: 2.62e-9, l: '2.62nF' },
                  { v: 10e-9, l: '10nF' },
                  { v: 10.47e-9, l: '10.47nF' },
                  { v: 43.6e-9, l: '43.6nF' },
                  { v: 0.1e-6, l: '0.1µF' },
                  { v: 0.354e-6, l: '0.35µF' },
                  { v: 1e-6, l: '1µF' },
                  { v: 2.34e-6, l: '2.34µF' },
                  { v: 10e-6, l: '10µF' },
                  { v: 22e-6, l: '22µF' },
                  { v: 26.64e-6, l: '26.6µF' },
                  { v: 470e-6, l: '470µF' },
                ].map((c) => (
                  <button
                    key={c.l}
                    onClick={() => setActiveTool({ ...activeTool, value: c.v })}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                      activeTool.value === c.v ? 'bg-blue-500 text-white font-bold' : 'bg-slate-700 text-slate-200'
                    }`}
                  >
                    {c.l}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-400">Custom (µF):</span>
                <input
                  type="number"
                  min={0.0001}
                  step="any"
                  value={Number((activeTool.value * 1e6).toFixed(5))}
                  onChange={(e) =>
                    setActiveTool({ ...activeTool, value: Math.max(1e-10, (Number(e.target.value) || 0.01) * 1e-6) })
                  }
                  className="w-24 bg-slate-900 border border-slate-600 rounded px-1.5 py-0.5 font-mono text-[11px] text-white"
                />
              </div>
            </div>
          )}

          {activeTool.type === 'inductor' && (
            <div className="space-y-1.5">
              <div className="flex flex-wrap gap-1">
                {[
                  { v: 22e-6, l: '22µH' },
                  { v: 47e-6, l: '47µH' },
                  { v: 100e-6, l: '100µH' },
                  { v: 220e-6, l: '220µH' },
                  { v: 470e-6, l: '470µH' },
                  { v: 1e-3, l: '1mH' },
                  { v: 10e-3, l: '10mH' },
                ].map((ind) => (
                  <button
                    key={ind.l}
                    onClick={() => setActiveTool({ ...activeTool, value: ind.v })}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                      activeTool.value === ind.v ? 'bg-lime-500 text-slate-950 font-bold' : 'bg-slate-700 text-slate-200'
                    }`}
                  >
                    {ind.l}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-400">Custom (µH):</span>
                <input
                  type="number"
                  min={0.1}
                  step="any"
                  value={Number((activeTool.value * 1e6).toFixed(2))}
                  onChange={(e) =>
                    setActiveTool({ ...activeTool, value: Math.max(1e-7, (Number(e.target.value) || 22) * 1e-6) })
                  }
                  className="w-24 bg-slate-900 border border-slate-600 rounded px-1.5 py-0.5 font-mono text-[11px] text-white"
                />
              </div>
            </div>
          )}

          {(activeTool.type === 'npn_sl100' || activeTool.type === 'pnp_sk100') && (
            <div className="space-y-1">
              <div className="text-[10px] text-slate-400">Transistor β (hFE) — Pins: C → B → E:</div>
              <div className="flex flex-wrap gap-1">
                {[150, 240, 250, 280].map((b) => (
                  <button
                    key={b}
                    onClick={() => setActiveTool({ ...activeTool, value: b })}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                      activeTool.value === b ? 'bg-cyan-500 text-slate-950 font-bold' : 'bg-slate-700 text-slate-200'
                    }`}
                  >
                    β={b}
                  </button>
                ))}
              </div>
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
                min={0.5}
                step="any"
                value={selectedComponent.value}
                onChange={(e) =>
                  onUpdateComponent(selectedComponent.id, { value: Math.max(0.5, Number(e.target.value) || 1) })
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
                min={0.0001}
                step="any"
                value={Number((selectedComponent.value * 1e6).toFixed(5))}
                onChange={(e) =>
                  onUpdateComponent(selectedComponent.id, {
                    value: Math.max(1e-10, (Number(e.target.value) || 0.01) * 1e-6),
                  })
                }
                className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-0.5 font-mono text-white"
              />
            </div>
          )}

          {selectedComponent.type === 'inductor' && (
            <div className="flex items-center gap-2">
              <label className="text-[11px] text-slate-300">µH:</label>
              <input
                type="number"
                min={0.1}
                step="any"
                value={Number((selectedComponent.value * 1e6).toFixed(2))}
                onChange={(e) =>
                  onUpdateComponent(selectedComponent.id, {
                    value: Math.max(1e-7, (Number(e.target.value) || 22) * 1e-6),
                  })
                }
                className="w-full bg-slate-900 border border-slate-600 rounded px-2 py-0.5 font-mono text-white"
              />
            </div>
          )}

          {(selectedComponent.type === 'npn_sl100' ||
            selectedComponent.type === 'pnp_sk100' ||
            selectedComponent.type === 'npn_tip122') && (
            <div className="flex items-center gap-2">
              <label className="text-[11px] text-slate-300">β (hFE):</label>
              <input
                type="number"
                min={10}
                max={2000}
                step={5}
                value={Math.round(selectedComponent.value || 150)}
                onChange={(e) =>
                  onUpdateComponent(selectedComponent.id, {
                    value: Math.max(10, Number(e.target.value) || 150),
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
