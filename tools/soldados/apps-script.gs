/**
 * Registro y examen de certificación del modo Soldado (Vocabulario), en una Hoja de Google del Ejército.
 *
 * La Hoja hace el examen y lo califica: las respuestas correctas nunca salen de aquí. La app pide el examen con la
 * clave de un solo uso que da el supervisor ese día, enseña las preguntas (sin las respuestas), envía lo que marcó el
 * soldado y recibe la nota y el número de certificado. El QR del certificado (verificar.html) consulta esta Hoja.
 *
 * Instalación (una cuenta del Ejército, una sola vez):
 *  1. Hoja de Google nueva › Extensiones › Apps Script. Borrar lo que haya y pegar este archivo.
 *  2. Cambiar CLAVE_BANCO (abajo) por la clave del banco que entrega el administrador de la app. Guardar.
 *  3. Elegir la función «instalar» y pulsar Ejecutar (autorizar). Crea las pestañas y carga el banco de preguntas.
 *  4. Implementar › Nueva implementación › Aplicación web. Ejecutar como: «Yo». Quién tiene acceso: «Cualquier usuario».
 *  5. La URL que termina en /exec va en data/soldados/config.json de la app ("sheetUrl").
 * Cada día de examen: en la Hoja, menú «Certificación › Generar claves de hoy» (una clave por soldado). La clave vale
 * solo ese día y para un examen.
 *
 * Pestañas: Resultados (el registro oficial) · Intentos (cada examen empezado, con su hoja de respuestas: no
 * compartir) · Claves · Banco (las preguntas con sus respuestas: no compartir).
 */
var CLAVE_BANCO = 'PEGAR_AQUI_LA_CLAVE_DEL_BANCO';
var BANK_URL = 'https://raw.githubusercontent.com/JuanAndresBaronBaron/vocabulary/main/data/soldados/bank.enc';
var TZ = 'America/Bogota';
var CFG = {perLevel: 6, minutes: 30, days: 30, pass: 4, graceMin: 10};
var LV = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
var LANG = {en: 'Inglés', fr: 'Francés', da: 'Danés'};
var T = {res: 'Resultados', int: 'Intentos', cla: 'Claves', ban: 'Banco'};
var HEAD = {
  res: ['Recibido', 'Certificado', 'Fecha del examen', 'Nombre', 'Cédula', 'Grado', 'Unidad', 'Idioma', 'Nivel',
    'Correctas', 'Total', 'Detalle por nivel', 'Minutos', 'Intento', 'Estado', 'Clave', 'Versión de la app'],
  int: ['Certificado', 'Cédula', 'Idioma', 'Inicio', 'Límite', 'Respuestas (no compartir)', 'Estado', 'Clave'],
  cla: ['Clave', 'Día', 'Creada', 'Usada por (cédula)', 'Idioma', 'Usada a las'],
  ban: ['Idioma', 'Nivel', 'Tipo', 'Datos']
};

/* ---------------- instalación y menú ---------------- */
function instalar() {
  Object.keys(T).forEach(function (k) { sheet_(k); });
  var n = cargarBanco_();
  try { SpreadsheetApp.getActiveSpreadsheet().toast('Listo: ' + n + ' preguntas en el banco.', 'Certificación', 10); } catch (e) {}
  Logger.log('Banco cargado: ' + n + ' preguntas');
  return n;
}
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Certificación')
    .addItem('Generar claves de hoy', 'menuClaves')
    .addItem('Volver a cargar el banco de preguntas', 'instalar')
    .addToUi();
}
function menuClaves() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Claves de hoy', '¿Cuántos soldados presentan el examen hoy? (1 a 300)', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var n = Math.max(1, Math.min(300, parseInt(r.getResponseText(), 10) || 0));
  var keys = claves(n);
  ui.alert('Claves de hoy (' + today_() + ')', 'Están también en la pestaña «Claves». Cada una vale para un examen, solo hoy:\n\n' + keys.join('   '), ui.ButtonSet.OK);
}
/* n claves nuevas para hoy (también se puede llamar desde el editor) */
function claves(n) {
  var sh = sheet_('cla'), A = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', out = [], day = today_(), now = new Date();
  for (var i = 0; i < (n || 1); i++) {
    var k = '';
    for (var j = 0; j < 6; j++) k += A.charAt(Math.floor(Math.random() * A.length));
    out.push(k);
    sh.appendRow([k, "'" + day, now, '', '', '']);
  }
  return out;
}

/* ---------------- web ---------------- */
function doGet(e) {
  var p = (e && e.parameter) || {};
  var id = String(p.id || '').trim().toUpperCase();
  if (!id) return out_({ok: true, app: 'vocabulario-certificacion'});
  var rows = sheet_('res').getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (r[1] !== id) continue;
    var ced = String(r[4]).replace(/\D/g, '');
    return out_({ok: true, found: true, nombre: r[3], cedula: '•••' + ced.slice(-4), grado: r[5], unidad: r[6], idioma: r[7],
      nivel: r[8], fecha: Utilities.formatDate(new Date(r[2]), TZ, 'yyyy-MM-dd'), estado: r[14]});
  }
  return out_({ok: true, found: false});
}
function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var d = JSON.parse(e.postData.contents);
    if (d.action === 'start') return out_(start_(d));
    if (d.action === 'submit') return out_(submit_(d));
    return out_({ok: false, why: 'accion'});
  } catch (err) {
    return out_({ok: false, why: 'error', msg: String(err && err.message || err)});
  } finally {
    lock.releaseLock();
  }
}

/* empezar: clave de hoy sin usar y ningún intento del mismo idioma en CFG.days días; devuelve las preguntas sin las
   respuestas y guarda el intento con su hoja de respuestas */
function start_(d) {
  var ced = String(d.cedula || '').replace(/\D/g, ''), lang = String(d.idioma || '');
  var key = String(d.clave || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (!/^\d{5,12}$/.test(ced) || !LANG[lang] || String(d.nombre || '').trim().length < 5) return {ok: false, why: 'datos'};
  var now = new Date(), si = sheet_('int'), ints = si.getDataRange().getValues();
  for (var i = 1; i < ints.length; i++) {
    var r = ints[i];
    if (String(r[1]).replace(/\D/g, '') === ced && r[2] === lang && now.getTime() - new Date(r[3]).getTime() < CFG.days * 864e5) {
      return {ok: false, why: 'wait', next: new Date(r[3]).getTime() + CFG.days * 864e5};
    }
  }
  var sc = sheet_('cla'), cl = sc.getDataRange().getValues(), row = -1, day = today_();
  for (var j = 1; j < cl.length; j++) if (String(cl[j][0]).toUpperCase() === key) { row = j; break; }
  if (row < 0 || dayOf_(cl[row][1]) !== day) return {ok: false, why: 'clave'};
  if (cl[row][3]) return {ok: false, why: 'usada'};
  var bank = bank_(lang);
  if (!bank) return {ok: false, why: 'banco'};
  var exam = build_(bank);
  var id = certId_(), lim = new Date(now.getTime() + CFG.minutes * 60e3);
  sc.getRange(row + 1, 4, 1, 3).setValues([["'" + ced, lang, now]]);
  si.appendRow([id, "'" + ced, lang, now, lim,
    JSON.stringify({a: exam.a, who: {nombre: safe_(d.nombre), grado: safe_(d.grado), unidad: safe_(d.unidad), app: safe_(d.app)}}), 'En curso', key]);
  return {ok: true, id: id, left: lim.getTime() - now.getTime(), qs: exam.qs};
}
/* entregar: se califica aquí; más de graceMin minutos después del límite no cuenta */
function submit_(d) {
  var id = String(d.id || ''), ced = String(d.cedula || '').replace(/\D/g, '');
  var si = sheet_('int'), ints = si.getDataRange().getValues(), row = -1;
  for (var i = 1; i < ints.length; i++) if (ints[i][0] === id) { row = i; break; }
  if (row < 0 || String(ints[row][1]).replace(/\D/g, '') !== ced) return {ok: false, why: 'intento'};
  var it = ints[row];
  if (it[6] !== 'En curso') return result_(id);
  var info = JSON.parse(it[5]), key = info.a, ans = Array.isArray(d.ans) ? d.ans : [];
  var det = {}, ok = 0, tot = 0;
  LV.forEach(function (lv) { det[lv] = [0, 0]; });
  key.forEach(function (q, k) {
    det[q.lv][1]++; tot++;
    if (typeof ans[k] === 'number' && ans[k] === q.a) { det[q.lv][0]++; ok++; }
  });
  var lv = '';
  for (var x = 0; x < LV.length; x++) { var c = det[LV[x]]; if (c[1] && c[0] >= Math.min(CFG.pass, c[1])) lv = LV[x]; else break; }
  var now = new Date(), t0 = new Date(it[3]).getTime(), lim = new Date(it[4]).getTime();
  var estado = now.getTime() > lim + CFG.graceMin * 60e3 ? 'Fuera de tiempo (no cuenta)' : 'Válido';
  var n = 0;
  for (var m = 1; m < ints.length; m++) if (String(ints[m][1]).replace(/\D/g, '') === ced && ints[m][2] === it[2]) n++;
  var w = info.who || {};
  sheet_('res').appendRow([now, id, new Date(t0), w.nombre, "'" + ced, w.grado, w.unidad, LANG[it[2]], lv || 'Sin nivel', ok, tot,
    LV.map(function (l) { return l + ' ' + det[l][0] + '/' + det[l][1]; }).join(' · '),
    Math.max(1, Math.round((Math.min(now.getTime(), lim) - t0) / 60e3)), n, estado, it[7], w.app]);
  si.getRange(row + 1, 7).setValue(estado);
  return result_(id);
}
function result_(id) {
  var rows = sheet_('res').getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (r[1] !== id) continue;
    var det = {};
    String(r[11]).split(' · ').forEach(function (p) { var m = /^([ABC][12]) (\d+)\/(\d+)$/.exec(p); if (m) det[m[1]] = [Number(m[2]), Number(m[3])]; });
    return {ok: true, id: id, lv: r[8] === 'Sin nivel' ? '' : String(r[8]), right: Number(r[9]), tot: Number(r[10]), det: det,
      estado: r[14], n: Number(r[13]), at: new Date(r[2]).getTime()};
  }
  return {ok: false, why: 'intento'};
}

/* ---------------- el examen ---------------- */
function build_(bank) {
  var qs = [], a = [], nG = Math.floor(CFG.perLevel / 2), nV = CFG.perLevel - nG;
  LV.forEach(function (lv) {
    var b = bank[lv] || {g: [], v: []};
    shuffle_(b.g).slice(0, nG).forEach(function (q) {
      var o = shuffle_(q.o.map(function (t, i) { return {t: String(t), ok: i === q.a}; }));
      qs.push({k: 'g', lv: lv, s: q.s, o: o.map(function (x) { return x.t; })});
      a.push({lv: lv, a: indexOk_(o)});
    });
    var pool = b.v;
    shuffle_(pool).slice(0, nV).forEach(function (x) {
      var others = shuffle_(pool.filter(function (y) { return y.w !== x.w && y.es !== x.es; })).slice(0, 3);
      var o = shuffle_([x].concat(others));
      qs.push({k: 'v', lv: lv, es: x.es, o: o.map(function (y) { return y.w; }), ipa: o.map(function (y) { return y.ipa || ''; })});
      a.push({lv: lv, a: o.indexOf(x)});
    });
  });
  return {qs: qs, a: a};
}
function indexOk_(o) { for (var i = 0; i < o.length; i++) if (o[i].ok) return i; return -1; }
function bank_(lang) {
  var rows = sheet_('ban').getDataRange().getValues(), out = {}, n = 0;
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (r[0] !== lang) continue;
    out[r[1]] = out[r[1]] || {g: [], v: []};
    out[r[1]][r[2]].push(JSON.parse(r[3]));
    n++;
  }
  return n ? out : null;
}
/* el banco viene cifrado del repositorio público (data/soldados/bank.enc) y solo se abre con CLAVE_BANCO */
function cargarBanco_() {
  if (!CLAVE_BANCO || /PEGAR_AQUI/.test(CLAVE_BANCO)) throw new Error('Falta la clave del banco (CLAVE_BANCO, arriba del todo).');
  var enc = UrlFetchApp.fetch(BANK_URL).getContentText().trim();
  var data = JSON.parse(decrypt_(enc, CLAVE_BANCO));
  var rows = [];
  Object.keys(LANG).forEach(function (lang) {
    LV.forEach(function (lv) {
      var b = (data[lang] || {})[lv] || {};
      ['g', 'v'].forEach(function (k) { (b[k] || []).forEach(function (x) { rows.push([lang, lv, k, JSON.stringify(x)]); }); });
    });
  });
  var sh = sheet_('ban');
  sh.clearContents();
  sh.appendRow(HEAD.ban);
  if (rows.length) sh.getRange(2, 1, rows.length, 4).setValues(rows);
  return rows.length;
}
/* base64(nonce[16] + (texto XOR HMAC-SHA256(clave, nonce + contador de 4 bytes)) + HMAC-SHA256(clave, "tag" + nonce +
   cifrado)), con clave = SHA-256 de CLAVE_BANCO (tools/soldados/build_bank.py cifra igual) */
function decrypt_(b64, pass) {
  var all = Utilities.base64Decode(b64);
  var key = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, pass, Utilities.Charset.UTF_8);
  var nonce = all.slice(0, 16), ct = all.slice(16, all.length - 32), tag = all.slice(all.length - 32);
  var t = Utilities.computeHmacSignature(Utilities.MacAlgorithm.HMAC_SHA_256, [116, 97, 103].concat(nonce, ct), key);
  for (var x = 0; x < 32; x++) if (t[x] !== tag[x]) throw new Error('La clave del banco no es correcta.');
  var out = new Array(ct.length);
  for (var i = 0; i * 32 < ct.length; i++) {
    var ks = Utilities.computeHmacSignature(Utilities.MacAlgorithm.HMAC_SHA_256,
      nonce.concat([sb_(i >>> 24), sb_(i >>> 16), sb_(i >>> 8), sb_(i)]), key);
    for (var j = 0; j < 32 && i * 32 + j < ct.length; j++) out[i * 32 + j] = sb_(ct[i * 32 + j] ^ ks[j]);
  }
  return Utilities.newBlob(out).getDataAsString('UTF-8');
}
function sb_(v) { return ((v & 255) << 24) >> 24; }

/* ---------------- utilidades ---------------- */
function sheet_(k) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(T[k]);
  if (!sh) {
    sh = ss.insertSheet(T[k]);
    sh.appendRow(HEAD[k]);
    sh.setFrozenRows(1);
  }
  return sh;
}
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function dayOf_(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v).replace(/^'/, ''); }
function certId_() {
  var A = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', s = '';
  for (var i = 0; i < 10; i++) s += A.charAt(Math.floor(Math.random() * A.length));
  return 'VC-' + s.slice(0, 5) + '-' + s.slice(5);
}
function shuffle_(a) {
  a = a.slice();
  for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
/* un texto que empieza por = + - @ se guarda como texto, nunca como fórmula */
function safe_(v) {
  var s = String(v == null ? '' : v).slice(0, 200);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
