/**
 * Registro de certificados del modo Soldado (Vocabulario) en una Hoja de Google del Ejército.
 *
 * Instalación (la hace una cuenta del Ejército, una sola vez):
 *  1. Crear una Hoja de Google nueva. Menú Extensiones › Apps Script. Borrar lo que haya y pegar este archivo.
 *  2. Implementar › Nueva implementación › Tipo: Aplicación web.
 *     Ejecutar como: «Yo». Quién tiene acceso: «Cualquier usuario». Implementar y autorizar.
 *  3. Copiar la URL que termina en /exec y ponerla en data/soldados/config.json, en "sheetUrl".
 *
 * doPost: la app envía cada examen terminado (JSON). Se añade una fila en la pestaña «Resultados». Si la misma cédula ya
 * tiene un examen válido del mismo idioma en los últimos N días, la fila queda como «Repetido (no cuenta)».
 * doGet(?id=VC-XXXXX-XXXXX): lo que consulta verificar.html al escanear el QR del certificado.
 * La Hoja es el registro oficial: los superiores la filtran por unidad, grado o idioma.
 */
var SHEET = 'Resultados';
var HEAD = ['Recibido', 'Certificado', 'Fecha del examen', 'Nombre', 'Cédula', 'Grado', 'Unidad', 'Idioma', 'Nivel',
  'Correctas', 'Total', 'Detalle por nivel', 'Minutos', 'Intento', 'Estado', 'Versión de la app'];

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET);
  if (!sh) {
    sh = ss.insertSheet(SHEET);
    sh.appendRow(HEAD);
    sh.setFrozenRows(1);
  }
  return sh;
}

/* un texto que empieza por = + - @ se guarda como texto, nunca como fórmula */
function safe_(v) {
  var s = String(v == null ? '' : v).slice(0, 200);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var d = JSON.parse(e.postData.contents);
    var id = String(d.id || '');
    if (!/^VC-[0-9A-Z]{5}-[0-9A-Z]{5}$/.test(id)) return out_({ok: false});
    var sh = sheet_();
    var rows = sh.getDataRange().getValues();
    for (var i = 1; i < rows.length; i++) if (rows[i][1] === id) return out_({ok: true, dup: true});
    var cedula = String(d.cedula || '').replace(/\D/g, '');
    var t = new Date(d.at);
    if (isNaN(t.getTime())) t = new Date();
    var days = Math.max(1, Number(d.days) || 30);
    var repeated = false;
    for (var j = 1; j < rows.length; j++) {
      var r = rows[j];
      if (String(r[4]).replace(/\D/g, '') === cedula && r[7] === d.idioma && r[14] === 'Válido' &&
          Math.abs(t.getTime() - new Date(r[2]).getTime()) < days * 864e5) { repeated = true; break; }
    }
    var estado = repeated ? 'Repetido (no cuenta)' : 'Válido';
    sh.appendRow([new Date(), id, t, safe_(d.nombre), "'" + cedula, safe_(d.grado), safe_(d.unidad), safe_(d.idioma), safe_(d.nivel),
      Number(d.correctas) || 0, Number(d.total) || 0, safe_(d.detalle), Number(d.minutos) || 0, Number(d.intento) || 1, estado, safe_(d.app)]);
    return out_({ok: true, estado: estado});
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  var id = String((e && e.parameter && e.parameter.id) || '').trim().toUpperCase();
  if (!id) return out_({ok: false});
  var rows = sheet_().getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (r[1] !== id) continue;
    var ced = String(r[4]).replace(/\D/g, '');
    return out_({ok: true, found: true, nombre: r[3], cedula: '•••' + ced.slice(-4), grado: r[5], unidad: r[6], idioma: r[7],
      nivel: r[8], fecha: Utilities.formatDate(new Date(r[2]), 'America/Bogota', 'yyyy-MM-dd'), estado: r[14]});
  }
  return out_({ok: true, found: false});
}
