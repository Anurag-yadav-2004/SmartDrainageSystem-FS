// public/script.js — backend-integrated version with Online/Offline status

// DOM
const lastUpdatedEl = document.getElementById("lastUpdated");
const weatherAlertEl = document.getElementById("weatherAlert"); // may be absent
const cards = Array.from(document.querySelectorAll('.card'));
const popup = document.getElementById('popup');
const popupTitle = document.getElementById('popupTitle');
const closeBtn = document.getElementById('closeBtn');
const noDataMsg = document.getElementById('noDataMsg');

const statusDot = document.querySelector('.status-dot');
const statusText = document.querySelector('.status-text');

// Chart placeholders (initialize later)
let flowChart, blockageChart, comparisonChart, popupChart;

// -------------------- Helpers --------------------
async function fetchJSON(path){
  try {
    const res = await fetch(path);
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    console.error('fetch error', e);
    return null;
  }
}

function setSystemStatus(isOnline, lastSeenText) {
  if (!statusDot || !statusText) return;
  statusDot.classList.remove('online','offline');
  statusText.classList.remove('online','offline');

  if (isOnline) {
    statusDot.classList.add('online');
    statusText.classList.add('online');
    statusText.innerHTML = `System Online • Last Sync: <span id="lastUpdated">${lastSeenText}</span>`;
  } else {
    statusDot.classList.add('offline');
    statusText.classList.add('offline');
    statusText.innerHTML = `System Offline • Last Sync: <span id="lastUpdated">${lastSeenText}</span>`;
  }
}

// Update DOM for each card using data-key attribute (tributary1..)
function updateCardsFromReadings(readings){
  cards.forEach(card => {
    const key = card.dataset.key; // e.g. "tributary1"
    const flowEl = card.querySelector('.flow');
    const volEl = card.querySelector('.volume');
    const btn = card.querySelector('.status');

    const reading = readings && readings[key] ? readings[key] : {flowRate:0, totalVolume:0};
    const flow = Number(reading.flowRate || 0);
    const vol = Number(reading.totalVolume || 0);

    if (flowEl) flowEl.textContent = flow.toFixed(2);
    if (volEl) volEl.textContent = vol.toFixed(2);

    // update status button
    if (btn) {
      btn.classList.remove('normal','warning','blocked');
      if (flow === 0 && vol === 0) {
        btn.classList.add('normal'); btn.textContent = 'No Reading';
      } else if (flow < 0.3 && vol < 0.5) {
        btn.classList.add('blocked'); btn.textContent = 'Blocked ⚠️';
      } else if (flow < 1) {
        btn.classList.add('warning'); btn.textContent = 'Low Flow';
      } else {
        btn.classList.add('normal'); btn.textContent = 'Normal';
      }
    }
  });
}

// Normalize readings object into labels & arrays for charts
function readingsToArrays(readings){
  // readings expected: { timestamp: "...", tributary1: {...}, tributary2: {...}, ... }
  const keys = Object.keys(readings || {}).filter(k => k.toLowerCase().startsWith('tributary'));
  const labels = keys.map(k => k.toUpperCase());
  const flows = keys.map(k => Number(readings[k].flowRate || 0));
  const vols  = keys.map(k => Number(readings[k].totalVolume || 0));
  const blockage = flows.map(v => (v <= 0 ? 100 : Math.round(Math.max(0, Math.min(100, 100 - (v / (Math.max(...flows,1)) * 100))))));
  return { labels, flows, vols, blockage };
}

// Chart creation (simple)
function createFlowChart(){
  const ctx = document.getElementById('tributaryFlowChart').getContext('2d');
  flowChart = new Chart(ctx, {
    type: 'line',
    data: { labels: [], datasets: [{ label: 'Water Flow (L/s)', data: [], borderColor: '#00ffff', backgroundColor:'rgba(0,255,255,0.15)', fill:true }]},
    options: {}
  });
}
function createBlockageChart(){
  const ctx = document.getElementById('blockageChart').getContext('2d');
  blockageChart = new Chart(ctx, {
    type:'bar',
    data:{ labels:[], datasets:[{ label:'Blockage (%)', data:[], backgroundColor:['#00ffffaa','#00ffccaa','#0099ffaa','#66ffffaa'] }]},
    options:{}
  });
}
function createComparisonChart(){
  const ctx = document.getElementById('comparisonChart').getContext('2d');
  comparisonChart = new Chart(ctx, {
    type:'doughnut',
    data:{ labels:[], datasets:[{ data:[], backgroundColor:['#00ffffaa','#00ffccaa','#33ccffaa','#0099ffaa'] }]},
    options:{}
  });
}

function updateChartsFromReadings(readings){
  const { labels, flows, vols, blockage } = readingsToArrays(readings);
  if (!flowChart) createFlowChart();
  if (!blockageChart) createBlockageChart();
  if (!comparisonChart) createComparisonChart();

  flowChart.data.labels = labels; flowChart.data.datasets[0].data = flows; flowChart.update();
  blockageChart.data.labels = labels; blockageChart.data.datasets[0].data = blockage; blockageChart.update();
  comparisonChart.data.labels = labels; comparisonChart.data.datasets[0].data = vols; comparisonChart.update();
}

// -------------------- Main dashboard update (with Online/Offline) --------------------
async function updateDashboard(){
  try {
    const res = await fetch('/api/sensors/live');
    if (!res.ok) {
      console.warn('Failed to fetch live data', res.status);
      setSystemStatus(false, new Date().toLocaleString());
      return;
    }

    const data = await res.json();
    if (!data) {
      setSystemStatus(false, new Date().toLocaleString());
      return;
    }

    const readings = { ...data };
    const timestamp = readings.timestamp || new Date().toLocaleString();

    // Determine online/offline:
    let anyActive = false;
    Object.keys(readings).forEach((k) => {
      if (k.toLowerCase().startsWith('tributary')) {
        const r = readings[k] || {};
        const flow = Number(r.flowRate || 0);
        const vol  = Number(r.totalVolume || 0);
        if (flow > 0 || vol > 0) anyActive = true;
      }
    });

    setSystemStatus(anyActive, timestamp);

    updateCardsFromReadings(readings);
    updateChartsFromReadings(readings);

    // show backend alerts (if present)
    if (Array.isArray(readings.alerts) && readings.alerts.length > 0){
      if (weatherAlertEl) {
        weatherAlertEl.style.display='block';
        weatherAlertEl.innerText = readings.alerts.map(a => `${a.sensor}: ${a.status}`).join(' • ');
      }
    } else if (weatherAlertEl) {
      weatherAlertEl.style.display = 'none';
    }
  } catch (err) {
    console.error('updateDashboard error', err);
    setSystemStatus(false, new Date().toLocaleString());
  }
}

// -------------------- Popup history handler --------------------
cards.forEach(card => {
  card.addEventListener('click', async () => {
    const name = card.dataset.key; // e.g. tributary1
    popupTitle.textContent = `${card.dataset.name} - Flow History`;
    popup.style.display = 'block';

    const hist = await fetchJSON('/api/sensors/history');
    if (!hist) { noDataMsg.style.display='block'; return; }
    noDataMsg.style.display='none';

    const historyObj = hist.history || hist; // accept either
    const keys = Object.keys(historyObj).sort(); // oldest->newest
    const lastKeys = keys.slice(-20);
    const labels = lastKeys;
    const values = lastKeys.map(k => {
      const r = historyObj[k][name];
      return r ? Number(r.flowRate || 0) : 0;
    });

    const ctx = document.getElementById('flowChart').getContext('2d');
    if (popupChart) popupChart.destroy();
    if (!values.some(v=>v>0)) { noDataMsg.style.display='block'; return; }
    popupChart = new Chart(ctx, {
      type:'line',
      data:{ labels, datasets:[{ label:'Flow Rate (L/s)', data:values, borderColor:'#00ffff', backgroundColor:'rgba(0,255,255,0.1)', fill:true }] }
    });
  });
});

closeBtn.addEventListener('click', () => { popup.style.display = 'none'; if (popupChart) popupChart.destroy(); });

// -------------------- Boot --------------------
createFlowChart();
createBlockageChart();
createComparisonChart();
updateDashboard();
setInterval(updateDashboard, 8000);
