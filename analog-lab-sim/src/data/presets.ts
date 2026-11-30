import type { ExperimentId, PresetCircuit } from '../types/lab';

export const PRESET_CIRCUITS: PresetCircuit[] = [
  // =========================================================
  // TOPIC 1: CLIPPERS & CLAMPERS (Experiment 1)
  // =========================================================
  {
    id: 'clip_series_above',
    experiment: 'clippers_clampers',
    title: 'Series Clipper (Clip Above Threshold)',
    subtitle: 'Fig 1 • Clips positive peaks above Vref',
    figureRef: 'Exp 1 • Fig 1 (p. 4–5)',
    description:
      'Diode D1 (1N4007) conducts when Vin ≤ Vref − 0.7V (Vo = Vin + 0.7V) and turns OFF when Vin > Vref − 0.7V (Vo = Vref).',
    rps: { powerOn: true, ch1Voltage: 2.0, ch1CurrentLimit: 0.5, ch2Voltage: 0, trackingSplitRail: false },
    sigGen: { powerOn: true, waveform: 'sine', frequency: 1000, amplitudeVpp: 8, dcOffset: 0 },
    cro: { powerOn: true, mode: 'DUAL', ch1Coupling: 'DC', ch2Coupling: 'DC', ch1VoltsPerDiv: 2, ch2VoltsPerDiv: 2, timePerDiv: 0.0005 },
    components: [
      // Vin node at col 10 (top), Vo node at col 16 (top), Vref node at col 24 (top)
      { id: 'c1', type: 'diode', pins: ['bb:c:16', 'bb:c:10'], value: 0.7, rotation: 180, label: 'D1', partNumber: '1N4007' },
      { id: 'c2', type: 'resistor', pins: ['bb:d:16', 'bb:d:24'], value: 10000, rotation: 0, label: 'R1' },
      // Wires
      { id: 'w1', type: 'wire', pins: ['inst:SIG_POS', 'bb:a:10'], value: 0, rotation: 0, label: 'W1', color: '#eab308' },
      { id: 'w2', type: 'wire', pins: ['inst:SIG_GND', 'bb:top-:10'], value: 0, rotation: 0, label: 'W2', color: '#1e293b' },
      { id: 'w3', type: 'wire', pins: ['inst:RPS_CH1_POS', 'bb:b:24'], value: 0, rotation: 0, label: 'W3', color: '#ef4444' },
      { id: 'w4', type: 'wire', pins: ['inst:RPS_CH1_NEG', 'bb:top-:24'], value: 0, rotation: 0, label: 'W4', color: '#1e293b' },
      { id: 'w5', type: 'wire', pins: ['inst:CRO_CH1', 'bb:e:10'], value: 0, rotation: 0, label: 'W5', color: '#3b82f6' },
      { id: 'w6', type: 'wire', pins: ['inst:CRO_CH2', 'bb:e:16'], value: 0, rotation: 0, label: 'W6', color: '#22c55e' },
      { id: 'w7', type: 'wire', pins: ['inst:CRO_GND', 'bb:top-:16'], value: 0, rotation: 0, label: 'W7', color: '#1e293b' },
    ],
  },
  {
    id: 'clip_series_below',
    experiment: 'clippers_clampers',
    title: 'Series Clipper (Clip Below -2V)',
    subtitle: 'Fig 3 • Vref = -2V, R = 10 kΩ',
    figureRef: 'Exp 1 • Fig 3 (p. 6–7)',
    description:
      'Diode conducts when Vin ≤ Vref + 0.7V? Wait: Anode is at Vin, Cathode at Vo. D1 conducts when Vin > Vref + 0.7V (Wait: manual Fig 3 has Anode left, Cathode right: ON when Vin > Vref+0.7). Set Vref = -2V via inverted RPS CH1 (+ to GND, - to R1).',
    rps: { powerOn: true, ch1Voltage: 2.0, ch1CurrentLimit: 0.5, ch2Voltage: 0, trackingSplitRail: false },
    sigGen: { powerOn: true, waveform: 'sine', frequency: 1000, amplitudeVpp: 8, dcOffset: 0 },
    cro: { powerOn: true, mode: 'DUAL', ch1Coupling: 'DC', ch2Coupling: 'DC', ch1VoltsPerDiv: 2, ch2VoltsPerDiv: 2, timePerDiv: 0.0005 },
    components: [
      { id: 'c1', type: 'diode', pins: ['bb:c:10', 'bb:c:16'], value: 0.7, rotation: 0, label: 'D1', partNumber: '1N4007' },
      { id: 'c2', type: 'resistor', pins: ['bb:d:16', 'bb:d:24'], value: 10000, rotation: 0, label: 'R1' },
      { id: 'w1', type: 'wire', pins: ['inst:SIG_POS', 'bb:a:10'], value: 0, rotation: 0, label: 'W1', color: '#eab308' },
      { id: 'w2', type: 'wire', pins: ['inst:SIG_GND', 'bb:top-:10'], value: 0, rotation: 0, label: 'W2', color: '#1e293b' },
      // Negative Vref (-2V): RPS CH1+ to GND, RPS CH1- to col 24
      { id: 'w3', type: 'wire', pins: ['inst:RPS_CH1_POS', 'bb:top-:24'], value: 0, rotation: 0, label: 'W3', color: '#1e293b' },
      { id: 'w4', type: 'wire', pins: ['inst:RPS_CH1_NEG', 'bb:b:24'], value: 0, rotation: 0, label: 'W4', color: '#a855f7' },
      { id: 'w5', type: 'wire', pins: ['inst:CRO_CH1', 'bb:e:10'], value: 0, rotation: 0, label: 'W5', color: '#3b82f6' },
      { id: 'w6', type: 'wire', pins: ['inst:CRO_CH2', 'bb:e:16'], value: 0, rotation: 0, label: 'W6', color: '#22c55e' },
      { id: 'w7', type: 'wire', pins: ['inst:CRO_GND', 'bb:top-:16'], value: 0, rotation: 0, label: 'W7', color: '#1e293b' },
    ],
  },
  {
    id: 'clip_shunt_above',
    experiment: 'clippers_clampers',
    title: 'Shunt Clipper (Clip Above +2V)',
    subtitle: 'Fig 5 • R = 10 kΩ, Vref = +1.3V',
    figureRef: 'Exp 1 • Fig 5 (p. 8)',
    description:
      'Parallel diode clamps output at Vref + 0.7V = 1.3V + 0.7V = +2.0V when Vin ≥ 2.0V. Use CRO X-Y mode to view the transfer curve!',
    rps: { powerOn: true, ch1Voltage: 1.3, ch1CurrentLimit: 0.5, ch2Voltage: 0, ch1Inverted: false, ch2Inverted: false, trackingSplitRail: false },
    sigGen: { powerOn: true, waveform: 'sine', frequency: 1000, amplitudeVpp: 8, dcOffset: 0 },
    cro: { powerOn: true, mode: 'DUAL', ch1Coupling: 'DC', ch2Coupling: 'DC', ch1VoltsPerDiv: 2, ch2VoltsPerDiv: 2, timePerDiv: 0.0005 },
    components: [
      { id: 'c1', type: 'resistor', pins: ['bb:c:10', 'bb:c:18'], value: 10000, rotation: 0, label: 'R1' },
      { id: 'c2', type: 'diode', pins: ['bb:d:18', 'bb:g:18'], value: 0.7, rotation: 90, label: 'D1', partNumber: '1N4007' },
      { id: 'w1', type: 'wire', pins: ['inst:SIG_POS', 'bb:a:10'], value: 0, rotation: 0, label: 'W1', color: '#eab308' },
      { id: 'w2', type: 'wire', pins: ['inst:SIG_GND', 'bb:top-:10'], value: 0, rotation: 0, label: 'W2', color: '#1e293b' },
      { id: 'w3', type: 'wire', pins: ['inst:RPS_CH1_POS', 'bb:j:18'], value: 0, rotation: 0, label: 'W3', color: '#ef4444' },
      { id: 'w4', type: 'wire', pins: ['inst:RPS_CH1_NEG', 'bb:top-:18'], value: 0, rotation: 0, label: 'W4', color: '#1e293b' },
      { id: 'w5', type: 'wire', pins: ['inst:CRO_CH1', 'bb:e:10'], value: 0, rotation: 0, label: 'W5', color: '#3b82f6' },
      { id: 'w6', type: 'wire', pins: ['inst:CRO_CH2', 'bb:e:18'], value: 0, rotation: 0, label: 'W6', color: '#22c55e' },
      { id: 'w7', type: 'wire', pins: ['inst:CRO_GND', 'bb:top-:14'], value: 0, rotation: 0, label: 'W7', color: '#1e293b' },
    ],
  },
  {
    id: 'clip_unbiased_pos',
    experiment: 'clippers_clampers',
    title: 'Unbiased Positive Shunt Clipper (+0.7V)',
    subtitle: 'Vref = 0V • Clips positive half at +0.7V (Flip D1 for -0.7V)',
    figureRef: 'Exp 1 • Shunt Clipper (Vref = 0V)',
    description:
      'With Vref = 0V, D1 clips the positive half-cycle at +0.7V. Click D1 and press "Flip Polarity / Pins" to immediately clip the negative half-cycle at −0.7V!',
    rps: { powerOn: false, ch1Voltage: 0, ch2Voltage: 0, ch1Inverted: false, ch2Inverted: false, trackingSplitRail: false },
    sigGen: { powerOn: true, waveform: 'sine', frequency: 1000, amplitudeVpp: 8, dcOffset: 0 },
    cro: { powerOn: true, mode: 'DUAL', ch1Coupling: 'DC', ch2Coupling: 'DC', ch1VoltsPerDiv: 2, ch2VoltsPerDiv: 2, timePerDiv: 0.0005 },
    components: [
      { id: 'c1', type: 'resistor', pins: ['bb:c:10', 'bb:c:18'], value: 10000, rotation: 0, label: 'R1' },
      { id: 'c2', type: 'diode', pins: ['bb:d:18', 'bb:g:18'], value: 0.7, rotation: 90, label: 'D1', partNumber: '1N4007' },
      { id: 'w_g', type: 'wire', pins: ['bb:j:18', 'bb:top-:18'], value: 0, rotation: 0, label: 'Wg', color: '#1e293b' },
      { id: 'w1', type: 'wire', pins: ['inst:SIG_POS', 'bb:a:10'], value: 0, rotation: 0, label: 'W1', color: '#eab308' },
      { id: 'w2', type: 'wire', pins: ['inst:SIG_GND', 'bb:top-:10'], value: 0, rotation: 0, label: 'W2', color: '#1e293b' },
      { id: 'w5', type: 'wire', pins: ['inst:CRO_CH1', 'bb:e:10'], value: 0, rotation: 0, label: 'W5', color: '#3b82f6' },
      { id: 'w6', type: 'wire', pins: ['inst:CRO_CH2', 'bb:e:18'], value: 0, rotation: 0, label: 'W6', color: '#22c55e' },
      { id: 'w7', type: 'wire', pins: ['inst:CRO_GND', 'bb:top-:14'], value: 0, rotation: 0, label: 'W7', color: '#1e293b' },
    ],
  },
  {
    id: 'clip_unbiased_neg',
    experiment: 'clippers_clampers',
    title: 'Unbiased Negative Shunt Clipper (-0.7V)',
    subtitle: 'Vref = 0V • Clips negative half at -0.7V',
    figureRef: 'Exp 1 • Negative Shunt Clipper (Vref = 0V)',
    description:
      'Inverted 1N4007 with cathode at Vo and anode at GND clips the negative half-cycle at −0.7V while passing the positive half unclipped.',
    rps: { powerOn: false, ch1Voltage: 0, ch2Voltage: 0, ch1Inverted: false, ch2Inverted: false, trackingSplitRail: false },
    sigGen: { powerOn: true, waveform: 'sine', frequency: 1000, amplitudeVpp: 8, dcOffset: 0 },
    cro: { powerOn: true, mode: 'DUAL', ch1Coupling: 'DC', ch2Coupling: 'DC', ch1VoltsPerDiv: 2, ch2VoltsPerDiv: 2, timePerDiv: 0.0005 },
    components: [
      { id: 'c1', type: 'resistor', pins: ['bb:c:10', 'bb:c:18'], value: 10000, rotation: 0, label: 'R1' },
      { id: 'c2', type: 'diode', pins: ['bb:g:18', 'bb:d:18'], value: 0.7, rotation: 270, label: 'D1', partNumber: '1N4007' },
      { id: 'w_g', type: 'wire', pins: ['bb:j:18', 'bb:top-:18'], value: 0, rotation: 0, label: 'Wg', color: '#1e293b' },
      { id: 'w1', type: 'wire', pins: ['inst:SIG_POS', 'bb:a:10'], value: 0, rotation: 0, label: 'W1', color: '#eab308' },
      { id: 'w2', type: 'wire', pins: ['inst:SIG_GND', 'bb:top-:10'], value: 0, rotation: 0, label: 'W2', color: '#1e293b' },
      { id: 'w5', type: 'wire', pins: ['inst:CRO_CH1', 'bb:e:10'], value: 0, rotation: 0, label: 'W5', color: '#3b82f6' },
      { id: 'w6', type: 'wire', pins: ['inst:CRO_CH2', 'bb:e:18'], value: 0, rotation: 0, label: 'W6', color: '#22c55e' },
      { id: 'w7', type: 'wire', pins: ['inst:CRO_GND', 'bb:top-:14'], value: 0, rotation: 0, label: 'W7', color: '#1e293b' },
    ],
  },
  {
    id: 'clip_dual_sym_07',
    experiment: 'clippers_clampers',
    title: 'Dual Symmetrical Clipper (±0.7V, 2 Diodes)',
    subtitle: '2 Anti-Parallel 1N4007 Diodes • Clips both +0.7V & -0.7V',
    figureRef: 'Exp 1 • Two-Diode Limiter (Vref = 0V)',
    description:
      'Two anti-parallel diodes D1 and D2 across the output clip both positive peaks (+0.7V) and negative peaks (−0.7V) symmetrically without a DC bias supply.',
    rps: { powerOn: false, ch1Voltage: 0, ch2Voltage: 0, ch1Inverted: false, ch2Inverted: false, trackingSplitRail: false },
    sigGen: { powerOn: true, waveform: 'sine', frequency: 1000, amplitudeVpp: 8, dcOffset: 0 },
    cro: { powerOn: true, mode: 'DUAL', ch1Coupling: 'DC', ch2Coupling: 'DC', ch1VoltsPerDiv: 2, ch2VoltsPerDiv: 2, timePerDiv: 0.0005 },
    components: [
      { id: 'c1', type: 'resistor', pins: ['bb:c:10', 'bb:c:18'], value: 10000, rotation: 0, label: 'R1' },
      { id: 'c2', type: 'diode', pins: ['bb:d:18', 'bb:g:18'], value: 0.7, rotation: 90, label: 'D1', partNumber: '1N4007' },
      { id: 'w_vo', type: 'wire', pins: ['bb:b:18', 'bb:b:22'], value: 0, rotation: 0, label: 'W0', color: '#22c55e' },
      { id: 'c3', type: 'diode', pins: ['bb:g:22', 'bb:d:22'], value: 0.7, rotation: 270, label: 'D2', partNumber: '1N4007' },
      { id: 'w_g1', type: 'wire', pins: ['bb:j:18', 'bb:top-:18'], value: 0, rotation: 0, label: 'Wg1', color: '#1e293b' },
      { id: 'w_g2', type: 'wire', pins: ['bb:j:22', 'bb:top-:22'], value: 0, rotation: 0, label: 'Wg2', color: '#1e293b' },
      { id: 'w1', type: 'wire', pins: ['inst:SIG_POS', 'bb:a:10'], value: 0, rotation: 0, label: 'W1', color: '#eab308' },
      { id: 'w2', type: 'wire', pins: ['inst:SIG_GND', 'bb:top-:10'], value: 0, rotation: 0, label: 'W2', color: '#1e293b' },
      { id: 'w7', type: 'wire', pins: ['inst:CRO_CH1', 'bb:e:10'], value: 0, rotation: 0, label: 'W7', color: '#3b82f6' },
      { id: 'w8', type: 'wire', pins: ['inst:CRO_CH2', 'bb:e:18'], value: 0, rotation: 0, label: 'W8', color: '#22c55e' },
      { id: 'w9', type: 'wire', pins: ['inst:CRO_GND', 'bb:top-:14'], value: 0, rotation: 0, label: 'W9', color: '#1e293b' },
    ],
  },
  {
    id: 'clip_shunt_below',
    experiment: 'clippers_clampers',
    title: 'Shunt Clipper (Clip Below -2V)',
    subtitle: 'Fig 6 • R = 10 kΩ, Vref = -1.3V',
    figureRef: 'Exp 1 • Fig 6 (p. 9)',
    description:
      'Inverted parallel diode clamps output at Vref − 0.7V = −1.3V − 0.7V = −2.0V when Vin ≤ −2.0V.',
    rps: { powerOn: true, ch1Voltage: 1.3, ch1CurrentLimit: 0.5, ch2Voltage: 0, trackingSplitRail: false },
    sigGen: { powerOn: true, waveform: 'sine', frequency: 1000, amplitudeVpp: 8, dcOffset: 0 },
    cro: { powerOn: true, mode: 'DUAL', ch1Coupling: 'DC', ch2Coupling: 'DC', ch1VoltsPerDiv: 2, ch2VoltsPerDiv: 2, timePerDiv: 0.0005 },
    components: [
      { id: 'c1', type: 'resistor', pins: ['bb:c:10', 'bb:c:18'], value: 10000, rotation: 0, label: 'R1' },
      { id: 'c2', type: 'diode', pins: ['bb:g:18', 'bb:d:18'], value: 0.7, rotation: 270, label: 'D1', partNumber: '1N4007' },
      { id: 'w1', type: 'wire', pins: ['inst:SIG_POS', 'bb:a:10'], value: 0, rotation: 0, label: 'W1', color: '#eab308' },
      { id: 'w2', type: 'wire', pins: ['inst:SIG_GND', 'bb:top-:10'], value: 0, rotation: 0, label: 'W2', color: '#1e293b' },
      { id: 'w3', type: 'wire', pins: ['inst:RPS_CH1_POS', 'bb:top-:18'], value: 0, rotation: 0, label: 'W3', color: '#1e293b' },
      { id: 'w4', type: 'wire', pins: ['inst:RPS_CH1_NEG', 'bb:j:18'], value: 0, rotation: 0, label: 'W4', color: '#a855f7' },
      { id: 'w5', type: 'wire', pins: ['inst:CRO_CH1', 'bb:e:10'], value: 0, rotation: 0, label: 'W5', color: '#3b82f6' },
      { id: 'w6', type: 'wire', pins: ['inst:CRO_CH2', 'bb:e:18'], value: 0, rotation: 0, label: 'W6', color: '#22c55e' },
      { id: 'w7', type: 'wire', pins: ['inst:CRO_GND', 'bb:top-:14'], value: 0, rotation: 0, label: 'W7', color: '#1e293b' },
    ],
  },
  {
    id: 'clip_double_ended',
    experiment: 'clippers_clampers',
    title: 'Double-Ended Clipper (+2V & -1.5V)',
    subtitle: 'Fig 7 • Dual RPS: Vref1 = +1.3V, Vref2 = -0.8V',
    figureRef: 'Exp 1 • Fig 7 (p. 10–11)',
    description:
      'Clips positive peaks at Vref1 + 0.7V = +2.0V and negative peaks at Vref2 − 0.7V = −1.5V using both channels of the SS LAB SRPS-30V-1A.',
    rps: { powerOn: true, ch1Voltage: 1.3, ch1CurrentLimit: 0.5, ch2Voltage: 0.8, ch2CurrentLimit: 0.5, trackingSplitRail: false },
    sigGen: { powerOn: true, waveform: 'sine', frequency: 1000, amplitudeVpp: 8, dcOffset: 0 },
    cro: { powerOn: true, mode: 'DUAL', ch1Coupling: 'DC', ch2Coupling: 'DC', ch1VoltsPerDiv: 2, ch2VoltsPerDiv: 2, timePerDiv: 0.0005 },
    components: [
      { id: 'c1', type: 'resistor', pins: ['bb:c:10', 'bb:c:18'], value: 10000, rotation: 0, label: 'R1' },
      // D1: Anode at Vo (18 top), Cathode at Vref1 (18 bot)
      { id: 'c2', type: 'diode', pins: ['bb:d:18', 'bb:g:18'], value: 0.7, rotation: 90, label: 'D1', partNumber: '1N4007' },
      // Bridge Vo col 18 to col 22
      { id: 'w_vo', type: 'wire', pins: ['bb:b:18', 'bb:b:22'], value: 0, rotation: 0, label: 'W0', color: '#22c55e' },
      // D2: Cathode at Vo (22 top), Anode at Vref2 (22 bot)
      { id: 'c3', type: 'diode', pins: ['bb:g:22', 'bb:d:22'], value: 0.7, rotation: 270, label: 'D2', partNumber: '1N4007' },
      { id: 'w1', type: 'wire', pins: ['inst:SIG_POS', 'bb:a:10'], value: 0, rotation: 0, label: 'W1', color: '#eab308' },
      { id: 'w2', type: 'wire', pins: ['inst:SIG_GND', 'bb:top-:10'], value: 0, rotation: 0, label: 'W2', color: '#1e293b' },
      // CH1 = +1.3V
      { id: 'w3', type: 'wire', pins: ['inst:RPS_CH1_POS', 'bb:j:18'], value: 0, rotation: 0, label: 'W3', color: '#ef4444' },
      { id: 'w4', type: 'wire', pins: ['inst:RPS_CH1_NEG', 'bb:top-:18'], value: 0, rotation: 0, label: 'W4', color: '#1e293b' },
      // CH2 = -0.8V (CH2+ to GND, CH2- to D2 anode)
      { id: 'w5', type: 'wire', pins: ['inst:RPS_CH2_POS', 'bb:top-:22'], value: 0, rotation: 0, label: 'W5', color: '#1e293b' },
      { id: 'w6', type: 'wire', pins: ['inst:RPS_CH2_NEG', 'bb:j:22'], value: 0, rotation: 0, label: 'W6', color: '#a855f7' },
      // CRO
      { id: 'w7', type: 'wire', pins: ['inst:CRO_CH1', 'bb:e:10'], value: 0, rotation: 0, label: 'W7', color: '#3b82f6' },
      { id: 'w8', type: 'wire', pins: ['inst:CRO_CH2', 'bb:e:18'], value: 0, rotation: 0, label: 'W8', color: '#22c55e' },
      { id: 'w9', type: 'wire', pins: ['inst:CRO_GND', 'bb:top-:14'], value: 0, rotation: 0, label: 'W9', color: '#1e293b' },
    ],
  },
  {
    id: 'clip_exam_q5_3v2',
    experiment: 'clippers_clampers',
    title: 'Exam Q5: Double Clipper (±3.2V)',
    subtitle: 'Fig 7 • Vref1 = +2.5V, Vref2 = -2.5V, Vin = 4 sin(2000πt)',
    figureRef: 'Exp 1 • Sample Exam Q5 (p. 18)',
    description:
      'Clips Vin = 4 sin(2000πt) V at +3.2V (Vref1 = +2.5V) and −3.2V (Vref2 = −2.5V) using two 1N4007 diodes and dual RPS channels.',
    rps: { powerOn: true, ch1Voltage: 2.5, ch1CurrentLimit: 0.5, ch2Voltage: 2.5, ch2CurrentLimit: 0.5, ch1Inverted: false, ch2Inverted: false, trackingSplitRail: false },
    sigGen: { powerOn: true, waveform: 'sine', frequency: 1000, amplitudeVpp: 8, dcOffset: 0 },
    cro: { powerOn: true, mode: 'DUAL', ch1Coupling: 'DC', ch2Coupling: 'DC', ch1VoltsPerDiv: 2, ch2VoltsPerDiv: 2, timePerDiv: 0.0005 },
    components: [
      { id: 'c1', type: 'resistor', pins: ['bb:c:10', 'bb:c:18'], value: 10000, rotation: 0, label: 'R1' },
      { id: 'c2', type: 'diode', pins: ['bb:d:18', 'bb:g:18'], value: 0.7, rotation: 90, label: 'D1', partNumber: '1N4007' },
      { id: 'w_vo', type: 'wire', pins: ['bb:b:18', 'bb:b:22'], value: 0, rotation: 0, label: 'W0', color: '#22c55e' },
      { id: 'c3', type: 'diode', pins: ['bb:g:22', 'bb:d:22'], value: 0.7, rotation: 270, label: 'D2', partNumber: '1N4007' },
      { id: 'w1', type: 'wire', pins: ['inst:SIG_POS', 'bb:a:10'], value: 0, rotation: 0, label: 'W1', color: '#eab308' },
      { id: 'w2', type: 'wire', pins: ['inst:SIG_GND', 'bb:top-:10'], value: 0, rotation: 0, label: 'W2', color: '#1e293b' },
      { id: 'w3', type: 'wire', pins: ['inst:RPS_CH1_POS', 'bb:j:18'], value: 0, rotation: 0, label: 'W3', color: '#ef4444' },
      { id: 'w4', type: 'wire', pins: ['inst:RPS_CH1_NEG', 'bb:top-:18'], value: 0, rotation: 0, label: 'W4', color: '#1e293b' },
      { id: 'w5', type: 'wire', pins: ['inst:RPS_CH2_POS', 'bb:top-:22'], value: 0, rotation: 0, label: 'W5', color: '#1e293b' },
      { id: 'w6', type: 'wire', pins: ['inst:RPS_CH2_NEG', 'bb:j:22'], value: 0, rotation: 0, label: 'W6', color: '#a855f7' },
      { id: 'w7', type: 'wire', pins: ['inst:CRO_CH1', 'bb:e:10'], value: 0, rotation: 0, label: 'W7', color: '#3b82f6' },
      { id: 'w8', type: 'wire', pins: ['inst:CRO_CH2', 'bb:e:18'], value: 0, rotation: 0, label: 'W8', color: '#22c55e' },
      { id: 'w9', type: 'wire', pins: ['inst:CRO_GND', 'bb:top-:14'], value: 0, rotation: 0, label: 'W9', color: '#1e293b' },
    ],
  },
  {
    id: 'clamper_pos_noref',
    experiment: 'clippers_clampers',
    title: 'Positive Clamper (No Reference)',
    subtitle: 'Fig 9 • C = 1 µF, R = 10 kΩ (Use DC Coupling)',
    figureRef: 'Exp 1 • Fig 9 (p. 13–14)',
    description:
      'Shifts the entire 8 Vp-p waveform upward so the negative valley sits at −0.7V and positive peak reaches +7.3V.',
    rps: { powerOn: false, ch1Voltage: 0, ch2Voltage: 0, trackingSplitRail: false },
    sigGen: { powerOn: true, waveform: 'sine', frequency: 1000, amplitudeVpp: 8, dcOffset: 0 },
    cro: { powerOn: true, mode: 'DUAL', ch1Coupling: 'DC', ch2Coupling: 'DC', ch1VoltsPerDiv: 2, ch2VoltsPerDiv: 2, timePerDiv: 0.0005 },
    components: [
      { id: 'c1', type: 'capacitor', pins: ['bb:c:10', 'bb:c:18'], value: 1e-6, rotation: 0, label: 'C1' },
      { id: 'c2', type: 'diode', pins: ['bb:g:18', 'bb:d:18'], value: 0.7, rotation: 270, label: 'D1', partNumber: '1N4007' },
      { id: 'c3', type: 'resistor', pins: ['bb:d:22', 'bb:g:22'], value: 10000, rotation: 90, label: 'R1' },
      { id: 'w0', type: 'wire', pins: ['bb:b:18', 'bb:b:22'], value: 0, rotation: 0, label: 'W0', color: '#22c55e' },
      { id: 'w_g1', type: 'wire', pins: ['bb:j:18', 'bb:bot-:18'], value: 0, rotation: 0, label: 'Wg1', color: '#1e293b' },
      { id: 'w_g2', type: 'wire', pins: ['bb:j:22', 'bb:bot-:22'], value: 0, rotation: 0, label: 'Wg2', color: '#1e293b' },
      { id: 'w1', type: 'wire', pins: ['inst:SIG_POS', 'bb:a:10'], value: 0, rotation: 0, label: 'W1', color: '#eab308' },
      { id: 'w2', type: 'wire', pins: ['inst:SIG_GND', 'bb:bot-:10'], value: 0, rotation: 0, label: 'W2', color: '#1e293b' },
      { id: 'w3', type: 'wire', pins: ['inst:CRO_CH1', 'bb:e:10'], value: 0, rotation: 0, label: 'W3', color: '#3b82f6' },
      { id: 'w4', type: 'wire', pins: ['inst:CRO_CH2', 'bb:e:18'], value: 0, rotation: 0, label: 'W4', color: '#22c55e' },
      { id: 'w5', type: 'wire', pins: ['inst:CRO_GND', 'bb:bot-:14'], value: 0, rotation: 0, label: 'W5', color: '#1e293b' },
    ],
  },
  {
    id: 'clamper_pos_ref',
    experiment: 'clippers_clampers',
    title: 'Positive Clamper with Reference (+2.7V)',
    subtitle: 'Fig 10 • Shifts valley to Vomin = +2.0V',
    figureRef: 'Exp 1 • Fig 10 (p. 14–15)',
    description:
      'Adds positive DC bias Vref = 2.7V in series with D1 so the negative peak is clamped to Vref − 0.7V = +2.0V.',
    rps: { powerOn: true, ch1Voltage: 2.7, ch1CurrentLimit: 0.5, ch2Voltage: 0, trackingSplitRail: false },
    sigGen: { powerOn: true, waveform: 'sine', frequency: 1000, amplitudeVpp: 8, dcOffset: 0 },
    cro: { powerOn: true, mode: 'DUAL', ch1Coupling: 'DC', ch2Coupling: 'DC', ch1VoltsPerDiv: 2, ch2VoltsPerDiv: 5, timePerDiv: 0.0005 },
    components: [
      { id: 'c1', type: 'capacitor', pins: ['bb:c:10', 'bb:c:18'], value: 1e-6, rotation: 0, label: 'C1' },
      { id: 'c2', type: 'diode', pins: ['bb:g:18', 'bb:d:18'], value: 0.7, rotation: 270, label: 'D1', partNumber: '1N4007' },
      { id: 'c3', type: 'resistor', pins: ['bb:d:22', 'bb:g:22'], value: 10000, rotation: 90, label: 'R1' },
      { id: 'w0', type: 'wire', pins: ['bb:b:18', 'bb:b:22'], value: 0, rotation: 0, label: 'W0', color: '#22c55e' },
      { id: 'w_g2', type: 'wire', pins: ['bb:j:22', 'bb:bot-:22'], value: 0, rotation: 0, label: 'Wg2', color: '#1e293b' },
      { id: 'w_r1', type: 'wire', pins: ['inst:RPS_CH1_POS', 'bb:j:18'], value: 0, rotation: 0, label: 'Wr1', color: '#ef4444' },
      { id: 'w_r2', type: 'wire', pins: ['inst:RPS_CH1_NEG', 'bb:bot-:18'], value: 0, rotation: 0, label: 'Wr2', color: '#1e293b' },
      { id: 'w1', type: 'wire', pins: ['inst:SIG_POS', 'bb:a:10'], value: 0, rotation: 0, label: 'W1', color: '#eab308' },
      { id: 'w2', type: 'wire', pins: ['inst:SIG_GND', 'bb:bot-:10'], value: 0, rotation: 0, label: 'W2', color: '#1e293b' },
      { id: 'w3', type: 'wire', pins: ['inst:CRO_CH1', 'bb:e:10'], value: 0, rotation: 0, label: 'W3', color: '#3b82f6' },
      { id: 'w4', type: 'wire', pins: ['inst:CRO_CH2', 'bb:e:18'], value: 0, rotation: 0, label: 'W4', color: '#22c55e' },
      { id: 'w5', type: 'wire', pins: ['inst:CRO_GND', 'bb:bot-:14'], value: 0, rotation: 0, label: 'W5', color: '#1e293b' },
    ],
  },
  {
    id: 'clamper_neg_noref',
    experiment: 'clippers_clampers',
    title: 'Negative Clamper (No Reference)',
    subtitle: 'Fig 11 • Clamps positive peak to +0.7V',
    figureRef: 'Exp 1 • Fig 11 (p. 15–16)',
    description:
      'Shifts the waveform downward so the positive peak sits at +0.7V and the negative peak drops to −7.3V.',
    rps: { powerOn: false, ch1Voltage: 0, ch2Voltage: 0, trackingSplitRail: false },
    sigGen: { powerOn: true, waveform: 'sine', frequency: 1000, amplitudeVpp: 8, dcOffset: 0 },
    cro: { powerOn: true, mode: 'DUAL', ch1Coupling: 'DC', ch2Coupling: 'DC', ch1VoltsPerDiv: 2, ch2VoltsPerDiv: 2, timePerDiv: 0.0005 },
    components: [
      { id: 'c1', type: 'capacitor', pins: ['bb:c:10', 'bb:c:18'], value: 1e-6, rotation: 0, label: 'C1' },
      { id: 'c2', type: 'diode', pins: ['bb:d:18', 'bb:g:18'], value: 0.7, rotation: 90, label: 'D1', partNumber: '1N4007' },
      { id: 'c3', type: 'resistor', pins: ['bb:d:22', 'bb:g:22'], value: 10000, rotation: 90, label: 'R1' },
      { id: 'w0', type: 'wire', pins: ['bb:b:18', 'bb:b:22'], value: 0, rotation: 0, label: 'W0', color: '#22c55e' },
      { id: 'w_g1', type: 'wire', pins: ['bb:j:18', 'bb:bot-:18'], value: 0, rotation: 0, label: 'Wg1', color: '#1e293b' },
      { id: 'w_g2', type: 'wire', pins: ['bb:j:22', 'bb:bot-:22'], value: 0, rotation: 0, label: 'Wg2', color: '#1e293b' },
      { id: 'w1', type: 'wire', pins: ['inst:SIG_POS', 'bb:a:10'], value: 0, rotation: 0, label: 'W1', color: '#eab308' },
      { id: 'w2', type: 'wire', pins: ['inst:SIG_GND', 'bb:bot-:10'], value: 0, rotation: 0, label: 'W2', color: '#1e293b' },
      { id: 'w3', type: 'wire', pins: ['inst:CRO_CH1', 'bb:e:10'], value: 0, rotation: 0, label: 'W3', color: '#3b82f6' },
      { id: 'w4', type: 'wire', pins: ['inst:CRO_CH2', 'bb:e:18'], value: 0, rotation: 0, label: 'W4', color: '#22c55e' },
      { id: 'w5', type: 'wire', pins: ['inst:CRO_GND', 'bb:bot-:14'], value: 0, rotation: 0, label: 'W5', color: '#1e293b' },
    ],
  },
  {
    id: 'clamper_neg_ref',
    experiment: 'clippers_clampers',
    title: 'Negative Clamper with Reference (-2.7V)',
    subtitle: 'Fig 12 • Clamps positive peak to Vomax = -2.0V',
    figureRef: 'Exp 1 • Fig 12 (p. 16–17)',
    description:
      'Negative reference (−2.7V) on D1 cathode shifts the entire waveform down so positive peaks clamp at −2.0V.',
    rps: { powerOn: true, ch1Voltage: 2.7, ch1CurrentLimit: 0.5, ch2Voltage: 0, trackingSplitRail: false },
    sigGen: { powerOn: true, waveform: 'sine', frequency: 1000, amplitudeVpp: 8, dcOffset: 0 },
    cro: { powerOn: true, mode: 'DUAL', ch1Coupling: 'DC', ch2Coupling: 'DC', ch1VoltsPerDiv: 2, ch2VoltsPerDiv: 5, timePerDiv: 0.0005 },
    components: [
      { id: 'c1', type: 'capacitor', pins: ['bb:c:10', 'bb:c:18'], value: 1e-6, rotation: 0, label: 'C1' },
      { id: 'c2', type: 'diode', pins: ['bb:d:18', 'bb:g:18'], value: 0.7, rotation: 90, label: 'D1', partNumber: '1N4007' },
      { id: 'c3', type: 'resistor', pins: ['bb:d:22', 'bb:g:22'], value: 10000, rotation: 90, label: 'R1' },
      { id: 'w0', type: 'wire', pins: ['bb:b:18', 'bb:b:22'], value: 0, rotation: 0, label: 'W0', color: '#22c55e' },
      { id: 'w_g2', type: 'wire', pins: ['bb:j:22', 'bb:bot-:22'], value: 0, rotation: 0, label: 'Wg2', color: '#1e293b' },
      { id: 'w_r1', type: 'wire', pins: ['inst:RPS_CH1_POS', 'bb:bot-:18'], value: 0, rotation: 0, label: 'Wr1', color: '#1e293b' },
      { id: 'w_r2', type: 'wire', pins: ['inst:RPS_CH1_NEG', 'bb:j:18'], value: 0, rotation: 0, label: 'Wr2', color: '#a855f7' },
      { id: 'w1', type: 'wire', pins: ['inst:SIG_POS', 'bb:a:10'], value: 0, rotation: 0, label: 'W1', color: '#eab308' },
      { id: 'w2', type: 'wire', pins: ['inst:SIG_GND', 'bb:bot-:10'], value: 0, rotation: 0, label: 'W2', color: '#1e293b' },
      { id: 'w3', type: 'wire', pins: ['inst:CRO_CH1', 'bb:e:10'], value: 0, rotation: 0, label: 'W3', color: '#3b82f6' },
      { id: 'w4', type: 'wire', pins: ['inst:CRO_CH2', 'bb:e:18'], value: 0, rotation: 0, label: 'W4', color: '#22c55e' },
      { id: 'w5', type: 'wire', pins: ['inst:CRO_GND', 'bb:bot-:14'], value: 0, rotation: 0, label: 'W5', color: '#1e293b' },
    ],
  },

  // =========================================================
  // TOPIC 2: REGULATED POWER SUPPLY DESIGN (Experiment 6)
  // =========================================================
  {
    id: 'rps_5v_zener',
    experiment: 'power_supply',
    title: '5V Regulated Power Supply (Bridge + Zener + Pass BJT)',
    subtitle: 'Exp 6 • 12Vrms Transformer → 1N4007 Bridge → 470µF → 5.6V Zener + SL100',
    figureRef: 'Exp 6 • Fig 1 & 2 (p. 44–47)',
    description:
      'Complete AC-to-DC regulated supply: 230V/12V transformer feeds 4×1N4007 bridge, smoothed by Cf (470µF), regulated by 5.6V Zener + SL100 emitter-follower (Vo ≈ Vz − Vbe ≈ 5.0V). Vary DRB (RLoad) to measure % Load Regulation!',
    transformer: { powerOn: true, secondaryVrms: 12 },
    drb: { dials: [0, 0, 1, 0, 0] }, // 100 ohm rated load
    rps: { powerOn: false, ch1Voltage: 0, ch2Voltage: 0, trackingSplitRail: false },
    sigGen: { powerOn: false, waveform: 'sine', frequency: 1000, amplitudeVpp: 8, dcOffset: 0 },
    cro: { powerOn: true, mode: 'DUAL', ch1Coupling: 'DC', ch2Coupling: 'DC', ch1VoltsPerDiv: 5, ch2VoltsPerDiv: 2, timePerDiv: 0.005 },
    components: [
      // AC1 at col 8 (top), AC2 at col 14 (top)
      // Vrect+ at col 20 (top), GND rail at bot-
      // D1: AC1 (col 8) -> Vrect+ (col 20)
      { id: 'd1', type: 'diode', pins: ['bb:b:8', 'bb:b:20'], value: 0.7, rotation: 0, label: 'D1', partNumber: '1N4007' },
      // D3: AC2 (col 14) -> Vrect+ (col 20)
      { id: 'd3', type: 'diode', pins: ['bb:d:14', 'bb:d:20'], value: 0.7, rotation: 0, label: 'D3', partNumber: '1N4007' },
      // D2: GND (bot-) -> AC1 (col 8 bot->top via g:8 to c:8)
      { id: 'd2', type: 'diode', pins: ['bb:g:8', 'bb:c:8'], value: 0.7, rotation: 270, label: 'D2', partNumber: '1N4007' },
      // D4: GND (bot-) -> AC2 (col 14)
      { id: 'd4', type: 'diode', pins: ['bb:g:14', 'bb:c:14'], value: 0.7, rotation: 270, label: 'D4', partNumber: '1N4007' },
      { id: 'wg_d2', type: 'wire', pins: ['bb:j:8', 'bb:bot-:8'], value: 0, rotation: 0, label: 'Wg1', color: '#1e293b' },
      { id: 'wg_d4', type: 'wire', pins: ['bb:j:14', 'bb:bot-:14'], value: 0, rotation: 0, label: 'Wg2', color: '#1e293b' },
      // Smoothing cap Cf = 470 uF from col 22 (bridged to Vrect+ col 20) to GND
      { id: 'w_rect', type: 'wire', pins: ['bb:a:20', 'bb:top+:20'], value: 0, rotation: 0, label: 'Wrect', color: '#ef4444' },
      { id: 'cf', type: 'capacitor', pins: ['bb:d:24', 'bb:g:24'], value: 470e-6, rotation: 90, label: 'Cf' },
      { id: 'w_cf_p', type: 'wire', pins: ['bb:a:24', 'bb:top+:24'], value: 0, rotation: 0, label: 'Wcf+', color: '#ef4444' },
      { id: 'w_cf_n', type: 'wire', pins: ['bb:j:24', 'bb:bot-:24'], value: 0, rotation: 0, label: 'Wcf-', color: '#1e293b' },
      // Current limiting resistor R = 150 ohm from top+ (col 28) to Vz node (col 32)
      { id: 'r_lim', type: 'resistor', pins: ['bb:c:28', 'bb:c:32'], value: 150, rotation: 0, label: 'R' },
      { id: 'w_r_in', type: 'wire', pins: ['bb:a:28', 'bb:top+:28'], value: 0, rotation: 0, label: 'Wr', color: '#ef4444' },
      // Zener DZ (5.6V) from GND (bot 32) to Vz node (top 32): Anode=bot, Cathode=top
      { id: 'dz', type: 'zener', pins: ['bb:g:32', 'bb:d:32'], value: 5.6, rotation: 270, label: 'DZ', partNumber: '1N4734A' },
      { id: 'w_dz_g', type: 'wire', pins: ['bb:j:32', 'bb:bot-:32'], value: 0, rotation: 0, label: 'Wdz', color: '#1e293b' },
      // Pass Transistor Q1 (SL100): C=col 36, B=col 38, E=col 40
      { id: 'q1', type: 'npn_sl100', pins: ['bb:e:36', 'bb:e:38', 'bb:e:40'], value: 150, rotation: 0, label: 'Q1', partNumber: 'SL100' },
      { id: 'w_qc', type: 'wire', pins: ['bb:a:36', 'bb:top+:36'], value: 0, rotation: 0, label: 'Wqc', color: '#ef4444' },
      { id: 'w_qb', type: 'wire', pins: ['bb:a:32', 'bb:a:38'], value: 0, rotation: 0, label: 'Wqb', color: '#eab308' },
      // Ammeter in series from Q1 Emitter (col 40) to Load node (col 46)
      { id: 'w_am1', type: 'wire', pins: ['bb:b:40', 'inst:AMM1_POS'], value: 0, rotation: 0, label: 'Wam+', color: '#f97316' },
      { id: 'w_am2', type: 'wire', pins: ['inst:AMM1_NEG', 'bb:b:46'], value: 0, rotation: 0, label: 'Wam-', color: '#f97316' },
      // DRB Load from col 46 to GND
      { id: 'w_drb1', type: 'wire', pins: ['inst:DRB_A', 'bb:c:46'], value: 0, rotation: 0, label: 'Wdrb+', color: '#22c55e' },
      { id: 'w_drb2', type: 'wire', pins: ['inst:DRB_B', 'bb:bot-:46'], value: 0, rotation: 0, label: 'Wdrb-', color: '#1e293b' },
      // Transformer wires
      { id: 'w_x1', type: 'wire', pins: ['inst:XFMR_A', 'bb:a:8'], value: 0, rotation: 0, label: 'Wx1', color: '#eab308' },
      { id: 'w_x2', type: 'wire', pins: ['inst:XFMR_B', 'bb:a:14'], value: 0, rotation: 0, label: 'Wx2', color: '#3b82f6' },
      // CRO CH1 on Rectified Filter Output (col 24), CH2 on Regulated Vo (col 46)
      { id: 'w_c1', type: 'wire', pins: ['inst:CRO_CH1', 'bb:b:24'], value: 0, rotation: 0, label: 'Wc1', color: '#3b82f6' },
      { id: 'w_c2', type: 'wire', pins: ['inst:CRO_CH2', 'bb:d:46'], value: 0, rotation: 0, label: 'Wc2', color: '#22c55e' },
      { id: 'w_cg', type: 'wire', pins: ['inst:CRO_GND', 'bb:bot-:28'], value: 0, rotation: 0, label: 'Wcg', color: '#1e293b' },
      // DMM across Regulated Vo & GND
      { id: 'w_dmm1', type: 'wire', pins: ['inst:DMM_POS', 'bb:e:46'], value: 0, rotation: 0, label: 'Wd+', color: '#ef4444' },
      { id: 'w_dmm2', type: 'wire', pins: ['inst:DMM_COM', 'bb:bot-:42'], value: 0, rotation: 0, label: 'Wd-', color: '#1e293b' },
    ],
  },

  // =========================================================
  // TOPIC 3: CLASS B PUSH-PULL AMPLIFIER (Experiment 8)
  // =========================================================
  {
    id: 'class_b_push_pull',
    experiment: 'class_b_push_pull',
    title: 'Class B Complementary Symmetry Push-Pull (500 mW @ 10 Ω)',
    subtitle: 'Exp 8 • SL100 (NPN) + SK100 (PNP) • Dual ±4V Supply • DRB = 10 Ω',
    figureRef: 'Exp 8 • Fig 1 (p. 55–58)',
    description:
      'Matches Sample Exam Q1 (Po = 500 mW, RL = 10 Ω → Vo(peak) = 3.16V, Vi(peak) = 3.86V, VCC = +4V, VEE = -4V). Observe crossover distortion on CRO CH2 and measure % Efficiency!',
    rps: { powerOn: true, ch1Voltage: 4.0, ch1CurrentLimit: 0.5, ch2Voltage: 4.0, ch2CurrentLimit: 0.5, trackingSplitRail: true },
    sigGen: { powerOn: true, waveform: 'sine', frequency: 1000, amplitudeVpp: 7.72, dcOffset: 0 },
    transformer: { powerOn: false, secondaryVrms: 12 },
    drb: { dials: [0, 0, 0, 1, 0] }, // 10 ohm
    cro: { powerOn: true, mode: 'DUAL', ch1Coupling: 'DC', ch2Coupling: 'DC', ch1VoltsPerDiv: 2, ch2VoltsPerDiv: 2, timePerDiv: 0.0005 },
    dmm: { mode: 'ACV_20', hold: false, heldValue: null },
    components: [
      // Q1 (SL100 NPN) on top half: C=col 20, B=col 22, E=col 24
      { id: 'q1', type: 'npn_sl100', pins: ['bb:d:20', 'bb:d:22', 'bb:d:24'], value: 150, rotation: 0, label: 'Q1', partNumber: 'SL100' },
      // Q2 (SK100 PNP) on bottom half: C=col 20, B=col 22, E=col 24
      { id: 'q2', type: 'pnp_sk100', pins: ['bb:g:20', 'bb:g:22', 'bb:g:24'], value: 150, rotation: 0, label: 'Q2', partNumber: 'SK100' },
      // Short Bases (col 22 top <-> col 22 bot) & Emitters (col 24 top <-> col 24 bot)
      { id: 'w_base', type: 'wire', pins: ['bb:e:22', 'bb:f:22'], value: 0, rotation: 0, label: 'Wb', color: '#eab308' },
      { id: 'w_emit', type: 'wire', pins: ['bb:e:24', 'bb:f:24'], value: 0, rotation: 0, label: 'We', color: '#22c55e' },
      // +VCC rail -> AMM1 -> Q1 Collector (col 20 top)
      { id: 'w_vcc1', type: 'wire', pins: ['inst:RPS_CH1_POS', 'bb:top+:16'], value: 0, rotation: 0, label: 'Wvcc', color: '#ef4444' },
      { id: 'w_am1p', type: 'wire', pins: ['bb:top+:20', 'inst:AMM1_POS'], value: 0, rotation: 0, label: 'Wa1+', color: '#ef4444' },
      { id: 'w_am1n', type: 'wire', pins: ['inst:AMM1_NEG', 'bb:a:20'], value: 0, rotation: 0, label: 'Wa1-', color: '#ef4444' },
      // -VEE rail -> AMM2 -> Q2 Collector (col 20 bot)
      { id: 'w_vee1', type: 'wire', pins: ['inst:RPS_CH2_NEG', 'bb:bot+:16'], value: 0, rotation: 0, label: 'Wvee', color: '#a855f7' },
      { id: 'w_am2n', type: 'wire', pins: ['bb:bot+:20', 'inst:AMM2_NEG'], value: 0, rotation: 0, label: 'Wa2-', color: '#a855f7' },
      { id: 'w_am2p', type: 'wire', pins: ['inst:AMM2_POS', 'bb:j:20'], value: 0, rotation: 0, label: 'Wa2+', color: '#a855f7' },
      // Common Ground rail (bot-) tied to CH1- (- of VCC) & CH2+ (+ of VEE) & SigGen GND & CRO GND
      { id: 'w_rgnd1', type: 'wire', pins: ['inst:RPS_CH1_NEG', 'bb:bot-:16'], value: 0, rotation: 0, label: 'Wg1', color: '#1e293b' },
      { id: 'w_rgnd2', type: 'wire', pins: ['inst:RPS_CH2_POS', 'bb:bot-:18'], value: 0, rotation: 0, label: 'Wg2', color: '#1e293b' },
      // Signal Generator Vi -> Bases (col 22)
      { id: 'w_sig1', type: 'wire', pins: ['inst:SIG_POS', 'bb:a:22'], value: 0, rotation: 0, label: 'Wvi', color: '#eab308' },
      { id: 'w_sig2', type: 'wire', pins: ['inst:SIG_GND', 'bb:bot-:22'], value: 0, rotation: 0, label: 'Wvig', color: '#1e293b' },
      // Emitters (col 24) -> AC Ammeter (0-200mA AC) -> DRB Load (col 32) -> Ground
      { id: 'w_aac1', type: 'wire', pins: ['bb:b:24', 'inst:AMM_AC_POS'], value: 0, rotation: 0, label: 'Wac+', color: '#06b6d4' },
      { id: 'w_aac2', type: 'wire', pins: ['inst:AMM_AC_NEG', 'bb:b:32'], value: 0, rotation: 0, label: 'Wac-', color: '#06b6d4' },
      { id: 'w_drb1', type: 'wire', pins: ['inst:DRB_A', 'bb:d:32'], value: 0, rotation: 0, label: 'Wrl1', color: '#22c55e' },
      { id: 'w_drb2', type: 'wire', pins: ['inst:DRB_B', 'bb:bot-:32'], value: 0, rotation: 0, label: 'Wrl2', color: '#1e293b' },
      // CRO CH1 = Vi, CH2 = Vo across RL
      { id: 'w_c1', type: 'wire', pins: ['inst:CRO_CH1', 'bb:b:22'], value: 0, rotation: 0, label: 'Wc1', color: '#3b82f6' },
      { id: 'w_c2', type: 'wire', pins: ['inst:CRO_CH2', 'bb:e:32'], value: 0, rotation: 0, label: 'Wc2', color: '#22c55e' },
      { id: 'w_cg', type: 'wire', pins: ['inst:CRO_GND', 'bb:bot-:26'], value: 0, rotation: 0, label: 'Wcg', color: '#1e293b' },
      // DT9205A Multimeter across RL (AC V mode for Vo RMS)
      { id: 'w_d1', type: 'wire', pins: ['inst:DMM_POS', 'bb:c:32'], value: 0, rotation: 0, label: 'Wd+', color: '#ef4444' },
      { id: 'w_d2', type: 'wire', pins: ['inst:DMM_COM', 'bb:bot-:36'], value: 0, rotation: 0, label: 'Wd-', color: '#1e293b' },
    ],
  },
];

export interface ExperimentMeta {
  id: ExperimentId;
  number: string;
  title: string;
  aim: string;
  components: string[];
  vivaQuestions: string[];
  examQuestions: string[];
}

export const EXPERIMENTS_META: Record<ExperimentId, ExperimentMeta> = {
  clippers_clampers: {
    id: 'clippers_clampers',
    number: 'Experiment 1',
    title: 'Clippers and Clampers',
    aim: 'To design and test diode clipping circuits and clamping circuits using 1N4007, Regulated DC Power Supply, Signal Generator, and CRO (including X-Y transfer characteristics).',
    components: [
      '1N4007 General Purpose Si Diode (VK = 0.7V)',
      '10 kΩ Resistor (and custom values)',
      '1 µF Electrolytic Capacitor (for Clampers)',
      'SS LAB Dual Channel Regulated DC Power Supply (SRPS-30V-1A)',
      'Signal Generator (100 Hz – 10 kHz, 8 Vp-p)',
      'Cathode Ray Oscilloscope (DC Coupling & X-Y Mode)',
      'DT9205A Digital Multimeter & 830-pt Breadboard',
    ],
    examQuestions: [
      'Design a clipper circuit which clips any voltage above +2.3V without distorting the unclipped portion. (Shunt: Vref = 2.3 − 0.7 = 1.6V)',
      'Design a clipper circuit which clips any voltage below -3.6V. (Shunt: Vref = −3.6 + 0.7 = −2.9V)',
      'Double-ended clipper: Vo = +3.2V for Vin ≥ 3.2V, −3.2V for Vin ≤ −3.2V, Vin = 4 sin(2000πt)V. (Vref1 = +2.5V, Vref2 = −2.5V)',
      'Design a clamper circuit that clamps positive peak to +3V / negative peak to +3V / converts 3 sin(2000πt) to 3 sin(2000πt) + 2.5V.',
    ],
    vivaQuestions: [
      'What are clippers and clampers?',
      'Mention some uses of clipping and clamping circuits.',
      'What are the advantages of series clippers over shunt clippers?',
      'What are the advantages of shunt clippers over series clippers?',
      'Why must CRO be in DC coupling mode when observing clamper waveforms?',
    ],
  },
  power_supply: {
    id: 'power_supply',
    number: 'Experiment 6',
    title: 'Regulated Power Supply Design',
    aim: 'To design and test a Regulated Power Supply using Bridge Rectifier, Smoothing Capacitor, Zener Diode, and Power NPN Pass Transistor, and measure % Load Regulation.',
    components: [
      'Step-down Transformer (230 Vrms 50 Hz → 9V/12V/15V/18V rms)',
      '4 × 1N4007 Rectifying Diodes (Bridge Rectifier)',
      'Smoothing Filter Capacitor Cf (100 µF – 2200 µF)',
      'Current Limiting Resistor R',
      'Zener Diode DZ (5.1V / 5.6V / 6.2V / 9.1V / 12V)',
      'Power NPN BJT Q1 (SL100 / TIP122)',
      'Decade Resistance Box (DRB) for RLoad',
      'DC Ammeter, DC Voltmeter / DT9205A & CRO (AC mode for ripple)',
    ],
    examQuestions: [
      'Design a 5V RPS for Rated Load 100 Ω (ILoad = 50 mA): Vz = 5 + 0.7 = 5.7V (5.6V), Vr(peak) = √2×12 ≈ 17V, Vripple = 1.7V, Cf ≥ IF/(2·50·1.7).',
      'Vary DRB from RLoad/10 up to No-Load (10 kΩ+) and plot Vo vs ILoad to calculate % Load Regulation = (Vo(NoLoad) − Vo(Rated)) / Vo(Rated) × 100.',
      'Switch CRO CH2 to AC Coupling and measure output ripple before vs after Zener + BJT regulator.',
    ],
    vivaQuestions: [
      'What are the three basic building blocks of a Regulated Power Supply?',
      'Why is a pass transistor (Q1) used in series with a Zener regulator?',
      'Define Line Regulation and Load Regulation. What is their ideal value?',
      'How does Cf affect ripple voltage Vripple = IF / (2 · f · Cf)?',
    ],
  },
  class_b_push_pull: {
    id: 'class_b_push_pull',
    number: 'Experiment 8',
    title: 'Class B Push-Pull Power Amplifier',
    aim: 'To set up and study the working of a Complementary Symmetry Class B Push-Pull Power Amplifier using SL100 & SK100, observe crossover distortion, and calculate % efficiency.',
    components: [
      'Matched NPN & PNP Pair: SL100 (NPN) & SK100 (PNP) in TO-39 metal can',
      'SS LAB Dual Channel Regulated Power Supply (+VCC & −VEE split rail)',
      'Signal Generator (f = 1000 Hz sine wave)',
      'Decade Resistance Box (DRB) for Load RL (10 Ω, 12 Ω, 15 Ω)',
      '2 × DC Ammeter (0–200 mA DC, +Red / −Black) for IDCnpn & IDCpnp',
      '1 × AC Ammeter (0–200 mA AC) for Load IRMS + DT9205A AC Voltmeter for Vo (RMS)',
      'CRO (DUAL & X-Y Mode) to observe crossover distortion',
    ],
    examQuestions: [
      'Design Class B Push-Pull delivering Po(ac) = 500 mW to RL = 10 Ω → Vo(peak) = √(2×0.5×10) = 3.16V, Vi(peak) = 3.86V (7.72 Vp-p), VCC = |VEE| = 4V.',
      'Design Class B Push-Pull delivering Po(ac) = 800 mW to RL = 12 Ω → Vo(peak) = 4.38V, Vi(peak) = 5.08V (10.16 Vp-p), VCC = |VEE| = 5.1V.',
      'Design Class B Push-Pull delivering Po(ac) = 250 mW to RL = 15 Ω → Vo(peak) = 2.74V, Vi(peak) = 3.44V (6.88 Vp-p), VCC = |VEE| = 3.5V.',
    ],
    vivaQuestions: [
      'What causes crossover distortion in a Class B push-pull amplifier?',
      'What is the theoretical maximum efficiency of a Class B power amplifier (78.5%)?',
      'Why does complementary symmetry Class B provide unity voltage gain but high current/power gain?',
      'How do Class A, Class B, and Class AB differ based on Q-point location?',
    ],
  },
};
