// Custom interactive Canvas-based highway simulator map along the Raipur-Bhilai NH-53.
import { getVehicleDustIndex, getComplianceStatus, getNearestTownName } from './vehicles.js';

let canvas, ctx;
let vehiclesList = [];
let iotNodes = [
  { name: "Tatibandh Junction Node", progress: 0.05, aqi: 184, pm10: 168, pm25: 72, lastActive: "Active" },
  { name: "Sarona Bypass Node", progress: 0.22, aqi: 135, pm10: 121, pm25: 55, lastActive: "Active" },
  { name: "Kumhari Toll Plaza Node", progress: 0.45, aqi: 242, pm10: 228, pm25: 98, lastActive: "Active" },
  { name: "Charoda Overbridge Node", progress: 0.70, aqi: 120, pm10: 104, pm25: 42, lastActive: "Active" },
  { name: "BSP Gate-4 Node", progress: 0.86, aqi: 198, pm10: 176, pm25: 84, lastActive: "Active" },
  { name: "Bhilai Power House Node", progress: 0.95, aqi: 110, pm10: 92, pm25: 38, lastActive: "Active" }
];

// Dust particles emitted by dumpers
let dustParticles = [];
// Airflow streamline indicators for compliant trucks
let flowStreamlines = [];

let selectedElement = null; // { type: 'vehicle' | 'node', data: obj }
let tooltipElement = null;

export function initMap(canvasId, tooltipId) {
  canvas = document.getElementById(canvasId);
  tooltipElement = document.getElementById(tooltipId);
  if (!canvas) return;

  ctx = canvas.getContext('2d');
  
  // Resize canvas to match display size
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // Set up mouse interaction
  canvas.addEventListener('click', handleCanvasClick);
  canvas.addEventListener('mousemove', handleCanvasHover);

  // Initialize some custom dust particles
  for (let i = 0; i < 150; i++) {
    dustParticles.push(createParticle(Math.random() * canvas.width, Math.random() * canvas.height, true));
  }
}

function resizeCanvas() {
  const rect = canvas.parentNode.getBoundingClientRect();
  canvas.width = rect.width * window.devicePixelRatio;
  canvas.height = rect.height * window.devicePixelRatio;
  canvas.style.width = rect.width + 'px';
  canvas.style.height = rect.height + 'px';
  ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
}

function createParticle(x, y, isStatic = false, baseSpeed = 1) {
  return {
    x: x,
    y: y,
    size: 1 + Math.random() * 4,
    alpha: Math.random() * 0.4 + 0.1,
    vx: isStatic ? -(0.2 + Math.random() * 0.5) : -(1.5 + Math.random() * 2) * baseSpeed,
    vy: (Math.random() - 0.5) * 0.8,
    life: isStatic ? 100 : 20 + Math.random() * 30,
    maxLife: isStatic ? 100 : 50,
    color: Math.random() > 0.4 ? 'rgba(165, 140, 120,' : 'rgba(120, 120, 120,' // brown or gray
  };
}

function emitDust(x, y, intensity) {
  const count = Math.min(3, Math.ceil(intensity / 30));
  for (let i = 0; i < count; i++) {
    dustParticles.push(createParticle(x, y + (Math.random() - 0.5) * 10, false, intensity / 50));
  }
}

// Draw the entire simulation frame
export function drawMap(vehicles, simSpeed) {
  if (!canvas || !ctx) return;
  
  vehiclesList = vehicles;
  const width = canvas.width / window.devicePixelRatio;
  const height = canvas.height / window.devicePixelRatio;

  // Clear background
  ctx.fillStyle = '#0b0d11';
  ctx.fillRect(0, 0, width, height);

  // Draw grid background
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.015)';
  ctx.lineWidth = 1;
  const gridSize = 40;
  for (let x = 0; x < width; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Draw NH-53 highway lanes
  const roadY = height * 0.55;
  const roadThickness = 48;

  // Draw road shoulder
  ctx.fillStyle = '#15181e';
  ctx.fillRect(0, roadY - roadThickness/2, width, roadThickness);
  
  // Draw road asphalt lanes
  ctx.fillStyle = '#1e232b';
  ctx.fillRect(0, roadY - roadThickness/2 + 4, width, roadThickness - 8);

  // Draw highway median divider (double yellow line style or dash)
  ctx.strokeStyle = '#2d3748';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, roadY - 1);
  ctx.lineTo(width, roadY - 1);
  ctx.moveTo(0, roadY + 1);
  ctx.lineTo(width, roadY + 1);
  ctx.stroke();

  // Draw lane stripes (top lane, bottom lane dash)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 1;
  ctx.setLineDash([12, 18]);
  ctx.beginPath();
  ctx.moveTo(0, roadY - roadThickness/4);
  ctx.lineTo(width, roadY - roadThickness/4);
  ctx.moveTo(0, roadY + roadThickness/4);
  ctx.lineTo(width, roadY + roadThickness/4);
  ctx.stroke();
  ctx.setLineDash([]); // Reset line dash

  // Draw highway borders/barrier lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, roadY - roadThickness/2);
  ctx.lineTo(width, roadY - roadThickness/2);
  ctx.moveTo(0, roadY + roadThickness/2);
  ctx.lineTo(width, roadY + roadThickness/2);
  ctx.stroke();

  // Draw town checkpoints / labels
  const towns = [
    { name: "Raipur Tatibandh", progress: 0.05 },
    { name: "Kumhari", progress: 0.45 },
    { name: "Charoda Bypass", progress: 0.70 },
    { name: "Bhilai Power House", progress: 0.95 }
  ];

  towns.forEach(town => {
    const townX = town.progress * width;
    
    // Draw sign pole & sign
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(townX, roadY - roadThickness/2 - 12);
    ctx.lineTo(townX, roadY - roadThickness/2);
    ctx.stroke();

    ctx.fillStyle = '#0f1217';
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(townX - 50, roadY - roadThickness/2 - 32, 100, 20, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(0, 229, 255, 0.8)';
    ctx.font = 'bold 9px "Space Grotesk"';
    ctx.textAlign = 'center';
    ctx.fillText(town.name.toUpperCase(), townX, roadY - roadThickness/2 - 19);
  });

  // Industrial landmarks background shapes (e.g. BSP factory chimneys)
  drawBSPIndustrialZone(width, roadY - 70);

  // Update & Draw Dust Particles
  updateDustParticles(width, roadY, roadThickness);

  // Draw IoT Monitoring Nodes
  iotNodes.forEach(node => {
    const nodeX = node.progress * width;
    const nodeY = roadY - roadThickness/2 - 45;

    // Pulse animation based on local AQI
    const time = Date.now() * 0.003;
    const pulseRad = 6 + Math.sin(time) * 4;
    const isCritical = node.pm10 > 150;
    const pulseColor = isCritical ? 'rgba(255, 74, 74, ' : 'rgba(0, 229, 255, ';

    ctx.beginPath();
    ctx.arc(nodeX, nodeY, pulseRad, 0, Math.PI * 2);
    ctx.fillStyle = `${pulseColor}0.15)`;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(nodeX, nodeY, 4, 0, Math.PI * 2);
    ctx.fillStyle = isCritical ? 'var(--color-danger)' : 'var(--color-info)';
    ctx.fill();

    // Node frame
    ctx.strokeStyle = isCritical ? 'rgba(255, 74, 74, 0.3)' : 'rgba(0, 229, 255, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(nodeX, nodeY + 4);
    ctx.lineTo(nodeX, roadY - roadThickness/2 - 2);
    ctx.stroke();

    // Small telemetry box
    ctx.fillStyle = 'rgba(15, 18, 23, 0.85)';
    ctx.strokeStyle = isCritical ? 'rgba(255, 74, 74, 0.2)' : 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(nodeX - 25, nodeY - 26, 50, 18, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isCritical ? 'var(--color-danger)' : 'var(--text-main)';
    ctx.font = 'bold 9px "Space Grotesk"';
    ctx.textAlign = 'center';
    ctx.fillText(`${node.pm10} µg`, nodeX, nodeY - 14);

    // Selected node indicator
    if (selectedElement && selectedElement.type === 'node' && selectedElement.data.name === node.name) {
      ctx.strokeStyle = 'var(--color-info)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(nodeX, nodeY, 15, 0, Math.PI * 2);
      ctx.stroke();
    }
  });

  // Dynamic IoT Node AQI calculations based on nearby traffic emissions
  calculateLocalNodeAQI(vehicles);

  // Draw Vehicles
  vehicles.forEach(vehicle => {
    const truckX = vehicle.progress * width;
    // Lane allocation: Eastbound (direction 1) drives on top lane, Westbound (-1) on bottom lane
    const laneOffset = vehicle.direction === 1 ? -roadThickness/4 : roadThickness/4;
    const truckY = roadY + laneOffset;

    const compliance = getComplianceStatus(vehicle);
    const dustIndex = getVehicleDustIndex(vehicle);

    // Emitting dust trail
    if (dustIndex > 10) {
      emitDust(truckX - vehicle.direction * 15, truckY, dustIndex);
    }

    // Vehicle Drawing: Core cabin & bed
    ctx.save();
    ctx.translate(truckX, truckY);
    ctx.scale(vehicle.direction, 1); // Flip if westbound

    // Vehicle silhouette color
    let primaryColor = '#4a5568';
    let complianceGlowColor = 'rgba(255, 255, 255, 0.1)';

    if (compliance.status === 'compliant') {
      primaryColor = '#10b981';
      complianceGlowColor = 'rgba(5, 255, 176, 0.15)';
    } else if (compliance.status === 'warning') {
      primaryColor = '#f59e0b';
      complianceGlowColor = 'rgba(255, 183, 0, 0.15)';
    } else if (compliance.status === 'violating') {
      primaryColor = '#ef4444';
      complianceGlowColor = 'rgba(255, 74, 74, 0.25)';
    }

    // Selection Glow Ring
    if (selectedElement && selectedElement.type === 'vehicle' && selectedElement.data.id === vehicle.id) {
      ctx.strokeStyle = 'var(--color-info)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.stroke();
      
      // Selected label overlay
      ctx.fillStyle = 'rgba(0, 229, 255, 0.2)';
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
    }

    // 1. Aerodynamic streamline vectors (if fitted with aeroshield and moving)
    if (vehicle.hasShield && compliance.status === 'compliant') {
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-25, -12);
      ctx.bezierCurveTo(-15, -16, 5, -16, 20, -10);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-28, -8);
      ctx.bezierCurveTo(-18, -12, 5, -12, 18, -6);
      ctx.stroke();
    }

    // 2. Draw Truck Chassis (Black steel bar)
    ctx.fillStyle = '#171923';
    ctx.fillRect(-18, 3, 34, 4);

    // 3. Draw Cargo Bed
    ctx.fillStyle = primaryColor;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-16, -6, 22, 9, 1);
    ctx.fill();
    ctx.stroke();

    // 4. Cargo cargo piles (if coal/ore) represented as texturish bumps
    if (vehicle.material === "Iron Ore" || vehicle.material === "Coal") {
      ctx.fillStyle = vehicle.material === "Iron Ore" ? '#742a2a' : '#2d3748';
      ctx.beginPath();
      ctx.arc(-10, -5, 4, 0, Math.PI * 2);
      ctx.arc(-3, -5, 5, 0, Math.PI * 2);
      ctx.arc(3, -5, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tarp overlay if covered
    if (vehicle.tarpCoverage > 0) {
      // Draw blue or green tarp cover
      ctx.fillStyle = compliance.status === 'compliant' ? 'rgba(5, 150, 105, 0.9)' : 'rgba(59, 130, 246, 0.8)';
      ctx.beginPath();
      const coverageHeight = -6 - (vehicle.tarpCoverage / 100) * 1.5;
      ctx.roundRect(-16.5, coverageHeight, (23 * vehicle.tarpCoverage)/100, 2.5, 1);
      ctx.fill();
    }

    // 5. Draw Truck Cabin
    ctx.fillStyle = '#3a4454';
    ctx.beginPath();
    ctx.roundRect(7, -8, 9, 11, 2);
    ctx.fill();

    // Cabin glass
    ctx.fillStyle = 'rgba(0, 229, 255, 0.5)';
    ctx.fillRect(11, -7, 4, 4);

    // 6. Draw Aeroshield (fitted on cabin roof)
    if (vehicle.hasShield) {
      ctx.strokeStyle = '#00ffd8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      // Line bending backward/upward based on parameters
      ctx.moveTo(6, -8);
      ctx.lineTo(8 - (vehicle.shieldHeight * 3), -8 - (vehicle.shieldHeight * 5));
      ctx.stroke();
    }

    // 7. Wheels
    ctx.fillStyle = '#0d0d0d';
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    
    ctx.beginPath();
    ctx.arc(-12, 7, 4, 0, Math.PI * 2);
    ctx.arc(-3, 7, 4, 0, Math.PI * 2);
    ctx.arc(10, 7, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // Text Label above truck
    ctx.fillStyle = compliance.status === 'violating' ? 'var(--color-danger)' : 'var(--text-main)';
    ctx.font = 'bold 9px "Space Grotesk"';
    ctx.textAlign = 'center';
    ctx.fillText(`${vehicle.id.slice(0, 6)}..`, truckX, truckY - 14);
  });
}

function drawBSPIndustrialZone(width, groundY) {
  // Bhilai Steel Plant silhouette in background (around x = 75%-90%)
  const bspStart = width * 0.76;
  const bspEnd = width * 0.92;

  ctx.fillStyle = 'rgba(15, 20, 28, 0.35)';
  ctx.beginPath();
  
  // Chimneys & blast furnaces
  ctx.moveTo(bspStart, groundY);
  ctx.lineTo(bspStart + 15, groundY - 25);
  ctx.lineTo(bspStart + 22, groundY - 25);
  ctx.lineTo(bspStart + 22, groundY);

  // Chimney 1
  ctx.lineTo(bspStart + 35, groundY);
  ctx.lineTo(bspStart + 35, groundY - 45);
  ctx.lineTo(bspStart + 40, groundY - 45);
  ctx.lineTo(bspStart + 40, groundY);

  // Large boiler tank
  ctx.lineTo(bspStart + 50, groundY);
  ctx.arc(bspStart + 65, groundY - 10, 20, Math.PI, 0, false);
  
  // Chimney 2
  ctx.lineTo(bspStart + 90, groundY);
  ctx.lineTo(bspStart + 92, groundY - 60);
  ctx.lineTo(bspStart + 97, groundY - 60);
  ctx.lineTo(bspStart + 99, groundY);

  // Factory roof outline
  ctx.lineTo(bspStart + 120, groundY);
  ctx.lineTo(bspStart + 125, groundY - 15);
  ctx.lineTo(bspStart + 135, groundY - 15);
  ctx.lineTo(bspStart + 140, groundY - 30);
  ctx.lineTo(bspStart + 150, groundY - 15);
  ctx.lineTo(bspStart + 160, groundY - 15);
  
  ctx.lineTo(bspEnd, groundY);
  ctx.closePath();
  ctx.fill();

  // Subtle orange flame from chimney 2
  const time = Date.now() * 0.01;
  const flameH = 6 + Math.sin(time) * 4;
  ctx.fillStyle = 'rgba(255, 115, 0, 0.4)';
  ctx.beginPath();
  ctx.arc(bspStart + 94.5, groundY - 62, flameH/2, 0, Math.PI*2);
  ctx.fill();
}

function updateDustParticles(width, roadY, roadThickness) {
  // Static background ambient particles
  for (let i = dustParticles.length - 1; i >= 0; i--) {
    const p = dustParticles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.life--;

    // Render particle
    ctx.fillStyle = `${p.color}${p.alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();

    // Wrap or kill particle
    if (p.life <= 0) {
      if (p.maxLife === 100) {
        // Recycle background particle
        p.x = width + Math.random() * 50;
        p.y = Math.random() * (canvas.height / window.devicePixelRatio);
        p.life = p.maxLife;
        p.alpha = Math.random() * 0.4 + 0.1;
      } else {
        // Splice dumper dust particle
        dustParticles.splice(i, 1);
      }
    }
  }
}

function calculateLocalNodeAQI(vehicles) {
  // Stationary sensors aggregate dust levels from dumpers within 15% distance
  iotNodes.forEach(node => {
    let localDust = 40; // ambient dust baseline
    
    vehicles.forEach(vehicle => {
      const distance = Math.abs(vehicle.progress - node.progress);
      if (distance < 0.15) {
        const influence = (0.15 - distance) / 0.15;
        const vehicleDust = getVehicleDustIndex(vehicle);
        localDust += vehicleDust * influence;
      }
    });

    node.pm10 = Math.round(localDust);
    node.pm25 = Math.round(localDust * 0.45);
    node.aqi = Math.round(localDust * 1.1);
  });
}

function handleCanvasClick(e) {
  const rect = canvas.getBoundingClientRect();
  const mouseX = e.clientX - rect.left;
  const mouseY = e.clientY - rect.top;

  const width = canvas.width / window.devicePixelRatio;
  const height = canvas.height / window.devicePixelRatio;
  const roadY = height * 0.55;
  const roadThickness = 48;

  // 1. Detect if vehicle clicked
  for (let i = 0; i < vehiclesList.length; i++) {
    const v = vehiclesList[i];
    const vX = v.progress * width;
    const laneOffset = v.direction === 1 ? -roadThickness/4 : roadThickness/4;
    const vY = roadY + laneOffset;

    const dx = mouseX - vX;
    const dy = mouseY - vY;

    if (Math.sqrt(dx*dx + dy*dy) < 22) {
      selectedElement = { type: 'vehicle', data: v };
      showTooltip(mouseX, mouseY, selectedElement);
      return;
    }
  }

  // 2. Detect if IoT Node clicked
  for (let i = 0; i < iotNodes.length; i++) {
    const n = iotNodes[i];
    const nX = n.progress * width;
    const nY = roadY - roadThickness/2 - 45;

    const dx = mouseX - nX;
    const dy = mouseY - nY;

    if (Math.sqrt(dx*dx + dy*dy) < 18) {
      selectedElement = { type: 'node', data: n };
      showTooltip(mouseX, mouseY, selectedElement);
      return;
    }
  }

  // Clicked empty space
  selectedElement = null;
  tooltipElement.classList.add('hidden');
}

function handleCanvasHover(e) {
  const rect = canvas.getBoundingClientRect();
  const mouseX = e.clientX - rect.left;
  const mouseY = e.clientY - rect.top;
  
  const width = canvas.width / window.devicePixelRatio;
  const height = canvas.height / window.devicePixelRatio;
  const roadY = height * 0.55;
  const roadThickness = 48;

  let hoverActive = false;

  // Check vehicles hover
  vehiclesList.forEach(v => {
    const vX = v.progress * width;
    const laneOffset = v.direction === 1 ? -roadThickness/4 : roadThickness/4;
    const vY = roadY + laneOffset;
    if (Math.sqrt((mouseX-vX)**2 + (mouseY-vY)**2) < 22) hoverActive = true;
  });

  // Check nodes hover
  iotNodes.forEach(n => {
    const nX = n.progress * width;
    const nY = roadY - roadThickness/2 - 45;
    if (Math.sqrt((mouseX-nX)**2 + (mouseY-nY)**2) < 18) hoverActive = true;
  });

  canvas.style.cursor = hoverActive ? 'pointer' : 'default';
}

function showTooltip(x, y, element) {
  if (!tooltipElement) return;

  let contentHtml = '';

  if (element.type === 'vehicle') {
    const v = element.data;
    const compliance = getComplianceStatus(v);
    const dustIndex = getVehicleDustIndex(v);
    const badgeClass = compliance.status === 'compliant' ? 'status-compliant' : compliance.status === 'warning' ? 'status-warning' : 'status-violating';

    contentHtml = `
      <h4>Heavy Vehicle Telemetry</h4>
      <p><span>ID:</span><span class="val truck-id-badge">${v.id}</span></p>
      <p><span>Operator:</span><span class="val">${v.operator}</span></p>
      <p><span>Material:</span><span class="val material-tag">${v.material}</span></p>
      <p><span>Speed:</span><span class="val">${v.speed} km/h</span></p>
      <p><span>Tarp Cover:</span><span class="val">${v.tarpCoverage}%</span></p>
      <p><span>AeroShield:</span><span class="val">${v.hasShield ? 'Fitted' : 'None'}</span></p>
      <p><span>Dust level:</span><span class="val">${dustIndex} µg/m³</span></p>
      <p><span>Compliance:</span><span class="val status-badge ${badgeClass}">${compliance.text}</span></p>
    `;
  } else if (element.type === 'node') {
    const n = element.data;
    const isCritical = n.pm10 > 150;
    const badgeClass = isCritical ? 'status-violating' : 'status-compliant';

    contentHtml = `
      <h4>IoT Air Monitoring Node</h4>
      <p><span>Station:</span><span class="val">${n.name}</span></p>
      <p><span>Est. AQI:</span><span class="val">${n.aqi}</span></p>
      <p><span>PM10:</span><span class="val">${n.pm10} µg/m³</span></p>
      <p><span>PM2.5:</span><span class="val">${n.pm25} µg/m³</span></p>
      <p><span>Status:</span><span class="val status-badge ${badgeClass}">${isCritical ? 'High Dust' : 'Normal'}</span></p>
      <p><span>Telemetry:</span><span class="val">${n.lastActive}</span></p>
    `;
  }

  tooltipElement.innerHTML = contentHtml;
  
  // Position tooltip relative to container
  const wrapperRect = canvas.parentNode.getBoundingClientRect();
  let leftPos = x + 15;
  let topPos = y + 15;

  // Prevent overlay cutoff at boundaries
  if (leftPos + 220 > wrapperRect.width) {
    leftPos = x - 235;
  }
  if (topPos + 180 > wrapperRect.height) {
    topPos = y - 195;
  }

  tooltipElement.style.left = `${leftPos}px`;
  tooltipElement.style.top = `${topPos}px`;
  tooltipElement.classList.remove('hidden');
}

export function forceOpenVehicleTooltip(vehicle) {
  if (!canvas || !tooltipElement) return;
  const width = canvas.width / window.devicePixelRatio;
  const height = canvas.height / window.devicePixelRatio;
  const roadY = height * 0.55;
  const roadThickness = 48;

  const truckX = vehicle.progress * width;
  const laneOffset = vehicle.direction === 1 ? -roadThickness/4 : roadThickness/4;
  const truckY = roadY + laneOffset;

  selectedElement = { type: 'vehicle', data: vehicle };
  showTooltip(truckX, truckY, selectedElement);
}
