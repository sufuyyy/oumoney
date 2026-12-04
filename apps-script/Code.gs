/**
 * Oumoney backend. Google Sheets as the database, this script as the API.
 *
 * Setup (sekali):
 * 1. Buka spreadsheet kosong > Extensions > Apps Script, tempel file ini.
 * 2. Jalankan fungsi `setup` sekali. Token API muncul di Execution log.
 * 3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 * 4. Salin URL web app ke GAS_URL dan token ke GAS_TOKEN di Vercel.
 * Update kode berikutnya: Deploy > Manage deployments > Edit > Version: New version,
 * supaya URL-nya tetap sama.
 */

var SCHEMA = {
  Kategori: ['id', 'nama', 'ikon', 'urutan', 'aktif', 'dibuat', 'diubah'],
  Sumber: ['id', 'nama', 'ikon', 'urutan', 'aktif', 'dibuat', 'diubah'],
  Transaksi: ['id', 'tipe', 'nominal', 'kategori_id', 'sumber_id', 'keterangan', 'tanggal', 'oleh', 'diubah_oleh', 'dibuat', 'diubah', 'dihapus'],
  Rincian: ['id', 'transaksi_id', 'nama', 'nominal', 'urutan']
};
var NUMBER_COLS = { nominal: true, urutan: true };
var BOOL_COLS = { aktif: true, dihapus: true };

var DEFAULT_KATEGORI = [
  ['Ops Rumah Tangga', 'rumah'], ['Makan', 'makan'], ['Transport', 'transport'], ['Tagihan', 'tagihan'],
  ['Kesehatan', 'kesehatan'], ['Cicilan', 'cicilan'], ['Tabungan', 'tabungan'], ['Lainnya', 'lainnya']
];
var DEFAULT_SUMBER = [['Gaji', 'gaji'], ['Freelance', 'freelance'], ['Bonus dan THR', 'bonus'], ['Lainnya', 'lainnya']];

var WRITE_ACTIONS = { saveTransaksi: true, deleteTransaksi: true, saveKategori: true, saveSumber: true, reorderKategori: true, reorderSumber: true };

var ACTIONS = {
  getAll: getAll,
  saveTransaksi: saveTransaksi,
  deleteTransaksi: deleteTransaksi,
  saveKategori: function (p, user) { return saveMaster('Kategori', p, user); },
  saveSumber: function (p, user) { return saveMaster('Sumber', p, user); },
  reorderKategori: function (p) { return reorderMaster('Kategori', p); },
  reorderSumber: function (p) { return reorderMaster('Sumber', p); }
};

/* ---------- entry ---------- */

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var token = PropertiesService.getScriptProperties().getProperty('API_TOKEN');
    if (!token || req.token !== token) throw fail('UNAUTHORIZED', 'Token API tidak cocok');
    var fn = ACTIONS[req.action];
    if (!fn) throw fail('NOT_FOUND', 'Aksi tidak dikenal: ' + req.action);
    var payload = req.payload || {};
    var user = String(req.user || '');
    var data = WRITE_ACTIONS[req.action] ? withLock(function () { return fn(payload, user); }) : fn(payload, user);
    return json({ ok: true, data: data });
  } catch (err) {
    if (err && err.code) return json({ ok: false, error: { code: err.code, message: err.message, detail: err.detail || null } });
    return json({ ok: false, error: { code: 'INTERNAL', message: String((err && err.message) || err) } });
  }
}

function doGet() {
  return json({ ok: true, data: { service: 'oumoney', time: nowIso() } });
}

/* ---------- actions ---------- */

function getAll() {
  var transaksi = readTable('Transaksi').filter(function (t) { return !t.dihapus; });
  var alive = {};
  transaksi.forEach(function (t) { alive[t.id] = true; delete t.dihapus; });
  var rincian = readTable('Rincian').filter(function (r) { return alive[r.transaksi_id]; });
  return {
    kategori: readTable('Kategori'),
    sumber: readTable('Sumber'),
    transaksi: transaksi,
    rincian: rincian,
    serverTime: nowIso()
  };
}

function saveTransaksi(p, user) {
  var t = p.transaksi || {};
  var tipe = String(t.tipe || '');
  if (!t.id) throw fail('VALIDATION', 'id wajib diisi');
  if (tipe !== 'keluar' && tipe !== 'masuk') throw fail('VALIDATION', 'Tipe harus keluar atau masuk');
  var nominal = Math.round(Number(t.nominal));
  if (!(nominal > 0)) throw fail('VALIDATION', 'Nominal harus lebih dari 0');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(t.tanggal || ''))) throw fail('VALIDATION', 'Format tanggal harus YYYY-MM-DD');
  if (tipe === 'keluar' && !findRow('Kategori', t.kategori_id)) throw fail('NOT_FOUND', 'Kategori tidak ditemukan');
  if (tipe === 'masuk' && !findRow('Sumber', t.sumber_id)) throw fail('NOT_FOUND', 'Sumber pemasukan tidak ditemukan');

  var existing = findRow('Transaksi', t.id);
  // A deleted entry only comes back through an explicit undo.
  if (existing && existing.obj.dihapus && !p.restore) throw fail('NOT_FOUND', 'Catatan ini sudah dihapus');
  var now = nowIso();
  var row = {
    id: String(t.id),
    tipe: tipe,
    nominal: nominal,
    kategori_id: tipe === 'keluar' ? String(t.kategori_id) : '',
    sumber_id: tipe === 'masuk' ? String(t.sumber_id) : '',
    keterangan: String(t.keterangan || '').slice(0, 120),
    tanggal: String(t.tanggal),
    oleh: existing ? existing.obj.oleh : (user || String(t.oleh || '')),
    diubah_oleh: user,
    dibuat: existing ? existing.obj.dibuat : String(t.dibuat || now),
    diubah: now,
    dihapus: false
  };
  writeRow('Transaksi', row, existing);

  deleteWhere('Rincian', 'transaksi_id', row.id);
  var rincian = (p.rincian || []).filter(function (r) { return String(r.nama || '').trim(); }).map(function (r, i) {
    var n = r.nominal === null || r.nominal === '' || r.nominal === undefined ? '' : Math.round(Number(r.nominal));
    return { id: String(r.id || Utilities.getUuid()), transaksi_id: row.id, nama: String(r.nama).trim().slice(0, 80), nominal: n, urutan: i };
  });
  appendRows('Rincian', rincian);

  delete row.dihapus;
  return { transaksi: row, rincian: rincian.map(cleanRincian) };
}

function deleteTransaksi(p, user) {
  var found = findRow('Transaksi', p.id);
  if (!found) return { id: p.id, missing: true };
  var row = found.obj;
  row.dihapus = true;
  row.diubah = nowIso();
  row.diubah_oleh = user;
  writeRow('Transaksi', row, found);
  return { id: p.id };
}

function saveMaster(sheet, p, user) {
  var item = p.item || {};
  if (!item.id) throw fail('VALIDATION', 'id wajib diisi');
  var nama = String(item.nama || '').trim();
  if (!nama) throw fail('VALIDATION', 'Nama wajib diisi');
  if (nama.length > 40) throw fail('VALIDATION', 'Nama maksimal 40 huruf');
  var all = readTable(sheet);
  var dup = all.filter(function (k) { return k.id !== item.id && String(k.nama).trim().toLowerCase() === nama.toLowerCase(); })[0];
  if (dup) throw fail('DUPLICATE', nama + ' sudah ada', { id: dup.id, aktif: dup.aktif });

  var existing = findRow(sheet, item.id);
  var now = nowIso();
  var maxUrut = all.reduce(function (m, k) { return Math.max(m, Number(k.urutan) || 0); }, -1);
  var row = {
    id: String(item.id),
    nama: nama,
    ikon: String(item.ikon || (existing && existing.obj.ikon) || 'lainnya'),
    urutan: item.urutan !== undefined && item.urutan !== null ? Number(item.urutan) : (existing ? existing.obj.urutan : maxUrut + 1),
    aktif: item.aktif === undefined ? (existing ? existing.obj.aktif : true) : !!item.aktif,
    dibuat: existing ? existing.obj.dibuat : now,
    diubah: now
  };
  writeRow(sheet, row, existing);
  return { item: row };
}

function reorderMaster(sheet, p) {
  var ids = p.ids || [];
  var sh = getSheet(sheet);
  var head = SCHEMA[sheet];
  var values = sh.getDataRange().getValues();
  var idCol = head.indexOf('id');
  var urCol = head.indexOf('urutan');
  for (var r = 1; r < values.length; r++) {
    var pos = ids.indexOf(String(values[r][idCol]));
    if (pos >= 0) sh.getRange(r + 1, urCol + 1).setValue(pos);
  }
  return { ids: ids };
}

/* ---------- setup ---------- */

function setup() {
  var ss = SpreadsheetApp.getActive();
  Object.keys(SCHEMA).forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    var head = SCHEMA[name];
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
    head.forEach(function (col, i) {
      if (!NUMBER_COLS[col] && !BOOL_COLS[col]) sh.getRange(1, i + 1, sh.getMaxRows(), 1).setNumberFormat('@');
    });
  });
  var now = nowIso();
  if (readTable('Kategori').length === 0) {
    appendRows('Kategori', DEFAULT_KATEGORI.map(function (k, i) { return { id: Utilities.getUuid(), nama: k[0], ikon: k[1], urutan: i, aktif: true, dibuat: now, diubah: now }; }));
  }
  if (readTable('Sumber').length === 0) {
    appendRows('Sumber', DEFAULT_SUMBER.map(function (k, i) { return { id: Utilities.getUuid(), nama: k[0], ikon: k[1], urutan: i, aktif: true, dibuat: now, diubah: now }; }));
  }
  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty('API_TOKEN');
  if (!token) {
    token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    props.setProperty('API_TOKEN', token);
  }
  Logger.log('API_TOKEN: ' + token);
}

/* ---------- sheet helpers ---------- */

function getSheet(name) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw fail('INTERNAL', 'Sheet ' + name + ' belum ada. Jalankan setup.');
  return sh;
}

function readTable(name) {
  var head = SCHEMA[name];
  var values = getSheet(name).getDataRange().getValues();
  var out = [];
  for (var r = 1; r < values.length; r++) {
    if (!values[r][0]) continue;
    out.push(toObj(head, values[r]));
  }
  return name === 'Rincian' ? out.map(cleanRincian) : out;
}

function toObj(head, row) {
  var o = {};
  head.forEach(function (col, i) {
    var v = row[i];
    if (BOOL_COLS[col]) o[col] = v === true || String(v).toUpperCase() === 'TRUE';
    else if (NUMBER_COLS[col]) o[col] = v === '' ? null : Number(v);
    else o[col] = v instanceof Date ? Utilities.formatDate(v, 'Asia/Jakarta', 'yyyy-MM-dd') : String(v);
  });
  return o;
}

function cleanRincian(r) {
  return { id: r.id, transaksi_id: r.transaksi_id, nama: r.nama, nominal: r.nominal === '' || r.nominal === null ? null : Number(r.nominal), urutan: Number(r.urutan) || 0 };
}

function toRow(head, obj) {
  return head.map(function (col) {
    var v = obj[col];
    if (v === undefined || v === null) return '';
    return v;
  });
}

function findRow(name, id) {
  if (!id) return null;
  var head = SCHEMA[name];
  var values = getSheet(name).getDataRange().getValues();
  for (var r = 1; r < values.length; r++) {
    if (String(values[r][0]) === String(id)) return { index: r + 1, obj: toObj(head, values[r]) };
  }
  return null;
}

function writeRow(name, obj, existing) {
  var head = SCHEMA[name];
  var sh = getSheet(name);
  var row = toRow(head, obj);
  if (existing) sh.getRange(existing.index, 1, 1, head.length).setValues([row]);
  else sh.appendRow(row);
}

function appendRows(name, objs) {
  if (!objs.length) return;
  var head = SCHEMA[name];
  var sh = getSheet(name);
  var rows = objs.map(function (o) { return toRow(head, o); });
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, head.length).setValues(rows);
}

function deleteWhere(name, col, value) {
  var head = SCHEMA[name];
  var c = head.indexOf(col);
  var sh = getSheet(name);
  var values = sh.getDataRange().getValues();
  for (var r = values.length - 1; r >= 1; r--) {
    if (String(values[r][c]) === String(value)) sh.deleteRow(r + 1);
  }
}

/* ---------- utils ---------- */

function withLock(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function fail(code, message, detail) {
  var e = new Error(message);
  e.code = code;
  e.detail = detail;
  return e;
}

function nowIso() {
  return new Date().toISOString();
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
