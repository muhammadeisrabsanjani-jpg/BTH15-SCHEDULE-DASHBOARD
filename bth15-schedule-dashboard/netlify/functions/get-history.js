const { getSheetsClient, getSpreadsheetId, jsonResponse } = require('./lib/sheetsClient');

exports.handler = async () => {
  try {
    const sheets = getSheetsClient();
    const spreadsheetId = getSpreadsheetId();
    const historySheet = process.env.SHEET_HISTORY || 'HISTORY_OFF_DUTY';

    const res = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `'${historySheet}'!A2:F5000`
    });

    const rows = res.data.values || [];
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 31);

    const history = rows
      .map(r => {
        const hasTimCol = r.length >= 6 || ['SPRINTER', 'PROCESSING'].includes(String(r[1] || '').trim().toUpperCase());
        if (hasTimCol) {
          return {
            tanggal: String(r[0] || '').trim(),
            tim: String(r[1] || 'SPRINTER').trim().toUpperCase(),
            nama: String(r[2] || '').trim(),
            kode: String(r[3] || '').trim(),
            status: String(r[4] || '').trim().toUpperCase(),
            waktu: String(r[5] || '').trim()
          };
        }
        return {
          tanggal: String(r[0] || '').trim(),
          tim: 'SPRINTER',
          nama: String(r[1] || '').trim(),
          kode: String(r[2] || '').trim(),
          status: String(r[3] || '').trim().toUpperCase(),
          waktu: String(r[4] || '').trim()
        };
      })
      .filter(item => {
        if (!item.nama || !item.tanggal) return false;
        const d = new Date(item.tanggal);
        return isNaN(d.getTime()) || d >= cutoff;
      })
      .reverse();

    return jsonResponse(200, {
      updatedAt: new Date().toISOString(),
      total: history.length,
      history
    });
  } catch (err) {
    return jsonResponse(500, {
      error: err.message || 'Gagal membaca riwayat OFF DUTY.'
    });
  }
};