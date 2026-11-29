import type { AnchorId, PlacedComponent } from '../types/lab';

/**
 * Returns the physical strip key for any breadboard hole or instrument terminal.
 * All holes in the same strip are internally shorted by the breadboard metal clips.
 */
export function getStripKey(anchor: AnchorId): string {
  if (anchor.startsWith('inst:')) {
    return anchor;
  }
  if (!anchor.startsWith('bb:')) {
    return anchor;
  }
  const parts = anchor.split(':');
  const row = parts[1];
  const col = parts[2];
  if (row === 'top+' || row === 'top-' || row === 'bot+' || row === 'bot-') {
    return `rail:${row}`;
  }
  if (['a', 'b', 'c', 'd', 'e'].includes(row)) {
    return `strip:top:${col}`;
  }
  if (['f', 'g', 'h', 'i', 'j'].includes(row)) {
    return `strip:bot:${col}`;
  }
  return anchor;
}

export interface NetlistGraph {
  /** Maps any anchorId or stripKey -> canonical integer node id (0..N-1) */
  getNode: (anchor: AnchorId) => number;
  /** Maps canonical integer node id -> list of stripKeys in that net */
  netStrips: Map<number, string[]>;
  /** Ground canonical node id (-1 if none identified) */
  groundNode: number;
  nodeCount: number;
}

class UnionFind {
  private parent = new Map<string, string>();

  find(x: string): string {
    let p = this.parent.get(x);
    if (p === undefined) {
      this.parent.set(x, x);
      return x;
    }
    if (p !== x) {
      p = this.find(p);
      this.parent.set(x, p);
    }
    return p;
  }

  union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) {
      this.parent.set(ra, rb);
    }
  }
}

/**
 * Builds the electrical netlist by merging breadboard strips via wires,
 * identifying ground, and indexing every net to 0..nodeCount-1.
 */
export function buildNetlist(
  components: PlacedComponent[],
  options?: { rpsSplitRail?: boolean }
): NetlistGraph {
  const uf = new UnionFind();

  // Register all component pin strips
  for (const comp of components) {
    for (const pin of comp.pins) {
      uf.find(getStripKey(pin));
    }
    if (comp.type === 'wire' && comp.pins.length >= 2) {
      uf.union(getStripKey(comp.pins[0]), getStripKey(comp.pins[1]));
    }
  }

  // Register key instrument terminals so probes always have a node entry
  const defaultTerms = [
    'inst:RPS_CH1_POS',
    'inst:RPS_CH1_NEG',
    'inst:RPS_CH2_POS',
    'inst:RPS_CH2_NEG',
    'inst:RPS_GND',
    'inst:SIG_POS',
    'inst:SIG_GND',
    'inst:XFMR_A',
    'inst:XFMR_B',
    'inst:DRB_A',
    'inst:DRB_B',
    'inst:CRO_CH1',
    'inst:CRO_CH2',
    'inst:CRO_GND',
    'inst:DMM_POS',
    'inst:DMM_COM',
    'inst:AMM1_POS',
    'inst:AMM1_NEG',
    'inst:AMM2_POS',
    'inst:AMM2_NEG',
    'inst:AMM_AC_POS',
    'inst:AMM_AC_NEG',
  ];
  for (const t of defaultTerms) {
    uf.find(t);
  }

  if (options?.rpsSplitRail) {
    uf.union('inst:RPS_CH1_NEG', 'inst:RPS_CH2_POS');
    uf.union('inst:RPS_CH1_NEG', 'inst:RPS_GND');
  }

  // Always unify instrument chassis grounds when CRO_GND / SIG_GND / RPS_GND are tied,
  // OR keep them separate unless user wires them — wait: in real lab benches, CRO BNC shells
  // and Signal Generator BNC shells are earth-grounded! Still, students must wire the black
  // probe clip to breadboard GND. So we only unify a node as ground if it is connected to
  // CRO_GND, SIG_GND, RPS_GND, or RPS_CH1_NEG (when used as single supply return).
  // Wait: if user connects SIG_GND and CRO_GND to breadboard '-' rail, they naturally merge!
  // What if user only wires CRO_CH1 and SIG_POS and forgets CRO_GND? Keeping SIG_GND and CRO_GND
  // connected ONLY if wired (or sharing earth if RPS_GND is wired) teaches real lab discipline,
  // BUT in real Indian analog labs, CRO GND and Signal Generator GND share mains earth!
  // Let's keep CRO_GND and SIG_GND tied to mains earth ONLY if they are explicitly connected,
  // OR provide a clear diagnostic if CRO_GND isn't connected to the circuit!

  const rootToId = new Map<string, number>();
  const netStrips = new Map<number, string[]>();
  let nextId = 0;

  const ensureId = (stripKey: string): number => {
    const root = uf.find(stripKey);
    let id = rootToId.get(root);
    if (id === undefined) {
      id = nextId++;
      rootToId.set(root, id);
      netStrips.set(id, []);
    }
    return id;
  };

  for (const comp of components) {
    for (const pin of comp.pins) {
      const sk = getStripKey(pin);
      const id = ensureId(sk);
      const arr = netStrips.get(id)!;
      if (!arr.includes(sk)) arr.push(sk);
    }
  }
  for (const t of defaultTerms) {
    const id = ensureId(t);
    const arr = netStrips.get(id)!;
    if (!arr.includes(t)) arr.push(t);
  }

  // Pick ground reference node with priority:
  // 1) Any node containing CRO_GND that also has other strips connected
  // 2) Any node containing SIG_GND that has other strips connected
  // 3) Any node containing RPS_GND that has other strips connected
  // 4) rail:bot- or rail:top- if used
  // 5) CRO_GND / SIG_GND fallback
  const hasOtherConnections = (id: number, selfTerm: string): boolean => {
    const strips = netStrips.get(id) ?? [];
    return strips.some((s) => s !== selfTerm);
  };

  let groundNode = -1;
  const candidates = ['inst:CRO_GND', 'inst:SIG_GND', 'inst:RPS_GND', 'inst:XFMR_B', 'inst:RPS_CH1_NEG'];
  for (const cand of candidates) {
    const id = ensureId(cand);
    if (hasOtherConnections(id, cand)) {
      groundNode = id;
      break;
    }
  }
  if (groundNode === -1) {
    groundNode = ensureId('inst:CRO_GND');
  }

  return {
    getNode: (anchor: AnchorId) => ensureId(getStripKey(anchor)),
    netStrips,
    groundNode,
    nodeCount: nextId,
  };
}

export function formatHoleLabel(anchor: AnchorId): string {
  if (anchor.startsWith('inst:')) {
    return anchor.slice(5).replace(/_/g, ' ');
  }
  if (anchor.startsWith('bb:')) {
    const [, row, col] = anchor.split(':');
    return `${row.toUpperCase()}${col}`;
  }
  return anchor;
}
