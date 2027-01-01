# Smart Factory Industrial Digital Twin Dashboard

An Industry 4.0 control room command center with an **interactive transparent 3D factory centerpiece**, real-time SCADA telemetry simulation, machine health scoring, predictive maintenance, and energy analytics.

---

## 🏭 Features

1. **Industrial Login Screen**
   - High-tech authentication interface with industrial grid visualization.
   - Authorized access role for `EMP-1024` (Lead Automation Engineer).
   - One-click demo credentials auto-fill.

2. **Command Center Navigation & Header**
   - Persistent dark industrial left sidebar with 10 operational sections:
     - ◉ Overview
     - ◈ Digital Twin
     - ▣ Production
     - ⚙ Machines
     - 🔧 Maintenance
     - ◇ Predictive Maintenance
     - ◫ Analytics
     - ⚠ Alarms & Events
     - ▤ Reports
     - ⚙ Administration
   - Real-time live header clock (`HH:MM:SS`), live PLC, SCADA, and Database connection indicators.

3. **Overview & KPI Dashboard**
   - **KPI Cards**: Production (8,421 Units), Efficiency (91.2%), OEE (87.4%), Energy (428 kWh), Downtime (17 min), Rejects (23) with trend indicators.
   - **Factory Status Summary**: Running (18), Warning (3), Fault (1), Offline (2).
   - **Global Search Bar**: Instant search across 24 equipment tags, machines, operators, and alarms.
   - **Visual Production Flow Strip**:
     `RAW ➔ FEED ➔ MACHINING ➔ QUALITY ➔ BUFFER ➔ ASSEMBLY ➔ PRESSING ➔ TESTING ➔ PACKAGING ➔ WAREHOUSE ➔ DISPATCH`
     Each stage displays real-time production count, machine load, and active alarms.
   - **Searched Machine 3D Inspector**:
     Isolated, rotating 3D viewer showing the exact machine currently searched or selected (e.g. `MTR-003`, `CNC-001`, `ROB-001`), paired with live sensor telemetry (Health, Load, Temp, Vibration, Current, Power, and Diagnostics).

4. **Dedicated Transparent 3D Digital Twin Tab**
   - **Separated Full-Plant Visualization**: Dedicated full-screen 3D manufacturing plant with 11 zones, transparent glass architecture (20-30% opacity), structural steel trusses, metallic machinery, and animated conveyor product flow.
   - **Clickable 3D Tags & In-Situ Statistics HUD**:
     - Every equipment tag in the 3D plant (and the top quick-tag strip) is directly clickable.
     - Clicking a tag focuses the camera smoothly on that equipment and opens an **in-situ statistics HUD overlay right inside the 3D viewport**, without having to navigate to any separate tab.
     - Displays live sensor telemetry (Health %, Load %, Cycle Time, Temperature, Vibration, Current, Voltage, RPM, Operating Hours) and an embedded real-time sensor trend graph.
   - **3D Camera Controls**: `↻ RESET`, `TOP`, `FRONT`, `ISOMETRIC`, `FIT FACTORY`.
   - **Digital Twin View Modes**:
     - *Normal*: High-contrast realistic metallic machinery.
     - *Transparent*: Glass architecture with increased internal transmission.
     - *Production Flow*: Glowing cyber conveyor flow line with moving virtual product boxes.
     - *Maintenance*: Color-coded equipment health map (Green, Yellow, Orange, Red).
     - *Energy*: Heat-map highlighting power consumption across machines.

6. **Predictive Maintenance Center**
   - Factory-wide visual condition map (🟢 Healthy, 🟡 Monitor, 🟠 Maintenance Soon, 🔴 Critical).
   - Featured Machine Health Card (e.g. `MTR-003` Conveyor Motor, 64% Health, High Risk, 72% Failure Probability, Estimated RUL: 110 Hours).
   - FFT vibration spectral harmonics breakdown and root-cause diagnostic explanation.

7. **Factory Analytics & Energy**
   - OEE Breakdown (Availability 92.1%, Performance 94.8%, Quality 99.7%).
   - Bottleneck detection with mitigation recommendations (`CNC-002`, `ASM-001`, `PKG-001`).
   - Energy Analytics: Total kWh, power consumption by manufacturing zone, and top electrical consumers.

8. **Alarm Center & Industrial Reports**
   - Active Alarms with severity badges (Critical, Warning, Info).
   - Instant alarm acknowledgment and machine inspection routing.
   - Automated report generation with CSV and JSON data export.

9. **Live SCADA / PLC Telemetry Engine**
   - FastAPI Python server streaming real-time industrial telemetry over WebSocket (`/ws/telemetry`).
   - Live sensor fluctuations, temperature drifts, and conveyor product movement.

10. **Virtual PLC Engineering Workspace**
    - Open the separate TIA Portal-inspired engineering page at `http://127.0.0.1:8000/plc` or from the Dashboard sidebar.
    - See [PLC Control Manual](./static/PLC_CONTROL_MANUAL.md) for every mapped Ladder input, its logic role, Twin correspondence, and operating steps.
    - Opens with a 106-network, zone-wise factory Ladder program in `OB1_Main`, plus mapped BOOL inputs/outputs and internal tags.
    - Includes a server-side 100 ms Ladder scan runtime, immediate scans after PLC start/input-force changes, 200 ms PLC-page status refresh, and 250 ms Twin feedback synchronization, plus compile/start/stop, project save/import/export, undo/redo, cross-references, and live I/O monitoring.
    - Uses an enlarged TIA-style Ladder canvas with separate System and zone-by-zone network groups, ordered from Zone A through Zone L, readable network comments, parallel OR branches, a contact/coil/latch/CTU/TON toolbox, and live instruction properties.
    - Includes a persistent dark/bright theme toggle, live energized contact/wire indication, and a PLC input image where simulated inputs and Twin-derived sensors can be forced TRUE/FALSE or released while the program runs.
    - The zone-wise program includes a master Start/Stop/E-stop seal-in, cumulative upstream-ready handshakes, per-zone product-cycle and timeout-fault latches, non-retentive TON equipment watchdogs, five FIFO-slot sensors, per-zone transfer CTUs, and a CTU batch counter. The Twin reports zone exits and dispatch completions; counter presets default to 10.
    - PLC start/stop works without an open Dashboard page; missing Twin feedback is shown as standalone mode, while capacity and machine interlocks still affect output coils.
    - The 3D Twin reports per-zone product capacity and applies zone run outputs while PLC mode is active. For each mapped machine, its Ladder-ready input drives a virtual PLC RUN/STOP state: a forced input directly switches that machine's simulated state, while an unforced machine follows the master run latch and its source readiness.
    - Per-machine PLC run states are reflected in Twin status lights/animations and Dashboard machine badges plus the PLC-running fleet counter. PLC machine labels use the Digital Twin machine name while retaining the asset tag and PLC address. Input forcing does not change source machine records or drive physical hardware. Twin-derived presence, occupancy, and transfer signals are simulated, not station-level physical sensor data; this is not physical actuator or safety-rated control.
    - Starting the virtual CPU alone leaves the Twin in autonomous simulation; PLC control takes over only after the production latch is started. To run the production latch, start the virtual CPU, force `System.StartPB` TRUE, then Release it. Use `System.StopPB` or set `Safety.EStopOK` FALSE to reset the latch. A virtual batch reset is available at `Production.CounterResetPB`.

---

## 🚀 Quick Start Guide

### 1. Requirements
Ensure Python 3.9+ is installed.

### 2. Launch the Application
Simply run:

```bash
python run.py
```

This will automatically start the FastAPI server on `http://127.0.0.1:8000` and open your default browser.

Alternatively, run with uvicorn directly:
```bash
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

---

## 📁 Project Structure

```text
├── main.py              # FastAPI server, REST APIs, PLC scan worker, ML engine & WebSocket simulator
├── plc_runtime.py       # Virtual PLC compiler, BOOL scan engine, factory ladder template and I/O map
├── run.py               # One-click launcher with automatic browser opening
├── requirements.txt     # Python dependencies (FastAPI, Uvicorn, WebSockets)
├── README.md            # Comprehensive documentation
└── static/
    ├── index.html       # Industrial dashboard single-page application
    ├── plc.html         # Separate virtual PLC engineering workspace
    ├── css/
    │   └── style.css    # Dark industrial control room theme and layout
    │   └── plc.css      # PLC engineering workspace styles
    └── js/
        ├── factory3d.js # Three.js transparent factory 3D Digital Twin engine
        ├── charts.js    # Chart.js industrial performance and analytics charts
        └── app.js       # App controller, WebSocket client, search, and interactions
        └── plc.js       # PLC editor, project handling, and factory inventory views
├── tests/
│   └── test_plc_runtime.py # PLC compile, scan, and interlock tests
```
