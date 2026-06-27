// SVG-based dynamic charting engine.
// Avoids external chart dependencies for raw speed, clean dark-mode visuals, and precise control.

export function renderCharts() {
  renderPM10Chart();
  renderViolationsChart();
  renderSavingsChart();
}

// 1. Line Chart: 24hr PM10 Trend
function renderPM10Chart() {
  const container = document.getElementById('chart-pm10');
  if (!container) return;

  const width = container.clientWidth || 500;
  const height = container.clientHeight || 280;
  
  // Padding
  const padding = { top: 30, right: 30, bottom: 40, left: 50 };
  const graphWidth = width - padding.left - padding.right;
  const graphHeight = height - padding.top - padding.bottom;

  // Mock data for 24 hours (06:00 to 05:00 next day)
  const hours = ["06", "08", "10", "12", "14", "16", "18", "20", "22", "00", "02", "04"];
  const beforeMitigation = [185, 210, 245, 230, 195, 205, 260, 285, 240, 175, 150, 160];
  const afterMitigation = [135, 142, 168, 152, 138, 145, 158, 176, 155, 118, 98, 105];

  const maxVal = 300; // max PM10 scale

  // Convert values to SVG points
  const pointsBefore = beforeMitigation.map((val, idx) => {
    const x = padding.left + (idx / (beforeMitigation.length - 1)) * graphWidth;
    const y = padding.top + graphHeight - (val / maxVal) * graphHeight;
    return `${x},${y}`;
  }).join(' ');

  const pointsAfter = afterMitigation.map((val, idx) => {
    const x = padding.left + (idx / (afterMitigation.length - 1)) * graphWidth;
    const y = padding.top + graphHeight - (val / maxVal) * graphHeight;
    return `${x},${y}`;
  }).join(' ');

  // Create SVG Inner elements
  let svgContent = `
    <!-- Grid Lines -->
    <line x1="${padding.left}" y1="${padding.top}" x2="${width - padding.right}" y2="${padding.top}" class="chart-grid-line" />
    <line x1="${padding.left}" y1="${padding.top + graphHeight*0.25}" x2="${width - padding.right}" y2="${padding.top + graphHeight*0.25}" class="chart-grid-line" />
    <line x1="${padding.left}" y1="${padding.top + graphHeight*0.5}" x2="${width - padding.right}" y2="${padding.top + graphHeight*0.5}" class="chart-grid-line" />
    <line x1="${padding.left}" y1="${padding.top + graphHeight*0.75}" x2="${width - padding.right}" y2="${padding.top + graphHeight*0.75}" class="chart-grid-line" />
    <line x1="${padding.left}" y1="${padding.top + graphHeight}" x2="${width - padding.right}" y2="${padding.top + graphHeight}" stroke="rgba(255,255,255,0.15)" stroke-width="1" />

    <!-- Y-Axis Labels -->
    <text x="${padding.left - 10}" y="${padding.top + 4}" text-anchor="end" class="chart-axis-text">300</text>
    <text x="${padding.left - 10}" y="${padding.top + graphHeight*0.25 + 4}" text-anchor="end" class="chart-axis-text">225</text>
    <text x="${padding.left - 10}" y="${padding.top + graphHeight*0.5 + 4}" text-anchor="end" class="chart-axis-text">150</text>
    <text x="${padding.left - 10}" y="${padding.top + graphHeight*0.75 + 4}" text-anchor="end" class="chart-axis-text">75</text>
    <text x="${padding.left - 10}" y="${padding.top + graphHeight + 4}" text-anchor="end" class="chart-axis-text">0</text>

    <!-- Line Gradients -->
    <defs>
      <linearGradient id="glow-grad-before" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ff4a4a" stop-opacity="0.15"/>
        <stop offset="100%" stop-color="#ff4a4a" stop-opacity="0.0"/>
      </linearGradient>
      <linearGradient id="glow-grad-after" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#00ffd8" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="#00ffd8" stop-opacity="0.0"/>
      </linearGradient>
    </defs>

    <!-- Areas under paths -->
    <polygon points="${padding.left},${padding.top + graphHeight} ${pointsBefore} ${width - padding.right},${padding.top + graphHeight}" fill="url(#glow-grad-before)" />
    <polygon points="${padding.left},${padding.top + graphHeight} ${pointsAfter} ${width - padding.right},${padding.top + graphHeight}" fill="url(#glow-grad-after)" />

    <!-- Lines -->
    <polyline points="${pointsBefore}" class="chart-line" stroke="#ff4a4a" stroke-dasharray="3 3" />
    <polyline points="${pointsAfter}" class="chart-line" stroke="#00ffd8" />
  `;

  // X-Axis Labels & Node Indicators
  hours.forEach((hour, idx) => {
    const x = padding.left + (idx / (hours.length - 1)) * graphWidth;
    svgContent += `
      <text x="${x}" y="${padding.top + graphHeight + 20}" text-anchor="middle" class="chart-axis-text">${hour}:00</text>
      <circle cx="${x}" cy="${padding.top + graphHeight - (afterMitigation[idx] / maxVal) * graphHeight}" r="4" fill="#00ffd8" stroke="#0b0d11" stroke-width="1.5" />
    `;
  });

  // Legend
  svgContent += `
    <g transform="translate(${width - 240}, 15)">
      <line x1="0" y1="5" x2="20" y2="5" stroke="#ff4a4a" stroke-dasharray="3 3" stroke-width="2" />
      <text x="25" y="9" fill="var(--text-muted)" font-size="11px">Before Aeroshield Rollout</text>
      
      <line x1="125" y1="5" x2="145" y2="5" stroke="#00ffd8" stroke-width="2" />
      <text x="150" y="9" fill="var(--text-muted)" font-size="11px">With Aeroshields</text>
    </g>
  `;

  container.innerHTML = svgContent;
}

// 2. Bar Chart: Violation Breakdown (Weekly)
function renderViolationsChart() {
  const container = document.getElementById('chart-violations');
  if (!container) return;

  const width = container.clientWidth || 500;
  const height = container.clientHeight || 280;
  const padding = { top: 30, right: 30, bottom: 40, left: 110 };
  const graphWidth = width - padding.left - padding.right;
  const graphHeight = height - padding.top - padding.bottom;

  const categories = [
    "Speed Limit (>50km)",
    "Uncovered Tarp",
    "Missing Aeroshield",
    "Tailgate Vortex Leak",
    "Overloaded Spillage"
  ];
  const violationCounts = [42, 68, 85, 54, 28];
  const maxVal = 100;

  const barHeight = Math.min(22, graphHeight / categories.length - 12);

  let svgContent = '';

  // X Axis grid ticks
  for (let i = 0; i <= 4; i++) {
    const xVal = (i * 25);
    const tickX = padding.left + (xVal / maxVal) * graphWidth;
    svgContent += `
      <line x1="${tickX}" y1="${padding.top}" x2="${tickX}" y2="${padding.top + graphHeight}" stroke="rgba(255,255,255,0.03)" />
      <text x="${tickX}" y="${padding.top + graphHeight + 18}" text-anchor="middle" class="chart-axis-text">${xVal}</text>
    `;
  }

  // Draw Bars
  categories.forEach((cat, idx) => {
    const y = padding.top + idx * (graphHeight / categories.length) + 6;
    const barW = (violationCounts[idx] / maxVal) * graphWidth;

    svgContent += `
      <!-- Category Text -->
      <text x="${padding.left - 12}" y="${y + barHeight/2 + 4}" text-anchor="end" class="chart-axis-text" fill="var(--text-main)">${cat}</text>
      
      <!-- Bar Background -->
      <rect x="${padding.left}" y="${y}" width="${graphWidth}" height="${barHeight}" fill="rgba(255,255,255,0.015)" rx="3" />
      
      <!-- Bar Fill -->
      <rect x="${padding.left}" y="${y}" width="${barW}" height="${barHeight}" fill="url(#bar-color-grad)" rx="3" class="chart-bar" />
      
      <!-- Value text inside/beside bar -->
      <text x="${padding.left + barW + 8}" y="${y + barHeight/2 + 4}" text-anchor="start" font-size="11px" font-family="var(--font-mono)" fill="var(--text-muted)">${violationCounts[idx]}</text>
    `;
  });

  // Bar Gradient Definitions
  svgContent += `
    <defs>
      <linearGradient id="bar-color-grad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#ffb700" />
        <stop offset="100%" stop-color="#ff4a4a" />
      </linearGradient>
    </defs>
  `;

  container.innerHTML = svgContent;
}

// 3. Wide Chart: Fuel Cost Savings & CO2 Projection (Monthly progression)
function renderSavingsChart() {
  const container = document.getElementById('chart-savings');
  if (!container) return;

  const width = container.clientWidth || 1000;
  const height = container.clientHeight || 300;
  const padding = { top: 40, right: 60, bottom: 40, left: 60 };
  const graphWidth = width - padding.left - padding.right;
  const graphHeight = height - padding.top - padding.bottom;

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  
  // Fuel savings in Thousands of Liters (progressive rollout of aeroshields)
  const fuelSaved = [1.2, 1.8, 2.5, 3.2, 4.0, 5.2, 6.5, 7.8, 9.2, 10.5, 11.8, 13.5];
  // Cash savings in Lakh Rupees (₹1,00,000s)
  const cashSaved = fuelSaved.map(f => f * 0.9); // ₹90/Liter scale

  const maxFuel = 15; // 15k Liters
  const maxCash = 15; // 15 Lakh Rupees

  const colWidth = graphWidth / months.length;
  const barWidth = Math.min(24, colWidth - 12);

  let svgContent = `
    <!-- Top Horizontal Lines -->
    <line x1="${padding.left}" y1="${padding.top}" x2="${width - padding.right}" y2="${padding.top}" stroke="rgba(255,255,255,0.03)" />
    <line x1="${padding.left}" y1="${padding.top + graphHeight*0.25}" x2="${width - padding.right}" y2="${padding.top + graphHeight*0.25}" stroke="rgba(255,255,255,0.03)" />
    <line x1="${padding.left}" y1="${padding.top + graphHeight*0.5}" x2="${width - padding.right}" y2="${padding.top + graphHeight*0.5}" stroke="rgba(255,255,255,0.03)" />
    <line x1="${padding.left}" y1="${padding.top + graphHeight*0.75}" x2="${width - padding.right}" y2="${padding.top + graphHeight*0.75}" stroke="rgba(255,255,255,0.03)" />
    <line x1="${padding.left}" y1="${padding.top + graphHeight}" x2="${width - padding.right}" y2="${padding.top + graphHeight}" stroke="rgba(255,255,255,0.1)" />

    <!-- Left Axis Labels (Fuel Saved in kL) -->
    <text x="${padding.left - 10}" y="${padding.top + 4}" text-anchor="end" class="chart-axis-text">15k L</text>
    <text x="${padding.left - 10}" y="${padding.top + graphHeight*0.25 + 4}" text-anchor="end" class="chart-axis-text">11k L</text>
    <text x="${padding.left - 10}" y="${padding.top + graphHeight*0.5 + 4}" text-anchor="end" class="chart-axis-text">7.5k L</text>
    <text x="${padding.left - 10}" y="${padding.top + graphHeight*0.75 + 4}" text-anchor="end" class="chart-axis-text">3.7k L</text>
    <text x="${padding.left - 10}" y="${padding.top + graphHeight + 4}" text-anchor="end" class="chart-axis-text">0</text>

    <!-- Right Axis Labels (Money Saved in Lakhs) -->
    <text x="${width - padding.right + 10}" y="${padding.top + 4}" text-anchor="start" class="chart-axis-text">₹13.5L</text>
    <text x="${width - padding.right + 10}" y="${padding.top + graphHeight*0.25 + 4}" text-anchor="start" class="chart-axis-text">₹10L</text>
    <text x="${width - padding.right + 10}" y="${padding.top + graphHeight*0.5 + 4}" text-anchor="start" class="chart-axis-text">₹6.7L</text>
    <text x="${width - padding.right + 10}" y="${padding.top + graphHeight*0.75 + 4}" text-anchor="start" class="chart-axis-text">₹3.3L</text>
    <text x="${width - padding.right + 10}" y="${padding.top + graphHeight + 4}" text-anchor="start" class="chart-axis-text">₹0</text>
  `;

  // Draw Bars & Line points
  const linePoints = [];

  months.forEach((month, idx) => {
    const colX = padding.left + idx * colWidth;
    const x = colX + (colWidth - barWidth)/2;
    
    // Bar height for fuel
    const fuelH = (fuelSaved[idx] / maxFuel) * graphHeight;
    const barY = padding.top + graphHeight - fuelH;

    // Line point for money
    const cashY = padding.top + graphHeight - (cashSaved[idx] / maxCash) * graphHeight;
    const cashX = colX + colWidth/2;
    linePoints.push(`${cashX},${cashY}`);

    // Bar rect
    svgContent += `
      <!-- Bar -->
      <rect x="${x}" y="${barY}" width="${barWidth}" height="${fuelH}" fill="url(#savings-bar-grad)" rx="4" class="chart-bar" />
      <!-- X axis text -->
      <text x="${colX + colWidth/2}" y="${padding.top + graphHeight + 20}" text-anchor="middle" class="chart-axis-text">${month}</text>
    `;
  });

  // Draw Savings Line
  svgContent += `
    <polyline points="${linePoints.join(' ')}" fill="none" stroke="#05ffb0" stroke-width="3" stroke-linecap="round" />
  `;

  // Draw Savings Nodes
  linePoints.forEach((point, idx) => {
    const coord = point.split(',');
    svgContent += `
      <circle cx="${coord[0]}" cy="${coord[1]}" r="4" fill="#0b0d11" stroke="#05ffb0" stroke-width="2.5" />
    `;
  });

  // Definitions & Legends
  svgContent += `
    <defs>
      <linearGradient id="savings-bar-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#00ffd8" stop-opacity="0.8"/>
        <stop offset="100%" stop-color="#00e5ff" stop-opacity="0.2"/>
      </linearGradient>
    </defs>
    
    <g transform="translate(${width/2 - 130}, 15)">
      <rect x="0" y="0" width="15" height="10" fill="#00ffd8" rx="2" />
      <text x="22" y="9" fill="var(--text-muted)" font-size="11px">Diesel Saved (Liters)</text>
      
      <circle cx="160" cy="5" r="4" fill="#05ffb0" />
      <line x1="150" y1="5" x2="170" y2="5" stroke="#05ffb0" stroke-width="2" />
      <text x="178" y="9" fill="var(--text-muted)" font-size="11px">Financial Savings (INR)</text>
    </g>
  `;

  container.innerHTML = svgContent;
}
