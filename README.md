# BECAC302 Analog Circuits Virtual Lab Simulator (`analog_stimulation`)

An interactive **3D & 2D Analog Electronics Virtual Laboratory** built with **React, TypeScript, Tailwind CSS, and Three.js**, powered by a real-time **Modified Nodal Analysis (MNA)** nonlinear transient circuit solver. Designed around the **BECAC302 Analog Circuits Lab Manual** (`Lab_Manual_AC.pdf`), it lets you click-and-place components onto an 830-point solderless breadboard, route patch cables to real bench instruments, and observe live waveforms, transfer curves, voltages, currents, load regulation, and amplifier efficiency.

---

## Key Features

- **Dual Interactive Workspace (`3D Lab Table` & `2D Classic`)**
  - **3D Lab Table (Default)**: Interactive Three.js workbench featuring a wooden bench, anti-static ESD mat, 3D 830-point breadboard with raycast hole snapping and 3D ghost previews, curved 3D patch cables (`TubeGeometry`), and live `CanvasTexture` instrument displays. Includes orbit/zoom controls and one-click camera presets (**Bench Overview**, **Breadboard Top**, **CRO Screen**, **SS LAB RPS**, **DT9205A DMM**, **DRB & Xfmr**).
  - **2D Classic View**: Crisp top-down SVG breadboard and full instrument bench with zero state loss when switching between 3D and 2D.
- **Click-and-Place Breadboarding & Wiring**
  - Place `1N4007` diodes (DO-41 with cathode band), Zener diodes (`5.1V`, `5.6V`, `6.2V`, `6.8V`, `9.1V`, `12V`), resistors with dynamic 4-band EIA color codes, polarized electrolytic capacitors (`1 µF`–`1000 µF`), `SL100` (TO-39 NPN), `SK100` (TO-39 PNP), and `TIP122` (TO-220 Power NPN).
  - Color-coded jumper wires connecting breadboard holes and instrument binding posts/BNC jacks (`RPS1 +/-`, `RPS2 +/-`, `SIG +/-`, `XFMR A/B`, `DRB A/B`, `CRO CH1/CH2/GND`, `DMM +/COM`, `DC mA1/mA2`, `AC mA`).
  - Automatic netlist diagnostics (missing `CRO GND`, RPS current-limit overload, unbridged Top `(-)` and Bottom `(-)` power rails).
- **Real-Time Nonlinear MNA Transient Solver** (`src/engine/mnaSolver.ts`)
  - Newton-Raphson solver with `pnjlim` voltage-step damping, Shockley diode model (`1N4007` tuned to `VK ≈ 0.70 V`), smooth reverse Zener breakdown, Ebers-Moll complementary BJT models (accurately producing crossover distortion and emitter-follower voltage drops), and Backward-Euler capacitor integration.

---

## Covered Experiments & Built-in Presets

### 1. Clippers and Clampers (Experiment 1)
13 ready-to-load circuits matching all figures and exam variations in the lab manual:
- **Series Clippers**: Clipping above threshold (`Fig 1`) & Clipping below `-2 V` (`Fig 3`)
- **Shunt Clippers**: Clipping above `+2 V` (`Fig 5`), Clipping below `-2 V` (`Fig 6`), Unbiased Positive (`+0.7 V`), and Unbiased Negative (`-0.7 V`)
- **Dual / Double-Ended Clippers**: Symmetrical 2-diode limiter (`±0.7 V`), Double-Ended Clipper (`+2.0 V & -1.5 V`, `Fig 7`), and Sample Exam Q5 (`±3.2 V`)
- **Clampers**: Positive Clamper without reference (`Fig 9`), Positive Clamper with `+2.7 V` reference (`Vomin = +2.0 V`, `Fig 10`), Negative Clamper without reference (`Fig 11`), and Negative Clamper with `-2.7 V` reference (`Vomax = -2.0 V`, `Fig 12`)
- Includes a **Live Transfer Characteristics (`Vo vs Vin`)** plot alongside the CRO `X-Y (Transfer)` mode, a **Threshold Design Calculator**, and **Sample Exam & Viva Questions**.

### 2. Regulated Power Supply Design (Experiment 6)
- Complete AC-to-DC regulated supply: `230 Vrms / 50 Hz` step-down transformer (`9 V / 12 V / 15 V / 18 V rms` taps) → `4 × 1N4007` full-wave bridge rectifier → `470 µF` smoothing capacitor `Cf` → `150 Ω` current-limiting resistor `R` + `5.6 V` Zener diode `DZ` + `SL100` pass transistor `Q1` → `DRB` variable load (`Vo ≈ 5.0–5.2 V`).
- Inspect raw ripple (`~1.75 Vpp`) on CRO `CH1` and regulated DC (`~0.03–0.06 Vpp` ripple on AC coupling) on CRO `CH2`.
- Built-in **RPS Design Calculator** (`Vz`, `Vr(peak)`, `ILoad`, `IB`, `IF`, `R`, `Cf`), **Observation Table Recorder**, and automatic **`% Load Regulation`** calculation as you vary the DRB.

### 3. Complementary Symmetry Class B Push-Pull Power Amplifier (Experiment 8)
- Matched `SL100` (NPN) and `SK100` (PNP) transistors wired in complementary emitter-follower push-pull configuration powered by split-rail `±4 V` (`SS LAB SRPS-30V-1A`), driving a `10 Ω` DRB load (matching Sample Exam Q1: `500 mW @ 10 Ω`).
- Observe real **crossover distortion** (`-0.7 V` to `+0.7 V` dead zone) on CRO `CH2` and measure live `IDCnpn`, `IDCpnp`, `IRMS`, `VRMS`, `Pi(dc)`, `Po(ac)`, and **`% Efficiency (η)`**.

---

## Virtual Bench Instruments

| Instrument | Controls & Capabilities |
|---|---|
| **BK-LAB 20 MHz CRT Oscilloscope (CRO)** | `CH1` / `CH2` `VOLTS/DIV` (`0.1 V`–`10 V`), `AC / GND / DC` coupling, `Y-POS`, `TIME/DIV` (`100 µs`–`20 ms`), trigger level, `CH1 / CH2 / DUAL / ADD / X-Y (Transfer)` modes, and live `Vpp / DC / Max / Min` measurements |
| **SS LAB `SRPS-30V-1A` Dual Power Supply** | Independent `CH1` & `CH2` (`0–30 V` Coarse & Fine, `0.05–1.0 A` Current Limit), `POL: +V / −V (INV)` polarity inversion buttons, `± SPLIT LINK` mode, 7-segment `VOLTAGE` & `CURRENT` LEDs, and `OVER LOAD` indicators |
| **`DT9205A` Digital Multimeter** | `DC V`, `AC V`, `DC mA`, `AC mA`, `Ω` resistance, `DIODE` forward-drop test (`~0.68 V` / `OL`), `hFE`, `ON/OFF`, and `HOLD` |
| **1 MHz Signal Generator** | `Sine` / `Square` / `Triangle`, `100 Hz – 10 kHz`, `0.5 – 20 Vp-p`, `ON/OFF` |
| **230 V / 50 Hz Step-Down Transformer** | Selectable `9 V`, `12 V`, `15 V`, `18 V` RMS secondary taps |
| **5-Dial Decade Resistance Box (DRB)** | Rotary decade dials (`×10kΩ`, `×1kΩ`, `×100Ω`, `×10Ω`, `×1Ω`) + quick load presets (`10 Ω`–`10 kΩ`) |
| **Panel Ammeters** | Live `DC mA1`, `DC mA2`, and `AC mA` readouts |

---

## Controls & Shortcuts

- **Click component in Component Tray → Click breadboard hole**: Place component (with live ghost preview).
- **`R` key (or Rotate button)**: Rotate component (`0° → 90° → 180° → 270°`; vertical orientation bridges across the center DIP gap).
- **Jumper Wire tool**: Click source hole or instrument dock jack, then click destination hole/jack.
- **`Shift + Click` / `Alt + Click` any hole**: Snap `DMM +` (Red) or `DMM COM` (Black) probe to inspect that node directly.
- **`Del` / `Backspace`**: Delete the selected component or wire.
- **`Esc`**: Cancel active placement/wiring tool and return to **Select / Probe**.

---

## Project Structure

```text
├── Lab_Manual_AC.pdf                 # BECAC302 Analog Circuits Lab Manual reference
├── start_lab.bat                     # Windows one-click launcher
└── analog-lab-sim/
    ├── package.json
    └── src/
        ├── App.tsx                   # Top-level state, 3D/2D view toggle & topic tabs
        ├── types/lab.ts              # Shared circuit, component & instrument types
        ├── data/presets.ts           # All 15 lab presets & exam/viva metadata
        ├── engine/
        │   ├── netlist.ts            # Disjoint-set breadboard strip & wire netlist builder
        │   └── mnaSolver.ts          # Nonlinear Newton-Raphson MNA transient solver
        ├── components/
        │   ├── Breadboard.tsx        # 2D SVG 830-point breadboard & wire routing
        │   ├── ComponentTray.tsx     # Component palette, value editor & polarity flip
        │   ├── LabBench3D.tsx        # Three.js 3D lab table, OrbitControls & raycasting
        │   ├── Oscilloscope.tsx      # Dual-trace CRO & X-Y transfer characteristics
        │   ├── PowerSupply.tsx       # SS LAB SRPS-30V-1A dual-channel supply
        │   ├── Multimeter.tsx        # DT9205A digital multimeter
        │   ├── BenchSources.tsx      # Signal Generator, Transformer, DRB & Ammeters
        │   └── LabManualPanel.tsx    # Presets, live Transfer Curve, Calc, Table & Viva
        └── scene3d/
            ├── labCoordinates.ts     # 3D breadboard holes & instrument jack coordinates
            ├── instrumentTextures.ts # Live procedural CanvasTextures for 3D instruments
            ├── buildBenchMeshes.ts   # 3D table, ESD mat, CRO, RPS, DMM, DRB, Transformer
            └── buildComponents3D.ts  # 3D resistors, diodes, caps, TO-39/TO-220 BJTs & wires
```

---

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+ recommended)

### Run Locally

```bash
cd analog-lab-sim
npm install
npm run dev
```

Open `http://localhost:5173/` in your browser (or double-click `start_lab.bat` on Windows).

### Production Build

```bash
cd analog-lab-sim
npm run build
```
