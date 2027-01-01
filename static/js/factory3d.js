/**
 * SMART FACTORY INDUSTRIAL DIGITAL TWIN - THREE.JS 3D ENGINE
 * Master Dimensions: 60m (X) × 35m (Y/Z) × 8m (Z/Y height)
 * Origin = (0,0,0) Southwest/Front-Left corner
 * 12 Physical Rectangular Zones: Zone A through Zone L
 *
 * Professional CAD/Engineering Viewer Paradigm:
 * - Smooth camera damping, inertia & acceleration/deceleration
 * - Interaction modes: INSPECT (CAD orbit/pan/zoom priority) & SELECT (intentional click selection)
 * - Separation of selection from camera movement (no accidental camera jumps)
 * - Dedicated Machine Component Inspection Mode with 360° close orbit
 * - Highly detailed, mechanically realistic industrial 3D equipment models
 */

// MASTER ZONE SPECIFICATIONS (EXACT DIMENSIONS & PHYSICAL COORDINATES)
const FACTORY_ZONES_CONFIG = [
  { id: "ZONE-A", code: "A", name: "RAW MATERIAL WAREHOUSE", x: 0, z: 22, w: 8, d: 10, area: 80, color: 0x475569, hex: "#475569" },
  { id: "ZONE-B", code: "B", name: "FEEDING & SORTING", x: 8, z: 13, w: 8, d: 8, area: 64, color: 0x0284c7, hex: "#0ea5e9" },
  { id: "ZONE-C", code: "C", name: "MACHINING", x: 16, z: 22, w: 12, d: 10, area: 120, color: 0x06b6d4, hex: "#06b6d4" },
  { id: "ZONE-D", code: "D", name: "QUALITY INSPECTION", x: 28, z: 13, w: 8, d: 8, area: 64, color: 0x10b981, hex: "#10b981" },
  { id: "ZONE-E", code: "E", name: "INTERMEDIATE BUFFER", x: 36, z: 22, w: 8, d: 8, area: 64, color: 0x6366f1, hex: "#6366f1" },
  { id: "ZONE-F", code: "F", name: "ROBOTIC ASSEMBLY", x: 44, z: 12, w: 10, d: 10, area: 100, color: 0x8b5cf6, hex: "#8b5cf6" },
  { id: "ZONE-G", code: "G", name: "PRESSING / FASTENING", x: 54, z: 22, w: 6, d: 8, area: 48, color: 0xec4899, hex: "#ec4899" },
  { id: "ZONE-H", code: "H", name: "FINAL TESTING", x: 54, z: 13, w: 6, d: 7, area: 42, color: 0xf59e0b, hex: "#f59e0b" },
  { id: "ZONE-I", code: "I", name: "PACKAGING", x: 44, z: 3, w: 8, d: 8, area: 64, color: 0x14b8a6, hex: "#14b8a6" },
  { id: "ZONE-J", code: "J", name: "FINISHED GOODS WAREHOUSE", x: 28, z: 3, w: 8, d: 8, area: 64, color: 0x3b82f6, hex: "#3b82f6" },
  { id: "ZONE-K", code: "K", name: "DISPATCH", x: 16, z: 3, w: 8, d: 6, area: 48, color: 0x64748b, hex: "#64748b" },
  { id: "ZONE-L", code: "L", name: "CONTROL / ENGINEERING", x: 0, z: 0, w: 14, d: 8, area: 112, color: 0x0284c7, hex: "#0284c7" }
];

// SHARED INDUSTRIAL MATERIALS CACHE
const INDUSTRIAL_MATS = {
  // Real industrial machine paints (RAL standards)
  machineWhite: new THREE.MeshStandardMaterial({ color: 0xedf2f7, metalness: 0.2, roughness: 0.35 }), // RAL 7035 Light Machine Grey
  anthraciteSteel: new THREE.MeshStandardMaterial({ color: 0x1e2530, metalness: 0.45, roughness: 0.38 }), // RAL 7016 Anthracite
  panelGrey: new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.4, roughness: 0.4 }),
  castIron: new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.85, roughness: 0.55 }), // Heavy cast machine base
  machinedSteel: new THREE.MeshStandardMaterial({ color: 0xcfd8dc, metalness: 0.88, roughness: 0.22 }), // Precision milled metal
  silverSteel: new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.92, roughness: 0.18 }), // Linear rails & guides
  chromeSpindle: new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.98, roughness: 0.06 }), // Ground chrome spindle & shafts
  kukaOrange: new THREE.MeshStandardMaterial({ color: 0xe65100, metalness: 0.25, roughness: 0.35 }), // KUKA industrial robot orange
  fanucYellow: new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.2, roughness: 0.35 }), // Robot yellow
  safetyYellow: new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3 }), // Safety barriers, light curtains
  pressTeal: new THREE.MeshStandardMaterial({ color: 0x0f3b30, metalness: 0.35, roughness: 0.4 }), // Heavy industrial press finish
  industrialCyan: new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.5, roughness: 0.35 }), // SEW motor blue/cyan
  windowGlass: new THREE.MeshPhysicalMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.28, roughness: 0.05, transmission: 0.92, thickness: 0.06 }),
  wireMesh: new THREE.MeshStandardMaterial({ color: 0x334155, wireframe: true, transparent: true, opacity: 0.45 }),
  palletsWood: new THREE.MeshStandardMaterial({ color: 0xb48246, roughness: 0.88 }), // Pine wood Euro-pallets
  corrugatedBox: new THREE.MeshStandardMaterial({ color: 0xc89d68, roughness: 0.82 }), // Cardboard shipping boxes
  locLineBlue: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 }),
  locLineOrange: new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 }),
  internalWorkLight: new THREE.MeshBasicMaterial({ color: 0xffffff }), // Bright internal cabin LED light
  hmiScreen: new THREE.MeshBasicMaterial({ color: 0x0284c7 }),
  hmiGreen: new THREE.MeshBasicMaterial({ color: 0x10b981 }),
  hmiAmber: new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
  eStopRed: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.25 })
};

// ==========================================================================
// HIGHLY DETAILED PROCEDURAL INDUSTRIAL 3D MACHINE BUILDERS
// ==========================================================================

// 1. CNC MACHINING CENTER (CNC-001 Vertical Mill & CNC-002 Lathe/Turning Center)
function buildCncModel(m, isLathe = false) {
  const g = new THREE.Group();
  const dimX = (m.dim && m.dim[0]) || 4.2;
  const dimY = (m.dim && m.dim[2]) || 3.4;
  const dimZ = (m.dim && m.dim[1]) || 3.8;
  const components = [];

  // Heavy ribbed cast iron base & machine bed
  const bed = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.96, 0.42, dimZ * 0.96), INDUSTRIAL_MATS.castIron);
  bed.position.y = 0.21;
  bed.castShadow = true;
  g.add(bed);

  // 6 Floor leveling & anti-vibration foot pads
  for (let lx of [-dimX * 0.42, 0, dimX * 0.42]) {
    for (let lz of [-dimZ * 0.42, dimZ * 0.42]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.08, 12), INDUSTRIAL_MATS.castIron);
      foot.position.set(lx, 0.04, lz);
      g.add(foot);
    }
  }

  // Front pull-out stainless steel chip collection cart on casters
  const chipCart = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.35, 0.35, 0.6), INDUSTRIAL_MATS.silverSteel);
  chipCart.position.set(-dimX * 0.25, 0.2, dimZ * 0.48 + 0.1);
  g.add(chipCart);

  // Main Machine Column & Enclosure Walls (RAL 7035 Light Machine Grey)
  const cabWidth = dimX * 0.94;
  const cabHeight = dimY * 0.82;
  const cabDepth = dimZ * 0.94;

  // Rear heavy column pillar
  const rearCol = new THREE.Mesh(new THREE.BoxGeometry(cabWidth * 0.85, cabHeight, cabDepth * 0.4), INDUSTRIAL_MATS.anthraciteSteel);
  rearCol.position.set(0, cabHeight / 2 + 0.42, -cabDepth * 0.28);
  g.add(rearCol);

  // Left & Right sheet-metal enclosure walls
  [-1, 1].forEach(side => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.12, cabHeight, cabDepth * 0.75), INDUSTRIAL_MATS.machineWhite);
    wall.position.set(side * (cabWidth * 0.48), cabHeight / 2 + 0.42, 0.05);
    g.add(wall);
  });

  // Roof with angled top canopy
  const roof = new THREE.Mesh(new THREE.BoxGeometry(cabWidth, 0.12, cabDepth * 0.8), INDUSTRIAL_MATS.anthraciteSteel);
  roof.position.set(0, cabHeight + 0.42, 0.05);
  g.add(roof);

  // Roof Centrifugal Oil Mist Extractor & Smoke Filter Unit
  const mistFilter = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.38, 0.65, 16), INDUSTRIAL_MATS.anthraciteSteel);
  mistFilter.position.set(dimX * 0.2, cabHeight + 0.8, -dimZ * 0.2);
  g.add(mistFilter);

  // =========================================================================
  // INTERIOR MACHINING CABIN (Brightly Illuminated & Fully Visible!)
  // =========================================================================
  // Overhead bright white LED interior cabin light strip
  const ledLight = new THREE.Mesh(new THREE.BoxGeometry(cabWidth * 0.6, 0.04, 0.15), INDUSTRIAL_MATS.internalWorkLight);
  ledLight.position.set(0, cabHeight + 0.35, 0.1);
  g.add(ledLight);

  if (!isLathe) {
    // VERTICAL MACHINING CENTER (VMC - CNC-001)
    // Table assembly group (reciprocates along X-axis to simulate CNC milling toolpath)
    const tableAssembly = new THREE.Group();

    // Precision ground T-slot table
    const table = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.52, 0.18, dimZ * 0.44), INDUSTRIAL_MATS.machinedSteel);
    table.position.set(0, 0.72, 0.05);
    tableAssembly.add(table);

    // Dark longitudinal T-slot groove lines on table
    for (let slotZ of [-0.12, 0, 0.12]) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.5, 0.02, 0.025), INDUSTRIAL_MATS.castIron);
      slot.position.set(0, 0.81, 0.05 + slotZ);
      tableAssembly.add(slot);
    }

    // Heavy-duty Kurt milling vice clamped to table
    const viseBody = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, 0.55), INDUSTRIAL_MATS.industrialCyan);
    viseBody.position.set(0, 0.92, 0.05);
    tableAssembly.add(viseBody);

    const viseJaws = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.12, 0.1), INDUSTRIAL_MATS.silverSteel);
    viseJaws.position.set(0, 1.05, 0.05);
    tableAssembly.add(viseJaws);

    // Clamped aluminum workpiece with milled features
    const workpiece = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.35), INDUSTRIAL_MATS.chromeSpindle);
    workpiece.position.set(0, 1.12, 0.05);
    tableAssembly.add(workpiece);
    g.add(tableAssembly);
    components.push({ name: "Work Table & Clamping Vice", desc: "Precision ground T-slot table with hydraulic Kurt vice holding billet." });

    // Vertical Z-Axis Spindle Carriage & Motor
    const spinCarriage = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.9, 0.75), INDUSTRIAL_MATS.anthraciteSteel);
    spinCarriage.position.set(0, dimY * 0.58, -0.05);
    g.add(spinCarriage);

    // Spindle Cartridge Nose
    const spinNose = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.5, 16), INDUSTRIAL_MATS.chromeSpindle);
    spinNose.position.set(0, dimY * 0.58 - 0.48, 0.05);
    g.add(spinNose);

    // High-speed rotating spindle rotor (toolholder + carbide endmill)
    const spindleRotor = new THREE.Group();
    spindleRotor.position.set(0, dimY * 0.58 - 0.78, 0.05);

    // ISO-40 Toolholder
    const toolholder = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.25, 14), INDUSTRIAL_MATS.machinedSteel);
    toolholder.position.set(0, 0, 0);
    spindleRotor.add(toolholder);

    // Carbide End Mill Bit
    const cutter = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 12), INDUSTRIAL_MATS.chromeSpindle);
    cutter.position.set(0, -0.24, 0);
    spindleRotor.add(cutter);
    g.add(spindleRotor);
    components.push({ name: "Cartridge Spindle Unit", desc: "18,000 RPM motorized spindle with ISO-40 collet & carbide endmill." });

    // Segmented Loc-Line Coolant Hoses (Blue/Orange)
    [-0.14, 0.14].forEach((sX, idx) => {
      const hose1 = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), INDUSTRIAL_MATS.locLineBlue);
      hose1.position.set(sX, dimY * 0.58 - 0.55, 0.18);
      const hose2 = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), INDUSTRIAL_MATS.locLineOrange);
      hose2.position.set(sX * 0.7, dimY * 0.58 - 0.75, 0.16);
      g.add(hose1);
      g.add(hose2);
    });
    components.push({ name: "Coolant & Filtration System", desc: "High-pressure dual Loc-Line through-spindle coolant delivery." });

    // Automatic Tool Changer (ATC) Carousel on left column
    const atcDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.16, 24), INDUSTRIAL_MATS.silverSteel);
    atcDisc.rotation.z = Math.PI / 2;
    atcDisc.position.set(-dimX * 0.42, dimY * 0.62, -0.1);
    g.add(atcDisc);

    // Toolholder shanks around carousel rim
    for (let t = 0; t < 8; t++) {
      const ang = (t / 8) * Math.PI * 2;
      const tShank = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 8), INDUSTRIAL_MATS.chromeSpindle);
      tShank.position.set(-dimX * 0.42 + 0.1, dimY * 0.62 + Math.sin(ang) * 0.5, -0.1 + Math.cos(ang) * 0.5);
      tShank.rotation.z = Math.PI / 2;
      g.add(tShank);
    }
    components.push({ name: "Automatic Tool Magazine", desc: "30-station high-speed umbrella tool changer carousel." });

    // Spindle Servo Drive Motor on top of column
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.7, 16), INDUSTRIAL_MATS.industrialCyan);
    motor.position.set(0, cabHeight + 0.72, -0.05);
    g.add(motor);
    components.push({ name: "Spindle Drive Servo Motor", desc: "Siemens SIMOTICS closed-loop synchronous motor (24 kW)." });

    g.userData.animatedMachine = {
      type: 'CNC_MILL',
      update: (time, nearestProd, minDist) => {
        let intensity = 1.0;
        if (minDist !== undefined) {
          intensity = minDist < 3.2 ? Math.pow(Math.max(0, 1 - minDist / 3.2), 0.45) : 0.05;
        }
        spindleRotor.rotation.y += 0.06 + intensity * 0.65;
        tableAssembly.position.x = Math.sin(time * 2.2) * (0.38 * intensity);
        tableAssembly.position.z = Math.cos(time * 1.6) * (0.22 * intensity);
      }
    };

  } else {
    // HORIZONTAL CNC SLANT-BED LATHE (CNC-002)
    // 30° Slant Bed Base
    const slantBed = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.65, 0.45, dimZ * 0.55), INDUSTRIAL_MATS.machinedSteel);
    slantBed.rotation.x = -0.35;
    slantBed.position.set(0, 0.95, -0.05);
    g.add(slantBed);

    // Headstock
    const headstock = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.75, 0.8), INDUSTRIAL_MATS.anthraciteSteel);
    headstock.position.set(-dimX * 0.3, 1.1, 0);
    g.add(headstock);

    // Lathe Spindle Rotor Group (rotating 3-jaw chuck and turned workpiece shaft)
    const latheRotor = new THREE.Group();
    latheRotor.position.set(-dimX * 0.3 + 0.52, 1.1, 0);

    const chuck = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.25, 20), INDUSTRIAL_MATS.chromeSpindle);
    chuck.rotation.z = Math.PI / 2;
    latheRotor.add(chuck);

    // Turned Part between chuck and tailstock
    const turnedShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.1, 16), INDUSTRIAL_MATS.chromeSpindle);
    turnedShaft.rotation.z = Math.PI / 2;
    turnedShaft.position.set(0.65, 0, 0);
    latheRotor.add(turnedShaft);
    g.add(latheRotor);

    // Tailstock unit with live center quill
    const tailstock = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.65, 0.6), INDUSTRIAL_MATS.castIron);
    tailstock.position.set(dimX * 0.3, 1.1, 0);
    g.add(tailstock);

    // 12-Station Servo Tool Turret
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.35, 12), INDUSTRIAL_MATS.anthraciteSteel);
    turret.position.set(0.05, 1.45, -0.25);
    g.add(turret);
    components.push({ name: "12-Station Servo Tool Turret", desc: "BMT65 live tooling radial & axial turret disc." });

    g.userData.animatedMachine = {
      type: 'CNC_LATHE',
      update: (time, nearestProd, minDist) => {
        let intensity = 1.0;
        if (minDist !== undefined) {
          intensity = minDist < 3.2 ? Math.pow(Math.max(0, 1 - minDist / 3.2), 0.45) : 0.05;
        }
        latheRotor.rotation.x += 0.06 + intensity * 0.65;
        turret.position.x = 0.05 + Math.sin(time * 1.8) * (0.35 * intensity);
        turret.position.z = -0.25 + Math.cos(time * 1.3) * (0.12 * intensity);
      }
    };
  }

  // =========================================================================
  // FRONT SLIDING SAFETY DOOR WITH MASSIVE CLEAR POLYCARBONATE WINDOW
  // =========================================================================
  const doorWidth = cabWidth * 0.65;
  const doorHeight = cabHeight * 0.72;
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, doorHeight, 0.08), INDUSTRIAL_MATS.anthraciteSteel);
  doorFrame.position.set(0, doorHeight / 2 + 0.46, cabDepth * 0.42);
  g.add(doorFrame);

  // Large Transparent Inspection Window
  const win = new THREE.Mesh(new THREE.BoxGeometry(doorWidth * 0.82, doorHeight * 0.76, 0.05), INDUSTRIAL_MATS.windowGlass);
  win.position.set(0, doorHeight / 2 + 0.46, cabDepth * 0.42 + 0.02);
  g.add(win);

  // Full-length vertical stainless steel tubular door pull handle
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, doorHeight * 0.6, 12), INDUSTRIAL_MATS.chromeSpindle);
  handle.position.set(doorWidth * 0.36, doorHeight / 2 + 0.46, cabDepth * 0.42 + 0.09);
  g.add(handle);
  components.push({ name: "Safety Sliding Door", desc: "Interlocked door with reinforced safety viewing glass & stainless handle." });

  // =========================================================================
  // OPERATOR CNC CONTROL PENDANT CONSOLE (Haas / DMG MORI Style)
  // =========================================================================
  // Dual-pivot articulated support arm
  const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.9, 10), INDUSTRIAL_MATS.silverSteel);
  arm1.position.set(dimX * 0.48, 1.4, dimZ * 0.32);
  arm1.rotation.z = -0.35;
  g.add(arm1);

  // Angled console enclosure
  const pendant = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.88, 0.22), INDUSTRIAL_MATS.anthraciteSteel);
  pendant.position.set(dimX * 0.48 + 0.2, 1.95, dimZ * 0.36);
  pendant.rotation.y = -0.35;
  g.add(pendant);

  // 21.5" Glowing Widescreen CNC Interface
  const pScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.44), INDUSTRIAL_MATS.hmiScreen);
  pScreen.position.set(dimX * 0.48 + 0.17, 2.08, dimZ * 0.36 + 0.12);
  pScreen.rotation.y = -0.35;
  g.add(pScreen);

  // Keypad & override knob area
  const keypad = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.24), INDUSTRIAL_MATS.castIron);
  keypad.position.set(dimX * 0.48 + 0.17, 1.7, dimZ * 0.36 + 0.12);
  keypad.rotation.y = -0.35;
  g.add(keypad);

  // Mushroom Emergency Stop Button (Red with yellow backing ring)
  const eStopRing = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12), INDUSTRIAL_MATS.safetyYellow);
  eStopRing.rotation.x = Math.PI / 2;
  eStopRing.position.set(dimX * 0.48 + 0.35, 1.7, dimZ * 0.36 + 0.13);
  eStopRing.rotation.y = -0.35;
  g.add(eStopRing);

  const eStop = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 12), INDUSTRIAL_MATS.eStopRed);
  eStop.rotation.x = Math.PI / 2;
  eStop.position.set(dimX * 0.48 + 0.35, 1.7, dimZ * 0.36 + 0.16);
  eStop.rotation.y = -0.35;
  g.add(eStop);

  // Rear Rittal High-Voltage Electrical Cabinet
  const elecCab = new THREE.Mesh(new THREE.BoxGeometry(cabWidth * 0.78, cabHeight * 0.8, 0.38), INDUSTRIAL_MATS.panelGrey);
  elecCab.position.set(0, (cabHeight * 0.8) / 2 + 0.42, -cabDepth * 0.48);
  g.add(elecCab);
  components.push({ name: "Main Electrical Control Cabinet", desc: "Rittal IP54 electrical enclosure with servo inverters and PLC bus." });

  // 3-Tier Patlite Status Stack Light
  addSignalTowerLight(g, dimX * 0.42, cabHeight + 0.45, dimZ * 0.35, m.status);

  g.userData.components = components;
  return g;
}

// 2. INDUSTRIAL 6-AXIS ARTICULATED ROBOT (ROB-001, ROB-002) - KUKA / ABB Style
function buildRobotModel(m) {
  const g = new THREE.Group();
  const components = [];

  // Heavy steel floor anchor plate with 8 hex bolt heads
  const anchor = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.78, 0.12, 20), INDUSTRIAL_MATS.castIron);
  anchor.position.y = 0.06;
  g.add(anchor);

  for (let b = 0; b < 8; b++) {
    const bAng = (b / 8) * Math.PI * 2;
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 6), INDUSTRIAL_MATS.silverSteel);
    bolt.position.set(Math.cos(bAng) * 0.65, 0.14, Math.sin(bAng) * 0.65);
    g.add(bolt);
  }

  // Cast pedestal riser
  // Cast pedestal riser
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.62, 0.55, 18), INDUSTRIAL_MATS.anthraciteSteel);
  pedestal.position.y = 0.38;
  g.add(pedestal);

  // 1. Joint 1 Turntable Base Group (Rotates 360° around Y)
  const j1Group = new THREE.Group();
  j1Group.position.y = 0.65;
  g.add(j1Group);

  const j1 = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.45, 18), INDUSTRIAL_MATS.kukaOrange);
  j1.position.y = 0.22;
  j1Group.add(j1);

  const j1Motor = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.4, 12), INDUSTRIAL_MATS.anthraciteSteel);
  j1Motor.position.set(0, 0.22, -0.42);
  j1Group.add(j1Motor);
  components.push({ name: "Axis 1 Turntable Base", desc: "360° rotational turntable base with cycloidal reduction gearbox." });

  // 2. Joint 2 Shoulder Pivot Group (Pivots around X)
  const j2Group = new THREE.Group();
  j2Group.position.set(0, 0.55, 0.1);
  j1Group.add(j2Group);

  const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 18), INDUSTRIAL_MATS.anthraciteSteel);
  j2Group.add(shoulder);

  // Lower Arm / Boom in KUKA Orange
  const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.55, 0.34), INDUSTRIAL_MATS.kukaOrange);
  arm1.position.set(0, 0.78, 0);
  j2Group.add(arm1);

  // Counterbalance pneumatic gas springs attached to shoulder
  [-0.26, 0.26].forEach(cX => {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 10), INDUSTRIAL_MATS.anthraciteSteel);
    cyl.position.set(cX, 0.45, -0.2);
    cyl.rotation.x = -0.3;
    j2Group.add(cyl);
  });
  components.push({ name: "Axis 2 Shoulder & Lower Arm", desc: "High-torque vertical articulation boom with pneumatic balancer." });

  // 3. Joint 3 Elbow Pivot Group (At top of Arm 1)
  const j3Group = new THREE.Group();
  j3Group.position.set(0, 1.55, 0);
  j2Group.add(j3Group);

  const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 16), INDUSTRIAL_MATS.anthraciteSteel);
  j3Group.add(elbow);

  // Forearm link in Machined Steel
  const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.4, 0.26), INDUSTRIAL_MATS.machinedSteel);
  arm2.position.set(0, 0.7, 0);
  j3Group.add(arm2);
  components.push({ name: "Axis 3 & 4 Upper Arm", desc: "In-line forearm drive with internal servo harness." });

  // 4. Joint 5 Spherical Wrist Group (At end of Forearm)
  const wristGroup = new THREE.Group();
  wristGroup.position.set(0, 1.4, 0);
  j3Group.add(wristGroup);

  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.3, 14), INDUSTRIAL_MATS.anthraciteSteel);
  wrist.rotation.x = Math.PI / 2;
  wristGroup.add(wrist);

  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 14), INDUSTRIAL_MATS.chromeSpindle);
  flange.position.set(0, 0, 0.18);
  flange.rotation.x = Math.PI / 2;
  wristGroup.add(flange);

  // Heavy-duty pneumatic parallel 2-finger gripper (Schunk style)
  const gripperBody = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.26), INDUSTRIAL_MATS.castIron);
  gripperBody.position.set(0, 0, 0.32);
  wristGroup.add(gripperBody);

  // Sliding Parallel Gripper Fingers
  const fingerLeft = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.26), INDUSTRIAL_MATS.machinedSteel);
  fingerLeft.position.set(-0.13, 0, 0.48);
  wristGroup.add(fingerLeft);

  const fingerRight = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.26), INDUSTRIAL_MATS.machinedSteel);
  fingerRight.position.set(0.13, 0, 0.48);
  wristGroup.add(fingerRight);

  // Precision Machined Component held during pick-and-place cycle
  const heldPart = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.22, 16), INDUSTRIAL_MATS.chromeSpindle);
  heldPart.rotation.x = Math.PI / 2;
  heldPart.position.set(0, 0, 0.52);
  wristGroup.add(heldPart);
  components.push({ name: "Pneumatic Parallel Gripper", desc: "Schunk parallel gripper holding precision machined component." });

  // =========================================================================
  // CERTIFIED INDUSTRIAL SAFETY ENCLOSURE CELL
  // =========================================================================
  const fenceSize = 3.8;
  const postHeight = 2.2;
  // 4 Yellow Safety Corner Posts
  [
    [-fenceSize / 2, -fenceSize / 2],
    [fenceSize / 2, -fenceSize / 2],
    [fenceSize / 2, fenceSize / 2],
    [-fenceSize / 2, fenceSize / 2]
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, postHeight, 0.1), INDUSTRIAL_MATS.safetyYellow);
    post.position.set(px, postHeight / 2, pz);
    g.add(post);

    const postBase = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), INDUSTRIAL_MATS.castIron);
    postBase.position.set(px, 0.02, pz);
    g.add(postBase);
  });

  // Black Steel Wire Mesh Perimeter Panels with Yellow Stiffener Rails
  const meshPanel1 = new THREE.Mesh(new THREE.PlaneGeometry(fenceSize, 1.8), INDUSTRIAL_MATS.wireMesh);
  meshPanel1.position.set(0, 1.15, -fenceSize / 2);
  g.add(meshPanel1);

  const meshPanel2 = new THREE.Mesh(new THREE.PlaneGeometry(fenceSize, 1.8), INDUSTRIAL_MATS.wireMesh);
  meshPanel2.position.set(-fenceSize / 2, 1.15, 0);
  meshPanel2.rotation.y = Math.PI / 2;
  g.add(meshPanel2);

  const meshPanel3 = new THREE.Mesh(new THREE.PlaneGeometry(fenceSize, 1.8), INDUSTRIAL_MATS.wireMesh);
  meshPanel3.position.set(fenceSize / 2, 1.15, 0);
  meshPanel3.rotation.y = -Math.PI / 2;
  g.add(meshPanel3);

  // Standalone KUKA KRC4 / ABB IRC5 Robot Controller Cabinet
  const rCabinet = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.35, 0.65), INDUSTRIAL_MATS.anthraciteSteel);
  rCabinet.position.set(-fenceSize / 2 - 0.5, 0.68, -0.6);
  g.add(rCabinet);

  // Ergonomic Teach Pendant (smartPAD) resting in door cradle
  const pendant = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.48, 0.08), INDUSTRIAL_MATS.kukaOrange);
  pendant.position.set(-fenceSize / 2 - 0.5, 0.95, -0.26);
  const pScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.24), INDUSTRIAL_MATS.hmiScreen);
  pScreen.position.set(-fenceSize / 2 - 0.5, 1.02, -0.21);
  g.add(pendant);
  g.add(pScreen);
  components.push({ name: "Robot Motion Controller", desc: "KRC4 controller with handheld teach pendant & safety bus." });

  addSignalTowerLight(g, -fenceSize / 2 - 0.5, 1.45, -0.6, m.status);

  const robotSeed = Math.random() * 10;
  g.userData.animatedMachine = {
    type: 'ROBOT',
    cycleProgress: 0,
    update: function(time, nearestProd, minDist) {
      // 4-phase coordinated industrial pick-and-place cycle
      let t = 0;
      if (minDist !== undefined) {
        if (minDist < 3.2) {
          // Actively advance 4-phase pick-and-place cycle when workpiece enters station reach
          this.cycleProgress = (this.cycleProgress + 0.009) % 1.0;
          t = this.cycleProgress;
        } else {
          // Smoothly complete cycle to home infeed ready pose
          if (this.cycleProgress > 0.02 && this.cycleProgress < 0.98) {
            this.cycleProgress = (this.cycleProgress + 0.015) % 1.0;
            if (this.cycleProgress > 0.95) this.cycleProgress = 0;
            t = this.cycleProgress;
          } else {
            this.cycleProgress = 0;
            t = 0;
          }
        }
      } else {
        // Continuous cycle fallback for isolated 3D modal preview
        t = ((time * 0.35 + robotSeed) % 1 + 1) % 1;
      }

      let j1Angle = 0;
      let j2Angle = 0;
      let j3Angle = 0;
      let wristPitch = 0;
      let gripDist = 0.13;
      let partAttached = true;

      if (t < 0.25) {
        // Phase 1: Reaching down to infeed conveyor, clamp onto component
        const p = t / 0.25;
        const ease = 0.5 - 0.5 * Math.cos(p * Math.PI);
        j1Angle = -1.05; // Swept to conveyor
        j2Angle = 0.25 + ease * 0.45; // reaching down
        j3Angle = -0.55 - ease * 0.55; // elbow flexion
        wristPitch = 0.35 + ease * 0.35; // level gripper
        gripDist = p > 0.8 ? 0.07 : 0.18; // clamp on part
        partAttached = p > 0.75;
      } else if (t < 0.50) {
        // Phase 2: Lifting component up, sweeping wide 120° across work cell
        const p = (t - 0.25) / 0.25;
        const ease = 0.5 - 0.5 * Math.cos(p * Math.PI);
        j1Angle = -1.05 + ease * 2.1; // wide 120° sweep across work cell
        j2Angle = 0.7 - Math.sin(p * Math.PI) * 0.38; // high arch clearance
        j3Angle = -1.1 + Math.sin(p * Math.PI) * 0.35;
        wristPitch = 0.65;
        gripDist = 0.07; // firmly holding
        partAttached = true;
      } else if (t < 0.75) {
        // Phase 3: Descending into assembly fixture, releasing component
        const p = (t - 0.50) / 0.25;
        const ease = 0.5 - 0.5 * Math.cos(p * Math.PI);
        j1Angle = 1.05; // at fixture
        j2Angle = 0.35 + ease * 0.42; // dipping into fixture
        j3Angle = -0.7 - ease * 0.45;
        wristPitch = 0.45 + ease * 0.25;
        gripDist = p > 0.45 ? 0.18 : 0.07; // open gripper to release
        partAttached = p < 0.5;
      } else {
        // Phase 4: Lifting empty arm, smoothly returning to infeed
        const p = (t - 0.75) / 0.25;
        const ease = 0.5 - 0.5 * Math.cos(p * Math.PI);
        j1Angle = 1.05 - ease * 2.1; // sweep back
        j2Angle = 0.77 - ease * 0.52;
        j3Angle = -1.15 + ease * 0.6;
        wristPitch = 0.7 - ease * 0.35;
        gripDist = 0.18; // open
        partAttached = false;
      }

      j1Group.rotation.y = j1Angle;
      j2Group.rotation.x = j2Angle;
      j3Group.rotation.x = j3Angle;
      wristGroup.rotation.x = wristPitch;
      fingerLeft.position.x = -gripDist;
      fingerRight.position.x = gripDist;
      heldPart.visible = partAttached;
    }
  };
  g.userData.components = components;
  return g;
}

// 3. 200T HYDRAULIC STAMPING PRESS (PRS-001) - Schuler / AIDA Style
function buildPressModel(m) {
  const g = new THREE.Group();
  const dimX = (m.dim && m.dim[0]) || 4.5;
  const dimY = (m.dim && m.dim[2]) || 5.8;
  const dimZ = (m.dim && m.dim[1]) || 4.0;
  const components = [];

  // Heavy bed bolster base (cast iron & T-slots)
  const bed = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.94, 0.75, dimZ * 0.9), INDUSTRIAL_MATS.castIron);
  bed.position.y = 0.38;
  g.add(bed);

  // Lower Bolster Plate & Progressive Stamping Die Tooling
  const lowerDie = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.62, 0.35, dimZ * 0.58), INDUSTRIAL_MATS.machinedSteel);
  lowerDie.position.set(0, 0.92, 0);
  g.add(lowerDie);

  // 4 Massive 250mm Ground Chrome Tie-Rod Upright Columns
  [-1, 1].forEach(xSign => {
    [-1, 1].forEach(zSign => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, dimY * 0.88, 20), INDUSTRIAL_MATS.chromeSpindle);
      col.position.set(xSign * (dimX * 0.38), (dimY * 0.88) / 2 + 0.38, zSign * (dimZ * 0.36));
      g.add(col);

      // Giant Threaded Hex Locknuts on Top of Crown
      const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 6), INDUSTRIAL_MATS.castIron);
      nut.position.set(xSign * (dimX * 0.38), dimY * 0.88 + 0.92, zSign * (dimZ * 0.36));
      g.add(nut);
    });
  });
  components.push({ name: "Structural Tie-Rod Frame", desc: "4 pre-stressed tie-rod columns rated for 2,000 kN stamping capacity." });

  // Massive Top Hydraulic Crown Housing (Industrial Green / Anthracite)
  const crown = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.94, 0.95, dimZ * 0.9), INDUSTRIAL_MATS.pressTeal);
  crown.position.y = dimY * 0.88 + 0.42;
  g.add(crown);

  // Primary Hydraulic Ram Cylinder
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.5, 24), INDUSTRIAL_MATS.industrialCyan);
  cyl.position.y = dimY * 0.88 + 1.45;
  g.add(cyl);

  // Top Hydraulic Valve Manifold & Steel Piping
  const manifold = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.7), INDUSTRIAL_MATS.panelGrey);
  manifold.position.set(0.95, dimY * 0.88 + 1.45, 0);
  g.add(manifold);
  components.push({ name: "Hydraulic Cylinder & Valve Manifold", desc: "Proportional servo-hydraulic ram drive with accumulator bottle." });

  // Guided Press Ram Slide with Upper Die (Reciprocating Stamping Assembly)
  const ramGroup = new THREE.Group();
  const ramBaseY = dimY * 0.48;
  ramGroup.position.set(0, ramBaseY, 0);

  const ram = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.72, 0.75, dimZ * 0.68), INDUSTRIAL_MATS.pressTeal);
  ram.position.set(0, 0, 0);
  ramGroup.add(ram);

  const upperDie = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.62, 0.35, dimZ * 0.58), INDUSTRIAL_MATS.machinedSteel);
  upperDie.position.set(0, -0.52, 0);
  ramGroup.add(upperDie);
  g.add(ramGroup);
  components.push({ name: "Precision Tooling Die Set", desc: "Hardened punch die set with progressive forming stages." });

  // Optical Safety Light Curtains (Yellow Extruded Aluminum Towers)
  [-1, 1].forEach(side => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.1, 0.12), INDUSTRIAL_MATS.safetyYellow);
    post.position.set(side * (dimX * 0.44), 1.65, dimZ * 0.44);
    g.add(post);

    // Red Infrared Optical Beam Emitter Strip
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.8, 0.03), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    beam.position.set(side * (dimX * 0.44), 1.65, dimZ * 0.44 + 0.07);
    g.add(beam);
  });
  components.push({ name: "Optical Safety Light Curtains", desc: "Category 4 optical safety barrier with automatic emergency stop." });

  // Operator Dual-Palm Safety Pedestal Station in front
  const opPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.05, 12), INDUSTRIAL_MATS.castIron);
  opPedestal.position.set(0, 0.525, dimZ * 0.5 + 0.6);
  const opBar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 0.25), INDUSTRIAL_MATS.safetyYellow);
  opBar.position.set(0, 1.1, dimZ * 0.5 + 0.6);
  g.add(opPedestal);
  g.add(opBar);

  [-0.26, 0.26].forEach(pX => {
    const palmBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 12), INDUSTRIAL_MATS.castIron);
    palmBtn.position.set(pX, 1.18, dimZ * 0.5 + 0.6);
    g.add(palmBtn);
  });

  // Side Hydraulic Power Unit (HPU) Oil Tank & Pump Motor
  const hpuTank = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.45, 1.1), INDUSTRIAL_MATS.panelGrey);
  hpuTank.position.set(-dimX * 0.48, 1.05, -dimZ * 0.35);
  const hpuMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.65, 16), INDUSTRIAL_MATS.industrialCyan);
  hpuMotor.position.set(-dimX * 0.48, 2.05, -dimZ * 0.35);
  g.add(hpuTank);
  g.add(hpuMotor);

  addSignalTowerLight(g, dimX * 0.42, dimY * 0.88 + 0.45, dimZ * 0.36, m.status);

  g.userData.animatedMachine = {
    type: 'PRESS',
    update: (time, nearestProd, minDist) => {
      // High-tonnage hydraulic stamping stroke triggered when workpiece enters bolster die
      let stroke = 0;
      if (minDist !== undefined) {
        if (minDist < 2.8) {
          stroke = Math.sin((1 - minDist / 2.8) * Math.PI);
        }
      } else {
        const phase = (time * 1.5) % (Math.PI * 2);
        stroke = Math.sin(phase) > 0 ? Math.pow(Math.sin(phase), 0.35) : 0;
      }
      ramGroup.position.y = ramBaseY - Math.pow(Math.max(0, stroke), 0.45) * 0.78;
    }
  };

  g.userData.components = components;
  return g;
}

// 4. VISION QUALITY INSPECTION STATION (QC-001)
function buildQualityVisionModel(m) {
  const g = new THREE.Group();
  const dimX = (m.dim && m.dim[0]) || 2.6;
  const dimY = (m.dim && m.dim[2]) || 2.8;
  const dimZ = (m.dim && m.dim[1]) || 2.6;
  const components = [];

  // Heavy extruded aluminum 80/20 profile table base with leveling feet
  const tableBase = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.92, 0.12, dimZ * 0.88), INDUSTRIAL_MATS.panelGrey);
  tableBase.position.y = 0.85;
  g.add(tableBase);

  // 4 Extruded aluminum profile corner legs with adjustable rubber feet
  [-1, 1].forEach(sX => {
    [-1, 1].forEach(sZ => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 0.12), INDUSTRIAL_MATS.silverSteel);
      leg.position.set(sX * (dimX * 0.42), 0.425, sZ * (dimZ * 0.4));
      g.add(leg);

      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12), INDUSTRIAL_MATS.castIron);
      foot.position.set(sX * (dimX * 0.42), 0.02, sZ * (dimZ * 0.4));
      g.add(foot);
    });
  });

  // Matte Black Anodized Optical Inspection Enclosure / Dark Tunnel
  const tunnel = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.72, 1.15, dimZ * 0.65), INDUSTRIAL_MATS.castIron);
  tunnel.position.set(0, 1.48, 0);
  g.add(tunnel);

  // Interior inspection aperture opening
  const tunnelCavity = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.76, 0.75, dimZ * 0.48), new THREE.MeshBasicMaterial({ color: 0x050811 }));
  tunnelCavity.position.set(0, 1.35, 0);
  g.add(tunnelCavity);

  // Internal Warm White Inspection Stage Downlight
  const stageLight = new THREE.Mesh(new THREE.PlaneGeometry(dimX * 0.45, dimZ * 0.35), INDUSTRIAL_MATS.cabinLight);
  stageLight.rotation.x = Math.PI / 2;
  stageLight.position.set(0, 1.95, 0);
  g.add(stageLight);

  // Cognex In-Sight / Keyence CV-X High-Resolution Industrial Area-Scan Vision Camera
  const camHousing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.28), INDUSTRIAL_MATS.industrialCyan);
  camHousing.position.set(0, 2.15, 0);
  g.add(camHousing);

  // Gold C-mount lens adapter ring
  const goldRing = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 16), new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.2 }));
  goldRing.position.set(0, 1.98, 0);
  g.add(goldRing);

  // Precision telecentric optical lens
  const teleLens = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.085, 0.22, 16), INDUSTRIAL_MATS.silverSteel);
  teleLens.position.set(0, 1.86, 0);
  g.add(teleLens);

  // Polarized Ultra-Bright White LED Ring Illuminator
  const ledRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 12, 24), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  ledRing.rotation.x = Math.PI / 2;
  ledRing.position.set(0, 1.74, 0);
  g.add(ledRing);
  components.push({ name: "Cognex In-Sight 9000 Area Scan Camera", desc: "Ultra-high-resolution 12MP machine vision camera with telecentric optics & polarized ring illuminator." });

  // Precision component locating nest fixture with vacuum hold-down
  const partNest = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.1, 0.55), INDUSTRIAL_MATS.machinedSteel);
  partNest.position.set(0, 0.95, 0);
  g.add(partNest);

  const inspectedPart = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.28), INDUSTRIAL_MATS.chromeSpindle);
  inspectedPart.position.set(0, 1.04, 0);
  g.add(inspectedPart);
  components.push({ name: "Precision Component Inspection Nest", desc: "Hardened steel locating nest with pneumatic part clamp and optical seated sensors." });

  // Blue/Cyan Laser Scanning Line sweeping across component
  const laserBeam = new THREE.Mesh(
    new THREE.BoxGeometry(dimX * 0.42, 0.015, 0.03),
    new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.9 })
  );
  laserBeam.position.set(0, 1.15, 0);
  g.add(laserBeam);

  // High-Speed Pneumatic Reject Pusher (Festo pneumatic cylinder)
  const rejectCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 14), INDUSTRIAL_MATS.silverSteel);
  rejectCylinder.rotation.z = Math.PI / 2;
  rejectCylinder.position.set(0.65, 1.05, 0);
  g.add(rejectCylinder);

  const rejectRod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 10), INDUSTRIAL_MATS.chromeSpindle);
  rejectRod.rotation.z = Math.PI / 2;
  rejectRod.position.set(0.35, 1.05, 0);
  g.add(rejectRod);

  const pusherPaddle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.22), INDUSTRIAL_MATS.castIron);
  pusherPaddle.position.set(0.2, 1.05, 0);
  g.add(pusherPaddle);
  components.push({ name: "Pneumatic High-Speed Reject Actuator", desc: "Festo guided pneumatic cylinder with optical position reed sensors for defective part diversion." });

  // Heavy-duty red industrial reject container (REJ-001 bin)
  const rejBin = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.75, 0.7), new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.3, roughness: 0.5 }));
  rejBin.position.set(0, 0.45, -dimZ * 0.42);
  g.add(rejBin);

  const rejStripe = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.1, 0.72), INDUSTRIAL_MATS.safetyYellow);
  rejStripe.position.set(0, 0.65, -dimZ * 0.42);
  g.add(rejStripe);
  components.push({ name: "Defective Part Segregation Bin", desc: "Interlocked locked reject bin with optical level full sensor." });

  // 15\" Industrial Panel PC running Vision Software with Reticle
  const hmiPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 10), INDUSTRIAL_MATS.silverSteel);
  hmiPillar.position.set(dimX * 0.42, 1.35, dimZ * 0.35);
  g.add(hmiPillar);

  const hmiHousing = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.42, 0.1), INDUSTRIAL_MATS.anthraciteSteel);
  hmiHousing.position.set(dimX * 0.42, 1.78, dimZ * 0.35);
  g.add(hmiHousing);

  const hmiDisplay = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.38), INDUSTRIAL_MATS.hmiScreen);
  hmiDisplay.position.set(dimX * 0.42, 1.78, dimZ * 0.35 + 0.055);
  g.add(hmiDisplay);
  components.push({ name: "Vision Processing IPC & HMI", desc: "Intel Core i7 edge controller running real-time deep learning anomaly classification." });

  // High-visibility PASS / FAIL dual status beacons
  const passLight = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.18, 12), INDUSTRIAL_MATS.hmiGreen);
  passLight.position.set(-dimX * 0.42, 1.9, dimZ * 0.35);
  g.add(passLight);

  const failLight = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.18, 12), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  failLight.position.set(-dimX * 0.42, 1.68, dimZ * 0.35);
  g.add(failLight);

  addSignalTowerLight(g, -dimX * 0.42, 2.05, -dimZ * 0.35, m.status);

  g.userData.animatedMachine = {
    type: 'VISION',
    update: (time, nearestProd, minDist) => {
      const isArrival = minDist !== undefined ? (minDist < 2.5) : true;
      if (isArrival) {
        laserBeam.position.z = Math.sin(time * 3.4) * 0.22;
        laserBeam.visible = true;
        passLight.material.color.set(0x10b981);
        failLight.material.color.set(0x7f1d1d);
      } else {
        laserBeam.position.z = 0;
        laserBeam.visible = false;
        passLight.material.color.set(0x064e3b);
        failLight.material.color.set(0x7f1d1d);
      }
    }
  };

  g.userData.components = components;
  return g;
}

// 5. PACKAGING MACHINE / CARTONER (PKG-001)
function buildPackagingModel(m) {
  const g = new THREE.Group();
  const dimX = (m.dim && m.dim[0]) || 4.6;
  const dimY = (m.dim && m.dim[2]) || 2.6;
  const dimZ = (m.dim && m.dim[1]) || 3.4;
  const components = [];

  // Heavy 304 Stainless Steel Sanitary Base Frame
  const frame = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.94, 0.35, dimZ * 0.88), INDUSTRIAL_MATS.machinedSteel);
  frame.position.y = 0.22;
  g.add(frame);

  // 6 Vibration damping leveling feet
  [-1, 0, 1].forEach(fX => {
    [-1, 1].forEach(fZ => {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.12, 12), INDUSTRIAL_MATS.castIron);
      foot.position.set(fX * (dimX * 0.42), 0.06, fZ * (dimZ * 0.38));
      g.add(foot);
    });
  });

  // Anthracite Lower Mechanical Drive Enclosure
  const lowerDrive = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.9, 0.55, dimZ * 0.82), INDUSTRIAL_MATS.anthraciteSteel);
  lowerDrive.position.y = 0.65;
  g.add(lowerDrive);

  // Full-Perimeter Clear Polycarbonate Safety Enclosure with Stainless Framing
  const safetyCover = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.88, 1.45, dimZ * 0.78), INDUSTRIAL_MATS.windowGlass);
  safetyCover.position.set(0, 1.65, 0);
  g.add(safetyCover);

  // Stainless Upper Header Frame Beam
  const topHeader = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.9, 0.18, dimZ * 0.8), INDUSTRIAL_MATS.machineWhite);
  topHeader.position.y = 2.42;
  g.add(topHeader);

  // Interior Bright LED Inspection Illumination Strip
  const intStrip = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.75, 0.04, 0.12), INDUSTRIAL_MATS.cabinLight);
  intStrip.position.set(0, 2.3, 0);
  g.add(intStrip);

  // Carton Blank Feeder Magazine (holding flat cardboard blanks inclined at 45°)
  const magFrame = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.15, 0.5), INDUSTRIAL_MATS.silverSteel);
  magFrame.position.set(-dimX * 0.36, 1.45, dimZ * 0.18);
  g.add(magFrame);

  // Stack of Cardboard Blanks
  for (let b = 0; b < 6; b++) {
    const blank = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 0.42), INDUSTRIAL_MATS.cardboardBox);
    blank.position.set(-dimX * 0.36, 1.15 + b * 0.08, dimZ * 0.18);
    g.add(blank);
  }
  components.push({ name: "Inclined Carton Blank Feed Magazine", desc: "Dual magazine with pneumatic low-stock detection and rotary vacuum cup blank extraction." });

  // Rotary Vacuum Carton Pick-and-Erect Arm
  const pickerHead = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.35, 12), INDUSTRIAL_MATS.silverSteel);
  pickerHead.rotation.z = Math.PI / 2;
  pickerHead.position.set(-dimX * 0.18, 1.35, dimZ * 0.18);
  g.add(pickerHead);

  // Pocket Flight Conveyor carrying erected cartons
  const flightBed = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.65, 0.15, 0.45), INDUSTRIAL_MATS.machinedSteel);
  flightBed.position.set(dimX * 0.1, 1.05, 0);
  g.add(flightBed);

  // Erected cardboard cartons on flight conveyor
  const cartonerBoxes = [];
  [-0.6, 0.1, 0.8, 1.4].forEach(cX => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.32), INDUSTRIAL_MATS.cardboardBox);
    box.position.set(cX, 1.25, 0);
    g.add(box);
    cartonerBoxes.push(box);
  });
  components.push({ name: "Continuous Flight Pocket Conveyor", desc: "Servo-driven flight lugs transporting erected cartons past loading & tucking stations." });

  // Nordson ProBlue Hot-Melt Adhesive Glue Applicator Unit
  const glueTank = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.65, 0.5), INDUSTRIAL_MATS.industrialCyan);
  glueTank.position.set(dimX * 0.15, 1.65, -dimZ * 0.25);
  g.add(glueTank);

  const glueManifold = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 10), INDUSTRIAL_MATS.silverSteel);
  glueManifold.position.set(dimX * 0.15, 1.28, -dimZ * 0.12);
  g.add(glueManifold);
  components.push({ name: "Nordson ProBlue Hot-Melt Adhesive Unit", desc: "Multi-channel heated tank with pneumatic extrusion guns for flap sealing." });

  // Pneumatic Flap Tucking Plows & Rollers
  const plowLeft = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.05), INDUSTRIAL_MATS.silverSteel);
  plowLeft.position.set(0.55, 1.32, 0.18);
  g.add(plowLeft);
  const plowRight = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.05), INDUSTRIAL_MATS.silverSteel);
  plowRight.position.set(0.55, 1.32, -0.18);
  g.add(plowRight);

  // Zebra Print-and-Apply Thermal Barcode Labeler Arm
  const labelerBody = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.38), INDUSTRIAL_MATS.panelGrey);
  labelerBody.position.set(dimX * 0.35, 1.55, dimZ * 0.26);
  g.add(labelerBody);

  const labelRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 16), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }));
  labelRoll.rotation.x = Math.PI / 2;
  labelRoll.position.set(dimX * 0.35, 1.82, dimZ * 0.26);
  g.add(labelRoll);

  const tampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8), INDUSTRIAL_MATS.silverSteel);
  tampArm.position.set(dimX * 0.35, 1.25, 0.14);
  g.add(tampArm);
  components.push({ name: "Zebra Print & Vacuum Tamp Labeler", desc: "Real-time serialization 300 DPI thermal transfer barcode applicator." });

  // 19\" Articulating Touchscreen HMI Panel on Swivel Arm
  const hmiArm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.65, 10), INDUSTRIAL_MATS.silverSteel);
  hmiArm.position.set(-dimX * 0.42, 1.7, dimZ * 0.45);
  g.add(hmiArm);

  const pnlBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.45, 0.08), INDUSTRIAL_MATS.anthraciteSteel);
  pnlBox.position.set(-dimX * 0.42, 2.05, dimZ * 0.45);
  g.add(pnlBox);

  const pnlScr = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.4), INDUSTRIAL_MATS.hmiScreen);
  pnlScr.position.set(-dimX * 0.42, 2.05, dimZ * 0.45 + 0.045);
  g.add(pnlScr);
  components.push({ name: "Operator PackML Interface Station", desc: "ISA-TR88 PackML compliant touchscreen terminal with recipe manager." });

  addSignalTowerLight(g, dimX * 0.42, 2.45, dimZ * 0.35, m.status);

  g.userData.animatedMachine = {
    type: 'PACKAGING',
    update: (time, nearestProd, minDist) => {
      let isArrival = false;
      let tamp = 0;
      if (minDist !== undefined) {
        if (minDist < 3.2) {
          isArrival = true;
          tamp = Math.sin((1 - minDist / 3.2) * Math.PI);
        }
      } else {
        isArrival = true;
        tamp = Math.max(0, Math.sin(time * 2.6));
      }

      if (isArrival) {
        // Vacuum rotary head picks flat carton blank and erects into flight pocket
        pickerHead.rotation.x = Math.sin(time * 2.0) * 0.65;
        pickerHead.position.y = 1.35 + Math.sin(time * 2.0) * 0.12;

        // Vacuum tamp arm stamps serialized barcode label down onto passing box
        tampArm.position.y = 1.25 - Math.pow(Math.max(0, tamp), 2.5) * 0.28;

        // Cartons continuously advance along the internal cartoner flight conveyor
        cartonerBoxes.forEach((bx, idx) => {
          bx.position.x = -0.6 + ((idx * 0.7 + time * 0.3) % 2.5);
        });
      } else {
        pickerHead.rotation.x = 0;
        pickerHead.position.y = 1.35;
        tampArm.position.y = 1.25;
      }
    }
  };

  g.userData.components = components;
  return g;
}

// 6. FINAL FUNCTIONAL TESTING STATION (TST-001)
function buildFinalTesterModel(m) {
  const g = new THREE.Group();
  const dimX = (m.dim && m.dim[0]) || 3.6;
  const dimY = (m.dim && m.dim[2]) || 2.6;
  const dimZ = (m.dim && m.dim[1]) || 3.2;
  const components = [];

  // Heavy Welded Steel Base Cabinet
  const baseCab = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.88, 0.85, dimZ * 0.84), INDUSTRIAL_MATS.anthraciteSteel);
  baseCab.position.y = 0.425;
  g.add(baseCab);

  // Machine White Front Service Access Panels
  [-1, 1].forEach(sX => {
    const door = new THREE.Mesh(new THREE.PlaneGeometry(dimX * 0.38, 0.72), INDUSTRIAL_MATS.machineWhite);
    door.position.set(sX * (dimX * 0.2), 0.425, dimZ * 0.42 + 0.01);
    g.add(door);
  });

  // Brushed Stainless Steel Upper Worktop
  const worktop = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.9, 0.08, dimZ * 0.86), INDUSTRIAL_MATS.machinedSteel);
  worktop.position.y = 0.89;
  g.add(worktop);

  // Pneumatically Actuated Test Fixture Chamber (Smoked ESD Acrylic Shield)
  const chamberGroup = new THREE.Group();
  const hoodBaseY = 1.45;
  chamberGroup.position.set(0.1, hoodBaseY, 0);

  const chamberHood = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.48, 0.85, dimZ * 0.5), INDUSTRIAL_MATS.windowGlass);
  chamberGroup.add(chamberHood);
  g.add(chamberGroup);

  // Dual Yellow Safety Pneumatic Clamping Cylinders
  [-0.12, 0.32].forEach(pX => {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.45, 12), INDUSTRIAL_MATS.safetyYellow);
    cyl.position.set(pX, 1.95, 0);
    g.add(cyl);

    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.25, 10), INDUSTRIAL_MATS.chromeSpindle);
    piston.position.set(pX, 1.7, 0);
    g.add(piston);
  });

  // Bed-of-Nails Gold-Plated Pogo Pin Test Fixture Plate
  const pogoPlate = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.1, 0.55), INDUSTRIAL_MATS.machinedSteel);
  pogoPlate.position.set(0.1, 0.98, 0);
  g.add(pogoPlate);

  // Spring-Loaded Gold Pogo Contact Pins Array
  const goldPinMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.9, roughness: 0.15 });
  for (let px = -0.22; px <= 0.22; px += 0.11) {
    for (let pz = -0.16; pz <= 0.16; pz += 0.08) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.05, 6), goldPinMat);
      pin.position.set(0.1 + px, 1.05, pz);
      g.add(pin);
    }
  }

  // Under-Test Component clamped in fixture
  const testDUT = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.35), INDUSTRIAL_MATS.castIron);
  testDUT.position.set(0.1, 1.08, 0);
  g.add(testDUT);
  components.push({ name: "Pneumatic Bed-of-Nails Clamping Fixture", desc: "4-wire Kelvin contact fixture with 48 gold pogo pins & automatic pneumatic lid closure." });

  // 19\" Standard Industrial Instrumentation Rack (Chroma Hi-Pot, Keysight DMM, Agilent DC Power)
  const instRack = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.55, 0.72), INDUSTRIAL_MATS.panelGrey);
  instRack.position.set(-dimX * 0.28, 1.65, -dimZ * 0.05);
  g.add(instRack);

  // Three instrument front panels with illuminated digital readouts
  for (let r = 0; r < 3; r++) {
    const instPanel = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.32, 0.05), INDUSTRIAL_MATS.anthraciteSteel);
    instPanel.position.set(-dimX * 0.28, 1.15 + r * 0.42, -dimZ * 0.05 + 0.36);
    g.add(instPanel);

    // Digital LED display screen on instrument
    const ledDisp = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.12), new THREE.MeshBasicMaterial({ color: r === 0 ? 0x00f0ff : r === 1 ? 0x10b981 : 0xf59e0b }));
    ledDisp.position.set(-dimX * 0.28 - 0.18, 1.15 + r * 0.42, -dimZ * 0.05 + 0.39);
    g.add(ledDisp);
  }
  components.push({ name: "Precision 19\" Test Instrument Rack", desc: "Chroma 19032 dielectric safety analyzer, Keithley SourceMeter, and programmable DC power supply." });

  // Oversized High-Visibility Luminous PASS & FAIL Indicators
  const passColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.35, 14), INDUSTRIAL_MATS.hmiGreen);
  passColumn.position.set(dimX * 0.36, 1.6, 0.35);
  g.add(passColumn);

  const failColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.35, 14), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  failColumn.position.set(dimX * 0.36, 1.2, 0.35);
  g.add(failColumn);
  components.push({ name: "PASS / FAIL Dielectric Verification Tower", desc: "High-intensity luminous optical beacons signaling electrical breakdown & functional pass." });

  // Operator Dual Anti-Tie-Down Safety Palm Buttons in Front
  [-0.25, 0.25].forEach(bX => {
    const palmBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), INDUSTRIAL_MATS.safetyYellow);
    palmBase.position.set(0.1 + bX, 0.94, dimZ * 0.42);
    const palmDome = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), INDUSTRIAL_MATS.castIron);
    palmDome.position.set(0.1 + bX, 0.98, dimZ * 0.42);
    g.add(palmBase);
    g.add(palmDome);
  });

  addSignalTowerLight(g, dimX * 0.36, 2.15, -dimZ * 0.25, m.status);

  g.userData.animatedMachine = {
    type: 'TESTER',
    update: (time, nearestProd, minDist) => {
      let isTesting = false;
      let closeAmount = 0;
      if (minDist !== undefined) {
        if (minDist < 2.8) {
          isTesting = true;
          closeAmount = Math.sin((1 - minDist / 2.8) * Math.PI);
        }
      } else {
        const cycle = Math.sin(time * 1.5);
        isTesting = cycle > 0;
        closeAmount = isTesting ? Math.pow(cycle, 0.5) : 0;
      }
      // Chamber hood descends over part during dielectric/functional test, then lifts back open
      chamberGroup.position.y = (hoodBaseY + 0.38) - closeAmount * 0.38;
      passColumn.material.color.set(isTesting && closeAmount > 0.6 ? 0x10b981 : 0x064e3b);
    }
  };

  g.userData.components = components;
  return g;
}

// 7. VIBRATORY FEEDER & SORTING EQUIPMENT (FEED-001, SORT-001)
function buildFeederModel(m) {
  const g = new THREE.Group();
  const components = [];

  // Heavy Cast-Iron Vibratory Drive Base (Electromagnetic Exciter)
  const vibratoryBase = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 0.65, 24), INDUSTRIAL_MATS.castIron);
  vibratoryBase.position.set(0.2, 0.35, 0);
  g.add(vibratoryBase);

  // Angled composite leaf spring packs around perimeter
  for (let s = 0; s < 4; s++) {
    const ang = (s / 4) * Math.PI * 2;
    const spring = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.35, 0.16), INDUSTRIAL_MATS.silverSteel);
    spring.rotation.y = ang + 0.35;
    spring.position.set(0.2 + Math.cos(ang) * 0.58, 0.35, Math.sin(ang) * 0.58);
    g.add(spring);
  }

  // Precision CNC Stepped Stainless Steel Bowl
  const bowlAssembly = new THREE.Group();
  bowlAssembly.position.set(0.2, 1.05, 0);

  const bowlOuter = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.85, 0.75, 32), INDUSTRIAL_MATS.machinedSteel);
  bowlAssembly.add(bowlOuter);

  const bowlInner = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.75, 0.78, 32), new THREE.MeshBasicMaterial({ color: 0x0a101d }));
  bowlInner.position.set(0, 0.02, 0);
  bowlAssembly.add(bowlInner);

  // Stepped Spiral Helical Flight Track inside bowl
  const spiralRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.06, 8, 32), INDUSTRIAL_MATS.silverSteel);
  spiralRing1.rotation.x = Math.PI / 2;
  spiralRing1.position.set(0, 0.1, 0);
  bowlAssembly.add(spiralRing1);

  const spiralRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.06, 8, 32), INDUSTRIAL_MATS.silverSteel);
  spiralRing2.rotation.x = Math.PI / 2;
  spiralRing2.position.set(0, 0.33, 0);
  bowlAssembly.add(spiralRing2);
  g.add(bowlAssembly);
  components.push({ name: "Stainless Stepped Vibratory Spiral Bowl", desc: "Precision electro-polished bowl with interior orientation tooling and wiper blades." });

  // Tangential Linear Vibratory Outfeed Track with Festo Optical Fiber Sensor
  const linBase = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.12, 0.22), INDUSTRIAL_MATS.silverSteel);
  linBase.position.set(1.25, 1.35, 0.45);
  g.add(linBase);

  // Twin Stainless Part Guide Rails
  [-0.06, 0.06].forEach(rZ => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.06, 0.02), INDUSTRIAL_MATS.chromeSpindle);
    rail.position.set(1.25, 1.42, 0.45 + rZ);
    g.add(rail);
  });

  // Fiber Optic Part Level / Presence Sensor
  const sensorHead = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  sensorHead.position.set(1.5, 1.48, 0.45);
  g.add(sensorHead);
  components.push({ name: "Linear Infeed Sorting Track", desc: "Tangential linear vibratory feeder with optical part queue sensors." });

  // Bulk Metering Storage Supply Hopper
  const hopStand = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.1, 0.85), INDUSTRIAL_MATS.panelGrey);
  hopStand.position.set(-0.95, 0.55, 0);
  g.add(hopStand);

  const hopperChamber = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.35, 0.9, 16), INDUSTRIAL_MATS.machinedSteel);
  hopperChamber.position.set(-0.95, 1.45, 0);
  g.add(hopperChamber);

  const hopperChute = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.25), INDUSTRIAL_MATS.silverSteel);
  hopperChute.rotation.z = -0.35;
  hopperChute.position.set(-0.45, 1.35, 0);
  g.add(hopperChute);
  components.push({ name: "Bulk Metering Elevator Supply Hopper", desc: "Gravity replenishment storage hopper with adjustable electromagnetic gate." });

  // Electronic Vibratory Frequency Controller Cabinet
  const ctrlBox = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, 0.18), INDUSTRIAL_MATS.anthraciteSteel);
  ctrlBox.position.set(-0.95, 0.85, 0.48);
  g.add(ctrlBox);

  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 12), INDUSTRIAL_MATS.silverSteel);
  dial.rotation.x = Math.PI / 2;
  dial.position.set(-0.95, 0.92, 0.58);
  g.add(dial);

  addSignalTowerLight(g, -0.95, 1.95, 0, m.status);

  g.userData.animatedMachine = {
    type: 'FEEDER',
    update: (time, nearestProd, minDist) => {
      let isVib = false;
      if (minDist !== undefined) {
        isVib = (minDist < 2.8);
      } else {
        isVib = Math.sin(time * 2.0) > 0;
      }
      if (isVib) {
        bowlAssembly.position.y = 1.05 + Math.sin(time * 35) * 0.008;
        bowlAssembly.rotation.y = Math.cos(time * 35) * 0.015;
      } else {
        bowlAssembly.position.y = 1.05;
        bowlAssembly.rotation.y = 0;
      }
    }
  };

  g.userData.components = components;
  return g;
}

// 8. TEARDROP INDUSTRIAL STORAGE RACKS (RAW-001, WH-001, RACK-A01..A03, RACK-J01..J03)
function buildRackWarehouseModel(m) {
  const g = new THREE.Group();
  const dimX = (m.dim && m.dim[0]) || 4.5;
  const dimY = (m.dim && m.dim[2]) || 4.2;
  const dimZ = (m.dim && m.dim[1]) || 3.6;
  const components = [];

  // Certified RAL 5010 Gentian Blue Upright Columns with Teardrop Slots
  const rackUprightMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.65, roughness: 0.35 });
  // Certified RAL 2004 Pure Orange Step Load Beams
  const rackBeamMat = new THREE.MeshStandardMaterial({ color: 0xea580c, metalness: 0.6, roughness: 0.35 });

  // 4 Main Vertical Upright Columns
  [-1, 1].forEach(xSign => {
    [-1, 1].forEach(zSign => {
      const upright = new THREE.Mesh(new THREE.BoxGeometry(0.14, dimY, 0.14), rackUprightMat);
      upright.position.set(xSign * (dimX * 0.46), dimY / 2, zSign * (dimZ * 0.46));
      g.add(upright);

      // Heavy Yellow Crash Protector Bollard at Base
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.45, 12), INDUSTRIAL_MATS.safetyYellow);
      bollard.position.set(xSign * (dimX * 0.46), 0.225, zSign * (dimZ * 0.46));
      g.add(bollard);
    });

    // Diagonal and Horizontal Lattice Lacings on Frame Sides
    for (let l = 0; l < 4; l++) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, dimZ * 0.88), INDUSTRIAL_MATS.silverSteel);
      brace.position.set(xSign * (dimX * 0.46), 0.6 + l * (dimY / 4.2), 0);
      g.add(brace);
    }
  });
  components.push({ name: "Structural Teardrop Upright Frames", desc: "Roll-formed high-tensile steel uprights with laser teardrop perforations and base crash guards." });

  // 3 Heavy Storage Tiers of Box Beams, Wire Mesh Decking, and EPAL Pallets
  for (let t = 1; t <= 3; t++) {
    const beamY = t * (dimY / 3.4);

    // Front & Back Heavy Step Box Beams
    const bFront = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.94, 0.14, 0.08), rackBeamMat);
    bFront.position.set(0, beamY, dimZ * 0.46);
    const bBack = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.94, 0.14, 0.08), rackBeamMat);
    bBack.position.set(0, beamY, -dimZ * 0.46);
    g.add(bFront);
    g.add(bBack);

    // Galvanized Waterfall Wire Mesh Decking
    const wireDeck = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.92, 0.02, dimZ * 0.9), INDUSTRIAL_MATS.wireMesh);
    wireDeck.position.set(0, beamY + 0.07, 0);
    g.add(wireDeck);

    // Euro-Pallets (EPAL Standard 1200x800mm) with Realistic Wood & Cargo Boxes
    for (let p = -1; p <= 1; p += 2) {
      const pX = p * (dimX * 0.24);

      // EPAL Pallet Assembly (3 bottom runners, 9 blocks, 5 top deck boards)
      const pallet = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.38, 0.11, dimZ * 0.78), INDUSTRIAL_MATS.palletsWood);
      pallet.position.set(pX, beamY + 0.13, 0);
      g.add(pallet);

      // Staged Corrugated Cardboard Boxes with Shrinkwrap Appearance
      const cargo = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.35, 0.72, dimZ * 0.72), INDUSTRIAL_MATS.cardboardBox);
      cargo.position.set(pX, beamY + 0.54, 0);
      g.add(cargo);

      // Shipping RFID / Barcode Placard on Pallet Front Face
      const placard = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      placard.position.set(pX, beamY + 0.54, dimZ * 0.36 + 0.01);
      g.add(placard);
    }
  }
  // Automated AS/RS Stacker Crane Mast & Lift Carriage for Finished Goods Warehouse
  const isWarehouse = (m.tag && m.tag.includes("WH")) || (m.type && m.type.includes("Warehouse"));
  if (isWarehouse) {
    const craneMast = new THREE.Mesh(new THREE.BoxGeometry(0.14, dimY * 0.95, 0.14), INDUSTRIAL_MATS.safetyYellow);
    craneMast.position.set(0, dimY / 2, dimZ * 0.52);
    g.add(craneMast);

    const liftCarriage = new THREE.Group();
    liftCarriage.position.set(0, 0.8, dimZ * 0.52);

    const carriagePlate = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.32, 0.1, 0.5), INDUSTRIAL_MATS.castIron);
    liftCarriage.add(carriagePlate);

    const carriageBox = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.42, 0.42), INDUSTRIAL_MATS.cardboardBox);
    carriageBox.position.y = 0.26;
    liftCarriage.add(carriageBox);
    g.add(liftCarriage);
    components.push({ name: "Jungheinrich AS/RS Stacker Crane Shuttle", desc: "Automated storage and retrieval system lift carriage hoisting finished goods boxes into high-bay racks." });

    g.userData.animatedMachine = {
      type: 'WAREHOUSE_ASRS',
      update: (time, nearestProd, minDist) => {
        let lift = 0;
        if (minDist !== undefined) {
          if (minDist < 3.2) {
            lift = Math.sin((1 - minDist / 3.2) * Math.PI);
            craneMast.position.x = (1 - minDist / 3.2) * (dimX * 0.28);
          } else {
            lift = 0;
            craneMast.position.x = 0;
          }
        } else {
          lift = 0.5 + 0.5 * Math.sin(time * 0.65);
          craneMast.position.x = Math.sin(time * 0.32) * (dimX * 0.28);
        }
        liftCarriage.position.y = 0.6 + lift * (dimY * 0.62);
        liftCarriage.position.x = craneMast.position.x;
      }
    };
  }

  components.push({ name: "Heavy-Duty Pallet Staging Racks", desc: "Multi-tier selective storage with waterfall wire mesh decking & RFID pallet tracking." });

  g.userData.components = components;
  return g;
}

// 9. AGV FORKLIFT (FLT-001)
function buildForkliftModel(m) {
  const g = new THREE.Group();
  const components = [];

  // Heavy Counterweighted AGV Chassis Body
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.85, 1.25), INDUSTRIAL_MATS.safetyYellow);
  chassis.position.set(0, 0.55, 0);
  g.add(chassis);

  // Cast-Iron Rear Counterweight
  const cw = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.82, 1.22), INDUSTRIAL_MATS.castIron);
  cw.position.set(-0.75, 0.6, 0);
  g.add(cw);

  // 4 Polyurethane Industrial Wheels
  [-0.6, 0.65].forEach(wX => {
    [-0.6, 0.6].forEach(wZ => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 16), INDUSTRIAL_MATS.castIron);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wX, 0.18, wZ);
      g.add(wheel);
    });
  });

  // Duplex High-Lift Mast Columns (Extruded Steel C-Channels)
  const mastColL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 0.14), INDUSTRIAL_MATS.anthraciteSteel);
  mastColL.position.set(0.95, 1.25, 0.35);
  const mastColR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 0.14), INDUSTRIAL_MATS.anthraciteSteel);
  mastColR.position.set(0.95, 1.25, -0.35);
  g.add(mastColL);
  g.add(mastColR);

  // Mast Central Hydraulic Cylinder & Cross-Braces
  const mastHyd = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 12), INDUSTRIAL_MATS.chromeSpindle);
  mastHyd.position.set(0.95, 1.15, 0);
  g.add(mastHyd);

  // Fork Carriage Group & Forged Steel Forks
  const carriageGroup = new THREE.Group();
  carriageGroup.position.set(0, 0, 0);

  const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.85), INDUSTRIAL_MATS.castIron);
  carriage.position.set(1.05, 0.35, 0);
  carriageGroup.add(carriage);

  [-0.24, 0.24].forEach(fZ => {
    // Vertical fork shank
    const fShank = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.12), INDUSTRIAL_MATS.silverSteel);
    fShank.position.set(1.08, 0.35, fZ);
    // Horizontal fork blade
    const fBlade = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.12), INDUSTRIAL_MATS.silverSteel);
    fBlade.position.set(1.65, 0.12, fZ);
    carriageGroup.add(fShank);
    carriageGroup.add(fBlade);
  });
  g.add(carriageGroup);
  components.push({ name: "Duplex Hydraulic Mast & Forged Forks", desc: "Heavy-lift mast with proportional hydraulic valve control and pallet presence sensors." });

  // Overhead Steel Safety Guard (FOPS) Cage
  [-0.45, 0.45].forEach(cX => {
    [-0.5, 0.5].forEach(cZ => {
      const cagePost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 8), INDUSTRIAL_MATS.castIron);
      cagePost.position.set(cX, 1.55, cZ);
      g.add(cagePost);
    });
  });
  const cageTop = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 1.15), INDUSTRIAL_MATS.castIron);
  cageTop.position.set(0, 2.15, 0);
  g.add(cageTop);

  // Flashing Amber Warning Safety Beacon on Roof
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 12), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  beacon.position.set(0, 2.25, 0);
  g.add(beacon);

  // SICK Safety LiDAR Navigation Scanner on Front Bumper
  const lidar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 16), INDUSTRIAL_MATS.industrialCyan);
  lidar.position.set(0.92, 0.25, 0);
  g.add(lidar);
  components.push({ name: "SICK S300 Laser Navigation LiDAR", desc: "Dual 270° safety laser scanners with collision prevention field switching." });

  const basePosX = m.x || 2.5;
  g.userData.animatedMachine = {
    type: 'FORKLIFT',
    update: (time) => {
      lidar.rotation.y += 0.22;
      beacon.material.color.set(Math.sin(time * 8) > 0 ? 0xf59e0b : 0x78350f);
      // Autonomous AGV aisle patrol back and forth along Zone A
      const travel = Math.sin(time * 0.45);
      g.position.x = basePosX + travel * 2.2;
      carriageGroup.position.y = (0.5 + 0.5 * Math.sin(time * 1.1)) * 0.5;
    }
  };

  g.userData.components = components;
  return g;
}

// 10. CONTROL ROOM EQUIPMENT (PLC-001, SCADA-001, DB-001, MON-001, HMI-001)
function buildControlRoomEquipmentModel(m) {
  const g = new THREE.Group();
  const components = [];
  const dimX = (m.dim && m.dim[0]) || 1.8;
  const dimY = (m.dim && m.dim[2]) || 2.0;
  const dimZ = (m.dim && m.dim[1]) || 1.0;

  if (m.type.includes("PLC") || m.type.includes("SCADA") || m.type.includes("Server")) {
    // Authentic Rittal VX25 Industrial Control & Server Cabinet
    const rittalCab = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.92, dimY * 0.92, dimZ * 0.92), INDUSTRIAL_MATS.panelGrey);
    rittalCab.position.y = (dimY * 0.92) / 2 + 0.06;
    g.add(rittalCab);

    // Smoked Safety Glazed Viewing Door
    const glassDoor = new THREE.Mesh(new THREE.PlaneGeometry(dimX * 0.78, dimY * 0.8), INDUSTRIAL_MATS.windowGlass);
    glassDoor.position.set(0, (dimY * 0.92) / 2 + 0.06, (dimZ * 0.92) / 2 + 0.02);
    g.add(glassDoor);

    // DIN-Rail Mounted Siemens S7-1500 Controller Core
    const plcCore = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.55, 0.42, 0.15), INDUSTRIAL_MATS.anthraciteSteel);
    plcCore.position.set(0, 1.25, 0);
    g.add(plcCore);

    // Illuminated Siemens Blue Stripe & Status LEDs
    const sStripe = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.53, 0.04, 0.02), INDUSTRIAL_MATS.industrialCyan);
    sStripe.position.set(0, 1.4, 0.08);
    g.add(sStripe);

    // Pulsing Green / Cyan Running Status LEDs
    for (let l = 0; l < 8; l++) {
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), INDUSTRIAL_MATS.hmiGreen);
      led.position.set(-dimX * 0.22 + l * 0.065, 1.25, 0.09);
      g.add(led);
    }

    // Rooftop Rittal TopTherm Cooling Unit
    const acUnit = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.65, 0.22, dimZ * 0.65), INDUSTRIAL_MATS.castIron);
    acUnit.position.set(0, dimY * 0.92 + 0.17, 0);
    g.add(acUnit);
    components.push({ name: "Siemens S7-1500 PLC & Profinet Server Core", desc: "Redundant CPU 1518 controllers with active Profinet I/O ring network & climate control." });

  } else if (m.type.includes("Display") || m.type.includes("Monitoring")) {
    // Multi-Panel Industrial Video Wall
    const frame = new THREE.Mesh(new THREE.BoxGeometry(dimX, dimY, 0.14), INDUSTRIAL_MATS.castIron);
    frame.position.y = dimY / 2;
    g.add(frame);

    const screen = new THREE.Mesh(new THREE.PlaneGeometry(dimX * 0.96, dimY * 0.94), INDUSTRIAL_MATS.hmiScreen);
    screen.position.set(0, dimY / 2, 0.08);
    g.add(screen);
    components.push({ name: "Central SCADA Synoptic Video Wall", desc: "4K ultra-narrow bezel industrial display wall presenting real-time factory telemetry." });

  } else {
    // Modern Command Center Operator Workstation Console
    const consoleTop = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.95, 0.08, dimZ * 0.88), INDUSTRIAL_MATS.panelGrey);
    consoleTop.position.y = 0.82;
    g.add(consoleTop);

    // Motorized Height-Adjust Legs
    [-1, 1].forEach(s => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 0.5), INDUSTRIAL_MATS.anthraciteSteel);
      leg.position.set(s * (dimX * 0.4), 0.41, 0);
      g.add(leg);
    });

    // Dual Curved Ultrawide Monitors
    [-0.4, 0.4].forEach((mX, idx) => {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.25, 8), INDUSTRIAL_MATS.silverSteel);
      stand.position.set(mX, 0.95, -dimZ * 0.15);
      g.add(stand);

      const mon = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.4, 0.04), INDUSTRIAL_MATS.castIron);
      mon.position.set(mX, 1.2, -dimZ * 0.15);
      mon.rotation.y = idx === 0 ? 0.15 : -0.15;
      g.add(mon);

      const monScr = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.37), INDUSTRIAL_MATS.hmiScreen);
      monScr.position.set(mX, 1.2, -dimZ * 0.15 + 0.025);
      monScr.rotation.y = idx === 0 ? 0.15 : -0.15;
      g.add(monScr);
    });
    components.push({ name: "Ergonomic Supervisory Console", desc: "Dual curved screen dispatch workstation with PLC diagnostics and alarm logging." });
  }

  g.userData.components = components;
  return g;
}

// Signal Tower Light Builder (Authentic 3-tier Patlite stack light)
function addSignalTowerLight(group, x, y, z, status) {
  // Mounting pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.75, 10), INDUSTRIAL_MATS.silverSteel);
  pole.position.set(x, y + 0.38, z);
  group.add(pole);

  // Black mount base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 12), INDUSTRIAL_MATS.castIron);
  base.position.set(x, y + 0.8, z);
  group.add(base);

  const isRunning = (status === 'RUNNING');
  const isWarning = (status === 'WARNING');
  const isFault = (status === 'FAULT');

  // Green Tier (bottom)
  const greenMat = new THREE.MeshStandardMaterial({
    color: isRunning ? 0x10b981 : 0x064e3b,
    emissive: isRunning ? 0x10b981 : 0x000000,
    emissiveIntensity: isRunning ? 0.95 : 0
  });
  const greenTier = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 12), greenMat);
  greenTier.position.set(x, y + 0.89, z);
  group.add(greenTier);

  // Amber Tier (middle)
  const amberMat = new THREE.MeshStandardMaterial({
    color: isWarning ? 0xf59e0b : 0x78350f,
    emissive: isWarning ? 0xf59e0b : 0x000000,
    emissiveIntensity: isWarning ? 0.95 : 0
  });
  const amberTier = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 12), amberMat);
  amberTier.position.set(x, y + 1.01, z);
  group.add(amberTier);

  // Red Tier (top)
  const redMat = new THREE.MeshStandardMaterial({
    color: isFault ? 0xef4444 : 0x7f1d1d,
    emissive: isFault ? 0xef4444 : 0x000000,
    emissiveIntensity: isFault ? 0.95 : 0
  });
  const redTier = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 12), redMat);
  redTier.position.set(x, y + 1.13, z);
  group.add(redTier);
  if (!Array.isArray(group.userData.signalTowers)) group.userData.signalTowers = [];
  group.userData.signalTowers.push({ greenMat, amberMat, redMat, sourceStatus: status });

  // Black top cap
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.035, 12), INDUSTRIAL_MATS.castIron);
  cap.position.set(x, y + 1.2, z);
  group.add(cap);
}

// 11. INDUSTRIAL MOTOR & DRIVE SYSTEM (MTR-001, MTR-002, MTR-003, PMP-001)
function buildMotorDriveModel(m) {
  const g = new THREE.Group();
  const components = [];
  const dimX = (m.dim && m.dim[0]) || 1.4;
  const dimY = (m.dim && m.dim[2]) || 1.2;
  const dimZ = (m.dim && m.dim[1]) || 1.2;

  // Heavy Cast-Iron Foot Mounting Base
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.95, 0.12, dimZ * 0.9), INDUSTRIAL_MATS.castIron);
  basePlate.position.y = 0.06;
  g.add(basePlate);

  // 4 Hex Anchor Mounting Bolts
  [-0.38, 0.38].forEach(bX => {
    [-0.36, 0.36].forEach(bZ => {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 6), INDUSTRIAL_MATS.silverSteel);
      bolt.position.set(bX * dimX, 0.12, bZ * dimZ);
      g.add(bolt);
    });
  });

  // Cylindrical Finned Stator Frame
  const statorBody = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, dimX * 0.58, 20), INDUSTRIAL_MATS.anthraciteSteel);
  statorBody.rotation.z = Math.PI / 2;
  statorBody.position.set(-0.05, 0.46, 0);
  g.add(statorBody);

  // Cooling Ribs / Fins along stator circumference
  for (let f = 0; f < 8; f++) {
    const finAngle = (f / 8) * Math.PI * 2;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.56, 0.03, 0.06), INDUSTRIAL_MATS.castIron);
    fin.position.set(-0.05, 0.46 + Math.sin(finAngle) * 0.38, Math.cos(finAngle) * 0.38);
    fin.rotation.x = finAngle;
    g.add(fin);
  }
  components.push({ name: "Finned Stator Frame & Class H Windings", desc: "IEC-60034 three-phase squirrel-cage induction stator with thermal PT100 RTDs." });

  // Terminal Connection Box (IP66 Die-Cast Box with Cable Gland)
  const termBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.3), INDUSTRIAL_MATS.industrialCyan);
  termBox.position.set(-0.05, 0.88, 0);
  g.add(termBox);

  const gland = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 8), INDUSTRIAL_MATS.brassBronze);
  gland.rotation.z = Math.PI / 2;
  gland.position.set(0.12, 0.88, 0);
  g.add(gland);

  // Rear Cooling Fan Shroud (Non-Drive End Cowl)
  const fanCowl = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.2, 20), INDUSTRIAL_MATS.panelGrey);
  fanCowl.rotation.z = Math.PI / 2;
  fanCowl.position.set(-dimX * 0.38, 0.46, 0);
  g.add(fanCowl);

  // Spinning Cooling Fan Blades inside cowl
  const fanRotor = new THREE.Group();
  fanRotor.position.set(-dimX * 0.39, 0.46, 0);
  for (let b = 0; b < 6; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.32, 0.05), INDUSTRIAL_MATS.safetyYellow);
    blade.rotation.x = (b / 6) * Math.PI;
    fanRotor.add(blade);
  }
  g.add(fanRotor);
  components.push({ name: "Bi-Directional External Cooling Fan", desc: "Forced-cooling polypropylene fan ensuring thermal dissipation at low VFD frequencies." });

  // Drive-End Bearing Flange & High-Speed Output Shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.36, 16), INDUSTRIAL_MATS.chromeSpindle);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.set(dimX * 0.34, 0.46, 0);
  g.add(shaft);

  // Flexible Jaw Coupling with Elastomer Spider connecting to driven equipment
  const coupling = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 16), INDUSTRIAL_MATS.safetyYellow);
  coupling.rotation.z = Math.PI / 2;
  coupling.position.set(dimX * 0.42, 0.46, 0);
  g.add(coupling);
  components.push({ name: "ROTEX Flexible Jaw Shaft Coupling", desc: "Torsionally flexible elastomer spider coupling damping torsional shocks." });

  // Triaxial Accelerometer Vibration Sensor on Bearing Housing
  const isVibProblem = (m.tag === 'MTR-003' || (m.vibration && m.vibration > 4.5));
  const vibSensor = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 12), isVibProblem ? new THREE.MeshBasicMaterial({ color: 0xef4444 }) : INDUSTRIAL_MATS.industrialCyan);
  vibSensor.position.set(dimX * 0.22, 0.78, 0);
  g.add(vibSensor);
  components.push({ name: "Hansford Triaxial Accelerometer", desc: isVibProblem ? "CRITICAL ALARM: 6.8 mm/s RMS vibration detected on DE bearing (ISO 10816 Class II exceedance)!" : "Continuous 4-20mA velocity and high-frequency demodulation sensor." });

  addSignalTowerLight(g, -dimX * 0.35, 1.15, dimZ * 0.35, m.status);

  const isRunning = (m.status === 'RUNNING' || m.status === 'WARNING');
  const basePosY = m.y || 0;

  g.userData.animatedMachine = {
    type: 'MOTOR',
    tag: m.tag,
    update: (time, nearestProd, minDist, nearestReject, minRejectDist, plcRunning) => {
      const machineIsRunning = plcRunning === undefined ? isRunning : plcRunning;
      if (machineIsRunning) {
        coupling.rotation.x += 0.32;
        fanRotor.rotation.x += 0.32;
      }
      if (isVibProblem) {
        g.position.y = basePosY + Math.sin(time * 60) * 0.012;
        vibSensor.material.color.set(Math.sin(time * 10) > 0 ? 0xef4444 : 0x7f1d1d);
      }
    }
  };

  g.userData.components = components;
  return g;
}

// 12. MATERIAL INFEED LOADING STATION (MAT-001)
function buildMaterialLoadingModel(m) {
  const g = new THREE.Group();
  const components = [];
  const dimX = (m.dim && m.dim[0]) || 2.2;
  const dimY = (m.dim && m.dim[2]) || 1.8;
  const dimZ = (m.dim && m.dim[1]) || 1.5;

  const bed = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.9, 0.2, dimZ * 0.85), INDUSTRIAL_MATS.castIron);
  bed.position.y = 0.85;
  g.add(bed);

  [-dimX * 0.38, dimX * 0.38].forEach(lx => {
    [-dimZ * 0.36, dimZ * 0.36].forEach(lz => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.85, 8), INDUSTRIAL_MATS.anthraciteSteel);
      leg.position.set(lx, 0.425, lz);
      g.add(leg);
    });
  });

  for (let r = -2; r <= 2; r++) {
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, dimZ * 0.75, 12), INDUSTRIAL_MATS.chromeSpindle);
    roller.rotation.x = Math.PI / 2;
    roller.position.set(r * 0.28, 0.98, 0);
    g.add(roller);
  }

  const pusherGroup = new THREE.Group();
  pusherGroup.position.set(-dimX * 0.35, 1.05, 0);

  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 12), INDUSTRIAL_MATS.industrialCyan);
  cyl.rotation.z = Math.PI / 2;
  cyl.position.set(-0.25, 0, 0);
  pusherGroup.add(cyl);

  const ramRod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 10), INDUSTRIAL_MATS.chromeSpindle);
  ramRod.rotation.z = Math.PI / 2;
  ramRod.position.set(0.15, 0, 0);
  pusherGroup.add(ramRod);

  const pusherBlade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, dimZ * 0.65), INDUSTRIAL_MATS.safetyYellow);
  pusherBlade.position.set(0.38, 0, 0);
  pusherGroup.add(pusherBlade);
  g.add(pusherGroup);
  components.push({ name: "Hydraulic Infeed Pusher Ram", desc: "Servo-hydraulic pusher advancing raw billets from loading magazine to conveyor." });

  const sensor = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.06), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
  sensor.position.set(dimX * 0.38, 1.15, dimZ * 0.4);
  g.add(sensor);
  components.push({ name: "Infeed Part Detection Sensor", desc: "Through-beam sensor verifying part staging readiness." });

  addSignalTowerLight(g, dimX * 0.38, 1.5, -dimZ * 0.35, m.status);

  g.userData.animatedMachine = {
    type: 'LOADING',
    update: (time, nearestProd, minDist) => {
      let stroke = 0;
      if (minDist !== undefined) {
        if (minDist < 2.4) {
          stroke = Math.sin((1 - minDist / 2.4) * Math.PI);
        }
      } else {
        stroke = 0.5 + 0.5 * Math.sin(time * 1.5);
      }
      pusherBlade.position.x = 0.38 + stroke * 0.28;
      ramRod.position.x = 0.15 + stroke * 0.14;
      sensor.material.color.set(stroke > 0.2 ? 0x10b981 : 0x064e3b);
    }
  };

  g.userData.components = components;
  return g;
}

// 13. OPTICAL SENSOR POST (SEN-001)
function buildOpticalSensorModel(m) {
  const g = new THREE.Group();
  const components = [];

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.65, 8), INDUSTRIAL_MATS.silverSteel);
  post.position.y = 0.325;
  g.add(post);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 12), INDUSTRIAL_MATS.anthraciteSteel);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(0, 0.65, 0);
  g.add(barrel);

  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  lens.position.set(0.08, 0.65, 0);
  g.add(lens);

  const beamGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.9, 8);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.65 });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.rotation.z = Math.PI / 2;
  beam.position.set(0.53, 0.65, 0);
  g.add(beam);
  components.push({ name: "Sick W280 Photoelectric Sensor", desc: "Class 1 red laser beam detecting passing workpieces." });

  g.userData.animatedMachine = {
    type: 'SENSOR',
    update: (time, nearestProd, minDist) => {
      const isDetecting = minDist !== undefined ? (minDist < 1.4) : (Math.sin(time * 6) > 0);
      beam.material.opacity = isDetecting ? 0.95 : 0.15;
      beam.material.color.set(isDetecting ? 0x22c55e : 0xef4444);
      lens.material.color.set(isDetecting ? 0x22c55e : 0x7f1d1d);
    }
  };

  g.userData.components = components;
  return g;
}

// 14. PNEUMATIC DIVERTER & SORTING GATE (SORT-001, REJ-001)
function buildPneumaticDiverterModel(m) {
  const g = new THREE.Group();
  const components = [];
  const dimX = (m.dim && m.dim[0]) || 1.6;
  const dimY = (m.dim && m.dim[2]) || 1.4;
  const dimZ = (m.dim && m.dim[1]) || 1.4;

  const isReject = (m.tag && m.tag.includes("REJ")) || (m.name && m.name.includes("Reject"));

  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.1, 0.3), INDUSTRIAL_MATS.anthraciteSteel);
  stand.position.set(0, 0.55, 0);
  g.add(stand);

  const cylBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.42), isReject ? new THREE.MeshStandardMaterial({ color: 0xdc2626 }) : INDUSTRIAL_MATS.industrialCyan);
  cylBody.position.set(0, 1.15, -0.2);
  g.add(cylBody);

  const strokeGroup = new THREE.Group();
  strokeGroup.position.set(0, 1.15, 0);

  [-0.06, 0.06].forEach(rx => {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.4, 8), INDUSTRIAL_MATS.chromeSpindle);
    rod.rotation.x = Math.PI / 2;
    rod.position.set(rx, 0, 0.15);
    strokeGroup.add(rod);
  });

  const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.04), INDUSTRIAL_MATS.safetyYellow);
  paddle.position.set(0, 0, 0.35);
  strokeGroup.add(paddle);
  g.add(strokeGroup);
  components.push({ name: isReject ? "High-Speed Reject Diverter Ram" : "Festo Sorting Diverter Paddle", desc: isReject ? "150ms solenoid valve ejecting failed parts onto quarantine spur." : "Pneumatic sorting actuator routing verified parts." });

  const led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), new THREE.MeshBasicMaterial({ color: isReject ? 0xef4444 : 0x10b981 }));
  led.position.set(0, 1.28, -0.2);
  g.add(led);

  addSignalTowerLight(g, 0.18, 1.35, -0.18, m.status);

  g.userData.animatedMachine = {
    type: 'DIVERTER',
    update: (time, nearestProd, minDist, nearestReject, minRejectDist) => {
      const dist = isReject ? (minRejectDist !== undefined ? minRejectDist : minDist) : minDist;
      let stroke = 0;
      if (dist !== undefined) {
        if (dist < 2.2) {
          stroke = Math.sin((1 - dist / 2.2) * Math.PI);
        }
      } else {
        stroke = Math.max(0, Math.sin(time * 1.8));
      }
      strokeGroup.position.z = Math.pow(stroke, 2) * 0.42;
      led.material.color.set(stroke > 0.3 ? (isReject ? 0xef4444 : 0x10b981) : 0x1e293b);
    }
  };

  g.userData.components = components;
  return g;
}

// 15. MULTI-STAGE BUFFER & ACCUMULATOR (BUF-001)
function buildBufferStationModel(m) {
  const g = new THREE.Group();
  const components = [];
  const dimX = (m.dim && m.dim[0]) || 6.5;
  const dimY = (m.dim && m.dim[2]) || 2.2;
  const dimZ = (m.dim && m.dim[1]) || 2.4;

  const frame = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.92, 0.15, dimZ * 0.85), INDUSTRIAL_MATS.anthraciteSteel);
  frame.position.y = 1.0;
  g.add(frame);

  [-dimX * 0.4, 0, dimX * 0.4].forEach(px => {
    [-dimZ * 0.38, dimZ * 0.38].forEach(pz => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.8, 0.08), INDUSTRIAL_MATS.anthraciteSteel);
      post.position.set(px, 0.9, pz);
      g.add(post);
    });
  });

  [-0.45, 0.45].forEach(lz => {
    const lane = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.9, 0.08, 0.45), INDUSTRIAL_MATS.machinedSteel);
    lane.position.set(0, 1.08, lz);
    g.add(lane);
  });

  const shuttle = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, dimZ * 0.75), INDUSTRIAL_MATS.safetyYellow);
  shuttle.position.set(0, 1.18, 0);
  g.add(shuttle);
  components.push({ name: "Kardex LR35 Dynamic Accumulator", desc: "First-In-First-Out continuous intermediate staging accumulator decoupling cycles." });

  [-1.8, -0.6, 0.8, 2.0].forEach(bx => {
    const part = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.25, 14), INDUSTRIAL_MATS.chromeSpindle);
    part.position.set(bx, 1.25, 0.45);
    g.add(part);
  });

  addSignalTowerLight(g, dimX * 0.42, 1.9, dimZ * 0.4, m.status);

  g.userData.animatedMachine = {
    type: 'BUFFER',
    update: (time, nearestProd, minDist) => {
      let travel = 0;
      if (minDist !== undefined) {
        if (minDist < 3.2) {
          travel = Math.sin((1 - minDist / 3.2) * Math.PI * 2) * (dimX * 0.32);
        }
      } else {
        travel = Math.sin(time * 0.8) * (dimX * 0.32);
      }
      shuttle.position.x = travel;
    }
  };

  g.userData.components = components;
  return g;
}

// 16. PRECISION ASSEMBLY CLAMP FIXTURE (ASM-001)
function buildAssemblyFixtureModel(m) {
  const g = new THREE.Group();
  const components = [];
  const dimX = (m.dim && m.dim[0]) || 1.6;
  const dimY = (m.dim && m.dim[2]) || 1.2;
  const dimZ = (m.dim && m.dim[1]) || 1.4;

  const base = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.85, 0.22, dimZ * 0.85), INDUSTRIAL_MATS.castIron);
  base.position.y = 0.85;
  g.add(base);

  [-dimX * 0.35, dimX * 0.35].forEach(lx => {
    [-dimZ * 0.35, dimZ * 0.35].forEach(lz => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.85, 8), INDUSTRIAL_MATS.anthraciteSteel);
      leg.position.set(lx, 0.425, lz);
      g.add(leg);
    });
  });

  const chuck = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.38, 0.14, 20), INDUSTRIAL_MATS.machinedSteel);
  chuck.position.set(0, 1.02, 0);
  g.add(chuck);

  const clampLeft = new THREE.Group();
  clampLeft.position.set(-0.32, 1.1, 0);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.08), INDUSTRIAL_MATS.safetyYellow);
  armL.position.x = 0.12;
  clampLeft.add(armL);
  g.add(clampLeft);

  const clampRight = new THREE.Group();
  clampRight.position.set(0.32, 1.1, 0);
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.08), INDUSTRIAL_MATS.safetyYellow);
  armR.position.x = -0.12;
  clampRight.add(armR);
  g.add(clampRight);
  components.push({ name: "Schunk VERO-S Zero-Point Clamp", desc: "Pneumatic clamping modules with 25 kN holding force locking assembly." });

  addSignalTowerLight(g, dimX * 0.35, 1.25, dimZ * 0.35, m.status);

  g.userData.animatedMachine = {
    type: 'FIXTURE',
    update: (time, nearestProd, minDist) => {
      let clampAngle = 0;
      if (minDist !== undefined) {
        if (minDist < 2.8) {
          clampAngle = Math.sin((1 - minDist / 2.8) * Math.PI) * 0.42;
        }
      } else {
        clampAngle = (0.5 + 0.5 * Math.sin(time * 1.5)) * 0.42;
      }
      clampLeft.rotation.z = -clampAngle;
      clampRight.rotation.z = clampAngle;
    }
  };

  g.userData.components = components;
  return g;
}

// 17. AUTOMATIC FASTENING NUTRUNNER STATION (ASM-002)
function buildFastenerStationModel(m) {
  const g = new THREE.Group();
  const components = [];
  const dimX = (m.dim && m.dim[0]) || 1.6;
  const dimY = (m.dim && m.dim[2]) || 2.0;
  const dimZ = (m.dim && m.dim[1]) || 1.4;

  const gantryPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.9, 0.18), INDUSTRIAL_MATS.anthraciteSteel);
  gantryPost.position.set(0, 0.95, -dimZ * 0.35);
  g.add(gantryPost);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.7), INDUSTRIAL_MATS.anthraciteSteel);
  arm.position.set(0, 1.85, 0);
  g.add(arm);

  const nutrunnerGroup = new THREE.Group();
  nutrunnerGroup.position.set(0, 1.6, 0.25);

  const nutMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.45, 14), INDUSTRIAL_MATS.industrialCyan);
  nutrunnerGroup.add(nutMotor);

  const bitRotor = new THREE.Group();
  bitRotor.position.y = -0.28;
  const bit = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 6), INDUSTRIAL_MATS.chromeSpindle);
  bitRotor.add(bit);
  nutrunnerGroup.add(bitRotor);
  g.add(nutrunnerGroup);
  components.push({ name: "Atlas Copco Tensor Nutrunner", desc: "Closed-loop DC electric screwdriver with transducerized angle/torque monitoring." });

  const torqueRing = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 8, 16), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
  torqueRing.rotation.x = Math.PI / 2;
  torqueRing.position.set(0, 1.6 + 0.24, 0.25);
  g.add(torqueRing);

  addSignalTowerLight(g, dimX * 0.35, 1.8, -dimZ * 0.35, m.status);

  g.userData.animatedMachine = {
    type: 'FASTENER',
    update: (time, nearestProd, minDist) => {
      let isDown = false;
      let stroke = 0;
      if (minDist !== undefined) {
        if (minDist < 2.8) {
          stroke = Math.sin((1 - minDist / 2.8) * Math.PI);
          isDown = stroke > 0.3;
        }
      } else {
        const cycle = Math.sin(time * 1.8);
        isDown = cycle > 0;
        stroke = isDown ? Math.pow(cycle, 0.5) : 0;
      }
      nutrunnerGroup.position.y = 1.6 - stroke * 0.38;
      if (isDown) bitRotor.rotation.y += 0.95;
      torqueRing.material.color.set(isDown && stroke > 0.6 ? 0x10b981 : 0x064e3b);
    }
  };

  g.userData.components = components;
  return g;
}

// 18. OUTBOUND DISPATCH DOCK TERMINAL (DSP-001)
function buildDispatchDockModel(m) {
  const g = new THREE.Group();
  const components = [];
  const dimX = (m.dim && m.dim[0]) || 4.8;
  const dimY = (m.dim && m.dim[2]) || 2.4;
  const dimZ = (m.dim && m.dim[1]) || 3.6;

  const bed = new THREE.Mesh(new THREE.BoxGeometry(dimX * 0.9, 0.2, dimZ * 0.65), INDUSTRIAL_MATS.anthraciteSteel);
  bed.position.set(0, 0.8, 0);
  g.add(bed);

  const rollerGroup = new THREE.Group();
  for (let r = 0; r < 8; r++) {
    const rx = -dimX * 0.38 + r * (dimX * 0.76 / 7);
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, dimZ * 0.6, 12), INDUSTRIAL_MATS.chromeSpindle);
    roller.rotation.x = Math.PI / 2;
    roller.position.set(rx, 0.92, 0);
    rollerGroup.add(roller);
  }
  g.add(rollerGroup);

  const portalArch = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.4, dimZ * 0.75), INDUSTRIAL_MATS.safetyYellow);
  portalArch.position.set(-dimX * 0.15, 1.6, 0);
  g.add(portalArch);

  const scanBeam = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.6, dimZ * 0.7), new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.5 }));
  scanBeam.position.set(-dimX * 0.15, 1.3, 0);
  g.add(scanBeam);
  components.push({ name: "Cognex 360° Omnidirectional Barcode Portal", desc: "Automated dispatch barcode portal scanning finished shipping cartons before dock staging." });

  const palletWood = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.8), INDUSTRIAL_MATS.palletsWood);
  palletWood.position.set(dimX * 0.28, 0.98, 0);
  g.add(palletWood);

  const boxedPallet = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.75), INDUSTRIAL_MATS.cardboardBox);
  boxedPallet.position.set(dimX * 0.28, 1.4, 0);
  g.add(boxedPallet);

  addSignalTowerLight(g, -dimX * 0.4, 1.6, dimZ * 0.35, m.status);

  g.userData.animatedMachine = {
    type: 'DISPATCH',
    update: (time, nearestProd, minDist) => {
      let isArrival = false;
      if (minDist !== undefined) {
        isArrival = (minDist < 3.0);
      } else {
        isArrival = true;
      }
      const speed = isArrival ? 0.16 : 0.02;
      rollerGroup.children.forEach(r => r.rotation.z += speed);
      scanBeam.material.opacity = isArrival ? (0.65 + Math.sin(time * 8) * 0.25) : 0.15;
    }
  };

  g.userData.components = components;
  return g;
}

// Master Procedural Model Dispatcher
function buildProceduralMachineModel(m) {
  const t = m.type || "";
  let grp;

  if (t.includes("CNC")) {
    grp = buildCncModel(m, t.includes("Lathe"));
  } else if (t.includes("Robot") || t.includes("Cobot")) {
    grp = buildRobotModel(m);
  } else if (t.includes("Press")) {
    grp = buildPressModel(m);
  } else if (t.includes("Vision") || t.includes("Quality")) {
    grp = buildQualityVisionModel(m);
  } else if (t.includes("Cartoner") || t.includes("Packaging")) {
    grp = buildPackagingModel(m);
  } else if (t.includes("Testing")) {
    grp = buildFinalTesterModel(m);
  } else if (t.includes("Feeder") && !t.includes("Diverter")) {
    grp = buildFeederModel(m);
  } else if (t.includes("Diverter") || t.includes("Sorting") || (m.tag && (m.tag.startsWith("SORT") || m.tag.startsWith("REJ")))) {
    grp = buildPneumaticDiverterModel(m);
  } else if (t.includes("Loading") || (m.tag && m.tag.startsWith("MAT"))) {
    grp = buildMaterialLoadingModel(m);
  } else if (t.includes("Sensor") || (m.tag && m.tag.startsWith("SEN"))) {
    grp = buildOpticalSensorModel(m);
  } else if (t.includes("Buffer") || (m.tag && m.tag.startsWith("BUF"))) {
    grp = buildBufferStationModel(m);
  } else if (t.includes("Fixture") || (m.tag && m.tag.startsWith("ASM-001"))) {
    grp = buildAssemblyFixtureModel(m);
  } else if (t.includes("Fastener") || (m.tag && m.tag.startsWith("ASM-002"))) {
    grp = buildFastenerStationModel(m);
  } else if (t.includes("Dispatch") || (m.tag && m.tag.startsWith("DSP"))) {
    grp = buildDispatchDockModel(m);
  } else if (t.includes("Motor") || t.includes("Drive") || t.includes("Pump") || (m.tag && (m.tag.startsWith("MTR") || m.tag.startsWith("PMP")))) {
    grp = buildMotorDriveModel(m);
  } else if (t.includes("Storage") || t.includes("Warehouse") || t.includes("Rack") || (m.tag && (m.tag.startsWith("RAW") || m.tag.startsWith("WH")))) {
    grp = buildRackWarehouseModel(m);
  } else if (t.includes("Forklift")) {
    grp = buildForkliftModel(m);
  } else if (t.includes("PLC") || t.includes("SCADA") || t.includes("Server") || t.includes("Controller") || t.includes("Display") || t.includes("Workstation") || t.includes("HMI") || t.includes("PC")) {
    grp = buildControlRoomEquipmentModel(m);
  } else {
    // Default high-grade industrial module
    grp = new THREE.Group();
    const dX = (m.dim && m.dim[0]) || 2.2;
    const dY = (m.dim && m.dim[2]) || 2.0;
    const dZ = (m.dim && m.dim[1]) || 1.8;

    const base = new THREE.Mesh(new THREE.BoxGeometry(dX * 0.9, 0.3, dZ * 0.9), INDUSTRIAL_MATS.castIron);
    base.position.y = 0.15;
    grp.add(base);

    const body = new THREE.Mesh(new THREE.BoxGeometry(dX * 0.85, dY * 0.75, dZ * 0.85), INDUSTRIAL_MATS.anthraciteSteel);
    body.position.y = (dY * 0.75) / 2 + 0.3;
    grp.add(body);

    addSignalTowerLight(grp, dX * 0.4, dY + 0.1, dZ * 0.4, m.status);
    grp.userData.components = [
      { name: "Drive System Unit", desc: "Industrial motorized drive assembly with overload protection." },
      { name: "I/O Termination Panel", desc: "Fieldbus connection block with sensor feedback." }
    ];
  }

  return grp;
}


// ==========================================================================
// 1. ISOLATED 3D PREVIEW OF SEARCHED MACHINE (ON OVERVIEW PAGE)
// ==========================================================================
class MachinePreview3D {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;

    this.scene = new THREE.Scene();
    this.updateThemeBackground();

    const parent = this.canvas.parentElement;
    const width = (parent && parent.clientWidth) || 800;
    const height = (parent && parent.clientHeight) || 380;

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    this.camera.position.set(4.5, 3.2, 5.5);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true
    });
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;

    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2.05;
    this.controls.minDistance = 2.0;
    this.controls.maxDistance = 25;
    this.controls.target.set(0, 1.4, 0);

    const amb = new THREE.AmbientLight(0xffffff, 1.8);
    this.scene.add(amb);

    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 1.8);
    keyLight.position.set(10, 15, 12);
    keyLight.castShadow = true;
    this.scene.add(keyLight);

    const cyanRim = new THREE.DirectionalLight(0x00f0ff, 1.2);
    cyanRim.position.set(-10, 8, -10);
    this.scene.add(cyanRim);

    // Turntable floor disc
    const discGeo = new THREE.CylinderGeometry(3.6, 3.8, 0.2, 32);
    const discMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.7 });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.y = -0.1;
    this.scene.add(disc);

    const ringGeo = new THREE.RingGeometry(3.5, 3.7, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide, transparent: true, opacity: 0.6 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    this.scene.add(ring);

    this.autoRotate = true;
    this.machineMeshGroup = null;

    window.addEventListener('resize', () => {
      this.resize();
    });

    this.animate();
  }

  resize() {
    if (!this.canvas || !this.renderer || !this.camera) return;
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    if (w > 0 && h > 0) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    }
    this.updateThemeBackground();
  }

  updateThemeBackground() {
    const isLight = document.body && document.body.classList.contains('light-industrial-theme');
    if (this.scene) {
      this.scene.background = new THREE.Color(isLight ? 0xe2e8f0 : 0x0a101d);
    }
  }

  setMachine(m) {
    this.currentMachine = m;
    this.updateThemeBackground();
    if (this.machineMeshGroup) {
      this.scene.remove(this.machineMeshGroup);
    }
    this.machineMeshGroup = buildProceduralMachineModel(m);
    this.machineMeshGroup.scale.set(1.25, 1.25, 1.25);
    this.machineMeshGroup.position.set(0, 0, 0);
    this.scene.add(this.machineMeshGroup);
    this.resetCamera();
    this.resize();
  }

  resetCamera() {
    this.camera.position.set(4.5, 3.2, 5.5);
    this.controls.target.set(0, 1.4, 0);
    this.controls.update();
  }

  toggleAutoRotate() {
    this.autoRotate = !this.autoRotate;
    return this.autoRotate;
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const time = Date.now() * 0.002;
    if (this.autoRotate && this.machineMeshGroup) {
      this.machineMeshGroup.rotation.y += 0.008;
    }
    try {
      if (this.machineMeshGroup && this.machineMeshGroup.userData.animatedMachine) {
        const plcStates = window.factoryApp?.plcRuntime?.machine_states || {};
        const machineTag = this.currentMachine?.tag;
        const plcControlsMachine = Boolean(window.factoryApp?.plcRuntime?.line_active)
          && Object.prototype.hasOwnProperty.call(plcStates, machineTag);
        if (!plcControlsMachine || plcStates[machineTag]) {
          this.machineMeshGroup.userData.animatedMachine.update(
            time,
            null,
            1.0,
            undefined,
            undefined,
            plcControlsMachine ? Boolean(plcStates[machineTag]) : undefined
          );
        }
      }
      if (this.machineMeshGroup && this.machineMeshGroup.userData.animatedRobot) {
        const plcStates = window.factoryApp?.plcRuntime?.machine_states || {};
        const machineTag = this.currentMachine?.tag;
        const plcControlsMachine = Boolean(window.factoryApp?.plcRuntime?.line_active)
          && Object.prototype.hasOwnProperty.call(plcStates, machineTag);
        if (!plcControlsMachine || plcStates[machineTag]) {
          this.machineMeshGroup.userData.animatedRobot.update(
            time,
            null,
            1.0,
            undefined,
            undefined,
            plcControlsMachine ? Boolean(plcStates[machineTag]) : undefined
          );
        }
      }
    } catch (e) {
      // safe fallback
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}


// ==========================================================================
// 2. DEDICATED FULL FACTORY 3D DIGITAL TWIN (60m × 35m × 8m)
// ==========================================================================
class FactoryDigitalTwin {
  constructor(canvasId, tagsContainerId) {
    this.canvas = document.getElementById(canvasId);
    this.tagsContainer = document.getElementById(tagsContainerId);
    this.currentMode = 'Normal';
    this.interactionMode = 'Normal';
    this.isCameraLocked = false;
    this.isMachineInspectionActive = false;
    this.inspectedMachineTag = null;
    this.selectedMachineTag = null;
    this.hoveredMachineTag = null;
    this.selectedZoneId = null;
    this.hoveredZoneId = null;

    this.machineObjects = {};
    this.zoneMeshes = {};
    this.movingProducts = [];
    this.pendingProductCompletions = 0;
    this.pendingZoneExitCounts = Object.fromEntries(
      "ABCDEFGHIJKL".split("").map(letter => [`ZONE-${letter}`, 0])
    );
    this.rejectProducts = [];
    this.animatedRobots = [];
    this.animatedMachines = [];
    this.plcRuntime = { mode: "STOPPED", outputs: {}, machine_states: {}, line_active: false, twin_connected: false };
    this.nextPlcSyncAt = 0;
    this.plcSyncInFlight = false;
    this.plcSyncErrorShown = false;

    // Smooth camera transition state
    this.isCameraTransitioning = false;
    this.cameraTargetPos = new THREE.Vector3();
    this.controlsTargetPos = new THREE.Vector3();

    // Drag detection to prevent accidental clicks while orbiting
    this.pointerDownPos = { x: 0, y: 0 };
    this.isPointerDown = false;

    this.initScene();
    this.buildMasterArchitecture();
    this.buildPhysicalZones();
    this.buildConveyorNetwork();
    this.buildMachinesFleet();
    this.buildDimensionsVisualization();
    this.initInteraction();
    this.setupResizeHandler();
    this.populateToolbar();
    this.syncPlcRuntime();
    this.animate();
    this.plcSyncTimer = window.setInterval(() => this.syncPlcRuntime(), 250);
    this.lastFlowUpdateAt = performance.now();
    this.flowSimulationTimer = window.setInterval(() => this.advanceMaterialFlow(), 100);
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x06090f);
    this.scene.fog = new THREE.FogExp2(0x06090f, 0.006);

    const width = this.canvas.parentElement.clientWidth || 1000;
    const height = this.canvas.parentElement.clientHeight || 650;

    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 500);
    // Default Isometric close-framed view looking toward factory center (30, 3.5, 17.5)
    this.camera.position.set(22, 28, 44);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance"
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Professional CAD Viewer Controls with Damping and Controlled Momentum
    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05; // smooth deceleration
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.8;
    this.controls.panSpeed = 1.0;
    this.controls.screenSpacePanning = false; // Ground-plane sliding along factory floor (prevents camera diving/tilting)
    this.controls.maxPolarAngle = Math.PI / 2.02; // prevent going below floor
    this.controls.minDistance = 4;
    this.controls.maxDistance = 180;
    this.controls.target.set(30, 3.5, 17.5);

    this.currentNavMode = 'ORBIT';
    this.manualNavModeOverride = false;
    this.isFreeCursorSlide = false;
    this.lastTapTime = 0;

    // Realistic industrial illumination
    this.ambientLight = new THREE.AmbientLight(0x1e293b, 1.9);
    this.scene.add(this.ambientLight);

    this.sun = new THREE.DirectionalLight(0xf1f5f9, 1.4);
    this.sun.position.set(45, 75, 45);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.width = 2048;
    this.sun.shadow.mapSize.height = 2048;
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 160;
    this.sun.shadow.camera.left = -40;
    this.sun.shadow.camera.right = 40;
    this.sun.shadow.camera.top = 40;
    this.sun.shadow.camera.bottom = -40;
    this.scene.add(this.sun);

    this.cyanFill = new THREE.DirectionalLight(0x00f0ff, 0.55);
    this.cyanFill.position.set(-15, 40, -15);
    this.scene.add(this.cyanFill);

    this.warmFill = new THREE.DirectionalLight(0x38bdf8, 0.45);
    this.warmFill.position.set(65, 30, 50);
    this.scene.add(this.warmFill);
  }

  // 1. MASTER FACTORY ARCHITECTURE (60m × 35m × 8m)
  buildMasterArchitecture() {
    this.architectureGroup = new THREE.Group();

    const fL = 60.0; // Length X
    const fW = 35.0; // Width Y/Z (south to north)
    const fH = 8.0;  // Height Z/Y elevation

    // Main concrete industrial floor slab (60m × 35m)
    const floorGeo = new THREE.PlaneGeometry(fL, fW);
    this.floorMaterial = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.4,
      metalness: 0.5
    });
    const mainFloor = new THREE.Mesh(floorGeo, this.floorMaterial);
    mainFloor.rotation.x = -Math.PI / 2;
    mainFloor.position.set(fL / 2, 0, fW / 2);
    mainFloor.receiveShadow = true;
    this.architectureGroup.add(mainFloor);

    // Industrial floor grid lines (1m subdivisions)
    const grid = new THREE.GridHelper(fL, 60, 0x0284c7, 0x1e293b);
    grid.position.set(fL / 2, 0.02, fW / 2);
    grid.scale.z = fW / fL;
    this.architectureGroup.add(grid);

    // Perimeter Yellow Safety Boundary Lines around 60m × 35m footprint
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xeab308 });
    const borderThick = 0.25;

    const bSouth = new THREE.Mesh(new THREE.BoxGeometry(fL, 0.03, borderThick), yellowMat);
    bSouth.position.set(fL / 2, 0.02, 0);
    this.architectureGroup.add(bSouth);

    const bNorth = new THREE.Mesh(new THREE.BoxGeometry(fL, 0.03, borderThick), yellowMat);
    bNorth.position.set(fL / 2, 0.02, fW);
    this.architectureGroup.add(bNorth);

    const bWest = new THREE.Mesh(new THREE.BoxGeometry(borderThick, 0.03, fW), yellowMat);
    bWest.position.set(0, 0.02, fW / 2);
    this.architectureGroup.add(bWest);

    const bEast = new THREE.Mesh(new THREE.BoxGeometry(borderThick, 0.03, fW), yellowMat);
    bEast.position.set(fL, 0.02, fW / 2);
    this.architectureGroup.add(bEast);

    // Structural steel columns along perimeter (every 15m)
    const steelColMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.2 });
    const colXPoints = [0, 15, 30, 45, 60];
    const colZPoints = [0, fW];

    colXPoints.forEach(x => {
      colZPoints.forEach(z => {
        const colGeo = new THREE.BoxGeometry(0.5, fH, 0.5);
        const col = new THREE.Mesh(colGeo, steelColMat);
        col.position.set(x, fH / 2, z);
        col.castShadow = true;
        this.architectureGroup.add(col);
      });

      const truss = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.6, fW), steelColMat);
      truss.position.set(x, fH, fW / 2);
      this.architectureGroup.add(truss);
    });

    // Semi-Transparent External Walls (Glass Box Visualization)
    // High-Efficiency Sheer Transparent External Walls as Normal (Full interior equipment visibility)
    this.glassWallsGroup = new THREE.Group();
    this.glassMaterial = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.05,
      roughness: 0.2,
      metalness: 0.3,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    const wallSouth = new THREE.Mesh(new THREE.PlaneGeometry(fL, fH), this.glassMaterial);
    wallSouth.position.set(fL / 2, fH / 2, 0);
    this.glassWallsGroup.add(wallSouth);

    const wallNorth = new THREE.Mesh(new THREE.PlaneGeometry(fL, fH), this.glassMaterial);
    wallNorth.position.set(fL / 2, fH / 2, fW);
    wallNorth.rotation.y = Math.PI;
    this.glassWallsGroup.add(wallNorth);

    const wallWest = new THREE.Mesh(new THREE.PlaneGeometry(fW, fH), this.glassMaterial);
    wallWest.position.set(0, fH / 2, fW / 2);
    wallWest.rotation.y = Math.PI / 2;
    this.glassWallsGroup.add(wallWest);

    const wallEast = new THREE.Mesh(new THREE.PlaneGeometry(fW, fH), this.glassMaterial);
    wallEast.position.set(fL, fH / 2, fW / 2);
    wallEast.rotation.y = -Math.PI / 2;
    this.glassWallsGroup.add(wallEast);

    const roof = new THREE.Mesh(new THREE.PlaneGeometry(fL, fW), this.glassMaterial);
    roof.position.set(fL / 2, fH, fW / 2);
    roof.rotation.x = Math.PI / 2;
    this.glassWallsGroup.add(roof);

    // Architectural cyan wireframe edges for high-tech transparent x-ray normal mode
    const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(fL, fH, fW));
    this.wallEdges = new THREE.LineSegments(
      boxEdges,
      new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.45 })
    );
    this.wallEdges.position.set(fL / 2, fH / 2, fW / 2);
    this.wallEdges.visible = true;
    this.architectureGroup.add(this.wallEdges);

    this.architectureGroup.add(this.glassWallsGroup);

    // Zone L Control Room Physical Glass Partition Walls (X: 0..14m, Z: 0..8m, Height: 3.5m)
    this.buildControlRoomEnclosure();

    // Zone F Robotic Assembly Safety Fence Perimeter (X: 44..54m, Z: 12..22m)
    this.buildAssemblySafetyFence();

    this.scene.add(this.architectureGroup);
  }

  // Zone L Control Room Glass Enclosure
  buildControlRoomEnclosure() {
    const cW = 14.0, cD = 8.0, cH = 3.6;
    const controlGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.28,
      roughness: 0.05,
      transmission: 0.85,
      side: THREE.DoubleSide
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8 });

    const eastWall = new THREE.Mesh(new THREE.PlaneGeometry(cD, cH), controlGlassMat);
    eastWall.position.set(cW, cH / 2, cD / 2);
    eastWall.rotation.y = -Math.PI / 2;
    this.architectureGroup.add(eastWall);

    const northWall = new THREE.Mesh(new THREE.PlaneGeometry(cW, cH), controlGlassMat);
    northWall.position.set(cW / 2, cH / 2, cD);
    this.architectureGroup.add(northWall);

    const topFrame = new THREE.Mesh(new THREE.BoxGeometry(cW, 0.12, 0.12), frameMat);
    topFrame.position.set(cW / 2, cH, cD);
    this.architectureGroup.add(topFrame);

    const cornerPost = new THREE.Mesh(new THREE.BoxGeometry(0.15, cH, 0.15), frameMat);
    cornerPost.position.set(cW, cH / 2, cD);
    this.architectureGroup.add(cornerPost);
  }

  // Zone F Robotic Assembly Safety Fence Perimeter
  buildAssemblySafetyFence() {
    const fenceGroup = new THREE.Group();
    const fMat = INDUSTRIAL_MATS.safetyYellow;
    const minX = 44.0, maxX = 54.0, minZ = 12.0, maxZ = 22.0, fenceH = 2.4;

    const perimeter = [
      { p1: [minX, minZ], p2: [maxX, minZ] },
      { p1: [maxX, minZ], p2: [maxX, maxZ] },
      { p1: [maxX, maxZ], p2: [minX, maxZ] },
      { p1: [minX, maxZ], p2: [minX, minZ + 2.5] }
    ];

    perimeter.forEach(seg => {
      const dx = seg.p2[0] - seg.p1[0];
      const dz = seg.p2[1] - seg.p1[1];
      const len = Math.hypot(dx, dz);
      const angle = Math.atan2(dz, dx);

      const panel = new THREE.Mesh(new THREE.BoxGeometry(len, fenceH, 0.04), INDUSTRIAL_MATS.wireMesh);
      panel.position.set(seg.p1[0] + dx / 2, fenceH / 2, seg.p1[1] + dz / 2);
      panel.rotation.y = -angle;
      fenceGroup.add(panel);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.08), fMat);
      rail.position.set(seg.p1[0] + dx / 2, fenceH, seg.p1[1] + dz / 2);
      rail.rotation.y = -angle;
      fenceGroup.add(rail);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, fenceH, 8), fMat);
      post.position.set(seg.p1[0], fenceH / 2, seg.p1[1]);
      fenceGroup.add(post);
    });

    const gateBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    gateBeacon.position.set(minX, fenceH + 0.25, minZ + 2.5);
    fenceGroup.add(gateBeacon);

    this.architectureGroup.add(fenceGroup);
  }

  // 2. BUILD THE 12 PHYSICAL RECTANGULAR ZONES (A through L)
  buildPhysicalZones() {
    this.zonesGroup = new THREE.Group();

    FACTORY_ZONES_CONFIG.forEach(z => {
      const zGroup = new THREE.Group();
      zGroup.userData = { zone: z, zoneId: z.id };

      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#0c1322';
      ctx.fillRect(0, 0, 512, 512);

      ctx.lineWidth = 14;
      ctx.strokeStyle = '#eab308';
      ctx.strokeRect(8, 8, 496, 496);

      ctx.fillStyle = '#00f0ff';
      ctx.fillRect(16, 16, 32, 6);
      ctx.fillRect(16, 16, 6, 32);
      ctx.fillRect(464, 16, 32, 6);
      ctx.fillRect(490, 16, 6, 32);

      ctx.fillStyle = '#00f0ff';
      ctx.font = 'bold 58px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`ZONE ${z.code}`, 256, 120);

      ctx.fillStyle = 'rgba(248, 250, 252, 0.4)';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(z.name, 256, 180);

      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 30px monospace';
      ctx.fillText(`${z.w} m × ${z.d} m`, 256, 250);

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 32px monospace';
      ctx.fillText(`AREA: ${z.area} m²`, 256, 305);

      ctx.fillStyle = '#64748b';
      ctx.font = '22px monospace';
      ctx.fillText(`X: ${z.x}–${z.x + z.w} m | Y: ${z.z}–${z.z + z.d} m`, 256, 410);

      const texture = new THREE.CanvasTexture(canvas);
      texture.anisotropy = 4;

      const floorMat = new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 0.35,
        metalness: 0.3,
        transparent: true,
        opacity: 0.92
      });

      const zoneFloorGeo = new THREE.PlaneGeometry(z.w, z.d);
      const zoneFloorMesh = new THREE.Mesh(zoneFloorGeo, floorMat);
      zoneFloorMesh.rotation.x = -Math.PI / 2;
      zoneFloorMesh.position.set(z.x + z.w / 2, 0.03, z.z + z.d / 2);
      zoneFloorMesh.receiveShadow = true;
      zoneFloorMesh.userData = { zone: z, zoneId: z.id };
      zGroup.add(zoneFloorMesh);

      // Yellow perimeter boundary line
      const outlineGeo = new THREE.BoxGeometry(z.w, 0.04, z.d);
      const outlineEdges = new THREE.EdgesGeometry(outlineGeo);
      const outlineLine = new THREE.LineSegments(
        outlineEdges,
        new THREE.LineBasicMaterial({ color: 0xeab308, linewidth: 2 })
      );
      outlineLine.position.set(z.x + z.w / 2, 0.05, z.z + z.d / 2);
      zGroup.add(outlineLine);

      // Glow highlight ring (active on selection)
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide
      });
      const glowMesh = new THREE.Mesh(new THREE.PlaneGeometry(z.w * 1.02, z.d * 1.02), glowMat);
      glowMesh.rotation.x = -Math.PI / 2;
      glowMesh.position.set(z.x + z.w / 2, 0.04, z.z + z.d / 2);
      zGroup.add(glowMesh);
      zGroup.userData.glowMesh = glowMesh;
      zGroup.userData.outlineLine = outlineLine;
      zGroup.userData.floorMesh = zoneFloorMesh;

      this.zoneMeshes[z.id] = zGroup;
      this.zonesGroup.add(zGroup);
    });

    this.scene.add(this.zonesGroup);
  }

  // 3. BUILD CONVEYOR NETWORK & ANIMATED MATERIAL FLOW
  buildConveyorNetwork() {
    this.conveyorGroup = new THREE.Group();

    this.mainFlowPoints = [
      new THREE.Vector3(6.5, 1.2, 27.0),
      new THREE.Vector3(10.5, 1.2, 27.0),
      new THREE.Vector3(10.5, 1.2, 17.0),
      new THREE.Vector3(15.0, 1.2, 17.0),
      new THREE.Vector3(18.0, 1.2, 27.0),
      new THREE.Vector3(25.0, 1.2, 27.0),
      new THREE.Vector3(28.0, 1.2, 17.0),
      new THREE.Vector3(34.0, 1.2, 17.0),
      new THREE.Vector3(38.0, 1.2, 26.0),
      new THREE.Vector3(42.0, 1.2, 26.0),
      new THREE.Vector3(46.0, 1.2, 17.0),
      new THREE.Vector3(52.0, 1.2, 17.0),
      new THREE.Vector3(57.0, 1.2, 26.0),
      new THREE.Vector3(57.0, 1.2, 16.5),
      new THREE.Vector3(50.0, 1.2, 7.0),
      new THREE.Vector3(46.0, 1.2, 7.0),
      new THREE.Vector3(32.0, 1.2, 7.0),
      new THREE.Vector3(20.0, 1.2, 6.0)
    ];

    this.rejectFlowPoints = [
      new THREE.Vector3(34.0, 1.2, 17.0),
      new THREE.Vector3(34.0, 1.2, 14.5),
      new THREE.Vector3(31.0, 1.2, 14.5)
    ];

    const beltMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
    const sideRailMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.3 });

    const buildSegment = (p1, p2, width = 1.0) => {
      const dist = p1.distanceTo(p2);
      if (dist < 0.1) return;
      const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
      const angle = Math.atan2(p2.z - p1.z, p2.x - p1.x);

      // Aluminum Extrusion Chassis Bed
      const belt = new THREE.Mesh(new THREE.BoxGeometry(dist, 0.12, width), beltMat);
      belt.position.set(mid.x, p1.y, mid.z);
      belt.rotation.y = -angle;
      this.conveyorGroup.add(belt);

      // Dual Stainless Steel Guide Rails with UHMW-PE wear strip
      [-1, 1].forEach(s => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(dist, 0.16, 0.04), sideRailMat);
        rail.position.set(mid.x, p1.y + 0.1, mid.z + s * (width * 0.48));
        rail.rotation.y = -angle;
        this.conveyorGroup.add(rail);

        // Guide rail vertical mounting posts
        const railPost = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8), INDUSTRIAL_MATS.silverSteel);
        railPost.position.set(mid.x, p1.y + 0.05, mid.z + s * (width * 0.48));
        this.conveyorGroup.add(railPost);
      });

      // Tubular Legs with Swivel Leveling Feet
      const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, p1.y, 10), legMat);
      leg1.position.set(p1.x, p1.y / 2, p1.z);
      this.conveyorGroup.add(leg1);

      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12), INDUSTRIAL_MATS.castIron);
      foot.position.set(p1.x, 0.02, p1.z);
      this.conveyorGroup.add(foot);

      // SEW-Eurodrive Right-Angle Gearmotor drive unit
      const gearmotor = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.28, 0.22), INDUSTRIAL_MATS.industrialCyan);
      gearmotor.position.set(p1.x, p1.y - 0.15, p1.z + width * 0.55);
      this.conveyorGroup.add(gearmotor);
    };

    for (let i = 0; i < this.mainFlowPoints.length - 1; i++) {
      buildSegment(this.mainFlowPoints[i], this.mainFlowPoints[i + 1]);
    }

    for (let i = 0; i < this.rejectFlowPoints.length - 1; i++) {
      buildSegment(this.rejectFlowPoints[i], this.rejectFlowPoints[i + 1], 0.8);
    }

    const mainCurve = new THREE.CatmullRomCurve3(this.mainFlowPoints);
    const tubeGeo = new THREE.TubeGeometry(mainCurve, 120, 0.08, 8, false);
    this.flowTubeMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.35 });
    this.flowTube = new THREE.Mesh(tubeGeo, this.flowTubeMat);
    this.flowTube.position.y = 0.08;
    this.conveyorGroup.add(this.flowTube);

    const rejCurve = new THREE.CatmullRomCurve3(this.rejectFlowPoints);
    const rejTubeGeo = new THREE.TubeGeometry(rejCurve, 20, 0.06, 8, false);
    this.rejTubeMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.5 });
    const rejTube = new THREE.Mesh(rejTubeGeo, this.rejTubeMat);
    rejTube.position.y = 0.08;
    this.conveyorGroup.add(rejTube);

    this.scene.add(this.conveyorGroup);

    // Dynamic Multi-Stage Products on Main Conveyor Flow (Raw Billet -> Machined Part -> Packaged Box)
    this.movingProducts = [];
    const count = 22; // 22 evenly distributed items spanning the entire manufacturing cycle

    for (let i = 0; i < count; i++) {
      const prodGroup = new THREE.Group();
      prodGroup.progress = i / count;

      // Stage 1: Raw Stock Billet (Zone A Loading to Zone C start)
      const rawBillet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.28, 16),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.45 })
      );
      rawBillet.castShadow = true;
      prodGroup.add(rawBillet);
      prodGroup.rawBillet = rawBillet;

      // Stage 2: Precision Machined Component (Zone C Machining to Zone H Final Testing)
      const machinedPart = new THREE.Group();
      const mBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.20, 0.22, 0.32, 16),
        INDUSTRIAL_MATS.chromeSpindle
      );
      mBody.castShadow = true;
      machinedPart.add(mBody);

      const mFlange = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.26, 0.08, 16),
        INDUSTRIAL_MATS.machinedSteel
      );
      mFlange.position.y = 0.12;
      machinedPart.add(mFlange);

      machinedPart.visible = false;
      prodGroup.add(machinedPart);
      prodGroup.machinedPart = machinedPart;

      // Stage 3: Finished Packaged Corrugated Shipping Box (Zone I Packaging through Zone K Dispatch)
      const packagedBox = new THREE.Group();
      const boxMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.36, 0.40),
        INDUSTRIAL_MATS.cardboardBox
      );
      boxMesh.position.y = 0.06;
      boxMesh.castShadow = true;
      packagedBox.add(boxMesh);

      // Top packing tape seal
      const tape = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.015, 0.09),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.4 })
      );
      tape.position.y = 0.245;
      packagedBox.add(tape);

      // Barcode shipping label on side
      const label = new THREE.Mesh(
        new THREE.PlaneGeometry(0.2, 0.12),
        new THREE.MeshBasicMaterial({ color: 0xf8fafc })
      );
      label.position.set(0, 0.08, 0.205);
      packagedBox.add(label);

      // Red fragile indicator stamp
      const fragileDot = new THREE.Mesh(
        new THREE.PlaneGeometry(0.05, 0.05),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      fragileDot.position.set(0.06, 0.08, 0.206);
      packagedBox.add(fragileDot);

      packagedBox.visible = false;
      prodGroup.add(packagedBox);
      prodGroup.packagedBox = packagedBox;

      const initialPoint = mainCurve.getPoint(prodGroup.progress);
      prodGroup.position.set(initialPoint.x, 1.45, initialPoint.z);
      prodGroup.rawBillet.visible = prodGroup.progress < 4 / 17;
      prodGroup.machinedPart.visible = prodGroup.progress >= 4 / 17 && prodGroup.progress < 14 / 17;
      prodGroup.packagedBox.visible = prodGroup.progress >= 14 / 17;
      this.scene.add(prodGroup);
      this.movingProducts.push(prodGroup);
    }

    // Defective Red-Tagged Billets on Reject Spur (diverted by REJ-001 in Zone D)
    this.rejectProducts = [];
    const rejProdGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.28, 16);
    const rejProdMat = new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.8, roughness: 0.2, emissive: 0xb91c1c, emissiveIntensity: 0.4 });
    for (let j = 0; j < 3; j++) {
      const rProd = new THREE.Mesh(rejProdGeo, rejProdMat);
      rProd.progress = j / 3;
      rProd.castShadow = true;
      this.scene.add(rProd);
      this.rejectProducts.push(rProd);
    }
  }

  // 4. INSTANTIATE AND PLACE ALL INDUSTRIAL MACHINES (MAPPED DETERMINISTICALLY)
  buildMachinesFleet() {
    this.animatedMachines = [];
    const machines = window.factoryApp ? window.factoryApp.machines : (window.INITIAL_MACHINES || []);
    machines.forEach(m => {
      const mGroup = buildProceduralMachineModel(m);
      mGroup.scale.set(1.24, 1.24, 1.24);
      mGroup.position.set(m.x, m.y || 0, m.z);
      mGroup.userData = { ...mGroup.userData, machine: m, tag: m.tag };
      this.scene.add(mGroup);
      this.machineObjects[m.tag] = mGroup;

      if (mGroup.userData.animatedRobot) {
        this.animatedRobots.push(mGroup.userData.animatedRobot);
      }
      if (mGroup.userData.animatedMachine) {
        mGroup.userData.animatedMachine.meshGroup = mGroup;
        mGroup.userData.animatedMachine.tag = m.tag;
        mGroup.userData.animatedMachine.machine = m;
        this.animatedMachines.push(mGroup.userData.animatedMachine);
      }
    });
  }

  // 5. DEDICATED ENGINEERING DIMENSIONS VISUALIZATION (MODE 5)
  buildDimensionsVisualization() {
    this.dimensionsGroup = new THREE.Group();
    this.dimensionsGroup.visible = false;

    const fL = 60.0;
    const fW = 35.0;
    const fH = 8.0;

    const dimLineMat = new THREE.LineBasicMaterial({ color: 0x00f0ff, linewidth: 2 });

    const createBadge = (text, width = 4, height = 0.8, fontSize = 24, bg = "rgba(10, 20, 35, 0.9)") => {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 256, 64);
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, 252, 60);
      ctx.fillStyle = '#00f0ff';
      ctx.font = `bold ${fontSize}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 128, 32);

      const tex = new THREE.CanvasTexture(canvas);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
      return mesh;
    };

    const southLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.2, -1.5), new THREE.Vector3(fL, 0.2, -1.5)]),
      dimLineMat
    );
    this.dimensionsGroup.add(southLine);

    const badgeSouth = createBadge("FACTORY LENGTH: 60.0 m", 8, 1.2, 20);
    badgeSouth.rotation.x = -Math.PI / 2;
    badgeSouth.position.set(fL / 2, 0.25, -2.5);
    this.dimensionsGroup.add(badgeSouth);

    const westLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1.5, 0.2, 0), new THREE.Vector3(-1.5, 0.2, fW)]),
      dimLineMat
    );
    this.dimensionsGroup.add(westLine);

    const badgeWest = createBadge("FACTORY WIDTH: 35.0 m", 8, 1.2, 20);
    badgeWest.rotation.x = -Math.PI / 2;
    badgeWest.rotation.z = Math.PI / 2;
    badgeWest.position.set(-2.5, 0.25, fW / 2);
    this.dimensionsGroup.add(badgeWest);

    const hLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1.5, 0, -1.5), new THREE.Vector3(-1.5, fH, -1.5)]),
      dimLineMat
    );
    this.dimensionsGroup.add(hLine);
    const badgeH = createBadge("HEIGHT: 8.0 m", 4.5, 1.0, 22);
    badgeH.position.set(-1.5, fH / 2, -2.2);
    this.dimensionsGroup.add(badgeH);

    FACTORY_ZONES_CONFIG.forEach(z => {
      const b = createBadge(`${z.code}: ${z.w}m × ${z.d}m (${z.area}m²)`, 5.5, 1.0, 18, "rgba(2, 132, 199, 0.85)");
      b.rotation.x = -Math.PI / 2;
      b.position.set(z.x + z.w / 2, 0.1, z.z + z.d / 2);
      this.dimensionsGroup.add(b);
    });

    this.scene.add(this.dimensionsGroup);
  }

  // 6. PROFESSIONAL CAD INTERACTION ENGINE (INSPECT vs SELECT)
  initInteraction() {
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.isFreeCursorSlide = false;
    this.lastTapTime = 0;

    // Helper: double-tap or double-click to slide smoothly & toggle free cursor slide mode
    const handleDoubleTap = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.mouse, this.camera);
      const intersects = this.raycaster.intersectObjects(this.scene.children, true);

      // Smoothly slide camera focus toward the double-tapped point
      if (intersects.length > 0) {
        const hitPt = intersects[0].point;
        const targetPt = new THREE.Vector3(hitPt.x, Math.max(0.8, hitPt.y), hitPt.z);
        const camOffset = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
        const newCamPos = new THREE.Vector3().addVectors(targetPt, camOffset.multiplyScalar(0.85));
        this.animateCameraTo(newCamPos, targetPt);
      }

      // Toggle free cursor glide mode
      this.toggleFreeCursorSlide();
    };

    this.canvas.addEventListener('dblclick', (e) => {
      handleDoubleTap(e.clientX, e.clientY);
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.isPointerDown = true;
      this.pointerDownPos = { x: e.clientX, y: e.clientY };

      const now = Date.now();
      if (now - this.lastTapTime < 320) {
        handleDoubleTap(e.clientX, e.clientY);
        this.lastTapTime = 0;
        return;
      }
      this.lastTapTime = now;
    });

    // When Free Cursor Slide is active, cursor movement smoothly pans/slides camera across factory
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.isFreeCursorSlide) {
        const movementX = e.movementX || 0;
        const movementY = e.movementY || 0;
        if (Math.abs(movementX) === 0 && Math.abs(movementY) === 0) return;

        const forward = new THREE.Vector3();
        this.camera.getWorldDirection(forward);
        forward.y = 0;
        forward.normalize();
        const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

        const camDist = this.camera.position.distanceTo(this.controls.target);
        const panFactor = Math.max(0.016, Math.min(0.065, camDist * 0.0016));
        this.camera.position.addScaledVector(right, -movementX * panFactor);
        this.camera.position.addScaledVector(forward, movementY * panFactor);
        this.controls.target.addScaledVector(right, -movementX * panFactor);
        this.controls.target.addScaledVector(forward, movementY * panFactor);
        return;
      }

      // 3D Equipment & Zone Hover Raycasting
      if (!this.isPointerDown) {
        const rect = this.canvas.getBoundingClientRect();
        this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObjects(this.scene.children, true);

        let hitMachineTag = null;
        let hitZoneId = null;

        if (intersects.length > 0) {
          for (let hit of intersects) {
            let curr = hit.object;
            while (curr && !curr.userData.machine && !curr.userData.zone && !curr.userData.zoneId && curr.parent) {
              curr = curr.parent;
            }
            if (curr && curr.userData.machine && !hitMachineTag) {
              hitMachineTag = curr.userData.machine.tag;
            }
            if (curr && (curr.userData.zone || curr.userData.zoneId) && !hitZoneId) {
              hitZoneId = curr.userData.zone ? curr.userData.zone.id : curr.userData.zoneId;
            }
            if (hitMachineTag) break; // Priority to equipment hover
          }
        }

        // Equipment hover takes priority over underlying floor zone
        if (hitMachineTag) {
          hitZoneId = null;
        }

        if (hitMachineTag !== this.hoveredMachineTag) {
          if (this.hoveredMachineTag) {
            this.hoverMachine(this.hoveredMachineTag, false);
          }
          if (hitMachineTag) {
            this.hoverMachine(hitMachineTag, true);
          }
        }

        if (hitZoneId !== this.hoveredZoneId) {
          if (this.hoveredZoneId) {
            this.hoverZone(this.hoveredZoneId, false);
          }
          if (hitZoneId) {
            this.hoverZone(hitZoneId, true);
          }
        }
      }
    });

    this.canvas.addEventListener('pointerleave', () => {
      if (this.hoveredZoneId) {
        this.hoverZone(this.hoveredZoneId, false);
      }
      if (this.hoveredMachineTag) {
        this.hoverMachine(this.hoveredMachineTag, false);
      }
    });

    this.canvas.addEventListener('pointerup', (e) => {
      if (!this.isPointerDown) return;
      this.isPointerDown = false;

      // Calculate drag distance
      const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);

      // If user dragged more than 5 pixels, it was camera navigation (pan/orbit/slide), NOT an intentional click!
      if (dist > 5) return;

      // If in free slide mode, a single intentional click exits free slide mode
      if (this.isFreeCursorSlide) {
        this.isFreeCursorSlide = false;
        this.updateFreeSlideIndicator();
      }

      // In natural viewing mode, direct intentional click selects object immediately
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.mouse, this.camera);
      const intersects = this.raycaster.intersectObjects(this.scene.children, true);

      if (intersects.length > 0) {
        let machineHit = null;
        let zoneHit = null;

        for (let hit of intersects) {
          let curr = hit.object;
          while (curr && !curr.userData.machine && !curr.userData.zone && curr.parent) {
            curr = curr.parent;
          }
          if (curr && curr.userData.machine) {
            machineHit = curr.userData.machine;
            break;
          }
          if (curr && curr.userData.zone && !zoneHit) {
            zoneHit = curr.userData.zone;
          }
        }

        if (machineHit) {
          // Select machine and display stats overlay
          this.selectMachine(machineHit.tag, false);
        } else if (zoneHit) {
          // Select zone: highlight outline, open HUD & frame view
          this.selectZone(zoneHit.id, true);
        }
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isFreeCursorSlide) {
        this.isFreeCursorSlide = false;
        this.updateFreeSlideIndicator();
      }
    });
  }

  // SET VIEWPORT NAVIGATION MODE: 'SLIDE' (Pan view with cursor) or 'ORBIT' (Rotate view)
  setNavigationMode(mode, isManual = true) {
    if (isManual) this.manualNavModeOverride = true;
    this.currentNavMode = mode;

    if (mode === 'SLIDE') {
      this.controls.mouseButtons = {
        LEFT: THREE.MOUSE.PAN,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.ROTATE
      };
      this.controls.panSpeed = 1.35;
    } else {
      this.controls.mouseButtons = {
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN
      };
      this.controls.panSpeed = 0.85;
    }

    const btnSlide = document.getElementById('btnTwinNavSlide');
    const btnOrbit = document.getElementById('btnTwinNavOrbit');
    if (btnSlide) btnSlide.classList.toggle('active', mode === 'SLIDE');
    if (btnOrbit) btnOrbit.classList.toggle('active', mode === 'ORBIT');
  }

  toggleFreeCursorSlide() {
    this.isFreeCursorSlide = !this.isFreeCursorSlide;
    this.updateFreeSlideIndicator();
  }

  updateFreeSlideIndicator() {
    let indicator = document.getElementById('freeSlideIndicator');
    const btnGlide = document.getElementById('btnTwinNavGlide');
    if (btnGlide) btnGlide.classList.toggle('active', this.isFreeCursorSlide);

    if (this.isFreeCursorSlide) {
      if (!indicator && this.canvas.parentElement) {
        indicator = document.createElement('div');
        indicator.id = 'freeSlideIndicator';
        indicator.className = 'free-slide-indicator';
        indicator.innerHTML = '🖱️ FREE CURSOR SLIDE ACTIVE — Move mouse to glide freely • Click or Esc to exit';
        this.canvas.parentElement.appendChild(indicator);
      }
    } else {
      if (indicator) indicator.remove();
    }
  }

  // SET INTERACTION MODE: 'INSPECT' (CAD orbit/pan/zoom) or 'SELECT' (object clicks)
  setInteractionMode(mode) {
    this.interactionMode = mode;
    document.getElementById('btnModeInspect')?.classList.toggle('active', mode === 'INSPECT');
    document.getElementById('btnModeSelect')?.classList.toggle('active', mode === 'SELECT');
  }

  // TOGGLE CAMERA LOCK
  toggleCameraLock() {
    this.isCameraLocked = !this.isCameraLocked;
    this.controls.enabled = !this.isCameraLocked;

    const lockBtn = document.getElementById('btnLockCamera');
    const lockIcon = document.getElementById('camLockIcon');
    const lockText = document.getElementById('camLockText');

    if (lockBtn) lockBtn.classList.toggle('locked', this.isCameraLocked);
    if (lockIcon) lockIcon.textContent = this.isCameraLocked ? '🔒' : '🔓';
    if (lockText) lockText.textContent = this.isCameraLocked ? 'LOCKED' : 'UNLOCK';
  }

  // FOCUS CURRENTLY SELECTED OBJECT (Explicit smooth camera zoom)
  focusCurrentSelectedObject() {
    if (this.selectedMachineTag) {
      this.focusMachine(this.selectedMachineTag);
    } else if (this.selectedZoneId) {
      this.focusZone(this.selectedZoneId);
    } else {
      this.focusMachine('CNC-001');
    }
  }

  // SELECT MACHINE (Stable: does NOT move camera unless focusCamera is explicitly true)
  selectMachine(tag, focusCamera = false) {
    this.selectedMachineTag = tag;
    const mGroup = this.machineObjects[tag];
    if (!mGroup) return;

    const m = mGroup.userData.machine;

    // Visual selection emphasis & dimming unrelated objects slightly
    this.updateMachineHighlightVisuals();

    // Open information panel in-situ
    if (window.factoryApp) {
      window.factoryApp.showDigitalTwinMachineStats(tag);
    }

    // Only move camera if explicitly requested!
    if (focusCamera) {
      this.focusMachine(tag);
    }
  }

  // Smoothly move camera to machine
  focusMachine(tag) {
    const mGroup = this.machineObjects[tag];
    if (!mGroup) return;
    const m = mGroup.userData.machine;
    const targetLook = new THREE.Vector3(m.x, (m.y || 0) + 1.2, m.z);
    const camPos = new THREE.Vector3(m.x + 5.5, (m.y || 0) + 6.0, m.z + 7.5);
    this.animateCameraTo(camPos, targetLook);
  }

  // 18. ENTER DETAILED 3D MACHINE INSPECTION (360° close orbit)
  enterMachineInspection(tag) {
    const targetTag = tag || this.selectedMachineTag || 'CNC-001';
    this.inspectedMachineTag = targetTag;
    this.selectedMachineTag = targetTag;
    this.isMachineInspectionActive = true;

    const mGroup = this.machineObjects[targetTag];
    if (!mGroup) return;
    const m = mGroup.userData.machine;

    // Shift orbit controls target to the center of the machine
    const centerLook = new THREE.Vector3(m.x, (m.y || 0) + 1.2, m.z);
    const inspectCamPos = new THREE.Vector3(m.x + 3.8, (m.y || 0) + 3.0, m.z + 4.8);

    // Tighten distance limits for close inspection
    this.controls.minDistance = 1.2;
    this.controls.maxDistance = 16.0;

    this.animateCameraTo(inspectCamPos, centerLook);
    this.updateMachineHighlightVisuals();

    // Toggle CAD inspection toolbar buttons
    document.getElementById('btnInspectModel')?.classList.add('hidden');
    document.getElementById('btnExitInspection')?.classList.remove('hidden');

    if (window.factoryApp) {
      window.factoryApp.showDigitalTwinMachineStats(targetTag);
      window.factoryApp.populateMachineComponents(mGroup.userData.components || []);
    }
  }

  // EXIT MACHINE INSPECTION & RETURN TO FACTORY VIEW
  exitMachineInspection() {
    this.isMachineInspectionActive = false;
    this.inspectedMachineTag = null;

    // Restore full factory orbit limits
    this.controls.minDistance = 6.0;
    this.controls.maxDistance = 180.0;

    // Smoothly restore factory center view
    const factoryCenter = new THREE.Vector3(30, 3.5, 17.5);
    const isoCamPos = new THREE.Vector3(22, 28, 44);
    this.animateCameraTo(isoCamPos, factoryCenter);

    document.getElementById('btnInspectModel')?.classList.remove('hidden');
    document.getElementById('btnExitInspection')?.classList.add('hidden');
  }

  // SELECT ZONE: Selects zone, highlights outline, opens HUD & frames view
  selectZone(zoneId, focusCamera = true) {
    const config = FACTORY_ZONES_CONFIG.find(z => z.id === zoneId || z.code === zoneId);
    if (!config) return;
    this.selectedZoneId = config.id;

    Object.keys(this.zoneMeshes).forEach(zid => {
      const grp = this.zoneMeshes[zid];
      if (!grp) return;
      const isSel = (zid === config.id);

      if (grp.userData.outlineLine) {
        if (isSel) {
          grp.userData.outlineLine.material.color.set(0x00f0ff);
        } else if (this.currentMode === 'HealthAlarm') {
          const machines = window.factoryApp ? window.factoryApp.machines : (window.INITIAL_MACHINES || []);
          const zoneMachines = machines.filter(m => m.zone === zid);
          let isCritical = zoneMachines.some(m => m.status === 'FAULT' || (m.health && m.health < 65));
          let isWarning = zoneMachines.some(m => m.status === 'WARNING' || (m.health && m.health < 85));
          let color = isCritical ? 0xef4444 : isWarning ? 0xf59e0b : 0x10b981;
          grp.userData.outlineLine.material.color.set(color);
        } else {
          grp.userData.outlineLine.material.color.set(0xeab308);
        }
      }

      if (grp.userData.glowMesh) {
        if (isSel) {
          grp.userData.glowMesh.material.opacity = 0.40;
          grp.userData.glowMesh.material.color.set(0x00f0ff);
        } else if (this.currentMode === 'HealthAlarm') {
          const machines = window.factoryApp ? window.factoryApp.machines : (window.INITIAL_MACHINES || []);
          const zoneMachines = machines.filter(m => m.zone === zid);
          let isCritical = zoneMachines.some(m => m.status === 'FAULT' || (m.health && m.health < 65));
          let isWarning = zoneMachines.some(m => m.status === 'WARNING' || (m.health && m.health < 85));
          let color = isCritical ? 0xef4444 : isWarning ? 0xf59e0b : 0x10b981;
          grp.userData.glowMesh.material.opacity = isCritical ? 0.38 : isWarning ? 0.28 : 0.20;
          grp.userData.glowMesh.material.color.set(color);
        } else {
          grp.userData.glowMesh.material.opacity = 0.0;
          grp.userData.glowMesh.material.color.set(0x000000);
        }
      }
    });

    if (window.factoryApp) {
      window.factoryApp.showZoneDetail(config.id);
    }

    document.querySelectorAll('.twin-zone-chip').forEach(c => {
      c.classList.toggle('active', c.dataset.zoneId === config.id);
    });

    if (focusCamera) {
      this.focusZone(config.id);
    }
  }

  // HOVER ZONE: Highlight and enlarge outline
  hoverZone(zoneId, isHovered) {
    const config = FACTORY_ZONES_CONFIG.find(z => z.id === zoneId || z.code === zoneId);
    if (!config) return;
    const zid = config.id;
    const grp = this.zoneMeshes[zid];
    if (!grp) return;

    if (isHovered) {
      this.hoveredZoneId = zid;
      if (grp.userData.outlineLine) {
        grp.userData.outlineLine.material.color.set(0x00f0ff); // Highlight outline cyan
      }
      if (grp.userData.glowMesh) {
        grp.userData.glowMesh.material.opacity = 0.45;
        grp.userData.glowMesh.material.color.set(0x00f0ff);
      }
      this.canvas.style.cursor = 'pointer';
    } else {
      if (this.hoveredZoneId === zid) {
        this.hoveredZoneId = null;
      }
      const isSel = (zid === this.selectedZoneId);
      if (grp.userData.outlineLine) {
        if (isSel) {
          grp.userData.outlineLine.material.color.set(0x00f0ff);
        } else if (this.currentMode === 'HealthAlarm') {
          const machines = window.factoryApp ? window.factoryApp.machines : (window.INITIAL_MACHINES || []);
          const zoneMachines = machines.filter(m => m.zone === zid);
          let isCritical = zoneMachines.some(m => m.status === 'FAULT' || (m.health && m.health < 65));
          let isWarning = zoneMachines.some(m => m.status === 'WARNING' || (m.health && m.health < 85));
          let color = isCritical ? 0xef4444 : isWarning ? 0xf59e0b : 0x10b981;
          grp.userData.outlineLine.material.color.set(color);
        } else {
          grp.userData.outlineLine.material.color.set(0xeab308);
        }
      }
      if (grp.userData.glowMesh) {
        if (isSel) {
          grp.userData.glowMesh.material.opacity = 0.40;
          grp.userData.glowMesh.material.color.set(0x00f0ff);
        } else if (this.currentMode === 'HealthAlarm') {
          const machines = window.factoryApp ? window.factoryApp.machines : (window.INITIAL_MACHINES || []);
          const zoneMachines = machines.filter(m => m.zone === zid);
          let isCritical = zoneMachines.some(m => m.status === 'FAULT' || (m.health && m.health < 65));
          let isWarning = zoneMachines.some(m => m.status === 'WARNING' || (m.health && m.health < 85));
          let color = isCritical ? 0xef4444 : isWarning ? 0xf59e0b : 0x10b981;
          grp.userData.glowMesh.material.opacity = isCritical ? 0.38 : isWarning ? 0.28 : 0.20;
          grp.userData.glowMesh.material.color.set(color);
        } else {
          grp.userData.glowMesh.material.opacity = 0.0;
          grp.userData.glowMesh.material.color.set(0x000000);
        }
      }
      this.canvas.style.cursor = 'default';
    }
  }

  // HOVER MACHINE: Highlight 3D model and trigger tag badge name display
  hoverMachine(tag, isHovered = true) {
    if (isHovered && tag) {
      this.hoveredMachineTag = tag;
      this.canvas.style.cursor = 'pointer';
    } else {
      if (this.hoveredMachineTag === tag || !tag) {
        this.hoveredMachineTag = null;
      }
      this.canvas.style.cursor = 'default';
    }
    this.updateMachineHighlightVisuals();
  }

  focusZone(zoneId) {
    const config = FACTORY_ZONES_CONFIG.find(z => z.id === zoneId || z.code === zoneId);
    if (!config) return;
    const zoneCenter = new THREE.Vector3(config.x + config.w / 2, 0, config.z + config.d / 2);
    const camPos = new THREE.Vector3(zoneCenter.x + 10, 14, zoneCenter.z + 13);
    this.animateCameraTo(camPos, zoneCenter);
  }

  updateMachineHighlightVisuals() {
    Object.keys(this.machineObjects).forEach(tag => {
      const grp = this.machineObjects[tag];
      const isSelected = (tag === this.selectedMachineTag);
      const isHovered = (tag === this.hoveredMachineTag);

      grp.traverse(child => {
        if (child.isMesh && child.material && child.material.emissive) {
          if (isSelected) {
            child.material.emissive.set(0x00f0ff);
            child.material.emissiveIntensity = 0.55;
          } else if (isHovered) {
            child.material.emissive.set(0x00f0ff);
            child.material.emissiveIntensity = 0.35;
          } else {
            child.material.emissive.set(0x000000);
          }
        }
      });
    });
  }

  // CAMERA PRESETS TRANSITIONS
  animateCameraTo(targetCamPos, targetControlsPos) {
    this.cameraStartPos = this.camera.position.clone();
    this.controlsStartPos = this.controls.target.clone();
    this.cameraTargetPos.copy(targetCamPos);
    this.controlsTargetPos.copy(targetControlsPos);
    this.cameraAnimProgress = 0;
    this.isCameraTransitioning = true;
  }

  setCameraPreset(preset) {
    let camPos, targetPos;
    targetPos = new THREE.Vector3(30, 3.5, 17.5);

    switch (preset) {
      case 'TOP':
        camPos = new THREE.Vector3(30, 48, 17.6);
        targetPos = new THREE.Vector3(30, 0, 17.5);
        break;
      case 'FRONT':
        camPos = new THREE.Vector3(30, 13, -7);
        break;
      case 'REAR':
        camPos = new THREE.Vector3(30, 13, 42);
        break;
      case 'SIDE':
      case 'LEFT':
        camPos = new THREE.Vector3(-6, 13, 17.5);
        break;
      case 'RIGHT':
        camPos = new THREE.Vector3(66, 13, 17.5);
        break;
      case 'FIT':
        camPos = new THREE.Vector3(30, 36, 46);
        break;
      case 'RESET':
      case 'ISOMETRIC':
      default:
        camPos = new THREE.Vector3(22, 28, 44);
        break;
    }

    document.querySelectorAll('.camera-controls-strip .btn-cam, .cad-navigation-panel .btn-cad-mini').forEach(b => {
      b.classList.toggle('active', b.dataset.cam === preset);
    });

    this.animateCameraTo(camPos, targetPos);
  }

  // 3 DIGITAL TWIN VIEW MODES: Normal (Transparent 3D as default), Flow, Health & Alarms
  setTwinMode(mode) {
    this.currentMode = mode;

    // Keep the 3D building transparent as normal with high-tech architectural wireframe edges
    this.glassMaterial.opacity = 0.05;
    if (this.wallEdges) this.wallEdges.visible = true;

    if (mode === 'Flow') {
      this.flowTubeMat.opacity = 0.9;
      this.rejTubeMat.opacity = 0.9;
    } else {
      this.flowTubeMat.opacity = 0.35;
      this.rejTubeMat.opacity = 0.5;
    }

    if (this.dimensionsGroup) {
      this.dimensionsGroup.visible = false;
    }

    const machines = window.factoryApp ? window.factoryApp.machines : (window.INITIAL_MACHINES || []);

    // Update Zone Boundary Outlines and Area Glows
    Object.keys(this.zoneMeshes).forEach(zid => {
      const grp = this.zoneMeshes[zid];
      if (!grp) return;

      if (mode === 'HealthAlarm') {
        const zoneMachines = machines.filter(m => m.zone === zid);
        let avgHealth = 95;
        let isCritical = false;
        let isWarning = false;

        if (zoneMachines.length > 0) {
          avgHealth = Math.round(zoneMachines.reduce((acc, m) => acc + (m.health || 95), 0) / zoneMachines.length);
          isCritical = zoneMachines.some(m => m.status === 'FAULT' || (m.health && m.health < 65));
          isWarning = zoneMachines.some(m => m.status === 'WARNING' || (m.health && m.health < 85));
        }

        // Color coding: if more critical show red, if moderate show amber, if fine show greenish zone outline
        let zoneHex = 0x10b981;
        let glowOpacity = 0.22;
        if (isCritical || avgHealth < 70) {
          zoneHex = 0xef4444; // Critical -> Red
          glowOpacity = 0.38;
        } else if (isWarning || avgHealth < 85) {
          zoneHex = 0xf59e0b; // Moderate / Warning -> Amber
          glowOpacity = 0.28;
        } else {
          zoneHex = 0x10b981; // Fine -> Greenish zone outline
          glowOpacity = 0.20;
        }

        if (grp.userData.outlineLine) {
          grp.userData.outlineLine.material.color.set(zoneHex);
          grp.userData.outlineLine.visible = true;
        }
        if (grp.userData.glowMesh) {
          grp.userData.glowMesh.material.opacity = glowOpacity;
          grp.userData.glowMesh.material.color.set(zoneHex);
        }
      } else {
        // Reset to normal standard yellow perimeter and clear non-selected glow
        if (grp.userData.outlineLine) {
          grp.userData.outlineLine.material.color.set(0xeab308);
          grp.userData.outlineLine.visible = true;
        }
        if (grp.userData.glowMesh) {
          const isSel = (zid === this.selectedZoneId);
          grp.userData.glowMesh.material.opacity = isSel ? 0.35 : 0.0;
          grp.userData.glowMesh.material.color.set(isSel ? 0x00f0ff : 0x000000);
        }
      }
    });

    // Update Machine Sensor Status Lights
    Object.keys(this.machineObjects).forEach(tag => {
      const grp = this.machineObjects[tag];
      const m = grp.userData.machine;
      let hex = 0x10b981;

      if (mode === 'HealthAlarm') {
        const isAlarm = (m.status === 'FAULT' || m.status === 'WARNING' || tag === 'MTR-003' || tag === 'CNC-002');
        if (m.status === 'FAULT' || (m.health && m.health < 65)) {
          hex = 0xef4444; // Critical -> Red
        } else if (m.status === 'WARNING' || (m.health && m.health < 85) || isAlarm) {
          hex = 0xf59e0b; // Warning -> Amber
        } else {
          hex = 0x10b981; // Fine -> Greenish
        }
      } else {
        hex = m.status === 'RUNNING' ? 0x10b981 : m.status === 'WARNING' ? 0xf59e0b : m.status === 'FAULT' ? 0xef4444 : 0x64748b;
      }

      grp.traverse(child => {
        if (child.isMesh && child.geometry && child.geometry.type === "SphereGeometry" && child.material && child.material.type === "MeshBasicMaterial") {
          child.material.color.set(hex);
        }
      });
    });
    this.updatePlcMachineIndicators();
  }

  updatePlcMachineIndicators(runtime = this.plcRuntime) {
    const mode = runtime.mode || 'UNAVAILABLE';
    const productionActive = Boolean(runtime.line_active);
    const states = runtime.machine_states || {};
    const maintenanceZones = runtime.maintenance_zones || {};
    const maintenanceSignature = Object.keys(maintenanceZones).sort()
      .map(zone => `${zone}:${maintenanceZones[zone].shutdown ? 1 : 0}`).join(',');
    const stateSignature = `${this.currentMode}|${mode}|${productionActive}|${maintenanceSignature}|${Object.keys(states).sort().map(tag => `${tag}:${states[tag] ? 1 : 0}`).join(',')}`;
    if (stateSignature === this.lastPlcMachineIndicatorSignature) return;
    this.lastPlcMachineIndicatorSignature = stateSignature;

    Object.entries(this.zoneMeshes || {}).forEach(([zoneId, group]) => {
      const held = Boolean(maintenanceZones[zoneId]?.shutdown);
      group.userData.outlineLine?.material.color.set(held ? 0xef4444 : 0xeab308);
      if (group.userData.glowMesh) {
        group.userData.glowMesh.material.color.set(held ? 0xef4444 : 0x00f0ff);
        group.userData.glowMesh.material.opacity = held ? 0.18 : 0;
      }
      if (group.userData.floorMesh) group.userData.floorMesh.material.opacity = held ? 0.68 : 0.92;
    });

    Object.entries(this.machineObjects).forEach(([tag, group]) => {
      const machine = group.userData.machine;
      const plcMapped = productionActive && Object.prototype.hasOwnProperty.call(states, tag);
      const plcRunning = plcMapped && Boolean(states[tag]);
      if (plcMapped && !group.userData.signalTowers?.length && !group.userData.plcStatusLamp) {
        const height = Array.isArray(machine.dim) && Number.isFinite(Number(machine.dim[2]))
          ? Math.max(Number(machine.dim[2]), 1.4)
          : 1.8;
        const lamp = new THREE.Mesh(
          new THREE.SphereGeometry(0.13, 12, 8),
          new THREE.MeshBasicMaterial({ color: 0x64748b })
        );
        lamp.name = "virtual-plc-run-indicator";
        lamp.position.set(0, height + 0.42, 0);
        group.add(lamp);
        group.userData.plcStatusLamp = lamp;
      }
      group.userData.signalTowers?.forEach(tower => {
        const status = plcMapped && this.currentMode !== 'HealthAlarm'
          ? (plcRunning ? 'RUNNING' : 'STOPPED')
          : tower.sourceStatus;
        const green = status === 'RUNNING';
        const amber = status === 'WARNING';
        const red = status === 'FAULT';
        tower.greenMat.color.set(green ? 0x10b981 : 0x064e3b);
        tower.greenMat.emissive.set(green ? 0x10b981 : 0x000000);
        tower.greenMat.emissiveIntensity = green ? 0.95 : 0;
        tower.amberMat.color.set(amber ? 0xf59e0b : 0x78350f);
        tower.amberMat.emissive.set(amber ? 0xf59e0b : 0x000000);
        tower.amberMat.emissiveIntensity = amber ? 0.95 : 0;
        tower.redMat.color.set(red ? 0xef4444 : 0x7f1d1d);
        tower.redMat.emissive.set(red ? 0xef4444 : 0x000000);
        tower.redMat.emissiveIntensity = red ? 0.95 : 0;
      });
      if (this.currentMode !== 'HealthAlarm') {
        group.traverse(child => {
          if (child.isMesh && child.geometry && child.geometry.type === "SphereGeometry" && child.material && child.material.type === "MeshBasicMaterial") {
            child.material.color.set(plcMapped ? (plcRunning ? 0x10b981 : 0x64748b) : machine.status === 'RUNNING' ? 0x10b981 : machine.status === 'WARNING' ? 0xf59e0b : machine.status === 'FAULT' ? 0xef4444 : 0x64748b);
          }
        });
      }
      if (group.userData.plcStatusLamp) {
        group.userData.plcStatusLamp.material.color.set(plcRunning ? 0x10b981 : 0x334155);
      }
    });
    document.querySelectorAll('[data-plc-state-dot]').forEach(dot => {
      const tag = dot.dataset.plcStateDot;
      const isPlcMapped = productionActive && Object.prototype.hasOwnProperty.call(states, tag);
      const status = isPlcMapped ? (states[tag] ? 'green' : 'grey')
        : this.machineObjects[tag]?.userData.machine.status === 'RUNNING' ? 'green'
          : this.machineObjects[tag]?.userData.machine.status === 'WARNING' ? 'yellow'
            : this.machineObjects[tag]?.userData.machine.status === 'FAULT' ? 'red' : 'grey';
      dot.className = `dot ${status}`;
    });
  }

  // 24. THEME SYNCHRONIZATION (BRIGHT / DARK MODE)
  setTheme(theme) {
    if (theme === 'light') {
      this.scene.background = new THREE.Color(0xe2e8f0);
      this.scene.fog = new THREE.FogExp2(0xe2e8f0, 0.005);
      this.ambientLight.intensity = 2.4;
      this.floorMaterial.roughness = 0.55;
    } else {
      this.scene.background = new THREE.Color(0x06090f);
      this.scene.fog = new THREE.FogExp2(0x06090f, 0.006);
      this.ambientLight.intensity = 1.9;
      this.floorMaterial.roughness = 0.4;
    }
  }

  populateToolbar() {
    const zScroll = document.getElementById('twinQuickZonesScroll');
    if (zScroll) {
      zScroll.innerHTML = FACTORY_ZONES_CONFIG.map(z => `
        <button class="twin-zone-chip" data-zone-id="${z.id}" 
          onclick="if(window.factoryTwin) window.factoryTwin.selectZone('${z.id}', true)"
          onmouseenter="if(window.factoryTwin) window.factoryTwin.hoverZone('${z.id}', true)"
          onmouseleave="if(window.factoryTwin) window.factoryTwin.hoverZone('${z.id}', false)">
          <span class="code" style="color: ${z.hex}">${z.code}</span>
          <span>${z.name}</span>
        </button>
      `).join('');
    }

    const tScroll = document.getElementById('twinQuickTagsScroll');
    if (tScroll) {
      const machines = window.factoryApp ? window.factoryApp.machines : (window.INITIAL_MACHINES || []);
      tScroll.innerHTML = machines.map(m => {
        const dotColor = m.status === 'RUNNING' ? 'green' : m.status === 'WARNING' ? 'yellow' : m.status === 'FAULT' ? 'red' : 'grey';
        return `
          <button class="twin-tag-chip" data-tag="${m.tag}" 
            onclick="if(window.factoryTwin) window.factoryTwin.selectMachine('${m.tag}', false)"
            onmouseenter="if(window.factoryTwin) window.factoryTwin.hoverMachine('${m.tag}', true)"
            onmouseleave="if(window.factoryTwin) window.factoryTwin.hoverMachine('${m.tag}', false)">
            <span class="dot ${dotColor}" data-plc-state-dot="${m.tag}">●</span>
            <span>${m.tag}</span>
          </button>
        `;
      }).join('');
    }
  }

  updateFloatingTags() {
    if (!this.tagsContainer) return;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;

    const camDist = this.camera.position.distanceTo(this.controls.target);
    const isOverview = (camDist > 34 || this.camera.position.y > 25);

    let html = '';

    if (isOverview) {
      // 1. MACRO OVERVIEW: Display Zone markers (A, B, C, D...) with hover enlargement and click selection
      FACTORY_ZONES_CONFIG.forEach(z => {
        const worldPos = new THREE.Vector3(z.x + z.w / 2, 2.6, z.z + z.d / 2);
        worldPos.project(this.camera);

        if (worldPos.z < 1 && worldPos.z > -1) {
          const screenX = (worldPos.x * 0.5 + 0.5) * width;
          const screenY = (-(worldPos.y * 0.5) + 0.5) * height;

          const isSelected = (this.selectedZoneId === z.id || this.selectedZoneId === z.code);

          if (this.currentMode === 'HealthAlarm') {
            const machines = window.factoryApp ? window.factoryApp.machines : (window.INITIAL_MACHINES || []);
            const zMachines = machines.filter(m => m.zone === z.id);
            let avgH = 95;
            let statusText = 'HEALTHY';
            let colorStr = '#10b981';

            if (zMachines.length > 0) {
              avgH = Math.round(zMachines.reduce((acc, m) => acc + (m.health || 95), 0) / zMachines.length);
              if (zMachines.some(m => m.status === 'FAULT' || (m.health && m.health < 65))) {
                statusText = 'CRITICAL';
                colorStr = '#ef4444';
              } else if (zMachines.some(m => m.status === 'WARNING' || (m.health && m.health < 85))) {
                statusText = 'WARNING';
                colorStr = '#f59e0b';
              } else {
                statusText = 'HEALTHY';
                colorStr = '#10b981';
              }
            }

            html += `
              <div class="floating-zone-badge health-alarm-badge ${isSelected ? 'selected' : ''}" 
                style="left: ${screenX}px; top: ${screenY}px; --zone-color: ${colorStr};" 
                onclick="if(window.factoryTwin) window.factoryTwin.selectZone('${z.id}', true)" 
                onmouseenter="if(window.factoryTwin) window.factoryTwin.hoverZone('${z.id}', true)"
                onmouseleave="if(window.factoryTwin) window.factoryTwin.hoverZone('${z.id}', false)"
                title="Zone ${z.code}: ${avgH}% Health - ${statusText} (Click to select & frame)">
                <div class="zone-badge-code" style="background: ${colorStr}; color: #ffffff;">${z.code}</div>
                <div class="zone-badge-body">
                  <div class="zone-badge-title">ZONE ${z.code}: ${avgH}% HEALTH</div>
                  <div class="zone-badge-meta" style="color: ${colorStr}; font-weight: 700;">● ${statusText} (${zMachines.length} assets)</div>
                </div>
              </div>
            `;
          } else if (isSelected) {
            // When a specific zone is selected, display the specific full name of that zone!
            html += `
              <div class="floating-zone-badge selected" 
                style="left: ${screenX}px; top: ${screenY}px; --zone-color: ${z.hex || '#00f0ff'};" 
                onclick="if(window.factoryTwin) window.factoryTwin.selectZone('${z.id}', true)" 
                onmouseenter="if(window.factoryTwin) window.factoryTwin.hoverZone('${z.id}', true)"
                onmouseleave="if(window.factoryTwin) window.factoryTwin.hoverZone('${z.id}', false)"
                title="Zone ${z.code}: ${z.name} (Click to frame)">
                <div class="zone-badge-code" style="background: ${z.hex || '#00f0ff'};">${z.code}</div>
                <div class="zone-badge-body">
                  <div class="zone-badge-title">ZONE ${z.code}: ${z.name}</div>
                  <div class="zone-badge-meta">${z.w}m × ${z.d}m • ${z.area} m² • Click to Frame</div>
                </div>
              </div>
            `;
          } else {
            // Initial view: clean markers A, B, C, D... with hover preview and click selection
            html += `
              <div class="floating-zone-badge marker-only" 
                style="left: ${screenX}px; top: ${screenY}px; --zone-color: ${z.hex || '#00f0ff'};" 
                onclick="if(window.factoryTwin) window.factoryTwin.selectZone('${z.id}', true)" 
                onmouseenter="if(window.factoryTwin) window.factoryTwin.hoverZone('${z.id}', true)"
                onmouseleave="if(window.factoryTwin) window.factoryTwin.hoverZone('${z.id}', false)"
                title="Zone ${z.code}: ${z.name} - Click to select">
                <div class="zone-badge-code">${z.code}</div>
                <div class="zone-marker-hover-tip">ZONE ${z.code}: ${z.name} (Click to inspect)</div>
              </div>
            `;
          }
        }
      });
    } else {
      // 2. DETAILED CLOSE-UP (ZOOMED IN):
      // If a zone is selected, keep an active zone header pill anchored in that zone
      if (this.selectedZoneId) {
        const selZone = FACTORY_ZONES_CONFIG.find(z => z.id === this.selectedZoneId || z.code === this.selectedZoneId);
        if (selZone) {
          const worldPos = new THREE.Vector3(selZone.x + selZone.w / 2, 4.0, selZone.z + selZone.d / 2);
          worldPos.project(this.camera);
          if (worldPos.z < 1 && worldPos.z > -1) {
            const screenX = (worldPos.x * 0.5 + 0.5) * width;
            const screenY = (-(worldPos.y * 0.5) + 0.5) * height;

            if (this.currentMode === 'HealthAlarm') {
              const machines = window.factoryApp ? window.factoryApp.machines : (window.INITIAL_MACHINES || []);
              const zMachines = machines.filter(m => m.zone === selZone.id);
              let avgH = 95;
              let statusText = 'HEALTHY';
              let colorStr = '#10b981';
              if (zMachines.length > 0) {
                avgH = Math.round(zMachines.reduce((acc, m) => acc + (m.health || 95), 0) / zMachines.length);
                if (zMachines.some(m => m.status === 'FAULT' || (m.health && m.health < 65))) {
                  statusText = 'CRITICAL';
                  colorStr = '#ef4444';
                } else if (zMachines.some(m => m.status === 'WARNING' || (m.health && m.health < 85))) {
                  statusText = 'WARNING';
                  colorStr = '#f59e0b';
                } else {
                  statusText = 'HEALTHY';
                  colorStr = '#10b981';
                }
              }

              html += `
                <div class="floating-zone-badge selected active-zone-pill health-alarm-badge" 
                  style="left: ${screenX}px; top: ${screenY}px; --zone-color: ${colorStr};" 
                  onclick="if(window.factoryTwin) window.factoryTwin.selectZone('${selZone.id}', true)"
                  onmouseenter="if(window.factoryTwin) window.factoryTwin.hoverZone('${selZone.id}', true)"
                  onmouseleave="if(window.factoryTwin) window.factoryTwin.hoverZone('${selZone.id}', false)">
                  <div class="zone-badge-code" style="background: ${colorStr}; color: #ffffff;">${selZone.code}</div>
                  <div class="zone-badge-body">
                    <div class="zone-badge-title">ZONE ${selZone.code}: ${avgH}% HEALTH</div>
                    <div class="zone-badge-meta" style="color: ${colorStr}; font-weight: 700;">● ${statusText} • ACTIVE ZONE</div>
                  </div>
                </div>
              `;
            } else {
              html += `
                <div class="floating-zone-badge selected active-zone-pill" 
                  style="left: ${screenX}px; top: ${screenY}px; --zone-color: ${selZone.hex || '#00f0ff'};" 
                  onclick="if(window.factoryTwin) window.factoryTwin.selectZone('${selZone.id}', true)"
                  onmouseenter="if(window.factoryTwin) window.factoryTwin.hoverZone('${selZone.id}', true)"
                  onmouseleave="if(window.factoryTwin) window.factoryTwin.hoverZone('${selZone.id}', false)">
                  <div class="zone-badge-code" style="background: ${selZone.hex || '#00f0ff'};">${selZone.code}</div>
                  <div class="zone-badge-body">
                    <div class="zone-badge-title">ZONE ${selZone.code}: ${selZone.name}</div>
                    <div class="zone-badge-meta">ACTIVE ZONE • ${selZone.w}m × ${selZone.d}m</div>
                  </div>
                </div>
              `;
            }
          }
        }
      }

      // Display tags for machines (Compact tag pill by default; Name & stats ONLY when clicked)
      Object.keys(this.machineObjects).forEach(tag => {
        const grp = this.machineObjects[tag];
        if (!grp) return;

        const m = grp.userData.machine;
        const worldPos = new THREE.Vector3(m.x, (m.y || 0) + (m.dim ? m.dim[2] : 2.0) + 0.75, m.z);
        worldPos.project(this.camera);

        if (worldPos.z < 1 && worldPos.z > -1) {
          const screenX = (worldPos.x * 0.5 + 0.5) * width;
          const screenY = (-(worldPos.y * 0.5) + 0.5) * height;

          const isSelected = (this.selectedMachineTag === m.tag);
          const isHovered = (this.hoveredMachineTag === m.tag);
          const statusClass = (m.status || 'running').toLowerCase();

          if (isSelected) {
            // ONLY SHOW MACHINERY NAME & FULL STATS WHEN CLICKED ON THAT SPECIFIC MACHINERY
            const health = m.health !== undefined ? m.health : 90;
            const days = m.days_until_maintenance !== undefined 
              ? m.days_until_maintenance 
              : (health < 50 ? 0 : health < 70 ? 4 : health < 85 ? 14 : 32);
            const daysPillClass = days <= 1 ? 'maint-crit' : days <= 7 ? 'maint-warn' : '';

            let metric = `Load ${m.load || 65}%`;
            if (tag === 'MTR-003') metric = `Vib 6.8 mm/s`;
            if (m.status === 'FAULT') metric = `FAULT TRIP`;

            html += `
              <div class="floating-tag-badge detailed selected" 
                style="left: ${screenX}px; top: ${screenY}px;" 
                onclick="if(window.factoryTwin) window.factoryTwin.selectMachine('${m.tag}', false)" 
                onmouseenter="if(window.factoryTwin) window.factoryTwin.hoverMachine('${m.tag}', true)"
                onmouseleave="if(window.factoryTwin) window.factoryTwin.hoverMachine('${m.tag}', false)"
                title="Active Selected Machine: ${m.tag}">
                <div class="tag-badge-header">
                  <span style="font-weight: 800; color: #00f0ff;">${m.tag}</span>
                  <span class="tag-badge-status ${statusClass}">● ${m.status}</span>
                </div>
                <div class="tag-badge-name" style="color: #00f0ff; font-weight: 800;">${m.name || m.type}</div>
                <div class="tag-badge-metrics">
                  <span class="metric-pill">Health ${health}%</span>
                  <span class="metric-pill ${daysPillClass}">Due: ${days}d</span>
                  <span class="metric-pill">${metric}</span>
                </div>
              </div>
            `;
          } else {
            // UNSELECTED: Highly visible tag pill. Equipment name ONLY shown when hover on the equipment!
            html += `
              <div class="floating-tag-badge tag-only ${isHovered ? 'hovered' : ''}" 
                style="left: ${screenX}px; top: ${screenY}px;" 
                onclick="if(window.factoryTwin) window.factoryTwin.selectMachine('${m.tag}', false)" 
                onmouseenter="if(window.factoryTwin) window.factoryTwin.hoverMachine('${m.tag}', true)"
                onmouseleave="if(window.factoryTwin) window.factoryTwin.hoverMachine('${m.tag}', false)"
                title="Machine ${m.tag}: ${m.name || m.type} (Click to select & inspect)">
                <div class="tag-badge-header">
                  <span class="tag-badge-code-text">${m.tag}</span>
                  <span class="tag-badge-status ${statusClass}">●</span>
                </div>
                <div class="tag-hover-name">
                  ${m.name || m.type}
                </div>
              </div>
            `;
          }
        }
      });
    }

    this.tagsContainer.innerHTML = html;
  }

  setupResizeHandler() {
    window.addEventListener('resize', () => {
      if (!this.canvas || !this.canvas.parentElement) return;
      const width = this.canvas.parentElement.clientWidth;
      const height = this.canvas.parentElement.clientHeight;
      if (width === 0 || height === 0) return;

      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height);
    });
  }

  syncPlcRuntime() {
    const now = Date.now();
    if (now < this.nextPlcSyncAt || this.plcSyncInFlight) return;
    this.nextPlcSyncAt = now + 250;
    this.plcSyncInFlight = true;

    const zoneBySegment = [
      "ZONE-A", "ZONE-B", "ZONE-B", "ZONE-B", "ZONE-C", "ZONE-C", "ZONE-D", "ZONE-D",
      "ZONE-E", "ZONE-E", "ZONE-F", "ZONE-G", "ZONE-H", "ZONE-I", "ZONE-I", "ZONE-J", "ZONE-K"
    ];
    const capacities = {
      "ZONE-A": 3, "ZONE-B": 6, "ZONE-C": 4, "ZONE-D": 4, "ZONE-E": 5, "ZONE-F": 3,
      "ZONE-G": 3, "ZONE-H": 3, "ZONE-I": 4, "ZONE-J": 3, "ZONE-K": 3, "ZONE-L": 1
    };
    const occupancy = Object.fromEntries(Object.keys(capacities).map(zone => [zone, 0]));
    this.movingProducts.forEach(product => {
      const segment = Math.min(zoneBySegment.length - 1, Math.floor(product.progress * zoneBySegment.length));
      occupancy[zoneBySegment[segment]] += 1;
    });
    const zoneCapacity = Object.fromEntries(
      Object.entries(capacities).map(([zone, limit]) => [zone, occupancy[zone] < limit])
    );
    const zonePresence = Object.fromEntries(
      Object.keys(capacities).map(zone => [zone, occupancy[zone] > 0])
    );
    const completedProducts = this.pendingProductCompletions;
    const completedZoneExits = { ...this.pendingZoneExitCounts };

    fetch("/api/plc/runtime/inputs", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        zone_capacity: zoneCapacity,
        zone_presence: zonePresence,
        zone_occupancy_counts: occupancy,
        zone_exit_counts: completedZoneExits,
        completed_products: completedProducts
      })
    })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || `PLC input API returned HTTP ${response.status}.`);
        const resultRevision = Number(result.state_revision);
        const currentRevision = Number(this.plcRuntime?.state_revision);
        if (!Number.isFinite(resultRevision) || !Number.isFinite(currentRevision)
          || resultRevision >= currentRevision) {
          this.plcRuntime = result;
        }
        this.updatePlcMachineIndicators(this.plcRuntime);
        this.pendingProductCompletions = Math.max(0, this.pendingProductCompletions - completedProducts);
        Object.entries(completedZoneExits).forEach(([zone, count]) => {
          this.pendingZoneExitCounts[zone] = Math.max(0, this.pendingZoneExitCounts[zone] - count);
        });
        this.plcSyncErrorShown = false;
      })
      .catch(error => {
        this.plcRuntime = {
          ...this.plcRuntime,
          outputs: {},
          twin_connected: false
        };
        if (!this.plcSyncErrorShown) {
          console.error("PLC Twin input synchronization failed:", error);
          this.plcSyncErrorShown = true;
        }
      })
      .finally(() => {
        this.plcSyncInFlight = false;
      });
  }

  advanceMaterialFlow() {
    const now = performance.now();
    const delta = Math.min((now - this.lastFlowUpdateAt) / 1000, 1.5);
    this.lastFlowUpdateAt = now;
    if (delta <= 0) return;

    if (this.movingProducts.length > 0) {
      const curve = new THREE.CatmullRomCurve3(this.mainFlowPoints);
      const zoneOutputBySegment = [
        "ZoneA.Run", "ZoneB.Run", "ZoneB.Run", "ZoneB.Run", "ZoneC.Run", "ZoneC.Run",
        "ZoneD.Run", "ZoneD.Run", "ZoneE.Run", "ZoneE.Run", "ZoneF.Run", "ZoneG.Run",
        "ZoneH.Run", "ZoneI.Run", "ZoneI.Run", "ZoneJ.Run", "ZoneK.Run"
      ];
      const zoneBySegment = [
        "ZONE-A", "ZONE-B", "ZONE-B", "ZONE-B", "ZONE-C", "ZONE-C", "ZONE-D", "ZONE-D",
        "ZONE-E", "ZONE-E", "ZONE-F", "ZONE-G", "ZONE-H", "ZONE-I", "ZONE-I", "ZONE-J", "ZONE-K"
      ];
      const plcOwnsFlow = Boolean(this.plcRuntime.line_active);
      let completedProducts = 0;
      const completedZoneExits = {};
      this.movingProducts.forEach(prod => {
        const previousProgress = prod.progress;
        const segment = Math.min(zoneOutputBySegment.length - 1, Math.floor(prod.progress * zoneOutputBySegment.length));
        const zoneId = zoneBySegment[segment];
        const maintenanceHold = Boolean(this.plcRuntime.maintenance_zones?.[zoneId]?.shutdown);
        if (!maintenanceHold && !plcOwnsFlow) {
          prod.progress += delta * 0.009;
        } else if (!maintenanceHold) {
          const output = zoneOutputBySegment[segment];
          if (this.plcRuntime.twin_connected && this.plcRuntime.outputs[output]) {
            prod.progress += delta * 0.009;
          }
        }
        if (prod.progress > 1.0 && !plcOwnsFlow) prod.progress = 0;
        else if (prod.progress > 1.0 && this.plcRuntime.outputs["ZoneK.Run"]) {
          prod.progress = 0;
          if (plcOwnsFlow) {
            completedProducts += 1;
            completedZoneExits["ZONE-K"] = (completedZoneExits["ZONE-K"] || 0) + 1;
          }
        }
        else prod.progress = Math.min(prod.progress, 1.0);

        if (plcOwnsFlow && prod.progress >= previousProgress) {
          const previousSegment = Math.min(zoneBySegment.length - 1, Math.floor(previousProgress * zoneBySegment.length));
          const currentSegment = Math.min(zoneBySegment.length - 1, Math.floor(prod.progress * zoneBySegment.length));
          for (let segment = previousSegment + 1; segment <= currentSegment; segment++) {
            const fromZone = zoneBySegment[segment - 1];
            const toZone = zoneBySegment[segment];
            if (fromZone !== toZone) {
              completedZoneExits[fromZone] = (completedZoneExits[fromZone] || 0) + 1;
            }
          }
        }

        const pt = curve.getPoint(prod.progress);
        prod.position.set(pt.x, 1.45, pt.z);
        const tangent = curve.getTangent(prod.progress);
        prod.rotation.y = -Math.atan2(tangent.z, tangent.x);

        if (prod.progress < 4 / 17) {
          if (prod.rawBillet) prod.rawBillet.visible = true;
          if (prod.machinedPart) prod.machinedPart.visible = false;
          if (prod.packagedBox) prod.packagedBox.visible = false;
        } else if (prod.progress < 14 / 17) {
          if (prod.rawBillet) prod.rawBillet.visible = false;
          if (prod.machinedPart) prod.machinedPart.visible = true;
          if (prod.packagedBox) prod.packagedBox.visible = false;
        } else {
          if (prod.rawBillet) prod.rawBillet.visible = false;
          if (prod.machinedPart) prod.machinedPart.visible = false;
          if (prod.packagedBox) prod.packagedBox.visible = true;
        }
      });
      this.pendingProductCompletions += completedProducts;
      Object.entries(completedZoneExits).forEach(([zone, count]) => {
        this.pendingZoneExitCounts[zone] += count;
      });
    }

    if (this.rejectProducts.length > 0) {
      const rejCurve = new THREE.CatmullRomCurve3(this.rejectFlowPoints);
      this.rejectProducts.forEach(rProd => {
        const maintenanceHold = Boolean(this.plcRuntime.maintenance_zones?.["ZONE-D"]?.shutdown);
        const rejectFlowEnabled = !this.plcRuntime.line_active
          || (this.plcRuntime.twin_connected && this.plcRuntime.outputs["ZoneD.RejectRun"]);
        if (!maintenanceHold && rejectFlowEnabled) {
          rProd.progress += delta * 0.012;
          if (rProd.progress > 1.0) rProd.progress = 0;
        } else {
          rProd.progress = Math.min(rProd.progress, 1.0);
        }
        const pt = rejCurve.getPoint(rProd.progress);
        rProd.position.set(pt.x, 1.45, pt.z);
      });
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const delta = 0.016;
    if (this.isCameraTransitioning) {
      this.cameraAnimProgress += delta * 2.2;
      if (this.cameraAnimProgress >= 1) {
        this.cameraAnimProgress = 1;
        this.isCameraTransitioning = false;
      }
      const t = 1 - Math.pow(1 - this.cameraAnimProgress, 3);
      this.camera.position.lerpVectors(this.cameraStartPos, this.cameraTargetPos, t);
      this.controls.target.lerpVectors(this.controlsStartPos, this.controlsTargetPos, t);
    }

    // Automatically synchronize navigation mode with camera zoom distance
    const camDist = this.camera.position.distanceTo(this.controls.target);
    const isZoomedIn = (camDist <= 30 && this.camera.position.y <= 23);
    if (!this.manualNavModeOverride) {
      const targetMode = isZoomedIn ? 'SLIDE' : 'ORBIT';
      if (this.currentNavMode !== targetMode) {
        this.setNavigationMode(targetMode, false);
      }
    }

    this.controls.update();

    const time = Date.now() * 0.002;
    if (this.animatedMachines && this.animatedMachines.length > 0) {
      this.animatedMachines.forEach(am => {
        const plcStates = this.plcRuntime.machine_states || {};
        const machineZone = this.machineObjects[am.tag]?.userData.machine?.zone;
        if (this.plcRuntime.maintenance_zones?.[machineZone]?.shutdown) return;
        const plcControlsMachine = Boolean(this.plcRuntime.line_active)
          && Object.prototype.hasOwnProperty.call(plcStates, am.tag);
        if (plcControlsMachine && !plcStates[am.tag]) return;
        let nearestProd = null;
        let minDist = 999;
        if (this.movingProducts && this.movingProducts.length > 0 && am.meshGroup) {
          const mx = am.meshGroup.position.x;
          const mz = am.meshGroup.position.z;
          for (let i = 0; i < this.movingProducts.length; i++) {
            const p = this.movingProducts[i];
            const d = Math.hypot(p.position.x - mx, p.position.z - mz);
            if (d < minDist) {
              minDist = d;
              nearestProd = p;
            }
          }
        }

        let nearestReject = null;
        let minRejectDist = 999;
        if (this.rejectProducts && this.rejectProducts.length > 0 && am.meshGroup) {
          const mx = am.meshGroup.position.x;
          const mz = am.meshGroup.position.z;
          for (let i = 0; i < this.rejectProducts.length; i++) {
            const rp = this.rejectProducts[i];
            const d = Math.hypot(rp.position.x - mx, rp.position.z - mz);
            if (d < minRejectDist) {
              minRejectDist = d;
              nearestReject = rp;
            }
          }
        }

        am.update(
          time,
          nearestProd,
          minDist,
          nearestReject,
          minRejectDist,
          plcControlsMachine ? Boolean(plcStates[am.tag]) : undefined
        );
      });
    }

    // Smoothly enlarge and restore zone outline on hover
    if (this.zoneMeshes) {
      Object.keys(this.zoneMeshes).forEach(zid => {
        const grp = this.zoneMeshes[zid];
        if (!grp || !grp.userData.outlineLine) return;
        const isHovered = (zid === this.hoveredZoneId);
        const targetScale = isHovered ? 1.05 : 1.0;
        const curScale = grp.userData.outlineLine.scale.x;
        if (Math.abs(curScale - targetScale) > 0.001) {
          const nextScale = THREE.MathUtils.lerp(curScale, targetScale, 0.25);
          grp.userData.outlineLine.scale.set(nextScale, isHovered ? 1.6 : 1.0, nextScale);
          if (grp.userData.glowMesh) {
            grp.userData.glowMesh.scale.set(nextScale, nextScale, nextScale);
          }
        }
      });
    }

    this.updateFloatingTags();
    this.renderer.render(this.scene, this.camera);
  }
}

// Global Exports
window.FactoryDigitalTwin = FactoryDigitalTwin;
window.MachinePreview3D = MachinePreview3D;
