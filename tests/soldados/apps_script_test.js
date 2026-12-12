/* Prueba del script de la Hoja (tools/soldados/apps-script.gs) en Node, con Google Apps Script de mentira:
   instalar (descifra data/soldados/bank.enc), claves de hoy, examen sin respuestas, calificación en la Hoja, clave
   usada, un solo intento cada 30 días, fuera de tiempo y verificación por id.
   Uso: BANK_KEY='la clave' node tests/soldados/apps_script_test.js */
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto"), vm = require("vm"), assert = require("assert");
const ROOT = path.resolve(__dirname, "../..");
const KEY = process.env.BANK_KEY; if(!KEY) throw new Error("BANK_KEY");
const signed = buf => Array.from(buf, b => (b << 24) >> 24);
const bytes = a => Buffer.from(a.map(b => b & 255));
let NOW = Date.parse("2026-12-12T15:00:00Z");
class FakeDate extends Date { constructor(...a){ if(a.length) super(...a); else super(NOW); } static now(){ return NOW; } }
function sheetObj(name){
  const rows = [];
  return {name, rows,
    appendRow(r){ rows.push(r.slice()); }, setFrozenRows(){}, clearContents(){ rows.length = 0; },
    getDataRange(){ return {getValues: () => rows.map(r => r.slice())}; },
    getRange(r, c, nr = 1, nc = 1){ return {
      setValues(v){ for(let i = 0; i < nr; i++){ rows[r - 1 + i] = rows[r - 1 + i] || []; for(let j = 0; j < nc; j++) rows[r - 1 + i][c - 1 + j] = v[i][j]; } },
      setValue(v){ rows[r - 1][c - 1] = v; }}; }};
}
const sheets = {};
const ctx = {
  Date: FakeDate, Math, JSON, String, Number, Array, Object, RegExp, Error, parseInt,
  Logger: {log(){}},
  SpreadsheetApp: {getActiveSpreadsheet: () => ({getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = sheetObj(n)), toast(){}})},
  UrlFetchApp: {fetch: () => ({getContentText: () => fs.readFileSync(path.join(ROOT, "data/soldados/bank.enc"), "utf8")})},
  LockService: {getScriptLock: () => ({waitLock(){}, releaseLock(){}})},
  ContentService: {MimeType: {JSON: "json"}, createTextOutput: t => ({setMimeType(){ return this; }, text: t})},
  Utilities: {
    DigestAlgorithm: {SHA_256: "sha256"}, Charset: {UTF_8: "utf8"}, MacAlgorithm: {HMAC_SHA_256: "sha256"},
    base64Decode: s => signed(Buffer.from(s, "base64")),
    computeDigest: (alg, s) => signed(crypto.createHash("sha256").update(s, "utf8").digest()),
    computeHmacSignature: (alg, v, k) => signed(crypto.createHmac("sha256", bytes(k)).update(bytes(v)).digest()),
    newBlob: a => ({getDataAsString: () => bytes(a).toString("utf8")}),
    formatDate: (d, tz, f) => new Date(d.getTime() - 5 * 3600e3).toISOString().slice(0, 10),
  },
};
vm.createContext(ctx);
const src = fs.readFileSync(path.join(ROOT, "tools/soldados/apps-script.gs"), "utf8").replace("PEGAR_AQUI_LA_CLAVE_DEL_BANCO", KEY);
vm.runInContext(src, ctx);
const post = d => JSON.parse(ctx.doPost({postData: {contents: JSON.stringify(d)}}).text);
const get = id => JSON.parse(ctx.doGet({parameter: {id}}).text);

const n = ctx.instalar();
assert.strictEqual(n, 3 * 6 * 120, "banco: 3 idiomas × 6 niveles × 120");
const [k1, k2, k3] = ctx.claves(3);
const who = {cedula: "1012345678", nombre: "Juan Pérez Gómez", grado: "Cabo tercero", unidad: "Batallón 1", app: "v43"};
assert.deepStrictEqual(post({action: "start", clave: "NOPE00", idioma: "en", ...who}).why, "clave");
const s = post({action: "start", clave: k1.toLowerCase(), idioma: "en", ...who});
assert.ok(s.ok && s.qs.length === 36 && s.left === 30 * 60e3, JSON.stringify(s).slice(0, 200));
assert.ok(s.qs.every(q => !("a" in q)), "las preguntas no llevan la respuesta");
assert.strictEqual(post({action: "start", clave: k1, idioma: "fr", ...who, cedula: "999999"}).why, "usada");
assert.strictEqual(post({action: "start", clave: k2, idioma: "en", ...who}).why, "wait", "un intento por idioma cada 30 días");
/* las respuestas, solo en la Hoja: todo bien hasta B1 */
const key = JSON.parse(sheets["Intentos"].rows[1][5]).a;
const ans = key.map((q, i) => ["A1", "A2", "B1"].includes(q.lv) ? q.a : (q.a + 1) % s.qs[i].o.length);
NOW += 12 * 60e3;
assert.strictEqual(post({action: "submit", id: s.id, cedula: "1", ans}).why, "intento", "otra cédula no entrega");
const r = post({action: "submit", id: s.id, cedula: who.cedula, ans});
assert.ok(r.ok && r.lv === "B1" && r.right === 18 && r.tot === 36 && r.estado === "Válido" && r.det.B1[0] === 6, JSON.stringify(r));
const again = post({action: "submit", id: s.id, cedula: who.cedula, ans: key.map(q => q.a)});
assert.strictEqual(again.lv, "B1", "entregar otra vez no cambia la nota");
assert.strictEqual(sheets["Resultados"].rows.length, 2);
const v = get(s.id);
assert.ok(v.found && v.nivel === "B1" && v.cedula === "•••5678" && v.estado === "Válido", JSON.stringify(v));
assert.strictEqual(get("VC-AAAAA-BBBBB").found, false);
/* francés con la otra clave, entregado tarde: no cuenta */
const s2 = post({action: "start", clave: k3, idioma: "fr", ...who});
assert.ok(s2.ok);
NOW += 45 * 60e3;
const r2 = post({action: "submit", id: s2.id, cedula: who.cedula, ans: []});
assert.strictEqual(r2.estado, "Fuera de tiempo (no cuenta)");
/* una clave de ayer no vale */
const [old] = ctx.claves(1); NOW += 24 * 3600e3;
assert.strictEqual(post({action: "start", clave: old, idioma: "da", ...who}).why, "clave");
console.log("apps-script OK");
