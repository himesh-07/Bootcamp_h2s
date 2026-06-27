// Main bootstrap and coordination logic for the Raipur-Bhilai Dust Mitigation Dashboard.

import { initializeVehicles, getVehicles, updateVehicles, getVehicleDustIndex, getComplianceStatus } from './vehicles.js';
import { initMap, drawMap, forceOpenVehicleTooltip } from './map.js';
import { initDesigner, updateParameters } from './aeroshield.js';
import { renderCharts } from './charts.js';

// Application State
let activeTab = 'map';
let simulationSpeed = 2; // scale factor
let isSimulationRunning = true;
let lastFrameTime = performance.now();
let activeVehiclesList = [];
let accumulatedFuelSaved = 3842.25; // Liters
let totalAlertsCount = 0;

// Setup Event Listeners and Initialize
document.addEventListener('DOMContentLoaded', () => {
  // 1. Initialize Mock Vehicles Database
  activeVehiclesList = initializeVehicles();

  // 2. Initialize Canvas Components
  initMap('highway-map', 'map-tooltip');
  initDesigner('aeroshield-canvas');
  
  // 3. Render initial charts
  renderCharts();

  // 4. Register UI events
  setupNavigation();
  setupSimulationControls();
  setupDesignerControls();
  setupFleetTableFilters();

  // 5. Start main simulation tick loop
  requestAnimationFrame(simulationLoop);

  // Initialize UI icons
  if (window.lucide) {
    window.lucide.createIcons();
  }

  // Pre-load designer parameters
  triggerDesignerUpdate();
});

// Main loop running at 60fps
function simulationLoop(currentTime) {
  // Calculate delta time in seconds
  const deltaTime = Math.min(0.1, (currentTime - lastFrameTime) / 1000);
  lastFrameTime = currentTime;

  if (isSimulationRunning) {
    // 1. Update vehicle states
    activeVehiclesList = updateVehicles(deltaTime, simulationSpeed, handleIncomingAlert);

    // 2. Update dynamic fuel savings metric
    accumulateFuelSavings(deltaTime);

    // 3. Update dashboard KPIs
    updateKPIs();

    // 4. Draw active viewports
    if (activeTab === 'map') {
      drawMap(activeVehiclesList, simulationSpeed);
    }

    // 5. Refresh table occasionally if active
    if (activeTab === 'fleet' && Math.random() < 0.05) {
      renderFleetTable();
    }
  }

  requestAnimationFrame(simulationLoop);
}

// Sidebar Navigation switcher
function setupNavigation() {
  const navItems = document.querySelectorAll('.nav-item');
  const viewports = document.querySelectorAll('.viewport');

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const tab = item.getAttribute('data-tab');
      activeTab = tab;

      // Update active nav class
      navItems.forEach(ni => ni.classList.remove('active'));
      item.classList.add('active');

      // Update active viewport class
      viewports.forEach(vp => {
        vp.classList.remove('active');
        if (vp.id === `viewport-${tab}`) {
          vp.classList.add('active');
        }
      });

      // Specific tab initialization
      if (tab === 'analytics') {
        setTimeout(renderCharts, 100); // Allow browser repaint to compute graph widths
      }
      if (tab === 'designer') {
        // Redraw designer
        triggerDesignerUpdate();
      }
    });
  });
}

// Handle Map control widgets
function setupSimulationControls() {
  const simSpeedSlider = document.getElementById('sim-speed-slider');
  const toggleTrafficBtn = document.getElementById('btn-toggle-traffic');
  const clearAlertsBtn = document.getElementById('btn-clear-alerts');

  if (simSpeedSlider) {
    simSpeedSlider.addEventListener('input', (e) => {
      simulationSpeed = parseFloat(e.target.value);
    });
  }

  if (toggleTrafficBtn) {
    toggleTrafficBtn.addEventListener('click', () => {
      isSimulationRunning = !isSimulationRunning;
      toggleTrafficBtn.classList.toggle('active', isSimulationRunning);
      toggleTrafficBtn.innerHTML = isSimulationRunning ? 
        '<i data-lucide="shuffle"></i> Sim Traffic' : 
        '<i data-lucide="play"></i> Resume Traffic';
      if (window.lucide) window.lucide.createIcons();
    });
  }

  if (clearAlertsBtn) {
    clearAlertsBtn.addEventListener('click', () => {
      const list = document.getElementById('alert-list-container');
      if (list) {
        list.innerHTML = '<div class="no-alerts">No active critical dust violations.</div>';
      }
    });
  }
}

// Link CAD controllers to designer simulation
function setupDesignerControls() {
  const inputs = [
    'truck-model', 'shield-height', 'shield-angle', 'shield-extension',
    'shield-material', 'gap-seal', 'vortex-generators'
  ];

  inputs.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;

    // Track input or change
    const eventType = el.type === 'range' ? 'input' : 'change';
    el.addEventListener(eventType, () => {
      triggerDesignerUpdate();
    });
  });
}

function triggerDesignerUpdate() {
  const truckModel = document.getElementById('truck-model').value;
  const shieldHeight = document.getElementById('shield-height').value;
  const shieldAngle = document.getElementById('shield-angle').value;
  const shieldExtension = document.getElementById('shield-extension').value;
  const shieldMaterial = document.getElementById('shield-material').value;
  const gapSeal = document.getElementById('gap-seal').checked;
  const vortexGenerators = document.getElementById('vortex-generators').checked;

  // Update value labels next to range sliders
  document.getElementById('val-shield-height').textContent = `${parseFloat(shieldHeight).toFixed(2)} m`;
  document.getElementById('val-shield-angle').textContent = `${shieldAngle}°`;
  document.getElementById('val-shield-extension').textContent = `${parseFloat(shieldExtension).toFixed(2)} m`;

  // Send params to aeroshield simulator
  updateParameters({
    truckModel,
    shieldHeight,
    shieldAngle,
    rearExtension: shieldExtension,
    shieldMaterial,
    gapSeal,
    vortexGenerators
  });
}

// Table Searching & Filtering
function setupFleetTableFilters() {
  const searchInput = document.getElementById('fleet-search');
  const matSelect = document.getElementById('filter-material');
  const compSelect = document.getElementById('filter-compliance');

  const filterHandler = () => {
    renderFleetTable();
  };

  if (searchInput) searchInput.addEventListener('input', filterHandler);
  if (matSelect) matSelect.addEventListener('change', filterHandler);
  if (compSelect) compSelect.addEventListener('change', filterHandler);
}

// Build the Fleet Directory table content
function renderFleetTable() {
  const tableBody = document.getElementById('fleet-table-body');
  if (!tableBody) return;

  const searchQuery = (document.getElementById('fleet-search')?.value || '').toLowerCase();
  const materialFilter = document.getElementById('filter-material')?.value || 'all';
  const complianceFilter = document.getElementById('filter-compliance')?.value || 'all';

  let htmlContent = '';

  activeVehiclesList.forEach(v => {
    // Apply filters
    const compliance = getComplianceStatus(v);
    
    const matchesSearch = v.id.toLowerCase().includes(searchQuery) || v.operator.toLowerCase().includes(searchQuery);
    const matchesMaterial = materialFilter === 'all' || v.material === materialFilter;
    const matchesCompliance = complianceFilter === 'all' || 
                              (complianceFilter === 'compliant' && compliance.status === 'compliant') ||
                              (complianceFilter === 'warning' && compliance.status === 'warning') ||
                              (complianceFilter === 'violating' && compliance.status === 'violating');

    if (matchesSearch && matchesMaterial && matchesCompliance) {
      const dustIndex = getVehicleDustIndex(v);
      const complClass = compliance.status === 'compliant' ? 'status-compliant' : compliance.status === 'warning' ? 'status-warning' : 'status-violating';
      
      htmlContent += `
        <tr>
          <td class="truck-id-badge">${v.id}</td>
          <td>${v.operator}</td>
          <td><span class="material-tag">${v.material}</span></td>
          <td>${v.speed} km/h</td>
          <td>${v.tarpCoverage}%</td>
          <td>${v.hasShield ? `<span style="color:var(--color-success)">Fitted (${v.shieldHeight.toFixed(1)}m)</span>` : '<span style="color:var(--text-dark)">None</span>'}</td>
          <td style="font-weight:600; color: ${dustIndex > 150 ? 'var(--color-danger)' : dustIndex > 65 ? 'var(--color-warning)' : 'var(--color-success)'}">${dustIndex} µg/m³</td>
          <td><span class="status-badge ${complClass}">${compliance.text}</span></td>
          <td>
            <button class="table-action-btn view-truck" data-id="${v.id}" title="Locate on Map">
              <i data-lucide="eye" style="width:14px; height:14px;"></i>
            </button>
            <button class="table-action-btn setup-shield" data-id="${v.id}" title="Optimize Shield in CAD">
              <i data-lucide="wrench" style="width:14px; height:14px;"></i>
            </button>
          </td>
        </tr>
      `;
    }
  });

  tableBody.innerHTML = htmlContent || '<tr><td colspan="9" style="text-align:center; color:var(--text-dark)">No matching vehicles found in corridor.</td></tr>';
  
  if (window.lucide) window.lucide.createIcons();

  // Attach dynamic buttons actions
  document.querySelectorAll('.view-truck').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const vId = btn.getAttribute('data-id');
      const vehicle = activeVehiclesList.find(truck => truck.id === vId);
      if (vehicle) {
        // Swap to map
        document.querySelector('.nav-item[data-tab="map"]').click();
        // Highlight & Open tooltip
        forceOpenVehicleTooltip(vehicle);
      }
    });
  });

  document.querySelectorAll('.setup-shield').forEach(btn => {
    btn.addEventListener('click', () => {
      const vId = btn.getAttribute('data-id');
      const vehicle = activeVehiclesList.find(truck => truck.id === vId);
      if (vehicle) {
        // Swap to designer
        document.querySelector('.nav-item[data-tab="designer"]').click();
        
        // Populate inputs
        document.getElementById('truck-model').value = vehicle.hasShield ? 'tipper' : 'dumper';
        document.getElementById('shield-height').value = vehicle.hasShield ? vehicle.shieldHeight : 0.8;
        document.getElementById('shield-angle').value = vehicle.hasShield ? vehicle.shieldAngle : 35;
        document.getElementById('gap-seal').checked = vehicle.hasShield ? vehicle.gapSeal : true;
        document.getElementById('vortex-generators').checked = vehicle.hasShield ? vehicle.vortexGenerators : false;
        
        triggerDesignerUpdate();
      }
    });
  });
}

// Generate warnings on dispatch panel
function handleIncomingAlert(alert) {
  const container = document.getElementById('alert-list-container');
  if (!container) return;

  const noAlerts = container.querySelector('.no-alerts');
  if (noAlerts) noAlerts.remove();

  // Create alert card element
  const card = document.createElement('div');
  const warningStatusClass = alert.type === 'DUST' || alert.type === 'SPEED' || alert.type === 'TARP' ? 'warning-status' : '';
  card.className = `alert-item ${warningStatusClass}`;
  card.id = `alert-${alert.vehicleId}-${alert.type}`;

  card.innerHTML = `
    <div class="alert-item-header">
      <span class="alert-tag">${alert.type} Alert</span>
      <span>${alert.timestamp}</span>
    </div>
    <div class="alert-title">${alert.title}</div>
    <div class="alert-desc">${alert.desc}</div>
    <button class="alert-action-btn dispatch-action" data-vehicle="${alert.vehicleId}" data-type="${alert.type}">
      Take Action
    </button>
  `;

  // Prepend to list
  container.insertBefore(card, container.firstChild);
  totalAlertsCount++;

  // Cap alerts list at 8 items
  const items = container.querySelectorAll('.alert-item');
  if (items.length > 8) {
    items[items.length - 1].remove();
  }

  // Bind dispatch action (e.g. Issue Speed warning, Water sprinkler trigger)
  card.querySelector('.dispatch-action').addEventListener('click', (e) => {
    const vId = e.target.getAttribute('data-vehicle');
    const type = e.target.getAttribute('data-type');
    const vehicle = activeVehiclesList.find(v => v.id === vId);

    if (vehicle) {
      if (type === 'SPEED') {
        vehicle.speed = Math.max(35, vehicle.speed - 15); // force brake speed limit compliance
        alertResponseFeedback(card, "Speed restriction command dispatched. Vehicle decelerating.");
      } else if (type === 'TARP') {
        vehicle.tarpCoverage = 95; // Simulates driver stopping to secure tarp
        alertResponseFeedback(card, "Driver notified. Tarp cover secured at checkpoint.");
      } else if (type === 'DUST') {
        alertResponseFeedback(card, "Local roadside water mist cannon deployed at corridor coordinates.");
      }
    }
  });
}

function alertResponseFeedback(alertCard, message) {
  alertCard.innerHTML = `
    <div style="color: var(--color-success); font-size:12px; font-weight:600; display:flex; align-items:center; gap:6px;">
      <i data-lucide="check-circle" style="width:14px; height:14px;"></i>
      ${message}
    </div>
  `;
  if (window.lucide) window.lucide.createIcons();
  
  setTimeout(() => {
    alertCard.remove();
    // Add empty fallback if all alerts cleared
    const container = document.getElementById('alert-list-container');
    if (container && container.querySelectorAll('.alert-item').length === 0) {
      container.innerHTML = '<div class="no-alerts">No active critical dust violations.</div>';
    }
  }, 3500);
}

// Slowly increment savings based on traffic compliance to feel alive
function accumulateFuelSavings(deltaTime) {
  // Compliant trucks save fuel. Let's count how many shields are active.
  const activeShields = activeVehiclesList.filter(v => v.hasShield).length;
  // Accumulate savings rate
  const ratePerSecond = activeShields * 0.008 * simulationSpeed;
  accumulatedFuelSaved += ratePerSecond * deltaTime;
}

// Calculate and show KPIs at top
function updateKPIs() {
  const pm10El = document.getElementById('kpi-pm10');
  const activeVehEl = document.getElementById('kpi-active-vehicles');
  const complianceEl = document.getElementById('kpi-compliance');
  const fuelSavedEl = document.getElementById('kpi-fuel-saved');

  if (activeVehEl) activeVehEl.textContent = activeVehiclesList.length;
  if (fuelSavedEl) fuelSavedEl.textContent = Math.round(accumulatedFuelSaved).toLocaleString('en-US');

  // Compute average compliance
  const compliantCount = activeVehiclesList.filter(v => getComplianceStatus(v).status === 'compliant').length;
  const complianceRate = Math.round((compliantCount / activeVehiclesList.length) * 100);
  if (complianceEl) {
    complianceEl.textContent = complianceRate;
    const trendEl = document.getElementById('kpi-compliance-trend');
    if (trendEl) {
      if (complianceRate >= 80) {
        trendEl.className = 'kpi-footer success';
        trendEl.innerHTML = '<i data-lucide="trending-up"></i><span>Safe Corridor Compliance Level</span>';
      } else if (complianceRate >= 60) {
        trendEl.className = 'kpi-footer warning';
        trendEl.innerHTML = '<i data-lucide="activity"></i><span>Moderate Compliance (Needs enforcement)</span>';
      } else {
        trendEl.className = 'kpi-footer danger';
        trendEl.innerHTML = '<i data-lucide="trending-down"></i><span>Critical Fugitive Dust Danger</span>';
      }
    }
  }

  // Compute average PM10 near sensors (ambient average)
  // Get values from simulated IoT monitors along route
  let totalPm = 0;
  const canvasW = 800; // rough width baseline
  const roadY = 300;
  
  // Simulated AQI nodes calculations
  const towns = [0.05, 0.22, 0.45, 0.70, 0.86, 0.95];
  towns.forEach(nodeProgress => {
    let localDust = 40;
    activeVehiclesList.forEach(vehicle => {
      const distance = Math.abs(vehicle.progress - nodeProgress);
      if (distance < 0.15) {
        const influence = (0.15 - distance) / 0.15;
        localDust += getVehicleDustIndex(vehicle) * influence;
      }
    });
    totalPm += localDust;
  });

  const avgPM10 = Math.round(totalPm / towns.length);
  if (pm10El) {
    pm10El.textContent = avgPM10;
    const parentCard = pm10El.closest('.kpi-card');
    const footer = parentCard.querySelector('.kpi-footer');
    
    if (avgPM10 > 180) {
      parentCard.style.borderColor = 'rgba(255, 74, 74, 0.25)';
      footer.className = 'kpi-footer danger';
      footer.innerHTML = '<i data-lucide="trending-up"></i><span>Extreme Dust Warning (Action Required)</span>';
    } else if (avgPM10 > 120) {
      parentCard.style.borderColor = 'rgba(255, 183, 0, 0.2)';
      footer.className = 'kpi-footer warning';
      footer.innerHTML = '<i data-lucide="trending-up"></i><span>Moderate Dust (Unhealthy for sensitive groups)</span>';
    } else {
      parentCard.style.borderColor = 'var(--border-color)';
      footer.className = 'kpi-footer success';
      footer.innerHTML = '<i data-lucide="trending-down"></i><span>Clean Air Standard (Healthy)</span>';
    }
  }

  if (window.lucide && Math.random() < 0.05) window.lucide.createIcons();
}
