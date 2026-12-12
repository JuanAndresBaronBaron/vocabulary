/* Módulo soldier (window.vocabSoldier): el modo Soldado y la certificación de nivel para el Ejército.
   · Código de unidad: se escribe una vez en #/soldado (pasando la Puerta de mayores) o se abre con #/soldado?c=XXXXX-XXXXX.
     Se comprueba con PBKDF2-SHA256 contra data/soldados/codes.json ({salt, iter, codes: {hash: unidad}}; los códigos
     los crea tools/soldados/codes.py y solo se publican sus hashes). Queda en la partida ("soldier", js/save.js), así
     que con Google Drive vale en todos sus aparatos. Al arrancar se vuelve a comprobar: un código quitado de la lista
     apaga el modo (sin borrar sus exámenes). No es seguridad fuerte: es una web sin servidor.
   · Con el modo encendido (soldierOn() de index.html): el danés en el menú de idioma, las jergas y los deportes de
     combate en la hoja de temas, los juegos de soldados (js/games.js), la Zona Soldado (#/soldado: datos del soldado,
     certificación, alfabeto OTAN) y su fila en Hoy. Sin él, nada de eso aparece.
   · Certificación (plan A, sin servidor propio): un examen por idioma con nivel MCER (A1-C2), de un solo intento, cada
     `days` días y tras `minLessons` lecciones del camino (después, `moreLessons` más). perLevel preguntas por nivel
     (la mitad de gramática de data/grammar_<ab>.json y la otra de vocabulario de data/soldados/bank-<ab>.json), con
     `minutes` minutos. El examen empieza guardado en la partida ("cur"): salir no lo repite, el tiempo sigue corriendo
     y, acabado el tiempo, se corrige con lo contestado. El resultado va a la Hoja de Google del Ejército (sheetUrl de
     data/soldados/config.json: una app web de Apps Script, tools/soldados/apps-script.gs) y sale un certificado en PDF
     con un QR a verificar.html, que lo comprueba en esa Hoja. Lo que no se pudo enviar se reintenta solo.
   · html[data-site=soldados] (soldados.<dominio>, index.html): solo cambia colores y la portada; el acceso lo da el
     código. */
(() => {
"use strict";
const W = window, D = document, ROOT = D.documentElement;
const KEY = "soldier";
const AB = {english: "en", "français": "fr", dansk: "da"};
const LV = ["A1", "A2", "B1", "B2", "C1", "C2"];
const LV_ES = {A1: "Principiante", A2: "Básico", B1: "Intermedio", B2: "Intermedio alto", C1: "Avanzado", C2: "Maestría"};
const GRADOS = ["Soldado regular", "Soldado profesional", "Dragoneante", "Cabo tercero", "Cabo segundo", "Cabo primero",
  "Sargento segundo", "Sargento viceprimero", "Sargento primero", "Sargento mayor", "Sargento mayor de comando",
  "Subteniente", "Teniente", "Capitán", "Mayor", "Teniente coronel", "Coronel", "Brigadier general", "Mayor general",
  "General", "Civil", "Otro"];
const DEF = {sheetUrl: "", minLessons: 10, moreLessons: 5, days: 30, perLevel: 6, passPerLevel: 4, minutes: 30};
const DAY = 864e5;
const NATO = [["A", "Alfa", "/ˈæl.fə/"], ["B", "Bravo", "/ˈbrɑː.vəʊ/"], ["C", "Charlie", "/ˈtʃɑː.li/"], ["D", "Delta", "/ˈdel.tə/"],
  ["E", "Echo", "/ˈek.əʊ/"], ["F", "Foxtrot", "/ˈfɒks.trɒt/"], ["G", "Golf", "/ɡɒlf/"], ["H", "Hotel", "/həʊˈtel/"],
  ["I", "India", "/ˈɪn.di.ə/"], ["J", "Juliett", "/ˈdʒuː.li.et/"], ["K", "Kilo", "/ˈkiː.ləʊ/"], ["L", "Lima", "/ˈliː.mə/"],
  ["M", "Mike", "/maɪk/"], ["N", "November", "/nəʊˈvem.bə/"], ["O", "Oscar", "/ˈɒs.kə/"], ["P", "Papa", "/pəˈpɑː/"],
  ["Q", "Quebec", "/kəˈbek/"], ["R", "Romeo", "/ˈrəʊ.mi.əʊ/"], ["S", "Sierra", "/siˈer.ə/"], ["T", "Tango", "/ˈtæŋ.ɡəʊ/"],
  ["U", "Uniform", "/ˈjuː.nɪ.fɔːm/"], ["V", "Victor", "/ˈvɪk.tə/"], ["W", "Whiskey", "/ˈwɪs.ki/"], ["X", "X-ray", "/ˈeks.reɪ/"],
  ["Y", "Yankee", "/ˈjæŋ.ki/"], ["Z", "Zulu", "/ˈzuː.luː/"]];
const NUMS = [["0", "Zero", "/ˈzɪə.rəʊ/"], ["1", "One", "/wʌn/"], ["2", "Two", "/tuː/"], ["3", "Tree", "/triː/"], ["4", "Fower", "/ˈfəʊ.ə/"],
  ["5", "Fife", "/faɪf/"], ["6", "Six", "/sɪks/"], ["7", "Seven", "/ˈsev.ən/"], ["8", "Eight", "/eɪt/"], ["9", "Niner", "/ˈnaɪ.nə/"]];

const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
const $ = id => D.getElementById(id);
const h = s => typeof esc === "function" ? esc(s) : String(s ?? "").replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const IC = (n, st = "bold", z = 20, cls = "") => typeof ico === "function" ? ico(n, st, z, cls) : "";
const emit = (e, d) => { try{ bus.emit(e, d); }catch(err){} };
const say1 = (t, icon) => { try{ if(typeof toast === "function") toast(t, icon); }catch(e){} };
const haptic = k => { try{ if(W.G && typeof G.haptic === "function") G.haptic(k); }catch(e){} };
const VER = (() => { try{ const s = D.currentScript && D.currentScript.src, m = s && /[?&]v=([^&#]+)/.exec(s); return m ? m[1] : ""; }catch(e){ return ""; } })();
const rnd = n => { try{ const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; }catch(e){ return Math.floor(Math.random() * n); } };
function shuffle(a){ a = a.slice(); for(let i = a.length - 1; i > 0; i--){ const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const testMode = () => W.__vocabSoldier === true;

/* ---------- el registro ("soldier" en la partida) ---------- */
function rec(){ try{ const s = store.get(KEY, null); return isObj(s) ? s : {}; }catch(e){ return {}; } }
function put(p){ const s = Object.assign({}, rec(), p); for(const k in s) if(s[k] === undefined) delete s[k]; store.set(KEY, s); return s; }
const on = () => { try{ return typeof soldierOn === "function" && !!soldierOn(); }catch(e){ return false; } };
const site = () => ROOT.dataset.site === "soldados";
const prof = () => { const p = rec().p; return isObj(p) ? p : {}; };
const exams = L => { const e = rec().ex; return isObj(e) && Array.isArray(e[L]) ? e[L].filter(isObj) : []; };
const langs = () => Object.keys(AB).filter(L => typeof LANGS === "object" && LANGS[L]);
const langName = L => typeof LANG_ES === "object" && LANG_ES[L] ? LANG_ES[L][0] : (LANGS[L] || {}).name || L;
const lessons = L => { try{ const m = store.get("map:" + L, {}); return isObj(m) ? Object.values(m).filter(v => +v > 0).length : 0; }catch(e){ return 0; } };
const cedOK = c => /^\d{5,12}$/.test(String(c || ""));
const profOK = () => { const p = prof(); return String(p.nombre || "").trim().length >= 5 && cedOK(p.cedula) && !!p.grado; };

/* ---------- configuración y códigos ---------- */
let cfgP = null;
function cfg(){
  if(!cfgP) cfgP = fetch("data/soldados/config.json", {cache: "no-cache"}).then(r => r.ok ? r.json() : {}).catch(() => ({}))
    .then(c => { const o = Object.assign({}, DEF, isObj(c) ? c : {}); for(const k of Object.keys(DEF)) if(k !== "sheetUrl") o[k] = Math.max(1, +o[k] || DEF[k]); o.sheetUrl = /^https:\/\//.test(o.sheetUrl) ? o.sheetUrl : ""; return o; });
  return cfgP;
}
let codesP = null;
function codes(){
  if(!codesP) codesP = fetch("data/soldados/codes.json", {cache: "no-cache"}).then(r => r.ok ? r.json() : Promise.reject(new Error(String(r.status))))
    .then(c => isObj(c) && isObj(c.codes) && typeof c.salt === "string" ? c : Promise.reject(new Error("codes.json"))).catch(e => { codesP = null; throw e; });
  return codesP;
}
const norm = c => String(c || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
const pretty = c => { const n = norm(c); return n.length === 10 ? n.slice(0, 5) + "-" + n.slice(5) : n; };
async function digest(code, salt, iter){
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode(norm(code)), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: iter}, k, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, "0")).join("");
}
/* la unidad de un código, o null si no vale */
async function unitOf(code){
  if(norm(code).length !== 10) return null;
  const c = await codes();
  const d = await digest(code, c.salt, +c.iter || 100000);
  return typeof c.codes[d] === "string" ? c.codes[d] : null;
}
async function activate(code){
  const u = await unitOf(code);
  if(!u) return false;
  put({c: pretty(code), u, at: Date.now(), off: undefined});
  changed(true);
  return true;
}
function deactivate(){
  put({off: "user"});
  changed(false);
}
/* lo que cambia al encender o apagar el modo: el menú de idioma (y fuera el danés) y la pantalla */
function changed(nowOn){
  try{ if(!nowOn && typeof lang !== "undefined" && !langOK(lang)) setLang("english"); }catch(e){}
  try{ renderLangs(); }catch(e){}
  emit("soldier", {on: on()});
}
/* al arrancar: el código sigue en la lista (si la lista no llega, sin red, se deja como está) */
async function recheck(){
  const s = rec();
  if(testMode() || typeof s.c !== "string" || !s.c || s.off) return;
  let u = null;
  try{ u = await unitOf(s.c); }catch(e){ return; }
  if(u){ if(u !== s.u) put({u}); return; }
  put({off: "revoked"});
  changed(false);
  say1("Tu código de unidad ya no está activo. Pide uno nuevo a tu comandante.", IC("shield-check", "bold", 20));
}

/* ---------- el examen ---------- */
const jsonP = {};
function getJson(u){ if(!jsonP[u]) jsonP[u] = fetch(u).then(r => r.ok ? r.json() : Promise.reject(new Error(`${u} ${r.status}`))).catch(e => { delete jsonP[u]; throw e; }); return jsonP[u]; }
/* {ok, why, next?, need?, have?} para presentar el examen de L */
function canTake(L, c){
  const s = rec(), ex = exams(L), last = ex[ex.length - 1], have = lessons(L);
  if(isObj(s.cur)) return s.cur.lang === L ? {ok: false, why: "cur"} : {ok: false, why: "other"};
  if(last && Date.now() - (+last.at || 0) < c.days * DAY) return {ok: false, why: "wait", next: (+last.at || 0) + c.days * DAY};
  const need = last ? (+last.lessons || 0) + c.moreLessons : c.minLessons;
  if(have < need) return {ok: false, why: "lessons", need, have};
  if(!profOK()) return {ok: false, why: "profile"};
  return {ok: true};
}
async function build(L, c){
  const ab = AB[L];
  const [gram, bank] = await Promise.all([getJson(`data/grammar_${ab}.json`), getJson(`data/soldados/bank-${ab}.json`)]);
  const qs = [];
  for(const lv of LV){
    const nG = Math.floor(c.perLevel / 2), nV = c.perLevel - nG;
    const gq = (Array.isArray(gram[lv]) ? gram[lv] : []).flatMap(t => Array.isArray(t.q) ? t.q : [])
      .filter(q => q && typeof q.s === "string" && Array.isArray(q.o) && q.o.length >= 2 && q.o[q.a] != null);
    shuffle(gq).slice(0, nG).forEach(q => {
      const o = shuffle(q.o.map((t, i) => ({t: String(t), ok: i === q.a})));
      qs.push({k: "g", lv, s: q.s, o: o.map(x => x.t), a: o.findIndex(x => x.ok)});
    });
    const pool = Array.isArray(bank[lv]) ? bank[lv].filter(x => x && x.w && x.es) : [];
    shuffle(pool).slice(0, nV).forEach(x => {
      const others = shuffle(pool.filter(y => y.w !== x.w && y.es !== x.es)).slice(0, 3);
      const o = shuffle([x, ...others]);
      qs.push({k: "v", lv, es: x.es, o: o.map(y => y.w), ipa: o.map(y => y.ipa || ""), a: o.indexOf(x)});
    });
  }
  return qs;
}
const certId = () => { const A = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; let s = ""; for(let i = 0; i < 10; i++) s += A[rnd(A.length)]; return "VC-" + s.slice(0, 5) + "-" + s.slice(5); };
async function start(L){
  const c = await cfg(), ok = canTake(L, c);
  if(!ok.ok) return false;
  const qs = await build(L, c);
  if(qs.length < LV.length) throw new Error("No se pudo preparar el examen.");
  put({cur: {lang: L, id: certId(), at: Date.now(), min: c.minutes, qs, ans: [], lessons: lessons(L)}});
  return true;
}
const deadline = cur => (+cur.at || 0) + (+cur.min || DEF.minutes) * 60e3;
/* corregir: por nivel, aciertos de perLevel; el nivel es el último de los que se aprueban seguidos desde A1 */
function grade(cur, c){
  const det = {};
  LV.forEach(lv => { det[lv] = [0, 0]; });
  (cur.qs || []).forEach((q, i) => { if(!det[q.lv]) return; det[q.lv][1]++; if(cur.ans[i] === q.a) det[q.lv][0]++; });
  let lv = "";
  for(const x of LV){ const [ok, tot] = det[x]; if(tot && ok >= Math.min(c.passPerLevel, tot)) lv = x; else break; }
  const ok = LV.reduce((n, x) => n + det[x][0], 0), tot = LV.reduce((n, x) => n + det[x][1], 0);
  return {lv, ok, tot, det};
}
async function finish(){
  const s = rec(), cur = s.cur; if(!isObj(cur)) return null;
  const c = await cfg(), g = grade(cur, c), end = Math.min(Date.now(), deadline(cur));
  const n = exams(cur.lang).length + 1;
  const e = {id: cur.id, at: cur.at, end, lv: g.lv, ok: g.ok, tot: g.tot, det: g.det, lessons: cur.lessons || lessons(cur.lang), n, sent: 0,
    who: Object.assign({}, prof(), {u: s.u || ""})};
  const ex = Object.assign({}, isObj(s.ex) ? s.ex : {});
  ex[cur.lang] = [...exams(cur.lang).filter(x => x.id !== e.id), e];
  put({ex, cur: undefined});
  emit("soldier-exam", {lang: cur.lang, lv: e.lv, id: e.id});
  sendAll();
  return {L: cur.lang, e};
}
/* un examen a medias con el tiempo acabado se corrige con lo contestado */
async function settle(){ const cur = rec().cur; if(isObj(cur) && Date.now() >= deadline(cur)) await finish(); }

/* ---------- la Hoja del Ejército ---------- */
const lvText = lv => lv ? `${lv} · ${LV_ES[lv]}` : "Sin nivel (por debajo de A1)";
const dateEs = t => { try{ return new Date(t).toLocaleDateString("es-CO", {day: "numeric", month: "long", year: "numeric"}); }catch(e){ return new Date(t).toISOString().slice(0, 10); } };
const isoDay = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
function payload(L, e, c){
  const w = isObj(e.who) ? e.who : prof();
  return {id: e.id, at: new Date(e.at).toISOString(), nombre: String(w.nombre || "").trim(), cedula: String(w.cedula || ""), grado: w.grado || "",
    unidad: w.u || rec().u || "", idioma: langName(L), nivel: e.lv || "Sin nivel", correctas: e.ok, total: e.tot,
    detalle: LV.map(x => `${x} ${(e.det[x] || [0, 0])[0]}/${(e.det[x] || [0, 0])[1]}`).join(" · "),
    minutos: Math.max(1, Math.round(((+e.end || e.at) - e.at) / 60e3)), intento: e.n || 1, days: c.days, app: "v" + VER};
}
let sending = false;
async function sendAll(){
  if(sending || navigator.onLine === false) return;
  sending = true;
  try{
    const c = await cfg(); if(!c.sheetUrl) return;
    for(const L of langs()) for(const e of exams(L)){
      if(e.sent) continue;
      try{
        await fetch(c.sheetUrl, {method: "POST", mode: "no-cors", headers: {"Content-Type": "text/plain;charset=utf-8"}, body: JSON.stringify(payload(L, e, c))});
        const ex = Object.assign({}, rec().ex);
        ex[L] = exams(L).map(x => x.id === e.id ? Object.assign({}, x, {sent: Date.now()}) : x);
        put({ex});
      }catch(err){ console.warn("[soldado] no se pudo enviar", e.id, err && err.message); return; }
    }
  }finally{ sending = false; }
}
addEventListener("online", () => { sendAll(); });

/* ---------- el certificado (PDF hecho en el navegador: el dibujo en un lienzo, como JPEG dentro del PDF) ---------- */
let qrP = null;
function qrLib(){
  if(W.qrcode) return Promise.resolve(W.qrcode);
  if(!qrP) qrP = new Promise((res, rej) => {
    const s = D.createElement("script"); s.src = "js/vendor/qrcode.js" + (VER ? "?v=" + VER : ""); s.async = true;
    s.onload = () => W.qrcode ? res(W.qrcode) : rej(new Error("qrcode"));
    s.onerror = () => { qrP = null; s.remove(); rej(new Error("No se pudo cargar el código QR. Revisa la conexión.")); };
    D.head.appendChild(s);
  });
  return qrP;
}
function verifyUrl(L, e){
  const u = new URL("verificar.html", location.href);
  u.search = new URLSearchParams({id: e.id, n: e.lv || "-", l: AB[L], d: isoDay(e.at)}).toString();
  u.hash = "";
  return u.href;
}
async function drawCert(L, e){
  const qrcode = await qrLib();
  const qr = qrcode(0, "M"); qr.addData(verifyUrl(L, e)); qr.make();
  try{ if(D.fonts && D.fonts.ready) await D.fonts.ready; }catch(err){}
  const Wd = 2200, Ht = 1700, cv = D.createElement("canvas"); cv.width = Wd; cv.height = Ht;
  const x = cv.getContext("2d"), w = isObj(e.who) ? e.who : prof();
  const NAVY = "#14284B", TEAL = "#1D6B63", GRAY = "#4A4F57";
  const F = (wt, z) => `${wt} ${z}px "Nunito", ui-rounded, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  const center = (t, y, f, col) => { x.font = f; x.fillStyle = col; x.textAlign = "center"; x.textBaseline = "alphabetic"; x.fillText(t, Wd / 2, y, Wd - 360); };
  x.fillStyle = "#FFFFFF"; x.fillRect(0, 0, Wd, Ht);
  x.strokeStyle = NAVY; x.lineWidth = 14; x.strokeRect(60, 60, Wd - 120, Ht - 120);
  x.strokeStyle = TEAL; x.lineWidth = 4; x.strokeRect(96, 96, Wd - 192, Ht - 192);
  x.fillStyle = NAVY; x.fillRect(96, 96, Wd - 192, 22);
  center("VOCABULARIO · PROGRAMA DE IDIOMAS PARA SOLDADOS", 250, F(800, 44), TEAL);
  center("Certificado de nivel de idioma", 370, F(800, 96), NAVY);
  center("Se certifica que", 490, F(600, 46), GRAY);
  center(String(w.nombre || "").trim().toUpperCase() || "—", 600, F(800, 84), NAVY);
  center(`C.C. ${String(w.cedula || "").replace(/\B(?=(\d{3})+(?!\d))/g, ".")}  ·  ${w.grado || ""}${w.u ? "  ·  " + w.u : ""}`, 680, F(600, 42), GRAY);
  center(e.lv ? `obtuvo el nivel ${e.lv} (${LV_ES[e.lv]}) en ${langName(L).toLowerCase()}` : `presentó el examen de ${langName(L).toLowerCase()} sin alcanzar el nivel A1`, 810, F(800, 62), TEAL);
  center("según el Marco Común Europeo de Referencia para las lenguas (MCER)", 880, F(600, 40), GRAY);
  center(`Examen presentado el ${dateEs(e.at)}, con ${e.ok} de ${e.tot} respuestas correctas.`, 960, F(600, 40), GRAY);
  /* los niveles, como una escalera */
  const bw = 200, gap = 24, x0 = Wd / 2 - (LV.length * bw + (LV.length - 1) * gap) / 2, y0 = 1040;
  LV.forEach((lv, i) => {
    const [ok, tot] = e.det[lv] || [0, 0], got = e.lv && LV.indexOf(lv) <= LV.indexOf(e.lv), bx = x0 + i * (bw + gap);
    x.fillStyle = got ? TEAL : "#E6E8EB"; x.fillRect(bx, y0, bw, 110);
    x.fillStyle = got ? "#FFFFFF" : GRAY; x.textAlign = "center";
    x.font = F(800, 50); x.fillText(lv, bx + bw / 2, y0 + 58);
    x.font = F(600, 30); x.fillText(`${ok}/${tot}`, bx + bw / 2, y0 + 96);
  });
  /* el QR y el código, abajo a la derecha; a la izquierda, cómo se verifica */
  const n = qr.getModuleCount(), qs = 300, cell = qs / (n + 8), qx = Wd - 160 - qs, qy = Ht - 160 - qs;
  x.fillStyle = "#FFFFFF"; x.fillRect(qx, qy, qs, qs); x.fillStyle = "#000000";
  for(let r = 0; r < n; r++) for(let c2 = 0; c2 < n; c2++) if(qr.isDark(r, c2)) x.fillRect(Math.floor(qx + (c2 + 4) * cell), Math.floor(qy + (r + 4) * cell), Math.ceil(cell), Math.ceil(cell));
  x.textAlign = "left"; x.fillStyle = NAVY; x.font = F(800, 40); x.fillText(`Código de verificación: ${e.id}`, 160, Ht - 330);
  x.fillStyle = GRAY; x.font = F(600, 32);
  ["Escanee el código QR para comprobar este certificado en el registro del Ejército.",
   "Sin esa comprobación, este documento no tiene validez.",
   `Intento n.º ${e.n || 1} · un solo intento cada mes por idioma.`].forEach((t, i) => x.fillText(t, 160, Ht - 270 + i * 48, qx - 220));
  return cv;
}
const b64bytes = s => { const b = atob(s), u = new Uint8Array(b.length); for(let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
function pdfFromJpeg(jpg, pw, ph, iw, ih, title){
  const enc = new TextEncoder(), parts = [], offs = [];
  let len = 0;
  const add = p => { const u = typeof p === "string" ? enc.encode(p) : p; parts.push(u); len += u.length; };
  const obj = (n, body) => { offs[n] = len; add(`${n} 0 obj\n`); body(); add("\nendobj\n"); };
  const pdfStr = t => "(" + String(t).replace(/[^\x20-\x7E]/g, "").replace(/([\\()])/g, "\\$1") + ")";
  add("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  obj(1, () => add("<< /Type /Catalog /Pages 2 0 R >>"));
  obj(2, () => add("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"));
  obj(3, () => add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`));
  obj(4, () => { add(`<< /Type /XObject /Subtype /Image /Width ${iw} /Height ${ih} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); add(jpg); add("\nendstream"); });
  const cs = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
  obj(5, () => add(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
  obj(6, () => add(`<< /Title ${pdfStr(title)} /Producer (Vocabulario) >>`));
  const xref = len;
  add(`xref\n0 7\n0000000000 65535 f \n${[1, 2, 3, 4, 5, 6].map(i => String(offs[i]).padStart(10, "0") + " 00000 n \n").join("")}`);
  add(`trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, {type: "application/pdf"});
}
async function certPdf(L, e){
  const cv = await drawCert(L, e);
  const jpg = b64bytes(cv.toDataURL("image/jpeg", .9).split(",")[1]);
  return pdfFromJpeg(jpg, 792, 612, cv.width, cv.height, `Certificado ${e.lv || ""} ${langName(L)} ${e.id}`);
}
async function download(L, id, btn){
  const e = exams(L).find(x => x.id === id); if(!e) return;
  if(btn) btn.disabled = true;
  try{
    const blob = await certPdf(L, e), url = URL.createObjectURL(blob);
    const a = D.createElement("a"); a.href = url; a.download = `certificado-${AB[L]}-${e.lv || "sin-nivel"}-${e.id}.pdf`; a.dataset.noGate = "";
    D.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60e3);
    emit("soldier-pdf", {id, size: blob.size});
  }catch(err){ console.error(err); say1(err && err.message || "No se pudo crear el certificado.", IC("warning-circle", "bold", 20)); }
  finally{ if(btn) btn.disabled = false; }
}

/* ---------- pantallas ---------- */
const CSS = `
.sd{max-width:640px;margin:0 auto;padding:8px 0 32px}
.sd-hero{display:flex;gap:14px;align-items:center;padding:16px;margin:0 0 16px}
.sd-badge{flex:none;width:56px;height:56px;border-radius:16px;display:grid;place-items:center;background:var(--brand-fill);color:#fff}
.sd-hero h1{margin:0;font:800 var(--fs-t2,1.5rem)/1.15 var(--f-round,system-ui);color:var(--label)}
.sd-hero p{margin:2px 0 0;font:500 var(--fs-sub,1.0625rem)/1.3 var(--f-text,system-ui);color:var(--label2)}
.sd-sec{margin:0 0 20px}
.sd-sec>h2{margin:0 4px 8px;font:700 var(--fs-t3,1.375rem)/1.2 var(--f-round,system-ui);color:var(--label)}
.sd-card{padding:16px;margin:0 0 12px}
.sd-p{margin:0 0 10px;font:400 var(--fs-body,1.0625rem)/1.4 var(--f-text,system-ui);color:var(--label2)}
.sd-f{display:block;margin:0 0 12px}
.sd-f>span{display:block;margin:0 0 4px;font:600 var(--fs-sub,1rem)/1.2 var(--f-text,system-ui);color:var(--label)}
.sd-in{box-sizing:border-box;width:100%;min-height:48px;padding:10px 14px;border:0;border-radius:12px;background:var(--fill);color:var(--label);
  font:600 1.0625rem/1.2 var(--f-text,system-ui)}
.sd-in:focus-visible{outline:3px solid var(--brand-tint);outline-offset:1px}
.sd-in.code{font:800 1.5rem/1 var(--f-round,system-ui);letter-spacing:3px;text-transform:uppercase;text-align:center}
.sd-msg{min-height:1.3em;margin:8px 0 0;font:600 var(--fs-sub,1rem)/1.3 var(--f-text,system-ui);color:var(--label2)}
.sd-msg.bad{color:var(--miss-ink,#8E8E93)}
.sd-saved{margin:4px 0 0;font:500 .9375rem/1.3 var(--f-text,system-ui);color:var(--label2)}
.sd-lang{display:flex;gap:12px;align-items:flex-start}
.sd-lang .flag{flex:none;width:36px;height:36px;border-radius:50%;overflow:hidden;display:block}
.sd-lang .flag svg{width:100%;height:100%;display:block}
.sd-lt{flex:1;min-width:0}
.sd-lt h3{margin:0;font:700 1.1875rem/1.2 var(--f-round,system-ui);color:var(--label)}
.sd-lt p{margin:2px 0 0;font:500 .9688rem/1.35 var(--f-text,system-ui);color:var(--label2)}
.sd-lvl{display:inline-block;margin:6px 0 0;padding:3px 10px;border-radius:999px;background:var(--brand-soft);color:var(--brand-ink);font:800 .9375rem/1.3 var(--f-round,system-ui)}
.sd-acts{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 0}
.sd-rules{margin:12px 0 0;padding:12px 14px;border-radius:12px;background:var(--fill2)}
.sd-rules ul{margin:6px 0 10px;padding-left:20px;font:500 .9688rem/1.4 var(--f-text,system-ui);color:var(--label)}
.sd-links{display:grid;gap:8px}
.sd-q{padding:20px 16px}
.sd-qh{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 0 10px;font:700 .9375rem/1.2 var(--f-text,system-ui);color:var(--label2);font-variant-numeric:tabular-nums}
.sd-bar{height:6px;border-radius:3px;background:var(--fill);overflow:hidden;margin:0 0 16px}
.sd-bar>i{display:block;height:100%;background:var(--brand-fill)}
.sd-qt{margin:0 0 16px;font:700 1.375rem/1.35 var(--f-round,system-ui);color:var(--label);text-wrap:balance}
.sd-qt .bl{display:inline-block;min-width:3.2em;border-bottom:3px solid var(--label2)}
.sd-os{display:grid;gap:10px}
.sd-o{min-height:56px;padding:10px 16px;border:0;border-radius:14px;background:var(--fill);color:var(--label);text-align:left;cursor:pointer;
  font:700 1.125rem/1.25 var(--f-text,system-ui);display:flex;flex-direction:column;justify-content:center;gap:2px}
.sd-o:active{background:var(--fill2)}
.sd-o .ipa{font-weight:500;font-size:.9375rem;color:var(--label2)}
.sd-time.low{color:var(--miss-ink,#8E8E93)}
.sd-res{text-align:center;padding:24px 16px}
.sd-big{display:inline-grid;place-items:center;min-width:120px;height:120px;padding:0 16px;margin:8px 0 12px;border-radius:28px;background:var(--brand-fill);color:#fff;font:800 3rem/1 var(--f-round,system-ui)}
.sd-steps{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:12px 0}
.sd-steps span{padding:8px 0;border-radius:10px;background:var(--fill);font:800 .9375rem/1.2 var(--f-round,system-ui);color:var(--label2)}
.sd-steps span.on{background:var(--brand-fill);color:#fff}
.sd-steps small{display:block;font:600 .8125rem/1.2 var(--f-text,system-ui)}
.sd-nato{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}
.sd-n{min-height:64px;padding:8px 12px;border:0;border-radius:14px;background:var(--card);box-shadow:inset 0 0 0 1px var(--sep);color:var(--label);text-align:left;cursor:pointer;
  display:grid;grid-template-columns:auto 1fr;column-gap:10px;align-items:center}
.sd-n b{grid-row:span 2;font:800 1.75rem/1 var(--f-round,system-ui);color:var(--brand-tint)}
.sd-n span{font:700 1.0625rem/1.2 var(--f-text,system-ui)}
.sd-n .ipa{font:500 .875rem/1.2 var(--f-text,system-ui);color:var(--label2)}
.sd-n.playing{background:var(--brand-soft)}
`;
function css(){ if($("css-soldier")) return; const s = D.createElement("style"); s.id = "css-soldier"; s.textContent = CSS; D.head.appendChild(s); }
const app = () => $("app");
const flag = L => { try{ return typeof FLAGS === "object" && FLAGS[L] ? FLAGS[L] : ""; }catch(e){ return ""; } };
const hp = () => typeof hashPath === "function" ? hashPath() : location.hash.replace(/^#\/?/, "").split("?")[0];
const qparam = k => { try{ return new URLSearchParams(location.hash.split("?")[1] || "").get(k); }catch(e){ return null; } };

/* sin el modo: el código de la unidad */
function activationHtml(){
  const pre = qparam("c") || "";
  return `<div class="sd" id="sd-act">
    <div class="card sd-hero"><span class="sd-badge" aria-hidden="true">${IC("shield-check", "fill", 30)}</span>
      <div><h1>Acceso para soldados</h1><p>Idiomas, juegos y certificación para el Ejército.</p></div></div>
    <div class="card sd-card">
      <p class="sd-p">Escribe el código de tu unidad. Te lo da tu comandante. Solo hay que hacerlo una vez: se guarda con tu progreso.</p>
      <label class="sd-f"><span>Código de unidad</span>
        <input class="sd-in code" id="sd-code" maxlength="11" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"
          placeholder="XXXXX-XXXXX" value="${h(pretty(pre))}"></label>
      <button type="button" class="glass-btn glass-btn--pri glass-btn--lg glass-btn--block" id="sd-go">${IC("lock-open", "bold", 20)}Activar</button>
      <p class="sd-msg" id="sd-msg" role="status" aria-live="polite"></p>
    </div></div>`;
}
function wireActivation(){
  const inp = $("sd-code"), go = $("sd-go"), msg = $("sd-msg"); if(!inp || !go) return;
  inp.addEventListener("input", () => { const v = norm(inp.value).slice(0, 10); const p = v.length > 5 ? v.slice(0, 5) + "-" + v.slice(5) : v; if(p !== inp.value) inp.value = p; msg.textContent = ""; msg.classList.remove("bad"); });
  inp.addEventListener("keydown", e => { if(e.key === "Enter"){ e.preventDefault(); go.click(); } });
  go.onclick = async () => {
    if(norm(inp.value).length !== 10){ msg.textContent = "El código tiene 10 letras y números."; msg.classList.add("bad"); inp.focus(); return; }
    if(typeof W.adultGate === "function" && !await W.adultGate({reason: "Para activar el modo Soldado.", from: go})) return;
    go.disabled = true; msg.classList.remove("bad"); msg.textContent = "Comprobando…";
    let ok = false;
    try{ ok = await activate(inp.value); }
    catch(e){ msg.textContent = "No se pudo comprobar. Revisa la conexión y vuelve a intentarlo."; msg.classList.add("bad"); go.disabled = false; return; }
    go.disabled = false;
    if(!ok){ msg.textContent = "Ese código no es válido. Revísalo con tu comandante."; msg.classList.add("bad"); haptic("error"); return; }
    haptic("success");
    say1(`¡Modo Soldado activado! ${rec().u || ""}`.trim(), IC("shield-check", "fill", 20));
    if(hp() === "soldado"){ try{ history.replaceState(null, "", "#/soldado"); }catch(e){} }
    paint();
  };
}

function profileHtml(){
  const p = prof();
  return `<section class="sd-sec" aria-labelledby="sd-ph"><h2 id="sd-ph">Tus datos</h2><div class="card sd-card">
    <p class="sd-p">Salen en tu certificado y en el registro de tu unidad. Se guardan solos.</p>
    <label class="sd-f"><span>Nombre completo</span><input class="sd-in" id="sd-nm" data-p="nombre" maxlength="80" autocomplete="name" value="${h(p.nombre || "")}"></label>
    <label class="sd-f"><span>Cédula</span><input class="sd-in" id="sd-cc" data-p="cedula" inputmode="numeric" maxlength="12" autocomplete="off" value="${h(p.cedula || "")}"></label>
    <label class="sd-f"><span>Grado</span><select class="sd-in" id="sd-gr" data-p="grado"><option value="">Elige tu grado</option>${GRADOS.map(g => `<option${p.grado === g ? " selected" : ""}>${h(g)}</option>`).join("")}</select></label>
    <p class="sd-saved" id="sd-saved" role="status" aria-live="polite">${profOK() ? "Datos completos." : "Faltan datos para presentar el examen."}</p>
  </div></section>`;
}
function wireProfile(){
  D.querySelectorAll("#app [data-p]").forEach(el => {
    const save = () => {
      let v = el.value;
      if(el.dataset.p === "cedula"){ const d = v.replace(/\D/g, "").slice(0, 12); if(d !== v) el.value = v = d; }
      const p = Object.assign({}, prof(), {[el.dataset.p]: el.dataset.p === "nombre" ? v.replace(/\s+/g, " ").trimStart() : v});
      put({p});
      const s = $("sd-saved"); if(s) s.textContent = profOK() ? "Guardado. Datos completos." : "Guardado. Faltan datos para presentar el examen.";
      paintCert();
    };
    el.addEventListener(el.tagName === "SELECT" ? "change" : "input", save);
  });
}
function langCard(L, c){
  const ex = exams(L), last = ex[ex.length - 1], t = canTake(L, c), have = lessons(L);
  const lastHtml = last ? `<span class="sd-lvl">${h(lvText(last.lv))}</span><p>Último examen: ${h(dateEs(last.at))} · ${last.ok} de ${last.tot}${last.sent ? "" : c.sheetUrl ? " · por enviar al registro" : ""}</p>` : "";
  const why = t.ok ? `Listo para presentar el examen.` : t.why === "wait" ? `El próximo examen se abre el ${dateEs(t.next)}.`
    : t.why === "lessons" ? `Haz ${t.need - t.have} ${t.need - t.have === 1 ? "lección" : "lecciones"} más del camino para abrir el examen (llevas ${t.have}).`
    : t.why === "profile" ? "Completa tus datos para presentar el examen." : t.why === "cur" ? "Tienes un examen empezado." : "Termina primero el examen que tienes empezado.";
  const acts = [];
  if(t.why === "cur") acts.push(`<a class="glass-btn glass-btn--pri" href="#/soldado/examen">${IC("play", "fill", 18)}Seguir el examen</a>`);
  else if(t.ok) acts.push(`<button type="button" class="glass-btn glass-btn--pri" data-ask="${h(L)}">${IC("seal-check", "bold", 18)}Presentar examen</button>`);
  if(last) acts.push(`<button type="button" class="glass-btn" data-pdf="${h(L)}" data-id="${h(last.id)}">${IC("download-simple", "bold", 18)}Certificado PDF</button>`);
  return `<div class="card sd-card" data-lang-card="${h(L)}"><div class="sd-lang"><span class="flag" aria-hidden="true">${flag(L)}</span>
      <div class="sd-lt"><h3>${h(langName(L))}</h3>${lastHtml}<p>${h(why)}</p>${!last && !t.ok && t.why !== "lessons" ? `<p>Lecciones hechas: ${have}.</p>` : ""}</div></div>
    ${acts.length ? `<div class="sd-acts">${acts.join("")}</div>` : ""}<div class="sd-ask" hidden></div></div>`;
}
let CFG = DEF;
function certHtml(){
  return `<section class="sd-sec" aria-labelledby="sd-ch"><h2 id="sd-ch">Certificación</h2>
    <p class="sd-p">Un examen por idioma con tu nivel (A1 a C2). Un solo intento cada ${CFG.days} días. Al aprobar recibes un certificado en PDF con un código QR que tus superiores pueden comprobar.</p>
    <div id="sd-certs">${langs().map(L => langCard(L, CFG)).join("")}</div></section>`;
}
function paintCert(){ const b = $("sd-certs"); if(b) b.innerHTML = langs().map(L => langCard(L, CFG)).join(""); }
function mainHtml(){
  const s = rec();
  return `<div class="sd" id="sd-main">
    <div class="card sd-hero"><span class="sd-badge" aria-hidden="true">${IC("shield-check", "fill", 30)}</span>
      <div><h1>Zona Soldado</h1><p>${h(s.u || "Modo Soldado activo")}</p></div></div>
    ${certHtml()}
    ${profileHtml()}
    <section class="sd-sec" aria-labelledby="sd-lh"><h2 id="sd-lh">Para soldados</h2><div class="sd-links">
      <a class="card hm-row" href="#/soldado/otan"><span class="hm-ric" aria-hidden="true">${IC("chats-circle", "bold", 18)}</span><span class="hm-rt">Alfabeto de radio OTAN<small>Alfa, Bravo, Charlie… con su pronunciación</small></span>${IC("caret-right", "bold", 16, "hm-chev")}</a>
      <a class="card hm-row" href="#/juegos?t=militar"><span class="hm-ric" aria-hidden="true">${IC("game-controller", "bold", 18)}</span><span class="hm-rt">Juegos de soldados<small>Con la jerga del ejército en cada idioma</small></span>${IC("caret-right", "bold", 16, "hm-chev")}</a>
    </div></section>
    <p class="sd-p">El danés, las jergas de oficios y los deportes de combate ya están abiertos. Para quitar el modo Soldado: Ajustes › Para mayores.</p>
  </div>`;
}
function wireMain(){
  wireProfile();
  const box = $("sd-certs"); if(!box) return;
  box.addEventListener("click", async e => {
    const pdf = e.target.closest("[data-pdf]");
    if(pdf) return download(pdf.dataset.pdf, pdf.dataset.id, pdf);
    const ask = e.target.closest("[data-ask]");
    if(ask){
      const card = ask.closest("[data-lang-card]"), a = card.querySelector(".sd-ask"), L = ask.dataset.ask;
      a.hidden = false;
      a.innerHTML = `<div class="sd-rules" role="group" aria-label="Antes de empezar"><b>Antes de empezar</b><ul>
          <li>${LV.length * CFG.perLevel} preguntas, de A1 a C2, y ${CFG.minutes} minutos.</li>
          <li>Un solo intento: el próximo será dentro de ${CFG.days} días.</li>
          <li>Si sales, el tiempo sigue corriendo. Al acabar el tiempo se corrige con lo que hayas contestado.</li>
          <li>Hazlo tú solo, sin ayuda ni traductor.</li></ul>
        <div class="sd-acts"><button type="button" class="glass-btn glass-btn--pri" data-go="${h(L)}">${IC("play", "fill", 18)}Empezar ahora</button>
          <button type="button" class="glass-btn" data-no>Ahora no</button></div></div>`;
      const g = a.querySelector("[data-go]"); try{ g.focus({preventScroll: false}); }catch(err){}
      return;
    }
    if(e.target.closest("[data-no]")){ const a = e.target.closest(".sd-ask"); a.hidden = true; a.innerHTML = ""; return; }
    const go = e.target.closest("[data-go]");
    if(go){
      go.disabled = true;
      try{ if(await start(go.dataset.go)) navTo("#/soldado/examen"); else paintCert(); }
      catch(err){ go.disabled = false; say1(err && err.message || "No se pudo preparar el examen.", IC("warning-circle", "bold", 20)); }
    }
  });
}
const navTo = hsh => { if(typeof W.navTo === "function") W.navTo(hsh); else location.hash = hsh; };

/* el examen, pregunta a pregunta (sin volver atrás ni ver si acertó) */
let tick = 0;
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
function examPaint(){
  clearInterval(tick);
  const cur = rec().cur, a = app(); if(!a) return;
  if(!isObj(cur)){ location.replace("#/soldado"); return; }
  const i = (cur.ans || []).length, q = cur.qs[i];
  if(!q || Date.now() >= deadline(cur)){ done(); return; }
  const n = cur.qs.length, code = (LANGS[cur.lang] || {}).code || "";
  const qt = q.k === "g" ? `<span lang="${h(code)}">${h(q.s).replace(/_{2,}/g, '<span class="bl" aria-label="hueco"></span>')}</span>`
    : `¿Cómo se dice «${h(q.es)}» en ${h(langName(cur.lang).toLowerCase())}?`;
  a.innerHTML = `<div class="sd"><div class="card sd-q" id="sd-exam">
    <div class="sd-qh"><span>${h(langName(cur.lang))} · Pregunta ${i + 1} de ${n}</span><span class="sd-time" id="sd-time" aria-label="Tiempo que queda">${IC("timer", "bold", 16)} ${mmss(deadline(cur) - Date.now())}</span></div>
    <div class="sd-bar" aria-hidden="true"><i style="width:${Math.round(i / n * 100)}%"></i></div>
    <p class="sd-qt" id="sd-qt">${qt}</p>
    <div class="sd-os" role="group" aria-labelledby="sd-qt">${q.o.map((o, j) => `<button type="button" class="sd-o" data-o="${j}"><span lang="${h(code)}">${h(o)}</span>${q.k === "v" && q.ipa && q.ipa[j] && typeof ipaHtml === "function" ? ipaHtml(q.ipa[j], code) : ""}</button>`).join("")}</div>
  </div></div>`;
  a.querySelectorAll("[data-o]").forEach(b => b.onclick = () => {
    const c = rec().cur; if(!isObj(c) || (c.ans || []).length !== i) return;
    haptic("selection");
    put({cur: Object.assign({}, c, {ans: [...(c.ans || []), +b.dataset.o]})});
    examPaint();
  });
  tick = setInterval(() => {
    const c = rec().cur, t = $("sd-time");
    if(!isObj(c) || hp() !== "soldado/examen" || !t){ clearInterval(tick); return; }
    const left = deadline(c) - Date.now();
    t.lastChild.textContent = " " + mmss(left); t.classList.toggle("low", left < 3 * 60e3);
    if(left <= 0){ clearInterval(tick); done(); }
  }, 1000);
}
async function done(){
  clearInterval(tick);
  const r = await finish();
  if(r) location.replace(`#/soldado/resultado/${encodeURIComponent(r.L)}/${encodeURIComponent(r.e.id)}`);
  else location.replace("#/soldado");
}
function resultHtml(L, e){
  return `<div class="sd"><div class="card sd-res" id="sd-res">
    <h1 class="sd-qt" style="margin:0">${e.lv ? "¡Examen terminado!" : "Examen terminado"}</h1>
    <p class="sd-p">${h(langName(L))} · ${h(dateEs(e.at))}</p>
    <div class="sd-big" aria-label="Tu nivel: ${h(lvText(e.lv))}">${h(e.lv || "—")}</div>
    <p class="sd-p"><b>${h(lvText(e.lv))}</b><br>${e.ok} de ${e.tot} respuestas correctas.</p>
    <div class="sd-steps" aria-label="Aciertos por nivel">${LV.map(x => `<span class="${e.lv && LV.indexOf(x) <= LV.indexOf(e.lv) ? "on" : ""}">${x}<small>${(e.det[x] || [0, 0])[0]}/${(e.det[x] || [0, 0])[1]}</small></span>`).join("")}</div>
    <p class="sd-p">${e.lv ? "Descarga tu certificado y enséñalo a tu superior: lo puede comprobar con el código QR." : "Sigue con las lecciones del camino: el próximo examen se abre en un mes."}</p>
    <div class="sd-acts" style="justify-content:center">
      <button type="button" class="glass-btn glass-btn--pri" data-pdf="${h(L)}" data-id="${h(e.id)}">${IC("download-simple", "bold", 18)}Certificado PDF</button>
      <a class="glass-btn" href="#/soldado">Zona Soldado</a></div>
  </div></div>`;
}
function natoHtml(){
  const row = ([k, w, ipa]) => `<button type="button" class="sd-n" data-say="${h(w)}" aria-label="${h(k)}: ${h(w)}"><b aria-hidden="true">${h(k)}</b><span lang="en-GB">${h(w)}</span>${typeof ipaHtml === "function" ? ipaHtml(ipa, "en-GB") : ""}</button>`;
  return `<div class="sd">
    <div class="card sd-hero"><span class="sd-badge" aria-hidden="true">${IC("chats-circle", "fill", 30)}</span>
      <div><h1>Alfabeto de radio</h1><p>El de la OTAN: así se deletrea por radio en todo el mundo. Toca para oírlo.</p></div></div>
    <section class="sd-sec" aria-labelledby="sd-nl"><h2 id="sd-nl">Letras</h2><div class="sd-nato">${NATO.map(row).join("")}</div></section>
    <section class="sd-sec" aria-labelledby="sd-nn"><h2 id="sd-nn">Números</h2><div class="sd-nato">${NUMS.map(row).join("")}</div></section>
  </div>`;
}
function speakEn(t, btn){
  try{
    if(!("speechSynthesis" in W)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t);
    u.rate = typeof rate === "number" ? rate : .9;
    if(typeof useVoice === "function") useVoice(u, "en-GB"); else u.lang = "en-GB";
    if(btn){ btn.classList.add("playing"); u.onend = u.onerror = () => btn.classList.remove("playing"); }
    speechSynthesis.speak(u);
  }catch(e){}
}

async function paint(){
  css();
  const a = app(); if(!a) return;
  const parts = hp().split("/").slice(1);
  if(!on()){ a.innerHTML = activationHtml(); wireActivation(); return; }
  CFG = await cfg();
  await settle();
  if(!hp().startsWith("soldado")) return;
  if(parts[0] === "examen") return examPaint();
  if(parts[0] === "resultado"){
    const L = decodeURIComponent(parts[1] || ""), e = exams(L).find(x => x.id === decodeURIComponent(parts[2] || ""));
    if(!e){ location.replace("#/soldado"); return; }
    a.innerHTML = resultHtml(L, e);
    a.querySelector("[data-pdf]").onclick = ev => download(L, e.id, ev.currentTarget);
    return;
  }
  if(parts[0] === "otan"){
    a.innerHTML = natoHtml();
    a.querySelectorAll("[data-say]").forEach(b => b.onclick = () => speakEn(b.dataset.say, b));
    return;
  }
  if(isObj(rec().cur) && Date.now() < deadline(rec().cur) && parts[0] === undefined && qparam("seguir") !== null){ navTo("#/soldado/examen"); return; }
  a.innerHTML = mainHtml();
  wireMain();
}
if(typeof ROUTES === "object") ROUTES.soldado = () => paint();

/* ---------- Hoy, Para mayores y el resto ---------- */
/* la fila de Hoy: un examen empezado; en modo Soldado (con su código), cuando hay algo que hacer (un examen abierto o
   los datos por completar) o siempre en el sitio de soldados; sin el modo, en el sitio de soldados, «¿Eres soldado?».
   (Hoy solo caben 2 filas: fuera del sitio de soldados no se queda puesta si no hay nada que hacer; la Zona Soldado
   también se abre desde Ajustes › Para mayores.) */
function homeSlot(){
  if(on() && rec().c){
    const cur = rec().cur;
    if(isObj(cur) && Date.now() < deadline(cur)) return {icon: "timer", tone: "teal", t: "Examen empezado", sub: `${langName(cur.lang)} · quedan ${mmss(deadline(cur) - Date.now())}`, href: "#/soldado/examen"};
    const open = langs().filter(L => canTake(L, CFG).ok), prof = langs().some(L => canTake(L, CFG).why === "profile");
    if(open.length) return {icon: "seal-check", tone: "teal", t: "Examen de certificación", sub: `${open.map(langName).join(", ")}: ya puedes presentarlo`, href: "#/soldado"};
    if(prof) return {icon: "shield-check", tone: "teal", t: "Zona Soldado", sub: "Completa tus datos para certificar tu nivel", href: "#/soldado"};
    if(site()) return {icon: "shield-check", tone: "teal", t: "Zona Soldado", sub: "Certificación y alfabeto de radio", href: "#/soldado"};
    return "";
  }
  if(on()) return "";
  if(site()) return {icon: "shield-check", t: "¿Eres soldado?", sub: "Activa tu acceso con el código de tu unidad", href: "#/soldado"};
  return "";
}
homeSlot.id = "soldado";
try{ if(typeof HOME_SLOTS !== "undefined") HOME_SLOTS.push(homeSlot); }catch(e){ console.error(e); }

function adultHtml(){
  const s = rec();
  if(on()) return `<section class="st-sec" id="aj-sd" aria-labelledby="aj-sd-h"><h3 class="st-h" id="aj-sd-h">Modo Soldado</h3><div class="st-g ics">
      <a class="st-r" href="#/soldado" data-sd-go><span class="st-ic tl" aria-hidden="true">${IC("shield-check", "bold", 18)}</span>
        <span class="st-l">Zona Soldado<small>${h(s.u || "Activo")} · código ${h(s.c || "")}</small></span><span class="aj-chev" aria-hidden="true">${IC("caret-right", "bold", 16)}</span></a>
      <button type="button" class="st-r" id="aj-sd-off"><span class="st-ic gr" aria-hidden="true">${IC("sign-out", "bold", 18)}</span>
        <span class="st-l">Quitar el modo Soldado<small>Se esconden el danés y lo de soldados. Los exámenes no se borran.</small></span></button>
    </div></section>`;
  return `<section class="st-sec" id="aj-sd" aria-labelledby="aj-sd-h"><h3 class="st-h" id="aj-sd-h">Modo Soldado</h3><div class="st-g ics">
      <a class="st-r" href="#/soldado" data-sd-go><span class="st-ic" aria-hidden="true">${IC("shield-check", "bold", 18)}</span>
        <span class="st-l">Activar con el código de unidad<small>Para soldados: danés, juegos de soldados y certificación.</small></span><span class="aj-chev" aria-hidden="true">${IC("caret-right", "bold", 16)}</span></a>
    </div></section>`;
}
try{ bus.on("settings", d => {
  if(!d || d.page !== "mayores" || !d.el) return;
  const wire = () => {
    const go = d.el.querySelector("[data-sd-go]");
    if(go) go.onclick = () => { try{ if(W.vocabSettings) vocabSettings.close(); }catch(e){} };
    const off = d.el.querySelector("#aj-sd-off");
    if(off) off.onclick = () => {
      deactivate(); haptic("selection");
      const sec = d.el.querySelector("#aj-sd"); if(sec){ sec.outerHTML = adultHtml(); wire(); }
      say1("Modo Soldado quitado.", IC("shield-check", "bold", 20));
    };
  };
  wire();
}); }catch(e){}
/* al encender o apagar: la pantalla que se ve se repinta (Juegos y la hoja de temas miran soldierOn() al pintar) */
try{ bus.on("soldier", () => { const s = hp().split("/")[0]; if(s !== "soldado" && typeof route === "function") route(); }); }catch(e){}
/* otra pestaña cambia la partida */
addEventListener("storage", e => { if(e.key === KEY){ try{ renderLangs(); }catch(err){} } });
/* al arrancar: comprobar el código, corregir un examen que se quedó sin tiempo y enviar lo pendiente */
cfg().then(c => { CFG = c; }).catch(() => {});
try{ bus.on("boot", () => { setTimeout(() => { recheck(); if(on()) settle().then(sendAll).catch(e => console.warn("[soldado]", e)); }, 1500); }); }catch(e){}

W.vocabSoldier = Object.freeze({on, rec, activate, deactivate, unitOf, digest, norm, canTake, cfg, start, finish, grade, settle, sendAll,
  certPdf, verifyUrl, payload, exams, adultHtml});
})();
