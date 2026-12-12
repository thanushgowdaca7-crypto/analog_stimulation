import React, { useMemo, useState } from 'react';
import type {
  AnchorId,
  CircuitWaveformResult,
  ComponentType,
  InstrumentTerminalId,
  PlacedComponent,
  WireColor,
} from '../types/lab';
import { formatHoleLabel, getStripKey } from '../engine/netlist';

export type ActiveTool =
  | { kind: 'select' }
  | { kind: 'wire'; color: WireColor }
  | { kind: 'place'; type: ComponentType; value: number; partNumber?: string; span: number; rotation: number };

interface BreadboardProps {
  components: PlacedComponent[];
  activeTool: ActiveTool;
  selectedId: string | null;
  pendingAnchor: AnchorId | null;
  simResult: CircuitWaveformResult;
  onSelectComponent: (id: string | null) => void;
  onPlaceComponent: (pins: AnchorId[]) => void;
  onAnchorClickForWire: (anchor: AnchorId) => void;
  onQuickDmmProbe: (anchor: AnchorId, probe: 'pos' | 'com') => void;
  onRotateTool: () => void;
}

const COLS = 52;
const RAIL_COLS = 50; // grouped in 10 blocks of 5
const PITCH = 18;
const LEFT_PAD = 42;

// Vertical coordinates for rows
const ROW_Y: Record<string, number> = {
  'top+': 24,
  'top-': 42,
  a: 78,
  b: 96,
  c: 114,
  d: 132,
  e: 150,
  f: 186,
  g: 204,
  h: 222,
  i: 240,
  j: 258,
  'bot+': 294,
  'bot-': 312,
};

const ALL_ROWS = ['top+', 'top-', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'bot+', 'bot-'];

// Instrument dock strip across the top of the breadboard SVG so users can click-wire directly to any instrument jack!
export const BENCH_TERMINALS: { id: InstrumentTerminalId; label: string; color: string; x: number; y: number }[] = [
  { id: 'RPS_CH1_POS', label: 'RPS1 +', color: '#ef4444', x: 56, y: -28 },
  { id: 'RPS_CH1_NEG', label: 'RPS1 -', color: '#1e293b', x: 118, y: -28 },
  { id: 'RPS_CH2_POS', label: 'RPS2 +', color: '#ef4444', x: 184, y: -28 },
  { id: 'RPS_CH2_NEG', label: 'RPS2 -', color: '#1e293b', x: 246, y: -28 },
  { id: 'SIG_POS', label: 'SIG +', color: '#eab308', x: 320, y: -28 },
  { id: 'SIG_GND', label: 'SIG GND', color: '#1e293b', x: 386, y: -28 },
  { id: 'XFMR_A', label: 'XFMR A', color: '#f59e0b', x: 460, y: -28 },
  { id: 'XFMR_B', label: 'XFMR B', color: '#3b82f6', x: 526, y: -28 },
  { id: 'DRB_A', label: 'DRB A', color: '#10b981', x: 600, y: -28 },
  { id: 'DRB_B', label: 'DRB B', color: '#475569', x: 664, y: -28 },
  { id: 'CRO_CH1', label: 'CRO CH1', color: '#3b82f6', x: 736, y: -28 },
  { id: 'CRO_CH2', label: 'CRO CH2', color: '#22c55e', x: 804, y: -28 },
  { id: 'CRO_GND', label: 'CRO GND', color: '#1e293b', x: 872, y: -28 },
  { id: 'DMM_POS', label: 'DMM +', color: '#dc2626', x: 942, y: -28 },
  { id: 'DMM_COM', label: 'DMM COM', color: '#334155', x: 1006, y: -28 },
];

// Bottom dock for 2 DC Ammeters (Red = +, Black = -) + 1 AC Ammeter
export const METER_TERMINALS: { id: InstrumentTerminalId; label: string; color: string; x: number; y: number }[] = [
  { id: 'AMM1_POS', label: 'DC mA1 +', color: '#ef4444', x: 260, y: 362 },
  { id: 'AMM1_NEG', label: 'DC mA1 -', color: '#18181b', x: 340, y: 362 },
  { id: 'AMM2_POS', label: 'DC mA2 +', color: '#ef4444', x: 440, y: 362 },
  { id: 'AMM2_NEG', label: 'DC mA2 -', color: '#18181b', x: 520, y: 362 },
  { id: 'AMM_AC_POS', label: 'AC mA +', color: '#06b6d4', x: 620, y: 362 },
  { id: 'AMM_AC_NEG', label: 'AC mA -', color: '#0e7490', x: 700, y: 362 },
];

function getRailX(col: number): number {
  // 10 groups of 5 holes with slightly extra gap between groups
  const group = Math.floor((col - 1) / 5);
  return LEFT_PAD + 14 + (col - 1) * PITCH + group * 6;
}

export function getAnchorXY(anchor: AnchorId): { x: number; y: number } {
  if (anchor.startsWith('inst:')) {
    const tid = anchor.slice(5);
    const topMatch = BENCH_TERMINALS.find((t) => t.id === tid);
    if (topMatch) return { x: topMatch.x, y: topMatch.y };
    const botMatch = METER_TERMINALS.find((t) => t.id === tid);
    if (botMatch) return { x: botMatch.x, y: botMatch.y };
    return { x: 40, y: -28 };
  }
  const [, row, colStr] = anchor.split(':');
  const col = parseInt(colStr, 10) || 1;
  const y = ROW_Y[row] ?? 100;
  if (row === 'top+' || row === 'top-' || row === 'bot+' || row === 'bot-') {
    return { x: getRailX(col), y };
  }
  return { x: LEFT_PAD + (col - 1) * PITCH, y };
}

function getResistorBands(ohms: number): [string, string, string, string] {
  const digitColors = [
    '#18181b', // 0 black
    '#78350f', // 1 brown
    '#dc2626', // 2 red
    '#f97316', // 3 orange
    '#eab308', // 4 yellow
    '#16a34a', // 5 green
    '#2563eb', // 6 blue
    '#9333ea', // 7 violet
    '#71717a', // 8 grey
    '#f8fafc', // 9 white
  ];
  if (ohms < 1) return ['#78350f', '#18181b', '#eab308', '#d4af37'];
  const exp = Math.floor(Math.log10(ohms));
  const norm = ohms / Math.pow(10, exp - 1);
  const rounded = Math.round(norm);
  const d1 = Math.min(9, Math.max(0, Math.floor(rounded / 10)));
  const d2 = Math.min(9, Math.max(0, rounded % 10));
  const mult = Math.min(9, Math.max(0, exp - 1));
  return [digitColors[d1], digitColors[d2], digitColors[mult], '#d4af37'];
}

export function formatComponentValue(comp: PlacedComponent): string {
  if (comp.type === 'resistor') {
    if (comp.value >= 1e6) return `${Number((comp.value / 1e6).toFixed(2))}MΩ`;
    if (comp.value >= 1e3) return `${Number((comp.value / 1e3).toFixed(2))}kΩ`;
    return `${Number(comp.value.toFixed(1))}Ω`;
  }
  if (comp.type === 'capacitor') {
    if (comp.value >= 1e-3) return `${Number((comp.value * 1e3).toFixed(2))}mF`;
    if (comp.value >= 1e-6) return `${Number((comp.value * 1e6).toFixed(2))}µF`;
    return `${Number((comp.value * 1e9).toFixed(2))}nF`;
  }
  if (comp.type === 'inductor') {
    if (comp.value >= 1) return `${Number(comp.value.toFixed(2))}H`;
    if (comp.value >= 1e-3) return `${Number((comp.value * 1e3).toFixed(2))}mH`;
    return `${Number((comp.value * 1e6).toFixed(1))}µH`;
  }
  if (comp.type === 'zener') return `${comp.value}V Z`;
  if (comp.type === 'diode') return comp.partNumber || '1N4007';
  if (comp.type === 'npn_sl100') return `${comp.partNumber || 'SL100'} β${Math.round(comp.value || 150)}`;
  if (comp.type === 'pnp_sk100') return `${comp.partNumber || 'SK100'} β${Math.round(comp.value || 150)}`;
  if (comp.type === 'npn_tip122') return 'TIP122';
  return comp.label;
}

function computeCandidatePins(
  hole: AnchorId,
  tool: Extract<ActiveTool, { kind: 'place' }>
): AnchorId[] | null {
  if (!hole.startsWith('bb:')) return null;
  const [, row, colStr] = hole.split(':');
  const col = parseInt(colStr, 10);
  const mainRows = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
  const rowIdx = mainRows.indexOf(row);
  if (rowIdx === -1) return null;

  const isBjt = tool.type === 'npn_sl100' || tool.type === 'pnp_sk100' || tool.type === 'npn_tip122';

  if (isBjt) {
    // 3 pins C, B, E spaced by 2 columns horizontally (or 1 col)
    const step = 2;
    if (tool.rotation === 0) {
      if (col + 2 * step > COLS) return null;
      return [`bb:${row}:${col}`, `bb:${row}:${col + step}`, `bb:${row}:${col + 2 * step}`];
    }
    if (tool.rotation === 180) {
      if (col + 2 * step > COLS) return null;
      return [`bb:${row}:${col + 2 * step}`, `bb:${row}:${col + step}`, `bb:${row}:${col}`];
    }
    // Vertical across rows
    if (rowIdx + 2 >= mainRows.length) return null;
    if (tool.rotation === 90) {
      return [`bb:${mainRows[rowIdx]}:${col}`, `bb:${mainRows[rowIdx + 1]}:${col}`, `bb:${mainRows[rowIdx + 2]}:${col}`];
    }
    return [`bb:${mainRows[rowIdx + 2]}:${col}`, `bb:${mainRows[rowIdx + 1]}:${col}`, `bb:${mainRows[rowIdx]}:${col}`];
  }

  // 2-pin component
  const span = Math.max(2, tool.span);
  if (tool.rotation === 0 || tool.rotation === 180) {
    if (col + span > COLS) return null;
    const p1 = `bb:${row}:${col}`;
    const p2 = `bb:${row}:${col + span}`;
    return tool.rotation === 0 ? [p1, p2] : [p2, p1];
  } else {
    // Vertical: bridge across center trench if near d/e, else +3 rows
    let r2Idx = rowIdx + 3;
    if (row === 'd') r2Idx = mainRows.indexOf('g');
    else if (row === 'e') r2Idx = mainRows.indexOf('f');
    if (r2Idx >= mainRows.length) r2Idx = rowIdx - 3;
    if (r2Idx < 0) return null;
    const p1 = `bb:${row}:${col}`;
    const p2 = `bb:${mainRows[r2Idx]}:${col}`;
    return tool.rotation === 90 ? [p1, p2] : [p2, p1];
  }
}

interface HoleMeta {
  anchor: AnchorId;
  row: string;
  col: number;
  x: number;
  y: number;
  strip: string;
}

const STATIC_HOLES: HoleMeta[] = [];
const HOLES_BY_STRIP = new Map<string, HoleMeta[]>();
for (const row of ALL_ROWS) {
  const isRail = row.includes('+') || row.includes('-');
  const count = isRail ? RAIL_COLS : COLS;
  for (let col = 1; col <= count; col++) {
    const anchor: AnchorId = `bb:${row}:${col}`;
    const y = ROW_Y[row] ?? 100;
    const x = isRail ? getRailX(col) : LEFT_PAD + (col - 1) * PITCH;
    const strip = getStripKey(anchor);
    const meta: HoleMeta = { anchor, row, col, x, y, strip };
    STATIC_HOLES.push(meta);
    const arr = HOLES_BY_STRIP.get(strip);
    if (arr) arr.push(meta);
    else HOLES_BY_STRIP.set(strip, [meta]);
  }
}

function findNearestBbHole(x: number, y: number): AnchorId | null {
  if (x < 18 || x > 988 || y < 12 || y > 326) return null;
  let best: AnchorId | null = null;
  let bestD2 = 81; // 9px radius
  for (const h of STATIC_HOLES) {
    const dx = x - h.x;
    const dy = y - h.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = h.anchor;
    }
  }
  return best;
}

const StaticBreadboardBase = React.memo(() => (
  <g>
    {/* Breadboard ABS Plastic Base */}
    <rect x={10} y={4} width={985} height={330} rx={12} fill="#f4f1ea" stroke="#cbd5e1" strokeWidth={2} />
    {/* Center DIP trench */}
    <rect x={28} y={161} width={950} height={14} rx={2} fill="#e2ddd3" stroke="#d1cbc0" strokeWidth={1} />

    {/* Power Rail Stripes */}
    <line x1={38} y1={14} x2={966} y2={14} stroke="#ef4444" strokeWidth={2} />
    <line x1={38} y1={52} x2={966} y2={52} stroke="#3b82f6" strokeWidth={2} />
    <line x1={38} y1={284} x2={966} y2={284} stroke="#ef4444" strokeWidth={2} />
    <line x1={38} y1={322} x2={966} y2={322} stroke="#3b82f6" strokeWidth={2} />

    <text x={22} y={28} fontSize={12} fontWeight="bold" fill="#ef4444">+</text>
    <text x={23} y={46} fontSize={12} fontWeight="bold" fill="#3b82f6">−</text>
    <text x={22} y={298} fontSize={12} fontWeight="bold" fill="#ef4444">+</text>
    <text x={23} y={316} fontSize={12} fontWeight="bold" fill="#3b82f6">−</text>

    {/* Row Letters */}
    {['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].map((r) => (
      <text key={r} x={22} y={ROW_Y[r] + 3.5} fontSize={10} fontFamily="monospace" fill="#64748b" fontWeight="bold">
        {r}
      </text>
    ))}

    {/* Column Numbers */}
    {Array.from({ length: COLS }, (_, i) => i + 1).map((c) =>
      c === 1 || c % 5 === 0 ? (
        <g key={c}>
          <text x={LEFT_PAD + (c - 1) * PITCH} y={66} textAnchor="middle" fontSize={8.5} fontFamily="monospace" fill="#64748b">
            {c}
          </text>
          <text x={LEFT_PAD + (c - 1) * PITCH} y={274} textAnchor="middle" fontSize={8.5} fontFamily="monospace" fill="#64748b">
            {c}
          </text>
        </g>
      ) : null
    )}

    {/* 660 Static Hole Sockets */}
    {STATIC_HOLES.map((h) => (
      <rect
        key={h.anchor}
        x={h.x - 3.2}
        y={h.y - 3.2}
        width={6.4}
        height={6.4}
        rx={1.2}
        fill="#1e293b"
        stroke="#94a3b8"
        strokeWidth={0.5}
      />
    ))}
  </g>
));

export const Breadboard: React.FC<BreadboardProps> = ({
  components,
  activeTool,
  selectedId,
  pendingAnchor,
  simResult,
  onSelectComponent,
  onPlaceComponent,
  onAnchorClickForWire,
  onQuickDmmProbe,
  onRotateTool,
}) => {
  const [hoveredHole, setHoveredHole] = useState<AnchorId | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);

  const hoveredStrip = hoveredHole ? getStripKey(hoveredHole) : null;

  const ghostPins = useMemo(() => {
    if (activeTool.kind !== 'place' || !hoveredHole) return null;
    return computeCandidatePins(hoveredHole, activeTool);
  }, [activeTool, hoveredHole]);

  const hoveredVoltage = hoveredStrip ? simResult.nodeVoltages[hoveredStrip] : undefined;

  const handleHoleClick = (anchor: AnchorId, e: React.MouseEvent) => {
    e.stopPropagation();
    if (e.shiftKey) {
      onQuickDmmProbe(anchor, 'pos');
      return;
    }
    if (e.altKey) {
      onQuickDmmProbe(anchor, 'com');
      return;
    }
    if (activeTool.kind === 'wire') {
      onAnchorClickForWire(anchor);
      return;
    }
    if (activeTool.kind === 'place') {
      const pins = computeCandidatePins(anchor, activeTool);
      if (pins) onPlaceComponent(pins);
      return;
    }
    onSelectComponent(null);
  };

  const wires = components.filter((c) => c.type === 'wire');
  const bodyComps = components.filter((c) => c.type !== 'wire');

  const renderTwoPinBody = (comp: PlacedComponent, isGhost = false) => {
    const p1 = getAnchorXY(comp.pins[0]);
    const p2 = getAnchorXY(comp.pins[1]);
    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    const len = Math.hypot(dx, dy);
    const isSelected = !isGhost && selectedId === comp.id;

    return (
      <g
        key={comp.id}
        opacity={isGhost ? 0.55 : 1}
        style={{ cursor: isGhost ? 'crosshair' : 'pointer' }}
        onClick={(e) => {
          if (isGhost) return;
          e.stopPropagation();
          onSelectComponent(comp.id);
        }}
      >
        {/* Bare metal leads */}
        <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#94a3b8" strokeWidth={2.4} strokeLinecap="round" />
        <circle cx={p1.x} cy={p1.y} r={2.8} fill="#cbd5e1" stroke="#475569" strokeWidth={0.8} />
        <circle cx={p2.x} cy={p2.y} r={2.8} fill="#cbd5e1" stroke="#475569" strokeWidth={0.8} />

        <g transform={`translate(${mx}, ${my}) rotate(${angle})`}>
          {isSelected && (
            <rect
              x={-Math.min(26, len * 0.42)}
              y={-13}
              width={Math.min(52, len * 0.84)}
              height={26}
              rx={5}
              fill="none"
              stroke="#38bdf8"
              strokeWidth={2}
              strokeDasharray="3 2"
            />
          )}

          {comp.type === 'resistor' && (() => {
            const [b1, b2, b3, b4] = getResistorBands(comp.value);
            const bw = Math.min(34, Math.max(22, len * 0.55));
            return (
              <g>
                <rect x={-bw / 2} y={-6} width={bw} height={12} rx={4} fill="#e7c697" stroke="#92400e" strokeWidth={0.9} />
                <rect x={-bw / 2 + 4} y={-6} width={3} height={12} fill={b1} />
                <rect x={-bw / 2 + 9} y={-6} width={3} height={12} fill={b2} />
                <rect x={-bw / 2 + 14} y={-6} width={3} height={12} fill={b3} />
                <rect x={bw / 2 - 6} y={-6} width={3} height={12} fill={b4} />
              </g>
            );
          })()}

          {comp.type === 'diode' && (
            <g>
              {/* DO-41 black cylinder; pin[0]=Anode (-x), pin[1]=Cathode (+x) */}
              <rect x={-14} y={-6.5} width={28} height={13} rx={2} fill="#18181b" stroke="#52525b" strokeWidth={0.9} />
              {/* Silver cathode band near pin[1] (+x) */}
              <rect x={7} y={-6.5} width={4.5} height={13} fill="#e2e8f0" />
              <text x={-9} y={2.5} fontSize={7} fill="#94a3b8" fontWeight="bold">A</text>
              <text x={11.5} y={2.5} fontSize={7} fill="#e2e8f0" fontWeight="bold">K</text>
            </g>
          )}

          {comp.type === 'zener' && (
            <g>
              {/* DO-41 orange/glass Zener body; pin[0]=Anode (-x), pin[1]=Cathode (+x) */}
              <rect x={-14} y={-6.5} width={28} height={13} rx={2} fill="#ea580c" stroke="#9a3412" strokeWidth={0.9} />
              <rect x={7} y={-6.5} width={4.5} height={13} fill="#09090b" />
              <text x={-11} y={2.5} fontSize={6.5} fill="#fff7ed" fontWeight="bold">Z</text>
            </g>
          )}

          {comp.type === 'capacitor' &&
            (comp.value < 0.5e-6 ? (
              <g>
                {/* Ceramic / Polyester disc capacitor for nF range */}
                <ellipse cx={0} cy={0} rx={12} ry={8} fill="#d97706" stroke="#92400e" strokeWidth={1} />
                <text x={0} y={2.5} textAnchor="middle" fontSize={6.5} fill="#fef3c7" fontWeight="bold">
                  C
                </text>
              </g>
            ) : (
              <g>
                {/* Electrolytic cap: pin[0]=+ (-x), pin[1]=- (+x) */}
                <rect x={-15} y={-8} width={30} height={16} rx={3} fill="#1d4ed8" stroke="#1e3a8a" strokeWidth={1} />
                <rect x={8} y={-8} width={6} height={16} rx={1} fill="#bfdbfe" />
                <text x={-11} y={3} fontSize={9} fill="#ffffff" fontWeight="bold">+</text>
                <text x={9.5} y={3} fontSize={9} fill="#1e3a8a" fontWeight="bold">-</text>
              </g>
            ))}

          {comp.type === 'inductor' && (
            <g>
              {/* Axial molded RF choke / inductor coil */}
              <rect x={-15} y={-6.5} width={30} height={13} rx={4} fill="#15803d" stroke="#14532d" strokeWidth={0.9} />
              <path
                d="M -11 0 Q -8 -7 -5 0 Q -2 -7 1 0 Q 4 -7 7 0 Q 10 -7 12 0"
                fill="none"
                stroke="#fde047"
                strokeWidth={1.6}
              />
            </g>
          )}
        </g>

        {/* Component tag pill */}
        <g transform={`translate(${mx}, ${my - 13})`}>
          <rect x={-22} y={-8} width={44} height={12} rx={3} fill="rgba(15,23,42,0.85)" />
          <text x={0} y={0.5} textAnchor="middle" fontSize={7.5} fill="#f8fafc" fontFamily="monospace">
            {comp.label}:{formatComponentValue(comp)}
          </text>
        </g>
      </g>
    );
  };

  const renderBjtBody = (comp: PlacedComponent, isGhost = false) => {
    const pc = getAnchorXY(comp.pins[0]);
    const pb = getAnchorXY(comp.pins[1]);
    const pe = getAnchorXY(comp.pins[2]);
    const cx = (pc.x + pb.x + pe.x) / 3;
    const cy = (pc.y + pb.y + pe.y) / 3;
    const isSelected = !isGhost && selectedId === comp.id;
    const isTip = comp.type === 'npn_tip122';
    const isPnp = comp.type === 'pnp_sk100';

    return (
      <g
        key={comp.id}
        opacity={isGhost ? 0.55 : 1}
        style={{ cursor: isGhost ? 'crosshair' : 'pointer' }}
        onClick={(e) => {
          if (isGhost) return;
          e.stopPropagation();
          onSelectComponent(comp.id);
        }}
      >
        {/* 3 legs to C, B, E holes */}
        <line x1={cx} y1={cy - 4} x2={pc.x} y2={pc.y} stroke="#94a3b8" strokeWidth={2.2} />
        <line x1={cx} y1={cy - 4} x2={pb.x} y2={pb.y} stroke="#94a3b8" strokeWidth={2.2} />
        <line x1={cx} y1={cy - 4} x2={pe.x} y2={pe.y} stroke="#94a3b8" strokeWidth={2.2} />

        {/* Pin badges */}
        {[
          { p: pc, t: 'C', col: '#ef4444' },
          { p: pb, t: 'B', col: '#eab308' },
          { p: pe, t: 'E', col: '#22c55e' },
        ].map((item, idx) => (
          <g key={idx} transform={`translate(${item.p.x}, ${item.p.y})`}>
            <circle r={4.5} fill={item.col} stroke="#0f172a" strokeWidth={0.8} />
            <text y={2.2} textAnchor="middle" fontSize={6.5} fontWeight="bold" fill="#fff">
              {item.t}
            </text>
          </g>
        ))}

        {/* Package Graphic */}
        <g transform={`translate(${cx}, ${cy - 14})`}>
          {isSelected && (
            <circle r={18} fill="none" stroke="#38bdf8" strokeWidth={2} strokeDasharray="3 2" />
          )}
          {isTip ? (
            // TO-220 package
            <g>
              <rect x={-13} y={-14} width={26} height={8} fill="#cbd5e1" stroke="#475569" strokeWidth={0.8} />
              <circle cx={0} cy={-10} r={2.3} fill="#334155" />
              <rect x={-13} y={-6} width={26} height={15} rx={1.5} fill="#18181b" stroke="#52525b" strokeWidth={0.9} />
              <text y={4} textAnchor="middle" fontSize={6.5} fill="#f8fafc" fontWeight="bold">
                TIP122
              </text>
            </g>
          ) : (
            // TO-39 metal can (SL100 / SK100) with emitter locating tab
            <g>
              {/* Emitter tab pointing toward pe */}
              <rect
                x={pe.x >= cx ? 9 : -15}
                y={-2}
                width={6}
                height={4}
                rx={1}
                fill="#cbd5e1"
                stroke="#475569"
                strokeWidth={0.8}
              />
              <circle
                r={12}
                fill={isPnp ? 'url(#metalCanPnp)' : 'url(#metalCanNpn)'}
                stroke={isPnp ? '#7c3aed' : '#0284c7'}
                strokeWidth={1.5}
              />
              <text y={-1} textAnchor="middle" fontSize={6.5} fill="#0f172a" fontWeight="bold">
                {isPnp ? 'SK100' : 'SL100'}
              </text>
              <text y={6.5} textAnchor="middle" fontSize={5.5} fill="#334155" fontWeight="bold">
                {isPnp ? 'PNP' : 'NPN'}
              </text>
            </g>
          )}
          <rect x={-16} y={-24} width={32} height={10} rx={2} fill="rgba(15,23,42,0.85)" />
          <text y={-16.5} textAnchor="middle" fontSize={7} fill="#f8fafc" fontFamily="monospace">
            {comp.label}
          </text>
        </g>
      </g>
    );
  };

  return (
    <div className="relative bg-slate-900/90 border border-slate-700 rounded-xl p-2 shadow-inner overflow-x-auto">
      <div className="flex items-center justify-between px-2 pb-1.5 text-xs text-slate-300">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-amber-300">830-Point Solderless Breadboard</span>
          <span className="text-slate-400">
            {hoveredHole ? (
              <>
                Hole <span className="text-white font-mono">{formatHoleLabel(hoveredHole)}</span>
                {hoveredVoltage && (
                  <span className="ml-2 text-emerald-400 font-mono">
                    DC: {hoveredVoltage.dc.toFixed(2)}V | Vpp: {(hoveredVoltage.max - hoveredVoltage.min).toFixed(2)}V
                  </span>
                )}
              </>
            ) : (
              'Hover any hole to inspect strip & voltage • Shift+Click = DMM+, Alt+Click = DMM COM'
            )}
          </span>
        </div>
        {activeTool.kind === 'place' && (
          <button
            onClick={onRotateTool}
            className="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium"
          >
            Rotate (R) • {activeTool.rotation}°
          </button>
        )}
      </div>

      <svg
        viewBox="0 -48 1055 432"
        className="w-full select-none"
        style={{ cursor: activeTool.kind === 'select' ? 'default' : 'crosshair' }}
        onMouseMove={(e) => {
          const svg = e.currentTarget;
          const pt = svg.createSVGPoint();
          pt.x = e.clientX;
          pt.y = e.clientY;
          const ctm = svg.getScreenCTM();
          if (ctm) {
            const loc = pt.matrixTransform(ctm.inverse());
            if (activeTool.kind === 'wire' && pendingAnchor) {
              setCursorPos({ x: loc.x, y: loc.y });
            }
            const nearest = findNearestBbHole(loc.x, loc.y);
            if (nearest !== hoveredHole) {
              setHoveredHole(nearest);
            }
          }
        }}
        onMouseLeave={() => {
          if (hoveredHole !== null) setHoveredHole(null);
        }}
        onClick={(e) => {
          const svg = e.currentTarget;
          const pt = svg.createSVGPoint();
          pt.x = e.clientX;
          pt.y = e.clientY;
          const ctm = svg.getScreenCTM();
          if (ctm) {
            const loc = pt.matrixTransform(ctm.inverse());
            const nearest = findNearestBbHole(loc.x, loc.y);
            if (nearest) {
              handleHoleClick(nearest, e);
              return;
            }
          }
          if (activeTool.kind === 'select') onSelectComponent(null);
        }}
      >
        <defs>
          <radialGradient id="metalCanNpn" cx="35%" cy="35%" r="70%">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="65%" stopColor="#cbd5e1" />
            <stop offset="100%" stopColor="#64748b" />
          </radialGradient>
          <radialGradient id="metalCanPnp" cx="35%" cy="35%" r="70%">
            <stop offset="0%" stopColor="#faf5ff" />
            <stop offset="65%" stopColor="#d8b4fe" />
            <stop offset="100%" stopColor="#7e22ce" />
          </radialGradient>
        </defs>

        {/* Top Instrument Patch Dock */}
        <rect x={10} y={-44} width={1035} height={34} rx={8} fill="#0f172a" stroke="#334155" />
        {BENCH_TERMINALS.map((term) => {
          const anchor: AnchorId = `inst:${term.id}`;
          const isPending = pendingAnchor === anchor;
          const isWireMode = activeTool.kind === 'wire';
          return (
            <g
              key={term.id}
              transform={`translate(${term.x}, ${term.y})`}
              style={{ cursor: isWireMode ? 'crosshair' : 'pointer' }}
              onClick={(e) => handleHoleClick(anchor, e)}
              onMouseEnter={() => setHoveredHole(anchor)}
              onMouseLeave={() => setHoveredHole(null)}
            >
              <circle
                r={isPending ? 10 : 8}
                fill={term.color}
                stroke={isPending ? '#fde047' : '#e2e8f0'}
                strokeWidth={isPending ? 2.5 : 1.4}
              />
              <circle r={3} fill="#09090b" />
              <text y={16} textAnchor="middle" fontSize={7.5} fill="#cbd5e1" fontFamily="monospace" fontWeight="bold">
                {term.label}
              </text>
            </g>
          );
        })}

        <StaticBreadboardBase />

        {/* Lightweight Highlight Overlay for Active Strip, Ghost Pins, and Pending Wire */}
        {hoveredStrip &&
          (HOLES_BY_STRIP.get(hoveredStrip) ?? []).map((h) => (
            <circle key={`hl_${h.anchor}`} cx={h.x} cy={h.y} r={6.5} fill="rgba(56, 189, 248, 0.35)" pointerEvents="none" />
          ))}
        {ghostPins?.map((pin) => {
          const p = getAnchorXY(pin);
          return (
            <circle
              key={`gh_${pin}`}
              cx={p.x}
              cy={p.y}
              r={6.5}
              fill="rgba(34, 197, 94, 0.45)"
              stroke="#16a34a"
              strokeWidth={1.5}
              pointerEvents="none"
            />
          );
        })}
        {pendingAnchor && pendingAnchor.startsWith('bb:') && (() => {
          const p = getAnchorXY(pendingAnchor);
          return <circle cx={p.x} cy={p.y} r={7} fill="none" stroke="#eab308" strokeWidth={2} pointerEvents="none" />;
        })()}

        {/* Bottom Ammeter Dock */}
        <rect x={210} y={342} width={540} height={36} rx={8} fill="#0f172a" stroke="#334155" />
        {METER_TERMINALS.map((term) => {
          const anchor: AnchorId = `inst:${term.id}`;
          const isPending = pendingAnchor === anchor;
          return (
            <g
              key={term.id}
              transform={`translate(${term.x}, ${term.y})`}
              style={{ cursor: activeTool.kind === 'wire' ? 'crosshair' : 'pointer' }}
              onClick={(e) => handleHoleClick(anchor, e)}
              onMouseEnter={() => setHoveredHole(anchor)}
              onMouseLeave={() => setHoveredHole(null)}
            >
              <circle
                r={isPending ? 9 : 7.5}
                fill={term.color}
                stroke={isPending ? '#fde047' : '#e2e8f0'}
                strokeWidth={isPending ? 2.5 : 1.4}
              />
              <circle r={2.5} fill="#09090b" />
              <text y={15} textAnchor="middle" fontSize={7.5} fill="#cbd5e1" fontFamily="monospace" fontWeight="bold">
                {term.label}
              </text>
            </g>
          );
        })}

        {/* Placed Wires */}
        {wires.map((wire) => {
          if (wire.pins.length < 2) return null;
          const p1 = getAnchorXY(wire.pins[0]);
          const p2 = getAnchorXY(wire.pins[1]);
          const mx = (p1.x + p2.x) / 2;
          const my = (p1.y + p2.y) / 2;
          const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
          const arc = Math.min(48, Math.max(12, dist * 0.22));
          // Curve gently upward/outward
          const ctrlX = mx;
          const ctrlY = my - arc;
          const isSel = selectedId === wire.id;
          return (
            <g
              key={wire.id}
              style={{ cursor: 'pointer' }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectComponent(wire.id);
              }}
            >
              {isSel && (
                <path
                  d={`M ${p1.x} ${p1.y} Q ${ctrlX} ${ctrlY} ${p2.x} ${p2.y}`}
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth={6}
                  strokeLinecap="round"
                />
              )}
              <path
                d={`M ${p1.x} ${p1.y} Q ${ctrlX} ${ctrlY} ${p2.x} ${p2.y}`}
                fill="none"
                stroke={wire.color || '#eab308'}
                strokeWidth={3}
                strokeLinecap="round"
                opacity={0.92}
              />
              <circle cx={p1.x} cy={p1.y} r={3} fill="#e2e8f0" stroke="#0f172a" strokeWidth={0.8} />
              <circle cx={p2.x} cy={p2.y} r={3} fill="#e2e8f0" stroke="#0f172a" strokeWidth={0.8} />
            </g>
          );
        })}

        {/* Pending In-Progress Wire */}
        {activeTool.kind === 'wire' && pendingAnchor && cursorPos && (() => {
          const p1 = getAnchorXY(pendingAnchor);
          return (
            <line
              x1={p1.x}
              y1={p1.y}
              x2={cursorPos.x}
              y2={cursorPos.y}
              stroke={activeTool.color}
              strokeWidth={2.5}
              strokeDasharray="5 4"
              pointerEvents="none"
            />
          );
        })()}

        {/* Placed Electronic Components */}
        {bodyComps.map((c) =>
          c.type === 'npn_sl100' || c.type === 'pnp_sk100' || c.type === 'npn_tip122'
            ? renderBjtBody(c, false)
            : renderTwoPinBody(c, false)
        )}

        {/* Ghost Component Placement Preview */}
        {activeTool.kind === 'place' && ghostPins && (() => {
          const ghost: PlacedComponent = {
            id: '__ghost__',
            type: activeTool.type,
            pins: ghostPins,
            value: activeTool.value,
            rotation: activeTool.rotation,
            label: 'NEW',
            partNumber: activeTool.partNumber,
          };
          return activeTool.type === 'npn_sl100' || activeTool.type === 'pnp_sk100' || activeTool.type === 'npn_tip122'
            ? renderBjtBody(ghost, true)
            : renderTwoPinBody(ghost, true);
        })()}
      </svg>
    </div>
  );
};
