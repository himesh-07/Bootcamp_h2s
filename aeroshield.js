// Interactive 2D Aerodynamic Wind Tunnel Simulator and CAD customizer.
// Visualizes side profile of heavy tippers and demonstrates dust entrainment vs deflection.

import { calculateShieldEfficiency, calculateDragReduction } from './vehicles.js';

let canvas, ctx;
let currentTruck = 'tipper';
let shieldHeight = 0.8; // meters
let shieldAngle = 35; // degrees
let rearExtension = 0.4; // meters
let shieldMaterial = 'aluminum';
let hasGapSeal = true;
let hasVortexGenerators = false;

// Particle arrays
let airStreamlines = [];
let cargoDustParticles = [];

let animationFrameId = null;

export function initDesigner(canvasId) {
  canvas = document.getElementById(canvasId);
  if (!canvas) return;

  ctx = canvas.getContext('2d');
  
  // Resize canvas to match display size
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // Initialize particle groups
  resetParticles();

  // Start loop
  startAnimationLoop();
}

function resizeCanvas() {
  const rect = canvas.parentNode.getBoundingClientRect();
  canvas.width = rect.width * window.devicePixelRatio;
  canvas.height = rect.height * window.devicePixelRatio;
  canvas.style.width = rect.width + 'px';
  canvas.style.height = rect.height + 'px';
  ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
}

function resetParticles() {
  airStreamlines = [];
  cargoDustParticles = [];
  
  const width = canvas.width / window.devicePixelRatio;
  const height = canvas.height / window.devicePixelRatio;

  // Initialize air stream seeds
  const lineCount = 18;
  for (let i = 0; i < lineCount; i++) {
    airStreamlines.push({
      x: Math.random() * width,
      y: (height * 0.15) + (i * ((height * 0.7) / lineCount)),
      speed: 8 + Math.random() * 3,
      length: 15 + Math.random() * 25,
      opacity: 0.15 + Math.random() * 0.3
    });
  }
}

export function updateParameters(params) {
  if (params.truckModel !== undefined) currentTruck = params.truckModel;
  if (params.shieldHeight !== undefined) shieldHeight = parseFloat(params.shieldHeight);
  if (params.shieldAngle !== undefined) shieldAngle = parseInt(params.shieldAngle);
  if (params.rearExtension !== undefined) rearExtension = parseFloat(params.rearExtension);
  if (params.shieldMaterial !== undefined) shieldMaterial = params.shieldMaterial;
  if (params.gapSeal !== undefined) hasGapSeal = params.gapSeal;
  if (params.vortexGenerators !== undefined) hasVortexGenerators = params.vortexGenerators;
  
  // Trigger metrics update
  updateMetricsDisplay();
}

function updateMetricsDisplay() {
  // Calculations
  const dustEff = calculateShieldEfficiency(shieldHeight, shieldAngle, hasGapSeal, hasVortexGenerators);
  const dragRed = calculateDragReduction(shieldHeight, shieldAngle, hasGapSeal, hasVortexGenerators);
  
  // Base drag coefficients
  let baseCd = 0.78;
  if (currentTruck === 'dumper') baseCd = 0.85;
  if (currentTruck === 'opentruck') baseCd = 0.72;

  const activeCd = baseCd * (1 - dragRed);
  const percentDragReduction = (dragRed * 100).toFixed(1);
  
  // Fuel savings based on drag reduction (heavy truck drag is ~50% of total fuel usage at highway speeds)
  const fuelSavings = (baseCd - activeCd) * 7.5; // Liters per 100km saved
  const rupeeSavings = fuelSavings * 90; // Avg diesel cost CG ~₹90

  // Cost estimates based on material
  let materialCost = 15000;
  if (shieldMaterial === 'aluminum') materialCost = 25000;
  if (shieldMaterial === 'polycarbonate') materialCost = 20000;
  if (shieldMaterial === 'carbon') materialCost = 75000;
  
  if (hasGapSeal) materialCost += 3500;
  if (hasVortexGenerators) materialCost += 1800;

  // Payback period (assuming 15,000 km driven per month for highway tippers)
  const monthlySavings = (fuelSavings * 90) * 150; // 150 blocks of 100km
  const paybackMonths = materialCost / monthlySavings;

  // Update UI text
  const dragCoeffEl = document.getElementById('metric-drag-coeff');
  const dustEffEl = document.getElementById('metric-dust-eff');
  const fuelSavingsEl = document.getElementById('metric-fuel-savings');
  const paybackEl = document.getElementById('metric-payback');

  if (dragCoeffEl) {
    dragCoeffEl.innerHTML = activeCd.toFixed(2);
    document.getElementById('change-drag-coeff').innerHTML = `-${percentDragReduction}%`;
  }
  if (dustEffEl) {
    const effPct = (dustEff * 100).toFixed(1);
    dustEffEl.innerHTML = `${effPct}%`;
    const label = dustEff > 0.85 ? 'Excellent' : dustEff > 0.65 ? 'Good' : 'Moderate';
    const changeEl = document.getElementById('change-dust-eff');
    changeEl.innerHTML = label;
    changeEl.className = `metric-change ${dustEff > 0.85 ? 'positive' : dustEff > 0.65 ? 'info' : 'negative'}`;
  }
  if (fuelSavingsEl) {
    fuelSavingsEl.innerHTML = `${fuelSavings.toFixed(1)} L/100km`;
    document.getElementById('change-fuel-savings').innerHTML = `Saving ₹${Math.round(rupeeSavings)}/100km`;
  }
  if (paybackEl) {
    paybackEl.innerHTML = paybackMonths < 1.0 ? 'Instant' : `${paybackMonths.toFixed(1)} Months`;
    document.getElementById('change-payback').innerHTML = `Est. Cost: ₹${materialCost.toLocaleString('en-IN')}`;
  }
}

function startAnimationLoop() {
  if (animationFrameId) cancelAnimationFrame(animationFrameId);

  const loop = () => {
    drawTunnelFrame();
    animationFrameId = requestAnimationFrame(loop);
  };
  animationFrameId = requestAnimationFrame(loop);
}

function drawTunnelFrame() {
  if (!canvas || !ctx) return;
  const width = canvas.width / window.devicePixelRatio;
  const height = canvas.height / window.devicePixelRatio;

  // Background
  ctx.fillStyle = '#0f1217';
  ctx.fillRect(0, 0, width, height);

  // Draw grid lines (glowing wind tunnel style)
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.02)';
  ctx.lineWidth = 1;
  const spacing = 35;
  for (let x = 0; x < width; x += spacing) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += spacing) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Draw Tunnel floor & ceiling
  ctx.fillStyle = '#161a21';
  ctx.fillRect(0, height - 25, width, 25);
  ctx.fillRect(0, 0, width, 15);
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.15)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, height - 25); ctx.lineTo(width, height - 25);
  ctx.moveTo(0, 15); ctx.lineTo(width, 15);
  ctx.stroke();

  // Dimensions & scaling variables
  // Side view truck coordinates: facing left
  const truckScale = 1.3;
  const tWidth = 320 * truckScale;
  const tHeight = 110 * truckScale;
  const tX = (width - tWidth) / 2;
  const tY = height - 25 - tHeight;

  // Key coordinates
  const cabWidth = 70 * truckScale;
  const cabHeight = 90 * truckScale;
  const bedWidth = 240 * truckScale;
  const bedHeight = 65 * truckScale;
  const gapWidth = 10 * truckScale;

  // Positions
  const cabX = tX;
  const gapX = cabX + cabWidth;
  const bedX = gapX + gapWidth;
  const bedY = tY + (tHeight - bedHeight);

  // Efficiency parameter
  const dustEff = calculateShieldEfficiency(shieldHeight, shieldAngle, hasGapSeal, hasVortexGenerators);

  // 1. Draw Aeroshield deflection airflow streamlines (background lines)
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';

  airStreamlines.forEach(line => {
    // Move line from left to right
    line.x += line.speed;
    if (line.x > width + 50) {
      line.x = -50;
      line.y = (height * 0.15) + (Math.random() * (height * 0.7));
    }

    // Determine streamline path bending around truck shape
    // Cabin front face is at cabX. Truck height is tHeight.
    let pathY = line.y;
    let colorGlow = 'rgba(0, 229, 255, ';

    if (line.x > cabX - 80 && line.x < tX + tWidth + 80) {
      // Streamline near the vehicle
      if (line.y > tY && line.y < height - 25) {
        // Stream flows over the cabin or gets deflected
        if (line.y < tY + cabHeight * 0.4) {
          // Flow pushes OVER the cabin
          const approach = Math.max(0, (line.x - (cabX - 80)) / 80);
          
          let deflectionHeight = cabHeight * 0.6;
          if (shieldHeight > 0) {
            deflectionHeight += shieldHeight * 30 * truckScale;
          }
          
          // Slope profile
          if (line.x >= cabX && line.x <= gapX) {
            const pct = (line.x - cabX) / cabWidth;
            pathY = tY - (deflectionHeight * approach);
          } else if (line.x > gapX && line.x < bedX + bedWidth) {
            // Over cargo bed
            const pct = (line.x - gapX) / bedWidth;
            // Aeroshield angle determines how high air is launched
            const angleLaunch = Math.tan((shieldAngle * Math.PI) / 180) * 40;
            const shieldLift = (shieldHeight > 0) ? (shieldHeight * 25 * (1 - pct)) : 0;
            
            // If shield height is low, air drops back into bed (creating turbulence)
            const drop = (shieldHeight < 0.6) ? Math.sin(pct * Math.PI) * 22 : -Math.sin(pct * Math.PI) * 5;
            pathY = tY - (shieldHeight * 20) - shieldLift + drop;
          } else {
            // Behind truck
            pathY = line.y;
          }
        } else if (line.y > bedY && line.x > gapX && line.x < bedX + bedWidth) {
          // Inner Bed air (Turbulence index)
          const turbulenceIntensity = (1.0 - dustEff); // more turbulence if shield is poor
          if (Math.random() < 0.2) {
            // Vector distortion representing swirling vortices
            pathY += (Math.random() - 0.5) * 15 * turbulenceIntensity;
          }
          colorGlow = 'rgba(255, 183, 0, '; // amber vortex color
        }
      }
    }

    ctx.strokeStyle = `${colorGlow}${line.opacity})`;
    ctx.beginPath();
    ctx.moveTo(line.x - line.length, pathY);
    ctx.lineTo(line.x, pathY);
    ctx.stroke();
  });

  // 2. Draw Dust particle extraction (from cargo bed)
  const isViolating = (shieldHeight < 0.5 || !hasGapSeal);
  const dustIntensity = Math.ceil(4 * (1.0 - dustEff));
  
  if (Math.random() < 0.4 && dustIntensity > 0) {
    // Generate new dust particle from cargo pile
    cargoDustParticles.push({
      x: bedX + 20 + Math.random() * (bedWidth - 40),
      y: bedY + 15,
      vx: 1 + Math.random() * 2, // blown backward (rightwards in wind tunnel)
      vy: -0.5 - Math.random() * 1.5, // rising due to turbulence
      alpha: 0.8,
      size: 1.5 + Math.random() * 3,
      life: 80,
      color: Math.random() > 0.4 ? 'rgba(180, 140, 110,' : 'rgba(130, 130, 130,'
    });
  }

  // Update & render cargo dust
  for (let i = cargoDustParticles.length - 1; i >= 0; i--) {
    const p = cargoDustParticles[i];
    
    // Wind force pushes rightwards. Lift force based on turbulence.
    // If shield is high, air flow sweeps past cargo, trapping dust inside bed.
    const dragPull = (1.0 - dustEff) * 1.4;
    p.x += p.vx * (1.2 + dragPull);
    p.y += p.vy * (1.0 + dragPull);
    
    // Fall back due to gravity or escape
    p.vy += 0.05; // gravity
    p.life--;
    p.alpha = p.life / 80;

    ctx.fillStyle = `${p.color}${p.alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();

    if (p.life <= 0 || p.x > width + 20) {
      cargoDustParticles.splice(i, 1);
    }
  }

  // 3. Draw Vehicle Outline (CAD Style)
  ctx.strokeStyle = '#3e4e68';
  ctx.lineWidth = 2;

  // Chassis base line
  ctx.fillStyle = '#171923';
  ctx.fillRect(cabX, tY + tHeight - 12, tWidth, 8);
  ctx.strokeRect(cabX, tY + tHeight - 12, tWidth, 8);

  // Cabin
  ctx.fillStyle = 'rgba(20, 30, 45, 0.7)';
  ctx.beginPath();
  ctx.roundRect(cabX, tY + (tHeight - cabHeight), cabWidth, cabHeight, [12, 2, 2, 2]);
  ctx.fill();
  ctx.stroke();

  // Cabin Windshield glass
  ctx.fillStyle = 'rgba(0, 229, 255, 0.15)';
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cabX + 4, tY + (tHeight - cabHeight) + 12, cabWidth - 40, cabHeight * 0.4, [6, 2, 2, 2]);
  ctx.fill();
  ctx.stroke();

  // Cargo Bed (Open dump box)
  ctx.fillStyle = 'rgba(30, 38, 52, 0.7)';
  ctx.strokeStyle = '#4e6285';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bedX, bedY, bedWidth, bedHeight, [2, 2, 2, 2]);
  ctx.fill();
  ctx.stroke();

  // Cargo pile (e.g. coal)
  ctx.fillStyle = '#1a1f26';
  ctx.beginPath();
  ctx.arc(bedX + bedWidth * 0.25, bedY + 4, 15, Math.PI, 0, false);
  ctx.arc(bedX + bedWidth * 0.5, bedY + 2, 18, Math.PI, 0, false);
  ctx.arc(bedX + bedWidth * 0.75, bedY + 4, 15, Math.PI, 0, false);
  ctx.fill();

  // Tarp cover line if gap seal or cover applied
  if (shieldHeight > 0.4) {
    ctx.strokeStyle = '#05ffb0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bedX + 2, bedY - 1);
    ctx.lineTo(bedX + bedWidth - 2, bedY - 1);
    ctx.stroke();
  }

  // Wheels
  ctx.fillStyle = '#080a0f';
  ctx.strokeStyle = '#555';
  ctx.lineWidth = 2;

  const wheelRad = 18 * truckScale;
  const wheelY = height - 25 - wheelRad;

  ctx.beginPath();
  ctx.arc(cabX + 35, wheelY, wheelRad, 0, Math.PI * 2);
  ctx.arc(bedX + 50, wheelY, wheelRad, 0, Math.PI * 2);
  ctx.arc(bedX + 90, wheelY, wheelRad, 0, Math.PI * 2);
  ctx.arc(bedX + 175, wheelY, wheelRad, 0, Math.PI * 2);
  ctx.arc(bedX + 215, wheelY, wheelRad, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Wheel spokes/hubs (glowing CAD detailing)
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cabX + 35, wheelY, 4, 0, Math.PI*2);
  ctx.arc(bedX + 50, wheelY, 4, 0, Math.PI*2);
  ctx.arc(bedX + 90, wheelY, 4, 0, Math.PI*2);
  ctx.arc(bedX + 175, wheelY, 4, 0, Math.PI*2);
  ctx.arc(bedX + 215, wheelY, 4, 0, Math.PI*2);
  ctx.stroke();

  // 4. DRAW THE CUSTOM AEROSHIELD
  if (shieldHeight > 0) {
    const sH = shieldHeight * 30 * truckScale; // pixel conversion
    const sAngleRad = (shieldAngle * Math.PI) / 180;
    
    // Aeroshield base (placed on cabin roof)
    const baseLX = cabX + cabWidth - 30;
    const baseLY = tY + (tHeight - cabHeight);

    ctx.save();
    // Glassy cyan shield structure
    ctx.strokeStyle = '#00ffd8';
    ctx.fillStyle = 'rgba(0, 255, 216, 0.15)';
    ctx.lineWidth = 3;
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#00ffd8';

    ctx.beginPath();
    ctx.moveTo(baseLX, baseLY);
    // deflect up & back
    const shieldTopX = baseLX + Math.cos(sAngleRad) * sH;
    const shieldTopY = baseLY - Math.sin(sAngleRad) * sH;
    ctx.lineTo(shieldTopX, shieldTopY);

    // Rear horizontal deflector extension
    const extX = shieldTopX + (rearExtension * 20 * truckScale);
    ctx.lineTo(extX, shieldTopY + 2);
    ctx.lineTo(extX - 4, baseLY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    
    ctx.restore();

    // 5. CAB-TO-BED GAP SEAL (if enabled)
    if (hasGapSeal) {
      ctx.strokeStyle = '#05ffb0';
      ctx.lineWidth = 2;
      ctx.fillStyle = 'rgba(5, 255, 176, 0.1)';
      ctx.beginPath();
      ctx.moveTo(gapX, tY + (tHeight - cabHeight) + 10);
      ctx.bezierCurveTo(gapX + gapWidth/2, tY + tHeight/2, gapX + gapWidth/2, tY + tHeight/2 + 20, bedX, bedY + 10);
      ctx.lineTo(bedX, bedY + 35);
      ctx.lineTo(gapX, tY + tHeight - 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 6. MICRO VORTEX GENERATORS (if enabled)
    if (hasVortexGenerators) {
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 1.5;
      
      // Draw small triangles along trailing extension edge
      for (let i = 0; i < 4; i++) {
        const vx = extX - 2 - (i * 4);
        const vy = shieldTopY + 2;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        ctx.lineTo(vx - 2, vy - 4);
        ctx.lineTo(vx - 4, vy);
        ctx.stroke();
      }
    }
  }
}
