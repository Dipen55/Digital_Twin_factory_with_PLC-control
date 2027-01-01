# Existing Factory Analysis

## 1. Project architecture

### Frontend
- The existing application is a single-page web application served from `static/index.html`.
- `static/js/app.js` owns application navigation, REST data loading, machine search, dashboard actions, and WebSocket telemetry updates.
- `static/js/charts.js` creates Chart.js industrial charts.
- `static/js/factory3d.js` implements the Three.js 3D factory, machine models, animated robots, conveyors, product flow, camera controls, selection, and maintenance/energy view modes.
- UI dependencies loaded in the browser include Three.js r128, OrbitControls, Chart.js, and Lucide icons.
- The CSS entry point is `static/css/style.css`.

### Backend
- The backend is a FastAPI application in `main.py`.
- Static files are mounted at `/static`, and `/` serves `static/index.html`.
- The existing application uses in-memory Python dictionaries for machine state and in-memory lists for alarms, maintenance history, and reports.
- `run.py` starts Uvicorn on `127.0.0.1:8000`.
- No persistent database implementation is present in the repository. `DB-001` is a modelled Digital Twin asset, not a working TimescaleDB connection.

### Authentication
- The login endpoint is `/api/login`.
- The implementation currently validates the known employee ID `EMP-1024` and password `EngineerAccess`, and returns a non-persistent demo user with role `Engineer`.
- The UI also contains demo credential behavior. No token or server session is created.

### Real-time communication
- `factory_simulation_worker()` updates the in-memory machine values every 1.2 seconds.
- `/ws/telemetry` publishes `INITIAL_STATE` and `TELEMETRY_UPDATE` payloads.
- The browser reconnects every three seconds when the WebSocket closes.
- The WebSocket receiver currently accepts `PING` only; it does not implement PLC commands or machine control.

## 2. Factory footprint and zones

The plant is modelled as 60 m x 35 m x 8 m. The 12 exact zones are:

| Zone | Name | Size | Equipment identifiers |
|---|---|---|---|
| ZONE-A | Raw Material Warehouse | 8 x 10 m | RAW-001, MAT-001, SEN-001, RACK-A01..RACK-A03, FLT-001 |
| ZONE-B | Feeding and Sorting | 8 x 8 m | FEED-001, SORT-001, CV-001, SEN-002, SEN-003 |
| ZONE-C | Machining | 12 x 10 m | CNC-001, CNC-002, MTR-002, CV-002, SEN-004, SEN-005 |
| ZONE-D | Quality Inspection | 8 x 8 m | QC-001, SEN-006, SEN-007, REJ-001, REJ-002, REWORK-001 |
| ZONE-E | Intermediate Buffer | 8 x 8 m | BUF-001, BUF-P01..BUF-P05 |
| ZONE-F | Robotic Assembly | 10 x 10 m | ROB-001, ROB-002, ASM-001, ASM-002, CV-005 |
| ZONE-G | Pressing/Fastening | 6 x 8 m | PRS-001 |
| ZONE-H | Final Testing | 6 x 7 m | TST-001 |
| ZONE-I | Packaging | 8 x 8 m | PKG-001, MTR-003, CV-006 |
| ZONE-J | Finished Goods Warehouse | 8 x 8 m | WH-001, RACK-J01..RACK-J03 |
| ZONE-K | Dispatch | 8 x 6 m | DSP-001 |
| ZONE-L | Control/Engineering | 14 x 8 m | PLC-001, PLC-RACK-001, SCADA-001, DB-001, NET-001, UPS-001, ENG-001, HMI-001, MON-001 |

## 3. Existing REST API

Key endpoints include:

- `POST /api/login`
- `GET /api/factory/overview`
- `GET /api/zones`
- `GET /api/zones/{zone_id}`
- `GET /api/machines`
- `GET /api/machines/{tag}`
- `GET /api/machines/{tag}/telemetry_history`
- `GET /api/maintenance`
- `GET /api/maintenance/{tag}/report`
- `GET /api/maintenance/{tag}/report_detail`
- `GET /api/predictive`
- `GET /api/production`
- `GET /api/analytics`
- `GET /api/alarms`
- `POST /api/alarms/{alarm_id}/ack`
- `GET /api/reports`
- `GET /api/reports/{report_id}/export`
- `GET /api/admin`
- `GET /api/system/status`
- `WS /ws/telemetry`

The machine API returns exact machine state data. The alarm acknowledgement endpoint only marks an alarm acknowledged in memory.

## 4. Imported machine and control inventory

Every row below is imported from `INITIAL_MACHINES` in `main.py`. Existing field names and exact tags must be preserved.

| Tag | Machine/Equipment | Zone | Status | Signal role from available state | Core data |
|---|---|---|---|---|---|
| RAW-001 | Raw Material Storage Unit | ZONE-A | RUNNING | Storage/status | Health, load, temp, vibration, current, voltage, rpm |
| MAT-001 | Material Loading Station | ZONE-A | RUNNING | Actuator/loading status | Health, load, temp, vibration, current, voltage, rpm |
| SEN-001 | Material Presence Optical Sensor | ZONE-A | RUNNING | Sensor feedback | 24 V Boolean-like presence-equivalent; no explicit PLC signal field |
| FEED-001 | Vibratory Part Feeder | ZONE-B | RUNNING | Actuator/drive | Health, load, temp, vibration, current, voltage, rpm |
| SORT-001 | Pneumatic Sorting Station | ZONE-B | RUNNING | Pneumatic actuator | Health, load, temp, vibration, current, voltage |
| CV-001 | Primary Infeed Conveyor | ZONE-B | RUNNING | Conveyor/motor command plus feedback | Health, load, temp, vibration, current, voltage, rpm |
| CNC-001 | Primary 5-Axis Machining Center | ZONE-C | RUNNING | Machine command/status | Health, load, temp, vibration, current, voltage, rpm |
| CNC-002 | Secondary CNC Lathe Station | ZONE-C | WARNING | Machine command/status | Health, load, temp, vibration, current, voltage, rpm |
| MTR-002 | Machining Transfer Drive Motor | ZONE-C | RUNNING | Motor command/status | Health, load, temp, vibration, current, voltage, rpm |
| CV-002 | Machining Interlink Conveyor | ZONE-C | RUNNING | Conveyor/motor command plus feedback | Health, load, temp, vibration, current, voltage, rpm |
| QC-001 | Automated 3D Vision Inspection | ZONE-D | RUNNING | Inspection sensor/result source | Health, load, temp, vibration, current, voltage |
| REJ-001 | Pneumatic Rejection Diverter | ZONE-D | RUNNING | Pneumatic output/actuator | Health, load, temp, vibration, current, voltage |
| REJ-002 | Quarantine Reject Bin | ZONE-D | RUNNING | Reject buffer/status | Load; no drive state |
| BUF-001 | Intermediate Buffer and Staging | ZONE-E | RUNNING | Buffer/accumulator status | Health, load, temp, vibration, current, voltage, rpm |
| ROB-001 | 6-Axis Pick and Place Robot | ZONE-F | RUNNING | Robot command/status | Health, load, temp, vibration, current, voltage, rpm |
| ROB-002 | Robotic Assembly Cell 2 | ZONE-F | RUNNING | Robot command/status | Health, load, temp, vibration, current, voltage, rpm |
| ASM-001 | Precision Assembly Fixture | ZONE-F | RUNNING | Fixture actuator/status | Health, load, temp, vibration, current, voltage |
| ASM-002 | Automatic Fastening Station | ZONE-F | RUNNING | Fastening actuator/status | Health, load, temp, vibration, current, voltage, rpm |
| PRS-001 | 200T Hydraulic Stamping Press | ZONE-G | RUNNING | Press command/status | Health, load, temp, vibration, current, voltage, rpm |
| TST-001 | End-of-Line Functional Safety Tester | ZONE-H | RUNNING | Test pass/fail sensor-equivalent | Health, load, temp, vibration, current, voltage |
| PKG-001 | Automatic Cartoner and Packer | ZONE-I | WARNING | Packaging machine command/status | Health, load, temp, vibration, current, voltage, rpm |
| MTR-003 | Conveyor Transfer Motor 3 | ZONE-I | WARNING | Motor command/status | Health, load, temp, vibration, current, voltage, rpm |
| WH-001 | Finished Goods High-Bay Storage | ZONE-J | RUNNING | Warehouse status | Health, load, temp, vibration, current, voltage |
| DSP-001 | Dispatch and Outbound Dock Terminal | ZONE-K | OFFLINE | Dispatch command/status | Health, load, temp, vibration, current, voltage |
| PLC-001 | Main Factory Automation PLC | ZONE-L | RUNNING | Virtual controller replacement target | Health, load, temp, current, voltage, cycle time |
| SCADA-001 | Wonderware/Ignition SCADA Server | ZONE-L | RUNNING | Monitoring server | Health, load, temp, current, voltage |
| DB-001 | TimescaleDB Historian Server | ZONE-L | RUNNING | Historian (modelled) | Health, load, temp, current, voltage |
| HMI-001 | Control Room Operator Console | ZONE-L | RUNNING | HMI/authorization UI | Health, load, temp, current, voltage |
| ENG-001 | Lead Engineering Workstation | ZONE-L | RUNNING | Engineering workstation | Health, load, temp, current, voltage |
| MON-001 | Control Center Master Video Wall | ZONE-L | RUNNING | Display/status | Health, load, temp, current, voltage |
| FLT-001 | Automated Forklift AGV | ZONE-A | OFFLINE | Material movement actuator | Health, load, temp, current, voltage |
| REWORK-001 | Quality Rework and Manual Inspection Station | ZONE-D | RUNNING | Manual process status | Health, load, temp, vibration, current, voltage |
| CV-005 | Assembly Main Infeed Conveyor | ZONE-F | FAULT | Conveyor/motor command plus feedback | Health, load, temp, vibration, current, voltage, rpm |

## 5. Zone identifiers not represented as machine objects

These exact identifiers are declared in zone equipment lists but are not entries in `INITIAL_MACHINES` and therefore do not currently exist as live tag objects:

- Buffer positions: `BUF-P01`, `BUF-P02`, `BUF-P03`, `BUF-P04`, `BUF-P05`
- Conveyor: `CV-006`
- Control network: `NET-001`, `PLC-RACK-001`, `UPS-001`
- Racks: `RACK-A01`, `RACK-A02`, `RACK-A03`, `RACK-J01`, `RACK-J02`, `RACK-J03`
- Sensors: `SEN-002`, `SEN-003`, `SEN-004`, `SEN-005`, `SEN-006`, `SEN-007`

They must not be invented as replacements for existing tags. Before PLC I/O is added, these identifiers require a controlled import or explicit missing-tag definition.

## 6. Observable machine fields and state semantics

The existing machine object fields are:

- `tag`: exact machine identifier.
- `name`: display name.
- `zone`: exact zone identifier.
- `type`: equipment category.
- `status`: `RUNNING`, `WARNING`, `FAULT`, or `OFFLINE`.
- `health`: 0-100 integer.
- `load`: 0-100 integer.
- `temp`: degrees Celsius.
- `vibration`: mm/s.
- `current`: amperes.
- `voltage`: volts.
- `rpm`: rotational speed.
- `cycle_time`: seconds.
- `operating_hours`: hours.
- `risk`: `LOW`, `MEDIUM`, or `HIGH`.
- `manufacturer`, `model`, `install_date`, `operator`.
- `energy_kw`: live power estimate.
- `pos` and `dim`: 3D position and dimensions.
- `failure_prob`, `rul_hours`, `recommended_action`.

The live worker modifies `temp`, `vibration`, and `current`; it sets load/rpm/current/vibration to zero for `OFFLINE`. `MTR-003` remains warning with elevated vibration and temperature. `CV-005` remains fault with load and current zero.

## 7. Existing 3D and physical behaviour

The Digital Twin builds procedural models for the equipment and has animated behavior for many machines. It includes:

- A main moving product conveyor carrying raw billets, machined parts, and packaged boxes.
- A reject spur that moves defective red-tagged billets.
- Conveyor and product flow animations driven inside `factory3d.js`.
- Animated CNC, lathe, robot, press, feeder, conveyor, and packaging components where builders provide `animatedMachine` or `animatedRobot`.
- Machine selection, camera focus, component inspection, normal/transparent/flow/maintenance/energy modes.
- `FactoryDigitalTwin.buildMachinesFleet()` iterates the live machine list and creates a 3D machine group for each of the 33 `INITIAL_MACHINES` records. The additional zone equipment identifiers listed above are not machine records and are not instantiated by this fleet loop.

The original Digital Twin had no PLC-style machine command interface; it advanced animation and status independently. The PLC simulator now adds a software-only API and explicit adapter for zone run permissives. This adapter does not add physical hardware commands or change the source machine status records.

When the PLC is STOPPED, the existing main product path retains its autonomous animation. While the virtual PLC is RUNNING, the main product path advances only when the current zone run output is energized and Twin feedback is fresh; stale input communications freeze movement. Per-zone capacity inputs are derived from actual product occupancy. Detailed station cycles, individual machine animation commands, and process-complete handshakes remain outside this adapter.

## 8. REST/WebSocket integration requirements

The PLC implementation must use the existing backend state rather than a second disconnected database:

1. Import `INITIAL_MACHINES` and zone declarations into the PLC tag registry.
2. Preserve exact tag strings and zone relationships.
3. Add explicit I/O signals only for genuinely missing commands or feedback.
4. Place the PLC runtime in `main.py` or a dedicated backend module used by `main.py`.
5. On each scan, read Digital Twin sensor state, execute ladder networks, and publish an output image.
6. Apply machine outputs through a controlled API or direct shared runtime-to-twin interface.
7. Feed sensor outputs back to virtual PLC inputs before the next scan.
8. Expose PLC status and I/O monitoring through REST and WebSocket.
9. Keep the existing dashboard WebSocket as a monitoring channel and prevent independent machine output changes while automatic PLC mode owns control.

## 9. Explicitly missing signals

The source has no explicit Boolean PLC I/O definitions for the following, even though the equipment descriptions imply them:

- Motor run/stop command and motor run feedback for CV-001, CV-002, CV-005, MTR-002, MTR-003, and CV-006.
- CNC start/stop, cycle complete, ready, tool-change, and fault reset for CNC-001/CNC-002.
- Feeder run command and part presence for FEED-001/SEN-002.
- Sort and pass/reject actuate commands for SORT-001/REJ-001.
- QC pass/fail result and sensor states for SEN-006/SEN-007.
- Buffer position occupied signals BUF-P01..BUF-P05.
- Robot start/home/complete/fault signals for ROB-001/ROB-002.
- Fixture clamp and fastening complete signals for ASM-001/ASM-002.
- Press guard, ready, cycle, and force-complete signals for PRS-001.
- Test pass/fail and interlock signals for TST-001.
- Packaging cycle and fault acknowledgment for PKG-001.
- Finished-goods dispatch and dock signals for DSP-001.

The original machine model does not expose these signals. The current software PLC adds a constrained set of virtual BOOLs: machine `Ready` inputs derived from the exact source `status == RUNNING`, zone-capacity feedback from product occupancy, simulated Start/Stop/E-stop and counter-reset inputs, a Twin-generated product-completion event, internal latch/counter flags, and per-zone run permissive outputs. These are not claims that the listed station-level signals or physical I/O exist.

## 10. PLC simulator implementation baseline

- `plc_runtime.py` supplies the default factory project, strict BOOL project validation, ordered series/parallel rung scans, non-retentive TON timers, and edge/event-counted CTU counters.
- `main.py` exposes template, compile, start, stop, runtime status, and Twin input endpoints. The scan worker runs at 100 ms.
- `static/js/plc.js` loads the zone-wise `OB1_Main` Ladder template when no non-empty saved project exists.
- `static/js/factory3d.js` reports product occupancy and gates conveyor-path movement on the zone outputs while the PLC owns the flow.
- The BOOL instruction set includes N.O./N.C. contacts, parallel OR branches, output coils, S/R latches, TON timers, and CTU counters. Standard CTUs count rising edges; Twin transfer/dispatch CTUs also accept counted events so multiple products completed between scans are not lost.
- Each production zone has readiness and upstream-route handshakes, Twin-derived product-presence/capacity inputs, a cycle latch, a 5-second equipment-readiness TON/fault latch, an interlocked run output, and a transfer counter. Zone E additionally models five virtual FIFO position inputs and a full detector.
- Machine readiness is derived only from source status. Existing FAULT, WARNING, and OFFLINE conditions are not reset or bypassed.
- The UI explicitly identifies this as a software simulation. Twin-derived signals are not station-level physical sensor data; individual machine actuator sequences, physical hardware, and safety-rated control are not implemented.

The original inventory findings above remain source facts. The virtual BOOL mappings and runtime behavior are simulator additions and should not be interpreted as physical machine I/O.
