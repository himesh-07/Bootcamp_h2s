// Mock heavy vehicle database and state simulator for the Raipur-Bhilai NH-53 industrial corridor.
// Cargo materials: Coal, Iron Ore, Cement, Slag, Fly Ash.
// Route: Raipur Tatibandh (x: 0) <-> Kumhari (x: 0.4) <-> Charoda (x: 0.7) <-> Bhilai Power House (x: 1.0)

const MATERIALS = ["Iron Ore", "Coal", "Cement", "Slag/Flyash"];
const OPERATORS = [
  "Bhilai Logi-Trans",
  "Raipur Freight Corp",
  "Chhattisgarh Mining Carrier",
  "Deccan Minerals Transport",
  "Mahanadi Haulers",
  "Aman Roadways CG",
  "Steel City Fleet"
];

// Initial vehicles list
let vehicles = [
  {
    id: "CG-04-JD-1829",
    operator: "Bhilai Logi-Trans",
    material: "Coal",
    speed: 45, // km/h
    tarpCoverage: 95, // %
    hasShield: true,
    shieldHeight: 0.8,
    shieldAngle: 35,
    shieldMaterial: "aluminum",
    gapSeal: true,
    vortexGenerators: false,
    progress: 0.12, // 0 to 1 along highway
    direction: 1, // 1: Raipur -> Bhilai, -1: Bhilai -> Raipur
    baseDustLevel: 15, // mg/m3
    alerts: []
  },
  {
    id: "CG-07-C-7301",
    operator: "Raipur Freight Corp",
    material: "Iron Ore",
    speed: 58,
    tarpCoverage: 60, // Violating
    hasShield: false,
    shieldHeight: 0,
    shieldAngle: 0,
    progress: 0.42,
    direction: 1,
    baseDustLevel: 85,
    alerts: []
  },
  {
    id: "CG-04-MT-8842",
    operator: "Chhattisgarh Mining Carrier",
    material: "Slag/Flyash",
    speed: 38,
    tarpCoverage: 100,
    hasShield: true,
    shieldHeight: 0.9,
    shieldAngle: 30,
    shieldMaterial: "polycarbonate",
    gapSeal: true,
    vortexGenerators: true,
    progress: 0.76,
    direction: -1,
    baseDustLevel: 8,
    alerts: []
  },
  {
    id: "CG-07-LH-0294",
    operator: "Mahanadi Haulers",
    material: "Cement",
    speed: 62, // Speed violation
    tarpCoverage: 80, // Warning
    hasShield: false,
    shieldHeight: 0,
    shieldAngle: 0,
    progress: 0.28,
    direction: -1,
    baseDustLevel: 55,
    alerts: []
  },
  {
    id: "CG-04-PE-5612",
    operator: "Aman Roadways CG",
    material: "Coal",
    speed: 52,
    tarpCoverage: 90,
    hasShield: true,
    shieldHeight: 0.7,
    shieldAngle: 40,
    shieldMaterial: "fiberglass",
    gapSeal: false,
    vortexGenerators: false,
    progress: 0.55,
    direction: 1,
    baseDustLevel: 22,
    alerts: []
  },
  {
    id: "CG-07-X-9904",
    operator: "Steel City Fleet",
    material: "Iron Ore",
    speed: 48,
    tarpCoverage: 35, // Severe violation
    hasShield: false,
    shieldHeight: 0,
    shieldAngle: 0,
    progress: 0.88,
    direction: 1,
    baseDustLevel: 120,
    alerts: []
  },
  {
    id: "CG-04-KL-3310",
    operator: "Deccan Minerals Transport",
    material: "Cement",
    speed: 40,
    tarpCoverage: 98,
    hasShield: true,
    shieldHeight: 0.85,
    shieldAngle: 35,
    shieldMaterial: "aluminum",
    gapSeal: true,
    vortexGenerators: true,
    progress: 0.33,
    direction: -1,
    baseDustLevel: 5,
    alerts: []
  },
  {
    id: "CG-07-K-4456",
    operator: "Bhilai Logi-Trans",
    material: "Slag/Flyash",
    speed: 59,
    tarpCoverage: 85,
    hasShield: true,
    shieldHeight: 0.5,
    shieldAngle: 50,
    shieldMaterial: "fiberglass",
    gapSeal: false,
    vortexGenerators: false,
    progress: 0.64,
    direction: -1,
    baseDustLevel: 28,
    alerts: []
  }
];

// Generate dynamic vehicle data
export function initializeVehicles() {
  // Add some more vehicles to fill out the corridor (target 12-15 vehicles total)
  for (let i = 0; i < 6; i++) {
    const isCompliant = Math.random() > 0.4;
    const material = MATERIALS[Math.floor(Math.random() * MATERIALS.length)];
    const id = `CG-${Math.random() > 0.5 ? "04" : "07"}-${String.fromCharCode(65 + Math.floor(Math.random() * 26))}${String.fromCharCode(65 + Math.floor(Math.random() * 26))}-${1000 + Math.floor(Math.random() * 9000)}`;
    
    vehicles.push({
      id: id,
      operator: OPERATORS[Math.floor(Math.random() * OPERATORS.length)],
      material: material,
      speed: 30 + Math.floor(Math.random() * 35),
      tarpCoverage: isCompliant ? 90 + Math.floor(Math.random() * 11) : 40 + Math.floor(Math.random() * 45),
      hasShield: isCompliant,
      shieldHeight: isCompliant ? 0.6 + Math.random() * 0.5 : 0,
      shieldAngle: isCompliant ? 25 + Math.floor(Math.random() * 25) : 0,
      shieldMaterial: isCompliant ? ["aluminum", "polycarbonate", "fiberglass"][Math.floor(Math.random() * 3)] : null,
      gapSeal: isCompliant && Math.random() > 0.3,
      vortexGenerators: isCompliant && Math.random() > 0.5,
      progress: Math.random(),
      direction: Math.random() > 0.5 ? 1 : -1,
      baseDustLevel: isCompliant ? 5 + Math.random() * 10 : 60 + Math.random() * 50,
      alerts: []
    });
  }
  return vehicles;
}

export function getVehicles() {
  return vehicles;
}

// Calculate Aeroshield dust mitigation efficiency based on parameters
export function calculateShieldEfficiency(height, angle, gapSeal, vortexGenerators) {
  if (height === 0) return 0;
  
  // Height peaks around 0.8m - 1.1m (standard cargo cabin overlap)
  let heightFactor = 1.0 - Math.abs(height - 0.9) * 0.4;
  heightFactor = Math.max(0.4, Math.min(1.0, heightFactor));

  // Deflector angle peaks around 35 - 42 degrees
  let angleFactor = 1.0 - Math.abs(angle - 38) * 0.015;
  angleFactor = Math.max(0.5, Math.min(1.0, angleFactor));

  // Gap seal adds 12% benefit by avoiding trailing vortex pull
  const sealFactor = gapSeal ? 0.12 : 0;

  // Vortex generators add 5% drag/dust relief
  const vgFactor = vortexGenerators ? 0.05 : 0;

  // Base maximum efficiency is 95%
  let totalEfficiency = 0.78 * heightFactor * angleFactor + sealFactor + vgFactor;
  return Math.min(0.96, Math.max(0.2, totalEfficiency));
}

// Calculate drag coefficient reduction
export function calculateDragReduction(height, angle, gapSeal, vortexGenerators) {
  if (height === 0) return 0;
  let heightFactor = 1.0 - Math.abs(height - 0.85) * 0.35;
  let angleFactor = 1.0 - Math.abs(angle - 35) * 0.02;
  const sealFactor = gapSeal ? 0.08 : 0;
  const vgFactor = vortexGenerators ? 0.04 : 0;

  let totalDragReduction = 0.20 * heightFactor * angleFactor + sealFactor + vgFactor;
  return Math.min(0.32, Math.max(0.05, totalDragReduction));
}

// Calculate local vehicle dust index (PM10 output in ug/m3 nearby)
export function getVehicleDustIndex(vehicle) {
  // Speed multiplies dust shear from cargo bed quadratically
  const speedFactor = Math.pow(vehicle.speed / 40, 1.8);
  
  // Cargo type multiplier
  let cargoMultiplier = 1.0;
  if (vehicle.material === "Iron Ore") cargoMultiplier = 1.4;
  if (vehicle.material === "Coal") cargoMultiplier = 1.25;
  if (vehicle.material === "Cement") cargoMultiplier = 1.5; // Cement dust is extremely volatile
  if (vehicle.material === "Slag/Flyash") cargoMultiplier = 1.35;

  // Tarp cover effectiveness
  const tarpDeficit = (100 - vehicle.tarpCoverage) / 100; // 0 = fully covered, 1 = open bed
  const tarpMultiplier = 0.05 + tarpDeficit * 0.95; // covered has 5% residual leakage

  // Shield effectiveness
  let shieldMultiplier = 1.0;
  if (vehicle.hasShield) {
    const shieldEff = calculateShieldEfficiency(
      vehicle.shieldHeight,
      vehicle.shieldAngle,
      vehicle.gapSeal,
      vehicle.vortexGenerators
    );
    shieldMultiplier = 1.0 - shieldEff;
  }

  // Final dust index (simulated PM10 sensor reading near vehicle in mg/m3)
  const dustIndex = 150 * cargoMultiplier * speedFactor * tarpMultiplier * shieldMultiplier;
  
  return Math.max(2.5, Math.round(dustIndex));
}

// Get vehicle compliance classification
export function getComplianceStatus(vehicle) {
  const dustIndex = getVehicleDustIndex(vehicle);
  
  if (vehicle.speed > 55 || vehicle.tarpCoverage < 70 || dustIndex > 150) {
    return { status: "violating", text: "Violation" };
  } else if (vehicle.speed > 48 || vehicle.tarpCoverage < 90 || dustIndex > 65) {
    return { status: "warning", text: "Warning" };
  } else {
    return { status: "compliant", text: "Compliant" };
  }
}

// Update dumper state along the road
export function updateVehicles(deltaTime, simSpeed, onAlertCreated) {
  vehicles.forEach(vehicle => {
    // 1. Move vehicle
    // Progress increment based on speed and simulator scaling
    const speedMS = (vehicle.speed * 1000) / 3600; // m/s
    const scaleFactor = 0.00008 * simSpeed; // adjust movement rate
    vehicle.progress += vehicle.direction * speedMS * scaleFactor * deltaTime;

    // Flip direction if endpoint reached
    if (vehicle.progress >= 1.0) {
      vehicle.progress = 1.0;
      vehicle.direction = -1;
    } else if (vehicle.progress <= 0) {
      vehicle.progress = 0;
      vehicle.direction = 1;
    }

    // 2. Slow variations in speed
    if (Math.random() < 0.02) {
      vehicle.speed = Math.max(30, Math.min(75, vehicle.speed + (Math.random() > 0.5 ? 4 : -4)));
    }

    // 3. Slow fluctuations in tarp coverage (simulates shifting cover or load settled)
    if (Math.random() < 0.01 && vehicle.tarpCoverage < 100) {
      vehicle.tarpCoverage = Math.max(20, Math.min(100, vehicle.tarpCoverage + (Math.random() > 0.5 ? 3 : -3)));
    }

    // 4. Compliance alert triggers
    const compliance = getComplianceStatus(vehicle);
    const hasActiveSpeedAlert = vehicle.alerts.includes("SPEED");
    const hasActiveTarpAlert = vehicle.alerts.includes("TARP");
    const hasActiveDustAlert = vehicle.alerts.includes("DUST");

    if (compliance.status === "violating") {
      if (vehicle.speed > 55 && !hasActiveSpeedAlert) {
        vehicle.alerts.push("SPEED");
        onAlertCreated({
          type: "SPEED",
          level: "danger",
          title: `Speed Limit Violation: ${vehicle.id}`,
          desc: `${vehicle.operator} truck traveling at ${vehicle.speed} km/h (Limit: 50 km/h) near ${getNearestTownName(vehicle.progress)}.`,
          vehicleId: vehicle.id,
          timestamp: new Date().toLocaleTimeString()
        });
      }
      
      if (vehicle.tarpCoverage < 70 && !hasActiveTarpAlert) {
        vehicle.alerts.push("TARP");
        onAlertCreated({
          type: "TARP",
          level: "danger",
          title: `Loose Cargo/No Tarp Cover: ${vehicle.id}`,
          desc: `Tarp coverage index fell to ${vehicle.tarpCoverage}% on ${vehicle.material} cargo (Operator: ${vehicle.operator}).`,
          vehicleId: vehicle.id,
          timestamp: new Date().toLocaleTimeString()
        });
      }

      const dustIndex = getVehicleDustIndex(vehicle);
      if (dustIndex > 150 && !hasActiveDustAlert) {
        vehicle.alerts.push("DUST");
        onAlertCreated({
          type: "DUST",
          level: "danger",
          title: `Excessive Fugitive Dust Emission: ${vehicle.id}`,
          desc: `Sensor reading at ${dustIndex} µg/m³ near dumper. Tarp: ${vehicle.tarpCoverage}%, Aeroshield: ${vehicle.hasShield ? "Fitted" : "None"}.`,
          vehicleId: vehicle.id,
          timestamp: new Date().toLocaleTimeString()
        });
      }
    } else if (compliance.status === "compliant") {
      // Clear alerts if compliant
      vehicle.alerts = [];
    }
  });

  return vehicles;
}

export function getNearestTownName(progress) {
  if (progress < 0.1) return "Raipur Tatibandh Gate";
  if (progress < 0.25) return "Sarona Bypass";
  if (progress < 0.5) return "Kumhari Industrial Zone";
  if (progress < 0.75) return "Charoda Rail Yard";
  if (progress < 0.9) return "Bhilai Steel gate";
  return "Bhilai Power House Crossing";
}
