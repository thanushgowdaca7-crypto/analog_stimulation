import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Box, Cpu, Eraser, LayoutGrid, RotateCcw, Zap } from 'lucide-react';
import type {
  AnchorId,
  CroState,
  DmmState,
  DrbState,
  ExperimentId,
  PlacedComponent,
  PresetCircuit,
  RpsState,
  SigGenState,
  TransformerState,
} from './types/lab';
import { PRESET_CIRCUITS } from './data/presets';
import { runCircuitSimulation } from './engine/mnaSolver';
import { Breadboard, type ActiveTool } from './components/Breadboard';
import { LabBench3D } from './components/LabBench3D';
import { ComponentTray } from './components/ComponentTray';
import { Oscilloscope } from './components/Oscilloscope';
import { PowerSupply } from './components/PowerSupply';
import { Multimeter } from './components/Multimeter';
import { BenchSources } from './components/BenchSources';
import { LabManualPanel } from './components/LabManualPanel';
import { AmmetersPanel } from './components/AmmetersPanel';

const DEFAULT_RPS: RpsState = {
  powerOn: true,
  ch1Voltage: 2.0,
  ch1CurrentLimit: 0.5,
  ch1DisplayMode: 'CH1',
  ch1Inverted: false,
  ch2Voltage: 2.0,
  ch2CurrentLimit: 0.5,
  ch2DisplayMode: 'CH1',
  ch2Inverted: false,
  trackingSplitRail: false,
};

const DEFAULT_SIG: SigGenState = {
  powerOn: true,
  waveform: 'sine',
  frequency: 1000,
  amplitudeVpp: 8,
  dcOffset: 0,
};

const DEFAULT_XFMR: TransformerState = {
  powerOn: true,
  secondaryVrms: 12,
};

const DEFAULT_DRB: DrbState = {
  dials: [0, 0, 1, 0, 0],
};

const DEFAULT_CRO: CroState = {
  powerOn: true,
  ch1VoltsPerDiv: 2,
  ch2VoltsPerDiv: 2,
  ch1Coupling: 'DC',
  ch2Coupling: 'DC',
  ch1YPos: 0,
  ch2YPos: 0,
  timePerDiv: 0.0005,
  xPos: 0,
  mode: 'DUAL',
  triggerSource: 'CH1',
  triggerLevel: 0,
  intensity: 1,
  showMeasurements: true,
};

const DEFAULT_DMM: DmmState = {
  mode: 'DCV_20',
  hold: false,
  heldValue: null,
};

export function App() {
  const initialPreset = PRESET_CIRCUITS[0];

  const [experiment, setExperiment] = useState<ExperimentId>('clippers_clampers');
  const [activePresetId, setActivePresetId] = useState<string | null>(initialPreset.id);
  const [components, setComponents] = useState<PlacedComponent[]>(initialPreset.components);

  const [rps, setRps] = useState<RpsState>({ ...DEFAULT_RPS, ...initialPreset.rps });
  const [sigGen, setSigGen] = useState<SigGenState>({ ...DEFAULT_SIG, ...initialPreset.sigGen });
  const [transformer, setTransformer] = useState<TransformerState>({ ...DEFAULT_XFMR, ...initialPreset.transformer });
  const [drb, setDrb] = useState<DrbState>({ ...DEFAULT_DRB, ...initialPreset.drb });
  const [cro, setCro] = useState<CroState>({ ...DEFAULT_CRO, ...initialPreset.cro });
  const [dmm, setDmm] = useState<DmmState>(DEFAULT_DMM);

  const [activeTool, setActiveTool] = useState<ActiveTool>({ kind: 'select' });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingAnchor, setPendingAnchor] = useState<AnchorId | null>(null);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');

  const loadPreset = useCallback((preset: PresetCircuit) => {
    setExperiment(preset.experiment);
    setActivePresetId(preset.id);
    setComponents(preset.components.map((c) => ({ ...c, pins: [...c.pins] })));
    setRps({ ...DEFAULT_RPS, ...preset.rps });
    setSigGen({ ...DEFAULT_SIG, ...preset.sigGen });
    setTransformer({ ...DEFAULT_XFMR, ...preset.transformer });
    setDrb({ ...DEFAULT_DRB, ...preset.drb });
    setCro({ ...DEFAULT_CRO, ...preset.cro });
    setDmm({ ...DEFAULT_DMM, ...preset.dmm });
    setSelectedId(null);
    setPendingAnchor(null);
  }, []);

  const switchExperiment = (exp: ExperimentId) => {
    const first = PRESET_CIRCUITS.find((p) => p.experiment === exp);
    if (first) {
      loadPreset(first);
    } else {
      setExperiment(exp);
    }
  };

  // Real-time MNA Circuit Simulation
  const simResult = useMemo(() => {
    return runCircuitSimulation({
      experiment,
      components,
      rps,
      sigGen,
      transformer,
      drb,
      dmm,
      croTimePerDiv: cro.timePerDiv,
    });
  }, [experiment, components, rps, sigGen, transformer, drb, dmm, cro.timePerDiv]);

  const selectedComponent = useMemo(
    () => components.find((c) => c.id === selectedId) ?? null,
    [components, selectedId]
  );

  const nextLabel = (prefix: string) => {
    let idx = 1;
    while (components.some((c) => c.label === `${prefix}${idx}`)) idx++;
    return `${prefix}${idx}`;
  };

  const handlePlaceComponent = (pins: AnchorId[]) => {
    if (activeTool.kind !== 'place') return;
    const prefixMap: Record<string, string> = {
      resistor: 'R',
      capacitor: 'C',
      inductor: 'L',
      diode: 'D',
      zener: 'DZ',
      npn_sl100: 'Q',
      pnp_sk100: 'Q',
      npn_tip122: 'Q',
    };
    const newComp: PlacedComponent = {
      id: `comp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: activeTool.type,
      pins,
      value: activeTool.value,
      rotation: activeTool.rotation,
      label: nextLabel(prefixMap[activeTool.type] || 'X'),
      partNumber: activeTool.partNumber,
    };
    setComponents((prev) => [...prev, newComp]);
    setSelectedId(newComp.id);
    setActivePresetId(null);
  };

  const handleAnchorClickForWire = (anchor: AnchorId) => {
    if (activeTool.kind !== 'wire') return;
    if (!pendingAnchor) {
      setPendingAnchor(anchor);
      return;
    }
    if (pendingAnchor === anchor) {
      setPendingAnchor(null);
      return;
    }
    const newWire: PlacedComponent = {
      id: `wire_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'wire',
      pins: [pendingAnchor, anchor],
      value: 0,
      rotation: 0,
      label: nextLabel('W'),
      color: activeTool.color,
    };
    setComponents((prev) => [...prev, newWire]);
    setPendingAnchor(null);
    setActivePresetId(null);
  };

  const handleQuickDmmProbe = (anchor: AnchorId, probe: 'pos' | 'com') => {
    const instAnchor: AnchorId = probe === 'pos' ? 'inst:DMM_POS' : 'inst:DMM_COM';
    const color = probe === 'pos' ? '#ef4444' : '#1e293b';
    setComponents((prev) => {
      const filtered = prev.filter((c) => !(c.type === 'wire' && c.pins.includes(instAnchor)));
      return [
        ...filtered,
        {
          id: `dmm_wire_${probe}_${Date.now()}`,
          type: 'wire',
          pins: [instAnchor, anchor],
          value: 0,
          rotation: 0,
          label: probe === 'pos' ? 'DMM+' : 'DMM-',
          color,
        },
      ];
    });
  };

  const handleUpdateComponent = (id: string, patch: Partial<PlacedComponent>) => {
    setComponents((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const handleFlipComponent = (id: string) => {
    setComponents((prev) =>
      prev.map((c) =>
        c.id === id && c.pins.length === 2 ? { ...c, pins: [c.pins[1], c.pins[0]], rotation: (c.rotation + 180) % 360 } : c
      )
    );
  };

  const handleDeleteComponent = useCallback((id: string) => {
    setComponents((prev) => prev.filter((c) => c.id !== id));
    setSelectedId((curr) => (curr === id ? null : curr));
  }, []);

  const handleClearBreadboard = () => {
    setComponents([]);
    setSelectedId(null);
    setPendingAnchor(null);
    setActivePresetId(null);
  };

  const handleRotateTool = useCallback(() => {
    setActiveTool((t) => (t.kind === 'place' ? { ...t, rotation: (t.rotation + 90) % 360 } : t));
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'r' || e.key === 'R') {
        handleRotateTool();
      } else if (e.key === 'Escape') {
        setPendingAnchor(null);
        setActiveTool({ kind: 'select' });
        setSelectedId(null);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        handleDeleteComponent(selectedId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, handleDeleteComponent, handleRotateTool]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Navbar (solid bg avoids sticky backdrop-blur GPU readback lag during scroll) */}
      <header className="bg-slate-900 border-b border-slate-800 px-4 py-2.5 sticky top-0 z-20">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center font-black shadow">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-white leading-tight">
                BECAC302 Analog Circuits Virtual Lab
              </h1>
              <p className="text-[11px] text-slate-400">
                830-pt Breadboard • GW INSTEK GOS-630FC • Aplab TD3202M • Physitech 3MHz • DT9205A DMM • DRB
              </p>
            </div>
          </div>

          {/* 6 Lab Topic Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'clippers_clampers', label: '1. Clippers & Clampers' },
                { id: 'ce_amplifier', label: '3. CE & Feedback Amp' },
                { id: 'rc_phase_shift', label: '4. RC Phase Shift Osc' },
                { id: 'power_supply', label: '6. Power Supply' },
                { id: 'hartley_oscillator', label: '7. Hartley Oscillator' },
                { id: 'class_b_push_pull', label: '8. Class B Push-Pull' },
              ] as const
            ).map((topic) => (
              <button
                key={topic.id}
                onClick={() => switchExperiment(topic.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                  experiment === topic.id
                    ? 'bg-emerald-600 text-white border-emerald-400 shadow'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
              >
                {topic.label}
              </button>
            ))}
          </div>

          {/* View Mode + Quick Practice Actions */}
          <div className="flex items-center gap-2 text-xs">
            <div className="flex rounded-lg overflow-hidden border border-slate-700 bg-slate-800">
              <button
                onClick={() => setViewMode('3d')}
                className={`flex items-center gap-1 px-2.5 py-1.5 font-bold transition ${
                  viewMode === '3d' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Box className="w-3.5 h-3.5" /> 3D Lab Table
              </button>
              <button
                onClick={() => setViewMode('2d')}
                className={`flex items-center gap-1 px-2.5 py-1.5 font-bold transition ${
                  viewMode === '2d' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-700'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" /> 2D Classic
              </button>
            </div>
            <button
              onClick={handleClearBreadboard}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-semibold"
              title="Clear breadboard to wire the circuit yourself from scratch"
            >
              <Eraser className="w-3.5 h-3.5" /> Practice Blank Board
            </button>
            <button
              onClick={() => switchExperiment(experiment)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-600 text-white font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Preset
            </button>
          </div>
        </div>
      </header>

      {/* Main Workbench */}
      <main className="max-w-[1600px] w-full mx-auto p-3 sm:p-4 flex flex-col gap-4">
        {/* Live Diagnostics Bar */}
        {simResult.diagnostics.length > 0 && (
          <div className="bg-amber-950/60 border border-amber-600/60 rounded-xl px-3 py-2 flex items-center gap-2 text-xs text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {simResult.diagnostics.map((d, i) => (
                <span key={i}>{d}</span>
              ))}
            </div>
          </div>
        )}

        {/* Row 1: Component Tray + 3D Lab Table OR 2D Breadboard */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {(() => {
            const trayNode = (
              <ComponentTray
                activeTool={activeTool}
                setActiveTool={(t) => {
                  setActiveTool(t);
                  setPendingAnchor(null);
                }}
                selectedComponent={selectedComponent}
                onUpdateComponent={handleUpdateComponent}
                onFlipComponent={handleFlipComponent}
                onDeleteComponent={handleDeleteComponent}
                onClearBreadboard={handleClearBreadboard}
              />
            );
            return (
              <>
                <div className="xl:col-span-3">{trayNode}</div>
                <div className="xl:col-span-9">
                  {viewMode === '3d' ? (
                    <LabBench3D
                      components={components}
                      activeTool={activeTool}
                      selectedId={selectedId}
                      pendingAnchor={pendingAnchor}
                      simResult={simResult}
                      cro={cro}
                      setCro={setCro}
                      rps={rps}
                      setRps={setRps}
                      dmm={dmm}
                      setDmm={setDmm}
                      sigGen={sigGen}
                      setSigGen={setSigGen}
                      transformer={transformer}
                      setTransformer={setTransformer}
                      drb={drb}
                      setDrb={setDrb}
                      onSelectComponent={setSelectedId}
                      onPlaceComponent={handlePlaceComponent}
                      onAnchorClickForWire={handleAnchorClickForWire}
                      onQuickDmmProbe={handleQuickDmmProbe}
                      onRotateTool={handleRotateTool}
                      componentTray={trayNode}
                      onClearBreadboard={handleClearBreadboard}
                      onResetPreset={() => switchExperiment(experiment)}
                    />
                  ) : (
                    <Breadboard
                      components={components}
                      activeTool={activeTool}
                      selectedId={selectedId}
                      pendingAnchor={pendingAnchor}
                      simResult={simResult}
                      onSelectComponent={setSelectedId}
                      onPlaceComponent={handlePlaceComponent}
                      onAnchorClickForWire={handleAnchorClickForWire}
                      onQuickDmmProbe={handleQuickDmmProbe}
                      onRotateTool={handleRotateTool}
                    />
                  )}
                </div>
              </>
            );
          })()}
        </div>

        {/* Row 2: CRO + SS LAB RPS + DT9205A Multimeter + Signal Gen / Transformer / DRB */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <div className="xl:col-span-7 flex flex-col gap-4">
            <Oscilloscope cro={cro} setCro={setCro} simResult={simResult} />
            <PowerSupply rps={rps} setRps={setRps} simResult={simResult} />
          </div>

          <div className="xl:col-span-5 flex flex-col gap-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
              <div className="md:col-span-5">
                <Multimeter dmm={dmm} setDmm={setDmm} simResult={simResult} />
              </div>
              <div className="md:col-span-7">
                <div className="bg-slate-900 border border-slate-700 rounded-xl p-3 text-xs space-y-1.5">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                    <Cpu className="w-4 h-4" /> Live Bench Summary
                  </div>
                  <div className="text-slate-300 flex justify-between">
                    <span>Placed Parts / Wires:</span>
                    <span className="font-mono font-bold">
                      {components.filter((c) => c.type !== 'wire').length} parts /{' '}
                      {components.filter((c) => c.type === 'wire').length} wires
                    </span>
                  </div>
                  <div className="text-slate-300 flex justify-between">
                    <span>DRB Load Voltage (DC / RMS):</span>
                    <span className="font-mono font-bold text-amber-300">
                      {simResult.drbVoltageDc.toFixed(2)}V / {simResult.drbVoltageRms.toFixed(2)}V
                    </span>
                  </div>
                  <div className="text-slate-300 flex justify-between">
                    <span>DRB Load Current (RMS):</span>
                    <span className="font-mono font-bold text-cyan-300">
                      {simResult.drbCurrentMa.toFixed(1)} mA
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 pt-1 border-t border-slate-800">
                    Tip: Press <kbd className="px-1 bg-slate-800 rounded">R</kbd> to rotate component,{' '}
                    <kbd className="px-1 bg-slate-800 rounded">Del</kbd> to remove,{' '}
                    <kbd className="px-1 bg-slate-800 rounded">Esc</kbd> to cancel tool.
                  </div>
                </div>
              </div>
            </div>

            <BenchSources
              sigGen={sigGen}
              setSigGen={setSigGen}
              transformer={transformer}
              setTransformer={setTransformer}
              drb={drb}
              setDrb={setDrb}
              simResult={simResult}
            />

            <AmmetersPanel simResult={simResult} rps={rps} drb={drb} />
          </div>
        </div>

        {/* Row 3: Lab Manual Presets, Design Calculator, Observation Table & Viva Questions */}
        <LabManualPanel
          experiment={experiment}
          presets={PRESET_CIRCUITS}
          activePresetId={activePresetId}
          onLoadPreset={loadPreset}
          simResult={simResult}
          rps={rps}
          drb={drb}
          sigGen={sigGen}
        />
      </main>
    </div>
  );
}

export default App;
