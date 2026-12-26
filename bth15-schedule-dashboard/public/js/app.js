window.APP_STATE = { schedule: null, history: [] };
const REFRESH_MS = 45000;

function formatTodayIndo() {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }).format(new Date());
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&').replace(/</g, '<')
    .replace(/>/g, '>').replace(/"/g, '"');
}

function groupByKode(list) {
  const map = new Map();
  for (const item of list) {
    if (!map.has(item.kode)) map.set(item.kode, { kode: item.kode, leader: item.leader, members: [] });
    map.get(item.kode).members.push(item);
  }
  return Array.from(map.values()).sort((a, b) => Number(a.kode) - Number(b.kode));
}

function groupByShift(list) {
  const map = new Map();
  for (const item of list) {
    if (!map.has(item.jamMasuk)) map.set(item.jamMasuk, []);
    map.get(item.jamMasuk).push(item);
  }
  return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
}

function renderAreaCards(containerId, items, statusType) {
  const el = document.getElementById(containerId);
  const groups = groupByKode(items);
  if (!groups.length) {
    el.innerHTML = `<div class="panel-card muted">Tidak ada Sprinter pada kelompok ${statusType}.</div>`;
    return;
  }
  el.innerHTML = groups.map(g => `
    <div class="area-card">
      <div class="area-card-header ${statusType === 'OFF DUTY' ? 'off-header' : ''}">
        <span>KODE AREA ${escapeHtml(g.kode)}</span><span>${g.members.length} org</span>
      </div>
      <div class="area-leader">Leader: ${escapeHtml(g.leader)}</div>
      <div class="member-list">
        ${g.members.map(m => `
          <div class="member-item ${statusType === 'ON DUTY' ? 'on' : 'off'}">
            <span>${escapeHtml(m.nama)}</span>
            ${m.isLeader ? '<span class="leader-tag">LEADER</span>' : ''}
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');
}

function renderProcessingGroup(containerId, items, statusType) {
  const el = document.getElementById(containerId);
  const groups = groupByShift(items);
  if (!groups.length) {
    el.innerHTML = `<div class="panel-card muted">Tidak ada personel Processing ${statusType}.</div>`;
    return;
  }
  el.innerHTML = groups.map(([jam, members]) => `
    <div class="shift-card">
      <div class="shift-header ${statusType === 'OFF DUTY' ? 'off-shift' : ''}">
        SHIFT PUKUL ${escapeHtml(jam)} (${members.length} org)
      </div>
      <div>
        ${members.map(m => `
          <div class="proc-row">
            <div>
              <div class="proc-name">${escapeHtml(m.nama)}</div>
              <div class="proc-role">${escapeHtml(m.tugas)}</div>
            </div>
            <span class="pill ${statusType === 'ON DUTY' ? 'pill-green' : 'pill-red'}">${statusType}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');
}

function renderDashboard() {
  const data = window.APP_STATE.schedule;
  if (!data) return;

  document.getElementById('todayLabel').textContent = formatTodayIndo();
  document.getElementById('kpiTotalSprinter').textContent = data.summary.totalSprinter;
  document.getElementById('kpiOnDuty').textContent = data.summary.onDutyCount;
  document.getElementById('kpiOffDuty').textContent = data.summary.offDutyCount;
  document.getElementById('kpiTotalProc').textContent = data.summary.totalProcessing;
  document.getElementById('kpiProcScheduled').textContent = data.summary.processingScheduled;
  document.getElementById('kpiProcOff').textContent = data.summary.processingOffCount ?? 0;

  const sOn = data.sprinters.filter(s => s.status === 'ON DUTY');
  const sOff = data.sprinters.filter(s => s.status === 'OFF DUTY');
  document.getElementById('badgeOnDutyCount').textContent = sOn.length;
  document.getElementById('badgeOffDutyCount').textContent = sOff.length;
  renderAreaCards('sprinterOnDutyGrid', sOn, 'ON DUTY');
  renderAreaCards('sprinterOffDutyGrid', sOff, 'OFF DUTY');

  const pOn = data.processing.filter(p => p.status === 'ON DUTY');
  const pOff = data.processing.filter(p => p.status === 'OFF DUTY');
  document.getElementById('badgeProcOnCount').textContent = `${pOn.length} Personel`;
  document.getElementById('badgeProcOffCount').textContent = `${pOff.length} Personel`;
  renderProcessingGroup('processingOnGrid', pOn, 'ON DUTY');
  renderProcessingGroup('processingOffGrid', pOff, 'OFF DUTY');

  if (typeof window.renderExportPreview === 'function') window.renderExportPreview();
}

function renderHistoryFilters() {
  const kodeSelect = document.getElementById('filterKode');
  const current = kodeSelect.value;
  const kodes = Array.from(new Set(window.APP_STATE.history.map(h => h.kode))).filter(Boolean).sort();
  kodeSelect.innerHTML = '<option value="">Semua Kode / Jam</option>' +
    kodes.map(k => `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`).join('');
  kodeSelect.value = current;
}

function renderHistory() {
  const qTim = document.getElementById('filterTim').value;
  const qNama = document.getElementById('filterNama').value.trim().toLowerCase();
  const qTgl = document.getElementById('filterTanggal').value;
  const qKode = document.getElementById('filterKode').value;
  const qStatus = document.getElementById('filterStatus').value;

  const filtered = window.APP_STATE.history.filter(item => {
    if (qTim && item.tim !== qTim) return false;
    if (qNama && !item.nama.toLowerCase().includes(qNama)) return false;
    if (qTgl && item.tanggal !== qTgl) return false;
    if (qKode && item.kode !== qKode) return false;
    if (qStatus && item.status !== qStatus) return false;
    return true;
  });

  const tbody = document.getElementById('historyTableBody');
  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="muted center">Tidak ada riwayat sesuai filter.</td></tr>';
    return;
  }
  tbody.innerHTML = filtered.map(h => `
    <tr>
      <td>${escapeHtml(h.tanggal)}</td>
      <td><span class="pill pill-dark">${escapeHtml(h.tim)}</span></td>
      <td><strong>${escapeHtml(h.nama)}</strong></td>
      <td>${escapeHtml(h.kode)}</td>
      <td><span class="pill ${h.status === 'OFF DUTY' ? 'pill-red' : 'pill-green'}">${escapeHtml(h.status)}</span></td>
      <td>${escapeHtml(h.waktu)}</td>
    </tr>
  `).join('');
}

async function fetchAllData() {
  const banner = document.getElementById('errorBanner');
  try {
    const [schedRes, histRes] = await Promise.all([
      fetch('/.netlify/functions/get-schedule', { cache: 'no-store' }),
      fetch('/.netlify/functions/get-history', { cache: 'no-store' })
    ]);
    const schedData = await schedRes.json();
    const histData = await histRes.json();

    if (!schedRes.ok) throw new Error(schedData.error || 'Gagal memuat jadwal.');
    banner.classList.add('hidden');

    window.APP_STATE.schedule = schedData;
    window.APP_STATE.history = histRes.ok ? (histData.history || []) : [];

    document.getElementById('lastUpdate').textContent = `Update terakhir: ${new Date().toLocaleTimeString('id-ID')}`;
    renderDashboard();
    renderHistoryFilters();
    renderHistory();
  } catch (err) {
    banner.textContent = `Koneksi Google Sheets: ${err.message}`;
    banner.classList.remove('hidden');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
      if (btn.dataset.tab === 'export' && typeof window.renderExportPreview === 'function') {
        window.renderExportPreview();
      }
    });
  });

  document.getElementById('btnRefresh').addEventListener('click', fetchAllData);
  ['filterTim', 'filterNama', 'filterTanggal', 'filterKode', 'filterStatus'].forEach(id => {
    document.getElementById(id).addEventListener('input', renderHistory);
  });

  fetchAllData();
  setInterval(fetchAllData, REFRESH_MS);
});