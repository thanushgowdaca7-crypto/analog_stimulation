export type ExperimentId =
  | 'clippers_clampers'
  | 'power_supply'
  | 'class_b_push_pull'
  | 'ce_amplifier'
  | 'rc_phase_shift'
  | 'hartley_oscillator';

export type ComponentType =
  | 'resistor'
  | 'capacitor'
  | 'inductor'
  | 'diode'
  | 'zener'
  | 'npn_sl100'
  | 'pnp_sk100'
  | 'npn_tip122'
  | 'wire';

export type WireColor = '#ef4444' | '#1e293b' | '#3b82f6' | '#eab308' | '#22c55e' | '#a855f7' | '#f97316' | '#06b6d4';

export type InstrumentTerminalId =
  | 'RPS_CH1_POS'
  | 'RPS_CH1_NEG'
  | 'RPS_CH2_POS'
  | 'RPS_CH2_NEG'
  | 'SIG_POS'
  | 'SIG_GND'
  | 'XFMR_A'
  | 'XFMR_B'
  | 'DRB_A'
  | 'DRB_B'
  | 'CRO_CH1'
  | 'CRO_CH2'
  | 'CRO_GND'
  | 'DMM_POS'
  | 'DMM_COM'
  | 'AMM1_POS'
  | 'AMM1_NEG'
  | 'AMM2_POS'
  | 'AMM2_NEG'
  | 'AMM_AC_POS'
  | 'AMM_AC_NEG';

/**
 * A node anchor can be a breadboard hole (e.g. "bb:e:14", "bb:top+:10")
 * or an instrument terminal (e.g. "inst:RPS_CH1_POS").
 */
export type AnchorId = string;

export interface PlacedComponent {
  id: string;
  type: ComponentType;
  /**
   * Pin anchors:
   * - resistor / capacitor / diode / zener / wire: [pinA, pinB]
   *   - diode / zener: [Anode, Cathode]
   *   - capacitor: [Positive (+), Negative (-)]
   * - npn_sl100 / pnp_sk100 / npn_tip122: [Collector, Base, Emitter]
   */
  pins: AnchorId[];
  /** Resistance in Ohms, Capacitance in Farads, Zener Vz in Volts, etc. */
  value: number;
  /** Rotation in degrees (0, 90, 180, 270) for display & placement */
  rotation: number;
  /** Optional span in breadboard holes for 2-pin components */
  span?: number;
  /** Human label like R1, D1, C1, Q1 */
  label: string;
  /** Wire color when type === 'wire' */
  color?: WireColor;
  /** Transistor / diode part number */
  partNumber?: string;
}

export interface RpsState {
  powerOn: boolean;
  ch1Voltage: number; // 0 to 30 V
  ch1CurrentLimit: number; // 0.05 to 1.0 A
  ch1DisplayMode: 'CH1' | 'CH2';
  ch1Inverted?: boolean; // Swaps CH1+ and CH1- polarity internally
  ch2Voltage: number; // 0 to 30 V
  ch2CurrentLimit: number; // 0.05 to 1.0 A
  ch2DisplayMode: 'CH1' | 'CH2';
  ch2Inverted?: boolean; // Swaps CH2+ and CH2- polarity internally
  trackingSplitRail: boolean; // Convenience: couples CH1- to CH2+ as GND
}

export interface SigGenState {
  powerOn: boolean;
  waveform: 'sine' | 'square' | 'triangle';
  frequency: number; // Hz
  amplitudeVpp: number; // Vp-p
  dcOffset: number; // V
}

export interface TransformerState {
  powerOn: boolean;
  secondaryVrms: number; // 9, 12, 15, 18 Vrms @ 50Hz
}

export interface DrbState {
  dials: [number, number, number, number, number]; // [x10k, x1k, x100, x10, x1] each 0..9
}

export type CouplingMode = 'DC' | 'AC' | 'GND';
export type CroDisplayMode = 'CH1' | 'CH2' | 'DUAL' | 'ADD' | 'XY';

export interface CroState {
  powerOn: boolean;
  ch1VoltsPerDiv: number;
  ch2VoltsPerDiv: number;
  ch1Coupling: CouplingMode;
  ch2Coupling: CouplingMode;
  ch1YPos: number; // divisions (-3 to +3)
  ch2YPos: number;
  timePerDiv: number; // seconds
  xPos: number;
  mode: CroDisplayMode;
  triggerSource: 'CH1' | 'CH2';
  triggerLevel: number;
  intensity: number;
  showMeasurements: boolean;
}

export type DmmMode =
  | 'OFF'
  | 'DCV_200m'
  | 'DCV_2'
  | 'DCV_20'
  | 'DCV_200'
  | 'DCV_1000'
  | 'ACV_20'
  | 'ACV_200'
  | 'ACV_750'
  | 'DCA_20m'
  | 'DCA_200m'
  | 'ACA_200m'
  | 'OHM_200'
  | 'OHM_2k'
  | 'OHM_20k'
  | 'OHM_200k'
  | 'OHM_2M'
  | 'DIODE'
  | 'HFE';

export interface DmmState {
  mode: DmmMode;
  hold: boolean;
  heldValue: string | null;
}

export interface AcResponseResult {
  freqs: number[];
  gainDb: number[];
  gainLinear: number[];
  midbandGain: number;
  midbandGainDb: number;
  fL: number | null;
  fH: number | null;
  bandwidth: number | null;
  gbw: number | null;
  zinOhms: number | null;
  zoutOhms: number | null;
}

export interface CircuitWaveformResult {
  times: number[];
  ch1: number[];
  ch2: number[];
  nodeVoltages: Record<string, { dc: number; rms: number; min: number; max: number; samples: number[] }>;
  rpsCh1CurrentA: number;
  rpsCh2CurrentA: number;
  rpsCh1Overload: boolean;
  rpsCh2Overload: boolean;
  ammeter1DcMa: number;
  ammeter2DcMa: number;
  ammeterAcMa: number;
  drbVoltageRms: number;
  drbVoltageDc: number;
  drbCurrentMa: number;
  dmmReading: string;
  dmmUnit: string;
  measuredFreqCh1Hz: number | null;
  measuredFreqCh2Hz: number | null;
  acResponse: AcResponseResult | null;
  diagnostics: string[];
  converged: boolean;
}

export interface PresetCircuit {
  id: string;
  experiment: ExperimentId;
  title: string;
  subtitle: string;
  figureRef: string;
  description: string;
  components: PlacedComponent[];
  rps?: Partial<RpsState>;
  sigGen?: Partial<SigGenState>;
  transformer?: Partial<TransformerState>;
  drb?: Partial<DrbState>;
  cro?: Partial<CroState>;
  dmm?: Partial<DmmState>;
}

export interface ObservationRow {
  id: string;
  label: string;
  values: Record<string, string>;
}
