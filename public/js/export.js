window.renderExportPreview = function () {
  const data = window.APP_STATE.schedule;
  const container = document.getElementById('exportCanvas');
  if (!data || !container) return;

  const type = document.getElementById('exportType').value;
  const todayStr = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }).format(new Date());

  let bodyHtml = '';

  if (type === 'sprinter' || type === 'lengkap') {
    const onDuty = data.sprinters.filter(s => s.status === 'ON DUTY');
    const offDuty = data.sprinters.filter(s => s.status === 'OFF DUTY');

    const buildAreaBlocks = (list, isOff) => {
      const map = new Map();
      list.forEach(s => {
        if (!map.has(s.kode)) map.set(s.kode, { kode: s.kode, leader: s.leader, members: [] });
        map.get(s.kode).members.push(s);
      });
      const groups = Array.from(map.values()).sort((a, b) => Number(a.kode) - Number(b.kode));
      if (!groups.length) return '<p style="font-size:13px;color:#6b7280;">Tidak ada personel.</p>';
      return `<div class="export-grid">${groups.map(g => `
        <div class="area-card">
          <div class="area-card-header ${isOff ? 'off-header' : ''}">
            <span>KODE ${g.kode}</span><span>${g.members.length} org</span>
          </div>
          <div class="area-leader">Leader: ${g.leader}</div>
          <div class="member-list">
            ${g.members.map(m => `
              <div class="member-item ${isOff ? 'off' : 'on'}">
                <span>${m.nama}</span>
                ${m.isLeader ? '<span class="leader-tag">LDR</span>' : ''}
              </div>
            `).join('')}
          </div>
        </div>
      `).join('')}</div>`;
    };

    bodyHtml += `
      <div class="export-section-title green">SPRINTER ON DUTY (${onDuty.length} PERSONEL)</div>
      ${buildAreaBlocks(onDuty, false)}
      <div class="export-section-title red">SPRINTER OFF DUTY (${offDuty.length} PERSONEL)</div>
      ${buildAreaBlocks(offDuty, true)}
    `;
  }

  if (type === 'processing' || type === 'lengkap') {
    const pOn = data.processing.filter(p => p.status === 'ON DUTY');
    const pOff = data.processing.filter(p => p.status === 'OFF DUTY');

    const buildProcBlocks = (list, isOff) => {
      const map = new Map();
      list.forEach(p => {
        if (!map.has(p.jamMasuk)) map.set(p.jamMasuk, []);
        map.get(p.jamMasuk).push(p);
      });
      const groups = Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
      if (!groups.length) return '<p style="font-size:13px;color:#6b7280;">Tidak ada personel.</p>';
      return `<div class="export-grid">${groups.map(([jam, members]) => `
        <div class="shift-card">
          <div class="shift-header ${isOff ? 'off-shift' : ''}">SHIFT ${jam} (${members.length} org)</div>
          ${members.map(m => `
            <div class="proc-row">
              <div>
                <div class="proc-name">${m.nama}</div>
                <div class="proc-role">${m.tugas}</div>
              </div>
            </div>
          `).join('')}
        </div>
      `).join('')}</div>`;
    };

    bodyHtml += `
      <div class="export-section-title green">PROCESSING ON DUTY (${pOn.length} PERSONEL)</div>
      ${buildProcBlocks(pOn, false)}
      <div class="export-section-title red">PROCESSING OFF DUTY (${pOff.length} PERSONEL)</div>
      ${buildProcBlocks(pOff, true)}
    `;
  }

  container.innerHTML = `
    <div class="export-header">
      <div class="export-title">
        <p>J&T EXPRESS • DROP POINT BTH15 SUNGAI PANAS</p>
        <h2>DAILY OPERATION SCHEDULE</h2>
      </div>
      <div class="export-meta">
        <div>${todayStr}</div>
        <div style="font-size:12px;color:#6b7280;margin-top:4px;">Dokumen Resmi Operasional BTH15</div>
      </div>
    </div>
    ${bodyHtml}
  `;
};

async function exportImage(format) {
  const statusEl = document.getElementById('exportStatus');
  const target = document.getElementById('exportCanvas');
  if (!target) return;

  window.renderExportPreview();
  statusEl.textContent = `Merender gambar ${format.toUpperCase()} HD (minimal 3000px)...`;

  const maxSide = Math.max(target.offsetWidth, target.offsetHeight);
  const scale = Math.max(2.6, Math.ceil((3000 / maxSide) * 10) / 10);

  const canvas = await html2canvas(target, {
    scale,
    backgroundColor: '#ffffff',
    useCORS: true
  });

  const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
  const quality = format === 'jpg' ? 0.96 : 1.0;
  const link = document.createElement('a');
  const dateTag = new Date().toISOString().slice(0, 10);
  const type = document.getElementById('exportType').value;

  link.download = `BTH15_JADWAL_${type.toUpperCase()}_${dateTag}.${format}`;
  link.href = canvas.toDataURL(mime, quality);
  link.click();

  statusEl.textContent = `Selesai! Resolusi: ${canvas.width} x ${canvas.height} px`;
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('exportType').addEventListener('change', window.renderExportPreview);
  document.getElementById('btnExportJpg').addEventListener('click', () => exportImage('jpg'));
  document.getElementById('btnExportPng').addEventListener('click', () => exportImage('png'));
  document.getElementById('btnDownload').addEventListener('click', () => exportImage('png'));
  document.getElementById('btnPrint').addEventListener('click', () => window.print());
});