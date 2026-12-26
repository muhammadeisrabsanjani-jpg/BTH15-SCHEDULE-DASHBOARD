const { getSheetsClient, getSpreadsheetId, jsonResponse } = require('./lib/sheetsClient');

function normalizeTime(val) {
  if (!val) return '-';
  const s = String(val).trim();
  const match = s.match(/(\d{1,2})[:.](\d{2})/);
  if (match) {
    return `${match[1].padStart(2, '0')}:${match[2]}`;
  }
  return s;
}

function normalizeStatus(val) {
  const s = String(val || '').trim().toUpperCase();
  if (s === 'OFF' || s === 'OFF DUTY' || s === 'LIBUR') return 'OFF DUTY';
  return 'ON DUTY';
}

function isAktif(val) {
  const s = String(val || '').trim().toUpperCase();
  return s !== 'NONAKTIF' && s !== 'INACTIVE' && s !== 'TIDAK AKTIF';
}

exports.handler = async () => {
  try {
    const sheets = getSheetsClient();
    const spreadsheetId = getSpreadsheetId();
    const sprinterSheet = process.env.SHEET_SPRINTER || 'sprinter';
    const processingSheet = process.env.SHEET_PROCESSING || 'tim proccesing';

    const res = await sheets.spreadsheets.values.batchGet({
      spreadsheetId,
      ranges: [`'${sprinterSheet}'!A2:E1000`, `'${processingSheet}'!A2:E1000`]
    });

    const valueRanges = res.data.valueRanges || [];
    const sprinterRows = valueRanges[0]?.values || [];
    const processingRows = valueRanges[1]?.values || [];

    const sprinters = [];
    for (const row of sprinterRows) {
      const kode = String(row[0] || '').trim();
      const leader = String(row[1] || '').trim();
      const nama = String(row[2] || '').trim();
      const statusPersonel = row[3];
      const statusDuty = row[4];

      if (!nama || !isAktif(statusPersonel)) continue;

      const isLeader = nama.toLowerCase() === leader.toLowerCase();
      sprinters.push({
        kode: kode || '-',
        leader: leader || '-',
        nama,
        isLeader,
        status: normalizeStatus(statusDuty)
      });
    }

    const processing = [];
    for (const row of processingRows) {
      const jamMasuk = normalizeTime(row[0]);
      const nama = String(row[1] || '').trim();
      const tugas = String(row[2] || '').trim();
      const statusPersonel = row[3];
      const statusDuty = row[4];

      if (!nama || !isAktif(statusPersonel)) continue;

      processing.push({
        jamMasuk,
        nama,
        tugas: tugas || '-',
        status: normalizeStatus(statusDuty)
      });
    }

    const totalSprinter = sprinters.length;
    const onDutyCount = sprinters.filter(s => s.status === 'ON DUTY').length;
    const offDutyCount = sprinters.filter(s => s.status === 'OFF DUTY').length;

    const totalProcessing = processing.length;
    const processingScheduled = processing.filter(p => p.status === 'ON DUTY').length;
    const processingOffCount = processing.filter(p => p.status === 'OFF DUTY').length;

    return jsonResponse(200, {
      updatedAt: new Date().toISOString(),
      summary: {
        totalSprinter,
        onDutyCount,
        offDutyCount,
        totalProcessing,
        processingScheduled,
        processingOffCount
      },
      sprinters,
      processing
    });
  } catch (err) {
    return jsonResponse(500, {
      error: err.message || 'Gagal membaca data dari Google Sheets.'
    });
  }
};