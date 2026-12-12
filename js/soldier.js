/* Módulo soldier (window.vocabSoldier): el modo Soldado y la certificación de nivel para el Ejército.
   · Código de unidad: se escribe una vez en #/soldado (pasando la Puerta de mayores) o se abre con #/soldado?c=XXXXX-XXXXX.
     Se comprueba con PBKDF2-SHA256 contra data/soldados/codes.json ({salt, iter, codes: {hash: unidad}}; los códigos
     los crea tools/soldados/codes.py y solo se publican sus hashes). Queda en la partida ("soldier", js/save.js), así
     que con Google Drive vale en todos sus aparatos. Al arrancar se vuelve a comprobar: un código quitado de la lista
     apaga el modo (sin borrar sus exámenes). No es seguridad fuerte: es una web sin servidor.
   · Con el modo encendido (soldierOn() de index.html): el danés en el menú de idioma, las jergas y los deportes de
     combate en la hoja de temas, los juegos de soldados (js/games.js), la Zona Soldado (#/soldado: datos del soldado,
     certificación, alfabeto OTAN) y su fila en Hoy. Sin él, nada de eso aparece.
   · Certificación (plan A, sin servidor propio): la pone y la califica la Hoja de Google del Ejército (sheetUrl de
     data/soldados/config.json: app web de Apps Script, tools/soldados/apps-script.gs). Las respuestas nunca llegan al
     aparato. Para empezar hace falta la clave de un solo uso que el supervisor saca ese día en la Hoja; la Hoja controla
     un intento por cédula e idioma cada `days` días. La app solo abre el botón tras `minLessons` lecciones del camino
     (después, `moreLessons` más) y con nombre, cédula y grado. El examen (36 preguntas sin respuestas, con su límite)
     queda en la partida ("cur"): salir no lo repite y el tiempo sigue corriendo; al acabarse se cierra y se entrega lo
     contestado; sin red, se entrega solo después (la Hoja no cuenta lo que llega más de 10 minutos tarde). Con la nota
     sale un certificado en PDF con un QR a verificar.html, que lo comprueba en la Hoja.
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
const DEF = {sheetUrl: "", escudo: "", minLessons: 10, moreLessons: 5, days: 30, perLevel: 6, passPerLevel: 4, minutes: 30};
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
    .then(c => { const o = Object.assign({}, DEF, isObj(c) ? c : {}); for(const k of Object.keys(DEF)) if(k !== "sheetUrl" && k !== "escudo") o[k] = Math.max(1, +o[k] || DEF[k]); o.sheetUrl = /^https:\/\//.test(o.sheetUrl) ? o.sheetUrl : ""; o.escudo = /^img\/[\w\/.-]+\.(png|webp|jpg)$/.test(o.escudo) && !/\.\./.test(o.escudo) ? o.escudo : ""; return o; });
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

/* ---------- el examen (lo pone y lo califica la Hoja del Ejército) ---------- */
/* {ok, why, next?, need?, have?} para presentar el examen de L (lo que la app puede saber; la Hoja manda: clave del
   supervisor, un intento por cédula e idioma cada `days` días) */
function canTake(L, c){
  const s = rec(), ex = exams(L), last = ex[ex.length - 1], have = lessons(L);
  if(isObj(s.cur)) return s.cur.lang === L ? {ok: false, why: "cur"} : {ok: false, why: "other"};
  const wait = Math.max(last ? (+last.at || 0) + c.days * DAY : 0, +((isObj(s.wait) ? s.wait : {})[L]) || 0);
  if(wait > Date.now()) return {ok: false, why: "wait", next: wait};
  const need = last ? (+last.lessons || 0) + c.moreLessons : c.minLessons;
  if(have < need) return {ok: false, why: "lessons", need, have};
  if(!c.sheetUrl) return {ok: false, why: "nosheet"};
  if(!profOK()) return {ok: false, why: "profile"};
  return {ok: true};
}
/* una llamada a la app web de la Hoja (Apps Script): POST con texto plano (sin preflight) y respuesta JSON */
async function api(body){
  const c = await cfg();
  if(!c.sheetUrl) throw new Error("nosheet");
  const r = await fetch(c.sheetUrl, {method: "POST", headers: {"Content-Type": "text/plain;charset=utf-8"}, body: JSON.stringify(body), redirect: "follow"});
  if(!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}
const who = () => { const p = prof(); return {nombre: String(p.nombre || "").trim(), cedula: String(p.cedula || ""), grado: p.grado || "", unidad: rec().u || ""}; };
/* empezar con la clave del supervisor: {ok} o {ok: false, why: clave | usada | wait | banco | datos | red} */
async function start(L, clave){
  const c = await cfg(), t = canTake(L, c);
  if(!t.ok) return {ok: false, why: t.why};
  let r;
  try{ r = await api(Object.assign({action: "start", clave: norm(clave), idioma: AB[L], app: "v" + VER}, who())); }
  catch(e){ return {ok: false, why: "red"}; }
  if(!r || !r.ok){
    if(r && r.why === "wait" && +r.next) put({wait: Object.assign({}, isObj(rec().wait) ? rec().wait : {}, {[L]: +r.next})});
    return {ok: false, why: (r && r.why) || "red"};
  }
  if(!Array.isArray(r.qs) || !r.qs.length || typeof r.id !== "string") return {ok: false, why: "red"};
  put({cur: {lang: L, id: r.id, at: Date.now(), dl: Date.now() + Math.max(60e3, +r.left || c.minutes * 60e3), qs: r.qs, ans: [], lessons: lessons(L)}});
  return {ok: true};
}
const deadline = cur => +cur.dl || ((+cur.at || 0) + DEF.minutes * 60e3);
/* entregar: se cierra el examen en el aparato (ya no se contesta más) y la Hoja lo califica. Sin conexión queda
   «por entregar» y se reintenta solo (al volver la red, al abrir la app o la Zona Soldado) */
let submitting = null;
function finish(){
  if(!submitting) submitting = (async () => {
    const s = rec(), cur = s.cur; if(!isObj(cur)) return null;
    if(!cur.done) put({cur: Object.assign({}, cur, {done: Date.now()})});
    let r;
    try{ r = await api(Object.assign({action: "submit", id: cur.id, ans: cur.ans || []}, who())); }
    catch(e){ return null; }
    if(!r || !r.ok){
      if(r && r.why === "intento"){ put({cur: undefined}); return null; }   /* la Hoja no lo conoce: no hay nada que entregar */
      return null;
    }
    const e = {id: cur.id, at: +r.at || cur.at, end: cur.done || Date.now(), lv: LV.includes(r.lv) ? r.lv : "", ok: +r.right || 0, tot: +r.tot || 0,
      det: isObj(r.det) ? r.det : {}, estado: String(r.estado || ""), n: +r.n || 1, lessons: cur.lessons || lessons(cur.lang), sent: Date.now(),
      who: Object.assign({}, prof(), {u: rec().u || ""})};
    const ex = Object.assign({}, isObj(rec().ex) ? rec().ex : {});
    ex[cur.lang] = [...exams(cur.lang).filter(x => x.id !== e.id), e];
    put({ex, cur: undefined});
    emit("soldier-exam", {lang: cur.lang, lv: e.lv, id: e.id, estado: e.estado});
    return {L: cur.lang, e};
  })().finally(() => { submitting = null; });
  return submitting;
}
/* un examen sin tiempo o cerrado y sin entregar se entrega ahora */
async function settle(){ const cur = rec().cur; if(isObj(cur) && (cur.done || Date.now() >= deadline(cur))) await finish(); }
addEventListener("online", () => { if(on()) settle().then(() => { if(hp() === "soldado") paint(); }).catch(() => {}); });

const valid = e => e.estado === "Válido";
const lvText = lv => lv ? `${lv} · ${LV_ES[lv]}` : "Sin nivel (por debajo de A1)";
const dateEs = t => { try{ return new Date(t).toLocaleDateString("es-CO", {day: "numeric", month: "long", year: "numeric"}); }catch(e){ return new Date(t).toISOString().slice(0, 10); } };
const isoDay = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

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
/* las letras del diploma (fonts/, OFL): Cinzel para los títulos y EB Garamond para el texto; se cargan solo al hacer
   un certificado. Sin ellas (sin red) se usa la serif del sistema */
let certFontsP = null;
function certFonts(){
  if(!certFontsP) certFontsP = Promise.all([["Cinzel", "cinzel-latin-600-normal", {weight: "600"}],
    ["EB Garamond", "eb-garamond-latin-500-normal", {weight: "500"}], ["EB Garamond", "eb-garamond-latin-600-normal", {weight: "600"}],
    ["EB Garamond", "eb-garamond-latin-500-italic", {weight: "500", style: "italic"}]].map(([fam, f, d]) => {
      try{ const ff = new FontFace(fam, `url(fonts/${f}.woff2)`, d); return ff.load().then(x => { D.fonts.add(x); }).catch(() => {}); }catch(e){ return null; }
    }));
  return certFontsP;
}
/* el diploma: papel marfil, marco doble con una cenefa de líneas finas (tipo guilloché), sello circular con el nivel,
   dos líneas de firma, la escalera de niveles y el QR con su código. El escudo del Ejército solo sale si config.json trae
   "escudo" (la imagen oficial, sin retocar), y solo cuando el Ejército autorice su uso; si no, va el sello del programa */
function loadImg(src){ return new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); }
async function drawCert(L, e){
  const qrcode = await qrLib();
  const qr = qrcode(0, "M"); qr.addData(verifyUrl(L, e)); qr.make();
  await certFonts();
  const crest = await cfg().then(c => c.escudo ? loadImg(c.escudo) : null).catch(() => null);
  const Wd = 2200, Ht = 1700, cv = D.createElement("canvas"); cv.width = Wd; cv.height = Ht;
  const x = cv.getContext("2d"), w = isObj(e.who) ? e.who : prof(), cx = Wd / 2;
  const NAVY = "#14284B", TEAL = "#1D6B63", INK = "#2B2F36", GRAY = "#5B6068", PAPER = "#FBF8F1", RULE = "rgba(20,40,75,.35)";
  const CAPS = z => `600 ${z}px "Cinzel", "Trajan Pro", Georgia, "Times New Roman", serif`;
  const SERIF = (z, wt = 500) => `${wt} ${z}px "EB Garamond", Garamond, Georgia, "Times New Roman", serif`;
  const ITAL = z => `italic 500 ${z}px "EB Garamond", Garamond, Georgia, "Times New Roman", serif`;
  const text = (t, px, py, f, col, al = "center", track = 0, maxW = Wd - 520) => {
    x.font = f; x.fillStyle = col; x.textAlign = al; x.textBaseline = "alphabetic";
    try{ x.letterSpacing = track + "px"; }catch(err){}
    x.fillText(t, px, py, maxW);
    try{ x.letterSpacing = "0px"; }catch(err){}
  };
  const line = (x0, y0, x1, y1, col, lw) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); };
  /* papel */
  x.fillStyle = PAPER; x.fillRect(0, 0, Wd, Ht);
  const g = x.createRadialGradient(cx, Ht / 2, 200, cx, Ht / 2, 1300); g.addColorStop(0, "rgba(255,255,255,.6)"); g.addColorStop(1, "rgba(120,100,60,.035)");
  x.fillStyle = g; x.fillRect(0, 0, Wd, Ht);
  /* marco: línea gruesa, cenefa de ondas entrelazadas y línea fina */
  const M = 70, B = 64;
  x.strokeStyle = NAVY; x.lineWidth = 10; x.strokeRect(M, M, Wd - 2 * M, Ht - 2 * M);
  x.lineWidth = 2; x.strokeRect(M + 18, M + 18, Wd - 2 * M - 36, Ht - 2 * M - 36);
  x.strokeRect(M + 18 + B, M + 18 + B, Wd - 2 * (M + 18 + B), Ht - 2 * (M + 18 + B));
  const wave = (x0, y0, x1, y1) => {   /* ondas finas a lo largo de un lado de la cenefa */
    const horiz = y0 === y1, len = horiz ? x1 - x0 : y1 - y0, mid = B / 2, amp = B / 2 - 10;
    x.lineWidth = 1.4;
    for(let k = 0; k < 4; k++){
      x.strokeStyle = k % 2 ? "rgba(29,107,99,.55)" : "rgba(20,40,75,.55)";
      x.beginPath();
      for(let s = 0; s <= len; s += 4){
        const o = Math.sin(s / 22 + k * Math.PI / 2) * amp * (k < 2 ? 1 : .55);
        const px = horiz ? x0 + s : x0 + mid + o, py = horiz ? y0 + mid + o : y0 + s;
        if(s) x.lineTo(px, py); else x.moveTo(px, py);
      }
      x.stroke();
    }
  };
  const i0 = M + 18, i1 = Wd - M - 18 - B, j1 = Ht - M - 18 - B;
  wave(i0 + B, i0, Wd - i0 - B, i0); wave(i0 + B, j1, Wd - i0 - B, j1);
  wave(i0, i0 + B, i0, Ht - i0 - B); wave(i1, i0 + B, i1, Ht - i0 - B);
  /* esquinas: un rombo con un círculo */
  [[i0, i0], [i1, i0], [i0, j1], [i1, j1]].forEach(([qx, qy]) => {
    const c0 = qx + B / 2, c1 = qy + B / 2;
    x.fillStyle = PAPER; x.fillRect(qx + 2, qy + 2, B - 4, B - 4);
    x.strokeStyle = NAVY; x.lineWidth = 2;
    x.beginPath(); x.moveTo(c0, c1 - 24); x.lineTo(c0 + 24, c1); x.lineTo(c0, c1 + 24); x.lineTo(c0 - 24, c1); x.closePath(); x.stroke();
    x.beginPath(); x.arc(c0, c1, 9, 0, Math.PI * 2); x.fillStyle = TEAL; x.fill();
  });
  /* sello de arriba: dos círculos, texto alrededor y una V en el centro */
  const seal = (sx, sy, r, inner, ringText, big) => {
    x.save();
    x.strokeStyle = NAVY; x.lineWidth = 3; x.beginPath(); x.arc(sx, sy, r, 0, Math.PI * 2); x.stroke();
    x.lineWidth = 1.5; x.beginPath(); x.arc(sx, sy, r - 10, 0, Math.PI * 2); x.stroke();
    x.beginPath(); x.arc(sx, sy, inner, 0, Math.PI * 2); x.stroke();
    for(let k = 0; k < 72; k++){ const a = k / 72 * Math.PI * 2; line(sx + Math.cos(a) * (inner - 8), sy + Math.sin(a) * (inner - 8), sx + Math.cos(a) * (inner - 2), sy + Math.sin(a) * (inner - 2), RULE, 1.2); }
    x.font = CAPS(Math.round((r - inner) * .42)); x.fillStyle = NAVY; x.textAlign = "center"; x.textBaseline = "middle";
    const chars = [...ringText], step = Math.PI * 2 / chars.length, rr = (r + inner) / 2 - 2;
    chars.forEach((ch, k) => { const a = -Math.PI / 2 + k * step; x.save(); x.translate(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); x.rotate(a + Math.PI / 2); x.fillText(ch, 0, 0); x.restore(); });
    x.font = big.f; x.fillStyle = big.col; x.fillText(big.t, sx, sy + 4);
    x.restore();
  };
  if(crest){   /* el escudo oficial tal cual: solo se escala, sin recortes ni colores */
    const k = Math.min(260 / crest.naturalWidth, 230 / crest.naturalHeight), cw = crest.naturalWidth * k, ch = crest.naturalHeight * k;
    x.drawImage(crest, cx - cw / 2, 278 - ch / 2, cw, ch);
  } else seal(cx, 262, 108, 60, "· PROGRAMA DE IDIOMAS · VOCABULARIO ", {t: "V", f: CAPS(64), col: NAVY});
  /* encabezado */
  text(crest ? "EJÉRCITO NACIONAL DE COLOMBIA · PROGRAMA DE IDIOMAS" : "PROGRAMA DE IDIOMAS PARA SOLDADOS", cx, 438, CAPS(32), TEAL, "center", 8);
  line(cx - 420, 464, cx - 30, 464, RULE, 2); line(cx + 30, 464, cx + 420, 464, RULE, 2);
  x.fillStyle = NAVY; x.beginPath(); x.moveTo(cx, 455); x.lineTo(cx + 9, 464); x.lineTo(cx, 473); x.lineTo(cx - 9, 464); x.closePath(); x.fill();
  text("Certificado de Nivel de Idioma", cx, 560, CAPS(82), NAVY, "center", 2);
  text("Por cuanto ha demostrado su dominio de la lengua en examen supervisado, se otorga el presente a", cx, 636, ITAL(38), GRAY);
  const name = String(w.nombre || "").trim() || "—";
  text(name, cx, 744, SERIF(name.length > 34 ? 82 : 96, 600), INK);
  line(cx - 620, 776, cx + 620, 776, RULE, 2);
  text(`C.C. ${String(w.cedula || "").replace(/\B(?=(\d{3})+(?!\d))/g, ".")}   ·   ${w.grado || ""}${w.u ? "   ·   " + w.u : ""}`, cx, 828, SERIF(34), GRAY);
  text(e.lv ? `quien obtuvo el nivel ${e.lv}, ${LV_ES[e.lv].toLowerCase()}, en ${langName(L).toLowerCase()}` : `quien presentó el examen de ${langName(L).toLowerCase()} sin alcanzar el nivel A1`, cx, 912, ITAL(54), TEAL);
  text("conforme al Marco Común Europeo de Referencia para las lenguas (MCER)", cx, 968, SERIF(34), GRAY);
  text(`${e.ok} de ${e.tot} respuestas correctas  ·  ${dateEs(e.at)}`, cx, 1014, SERIF(32), GRAY);
  /* escalera de niveles, fina */
  const bw = 120, gap = 14, x0 = cx - (LV.length * bw + (LV.length - 1) * gap) / 2, y0 = 1048;
  LV.forEach((lv, k) => {
    const got = e.lv && LV.indexOf(lv) <= LV.indexOf(e.lv), bx = x0 + k * (bw + gap);
    x.strokeStyle = got ? NAVY : RULE; x.lineWidth = 2; x.strokeRect(bx, y0, bw, 52);
    if(got){ x.fillStyle = NAVY; x.fillRect(bx + 5, y0 + 5, bw - 10, 42); }
    text(lv, bx + bw / 2, y0 + 37, CAPS(27), got ? "#FFFFFF" : GRAY, "center", 2, bw);
  });
  /* firmas, con el sello del nivel en medio */
  const sy = 1262;
  [[620, "Dirección Académica", "Programa de idiomas · Vocabulario"], [Wd - 620, "Supervisor del examen", w.u || "Unidad"]].forEach(([sx, t1, t2]) => {
    line(sx - 250, sy, sx + 250, sy, INK, 2);
    text(t1, sx, sy + 42, CAPS(26), NAVY, "center", 3, 520);
    text(t2, sx, sy + 78, ITAL(28), GRAY, "center", 0, 520);
  });
  text("Registro académico", 620, sy - 20, ITAL(44), "rgba(20,40,75,.6)", "center");
  x.save(); x.globalAlpha = .92;
  seal(cx, 1240, 112, 66, e.lv ? `· NIVEL ${e.lv} · MCER · ${langName(L).toUpperCase()} ` : "· SIN NIVEL · MCER ", {t: e.lv || "—", f: CAPS(58), col: TEAL});
  x.restore();
  /* pie: el QR con su código a la izquierda; la expedición a la derecha */
  const inL = M + 18 + B + 36, inR = Wd - M - 18 - B - 36, inB = Ht - M - 18 - B - 30;
  line(inL, 1384, inR, 1384, RULE, 1.5);
  const n = qr.getModuleCount(), qs = 150, cell = qs / (n + 4), qx = inL, qy = inB - qs;
  x.fillStyle = "#FFFFFF"; x.fillRect(qx, qy, qs, qs); x.fillStyle = "#0B1426";
  for(let r = 0; r < n; r++) for(let c2 = 0; c2 < n; c2++) if(qr.isDark(r, c2)) x.fillRect(Math.floor(qx + (c2 + 2) * cell), Math.floor(qy + (r + 2) * cell), Math.ceil(cell), Math.ceil(cell));
  const tx = qx + qs + 28;
  text("Verificación", tx, qy + 36, CAPS(24), NAVY, "left", 3, 600);
  text(e.id, tx, qy + 80, SERIF(34, 600), INK, "left", 2, 600);
  text("Escanee el código para comprobarlo en el registro.", tx, qy + 118, ITAL(27), GRAY, "left", 0, 700);
  text(`Intento n.º ${e.n || 1}`, tx, qy + 148, ITAL(27), GRAY, "left", 0, 600);
  text(`Expedido el ${dateEs(e.at)}`, inR, qy + 80, ITAL(30), GRAY, "right", 0, 800);
  text("Válido solo si el registro del Ejército lo confirma.", inR, qy + 118, ITAL(27), GRAY, "right", 0, 800);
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
  const e = exams(L).find(x => x.id === id); if(!e || !valid(e)) return;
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
.sd-o.sel{background:var(--brand-soft);box-shadow:inset 0 0 0 2px var(--brand-fill);color:var(--brand-ink)}
.sd-nav{display:flex;justify-content:space-between;gap:8px;margin:16px 0 0}
.sd-nav .glass-btn[disabled]{opacity:.4}
.sd-tor{display:block;width:100%;min-height:44px;margin:8px 0 0;border:0;background:none;color:var(--brand-tint);font:700 .9688rem/1.3 var(--f-text,system-ui);cursor:pointer}
.sd-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(48px,1fr));gap:8px;margin:12px 0}
.sd-gn{min-height:48px;border:0;border-radius:12px;background:var(--fill);color:var(--label2);font:800 1.0625rem/1 var(--f-round,system-ui);cursor:pointer;font-variant-numeric:tabular-nums}
.sd-gn.on{background:var(--brand-fill);color:#fff}
.sd-warn{font-weight:600}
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
    </div>
    <a class="card hm-row" href="beneficios.html"><span class="hm-ric" aria-hidden="true">${IC("medal", "bold", 18)}</span><span class="hm-rt">Beneficios de ser soldado<small>Salario, salud, vivienda, retiro e idiomas</small></span>${IC("caret-right", "bold", 16, "hm-chev")}</a></div>`;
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
  const lastHtml = last ? `<span class="sd-lvl">${h(lvText(last.lv))}</span><p>Último examen: ${h(dateEs(last.at))} · ${last.ok} de ${last.tot}${valid(last) ? "" : " · " + h(last.estado || "no cuenta")}</p>` : "";
  const why = t.ok ? `Listo para presentar el examen.` : t.why === "wait" ? `El próximo examen se abre el ${dateEs(t.next)}.`
    : t.why === "lessons" ? `Haz ${t.need - t.have} ${t.need - t.have === 1 ? "lección" : "lecciones"} más del camino para abrir el examen (llevas ${t.have}).`
    : t.why === "profile" ? "Completa tus datos para presentar el examen."
    : t.why === "nosheet" ? "La certificación se abre cuando tu unidad active su registro."
    : t.why === "cur" ? (isObj(rec().cur) && rec().cur.done ? "Tu examen está terminado y falta entregarlo al registro." : "Tienes un examen empezado.")
    : "Termina primero el examen que tienes empezado.";
  const acts = [];
  if(t.why === "cur") acts.push(isObj(rec().cur) && rec().cur.done ? `<button type="button" class="glass-btn glass-btn--pri" data-send>${IC("paper-plane-tilt", "bold", 18)}Entregar ahora</button>`
    : `<a class="glass-btn glass-btn--pri" href="#/soldado/examen">${IC("play", "fill", 18)}Seguir el examen</a>`);
  else if(t.ok) acts.push(`<button type="button" class="glass-btn glass-btn--pri" data-ask="${h(L)}">${IC("seal-check", "bold", 18)}Presentar examen</button>`);
  if(last && valid(last) && last.lv) acts.push(`<button type="button" class="glass-btn" data-pdf="${h(L)}" data-id="${h(last.id)}">${IC("download-simple", "bold", 18)}Certificado PDF</button>`);
  return `<div class="card sd-card" data-lang-card="${h(L)}"><div class="sd-lang"><span class="flag" aria-hidden="true">${flag(L)}</span>
      <div class="sd-lt"><h3>${h(langName(L))}</h3>${lastHtml}<p>${h(why)}</p>${!last && !t.ok && t.why !== "lessons" ? `<p>Lecciones hechas: ${have}.</p>` : ""}</div></div>
    ${acts.length ? `<div class="sd-acts">${acts.join("")}</div>` : ""}<div class="sd-ask" hidden></div></div>`;
}
let CFG = DEF;
function certHtml(){
  return `<section class="sd-sec" aria-labelledby="sd-ch"><h2 id="sd-ch">Certificación</h2>
    <p class="sd-p">Un examen por idioma con tu nivel (A1 a C2). Un solo intento cada ${CFG.days} días. Al aprobar recibes un certificado en PDF con un código QR que tus superiores pueden comprobar.</p>
    <div id="sd-certs">${langs().map(L => langCard(L, CFG)).join("")}</div>
    <div class="sd-links" id="sd-guides">
      <a class="card hm-row" href="guia-examen.html"><span class="hm-ric" aria-hidden="true">${IC("book-open", "bold", 18)}</span><span class="hm-rt">Cómo funciona el examen<small>Guía paso a paso, con capturas</small></span>${IC("caret-right", "bold", 16, "hm-chev")}</a>
      <a class="card hm-row" href="guia-supervisor.html"><span class="hm-ric" aria-hidden="true">${IC("clipboard-text", "bold", 18)}</span><span class="hm-rt">Guía para supervisores<small>Claves del día, la Hoja y cómo verificar un certificado</small></span>${IC("caret-right", "bold", 16, "hm-chev")}</a>
    </div></section>`;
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
      <a class="card hm-row" href="beneficios.html"><span class="hm-ric" aria-hidden="true">${IC("medal", "bold", 18)}</span><span class="hm-rt">Beneficios de ser soldado<small>Salario, salud, vivienda, retiro e idiomas</small></span>${IC("caret-right", "bold", 16, "hm-chev")}</a>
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
          <li>Puedes volver a cualquier pregunta y cambiarla. Al final revisas y pulsas «Entregar examen».</li>
          <li>Si sales, el tiempo sigue corriendo. Al acabar el tiempo se corrige con lo que hayas contestado.</li>
          <li>Se presenta delante de tu supervisor: él te da la clave de hoy, que sirve para un solo examen.</li>
          <li>Hazlo tú solo, sin ayuda ni traductor.</li></ul>
        <label class="sd-f"><span>Clave del supervisor</span><input class="sd-in code" data-key maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="XXXXXX"></label>
        <div class="sd-acts"><button type="button" class="glass-btn glass-btn--pri" data-go="${h(L)}">${IC("play", "fill", 18)}Empezar ahora</button>
          <button type="button" class="glass-btn" data-no>Ahora no</button></div><p class="sd-msg" data-msg role="status" aria-live="polite"></p></div>`;
      const k = a.querySelector("[data-key]");
      k.addEventListener("input", () => { const v = norm(k.value).slice(0, 6); if(v !== k.value) k.value = v; });
      k.addEventListener("keydown", ev => { if(ev.key === "Enter"){ ev.preventDefault(); a.querySelector("[data-go]").click(); } });
      try{ k.focus({preventScroll: false}); }catch(err){}
      return;
    }
    if(e.target.closest("[data-no]")){ const a = e.target.closest(".sd-ask"); a.hidden = true; a.innerHTML = ""; return; }
    if(e.target.closest("[data-send]")){ const b = e.target.closest("[data-send]"); b.disabled = true; const r = await finish(); if(r) navTo(resultHash(r)); else { paintCert(); say1("No se pudo entregar. Revisa la conexión: se volverá a intentar solo.", IC("wifi-slash", "bold", 20)); } return; }
    const go = e.target.closest("[data-go]");
    if(go){
      const box2 = go.closest(".sd-rules"), k = box2.querySelector("[data-key]"), msg = box2.querySelector("[data-msg]");
      if(norm(k.value).length !== 6){ msg.textContent = "Escribe la clave de 6 letras y números que te da tu supervisor."; msg.classList.add("bad"); k.focus(); return; }
      go.disabled = true; msg.classList.remove("bad"); msg.textContent = "Preparando tu examen…";
      const r = await start(go.dataset.go, k.value);
      if(r.ok){ navTo("#/soldado/examen"); return; }
      go.disabled = false; msg.classList.add("bad"); haptic("error");
      msg.textContent = START_ERR[r.why] || START_ERR.red;
      if(r.why === "wait") setTimeout(paintCert, 2500);
    }
  });
}
const START_ERR = {clave: "Esa clave no existe o no es de hoy. Pídela a tu supervisor.", usada: "Esa clave ya se usó. Pide otra a tu supervisor.",
  wait: "Ya presentaste este examen hace poco. Solo hay un intento cada mes.", banco: "El registro de tu unidad aún no tiene preguntas. Avísale a tu supervisor.",
  datos: "Revisa tu nombre y tu cédula en «Tus datos».", nosheet: "La certificación se abre cuando tu unidad active su registro.",
  red: "No hay conexión con el registro. Revisa internet y vuelve a intentarlo."};
const resultHash = r => `#/soldado/resultado/${encodeURIComponent(r.L)}/${encodeURIComponent(r.e.id)}`;
const navTo = hsh => { if(typeof W.navTo === "function") W.navTo(hsh); else location.hash = hsh; };

/* el examen, pregunta a pregunta (sin ver si acertó): se puede ir y volver entre preguntas y, al final, revisar y
   entregar con «Entregar examen». cur.pos es la pregunta abierta (cur.qs.length = la hoja de revisión); cur.ans[i] es
   la opción elegida o null. El tiempo sigue corriendo y al acabarse se entrega lo que haya */
let tick = 0;
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const answered = c => (c.ans || []).filter(x => typeof x === "number").length;
const posOf = c => { const n = c.qs.length, p = +c.pos; return Number.isInteger(p) && p >= 0 && p <= n ? p : Math.min((c.ans || []).length, n); };
function goPos(p){ const c = rec().cur; if(!isObj(c) || c.done) return; put({cur: Object.assign({}, c, {pos: p})}); examPaint(); }
function examPaint(){
  clearInterval(tick);
  const cur = rec().cur, a = app(); if(!a) return;
  if(!isObj(cur)){ location.replace("#/soldado"); return; }
  if(cur.done || !Array.isArray(cur.qs) || !cur.qs.length || Date.now() >= deadline(cur)){ done(); return; }
  const n = cur.qs.length, i = posOf(cur), ans = cur.ans || [], code = (LANGS[cur.lang] || {}).code || "", got = answered(cur);
  const head = t => `<div class="sd-qh"><span>${t}</span><span class="sd-time" id="sd-time" aria-label="Tiempo que queda">${IC("timer", "bold", 16)} ${mmss(deadline(cur) - Date.now())}</span></div>
    <div class="sd-bar" aria-hidden="true"><i style="width:${Math.round(got / n * 100)}%"></i></div>`;
  if(i >= n){   /* la hoja de revisión */
    const miss = n - got;
    a.innerHTML = `<div class="sd"><div class="card sd-q" id="sd-review">
      ${head(`${h(langName(cur.lang))} · Revisión`)}
      <h1 class="sd-qt">Revisa tus respuestas</h1>
      <p class="sd-p">${miss ? `Te ${miss === 1 ? "falta 1 pregunta" : `faltan ${miss} preguntas`} sin responder (en gris). Toca un número para volver a esa pregunta.` : "Respondiste todas. Toca un número si quieres cambiar alguna respuesta."}</p>
      <div class="sd-grid" role="group" aria-label="Preguntas">${cur.qs.map((q, k) => `<button type="button" class="sd-gn${typeof ans[k] === "number" ? " on" : ""}" data-p="${k}" aria-label="Pregunta ${k + 1}${typeof ans[k] === "number" ? ", respondida" : ", sin responder"}">${k + 1}</button>`).join("")}</div>
      <p class="sd-p sd-warn">Al entregar ya no podrás cambiar nada.</p>
      <div class="sd-acts" style="justify-content:center"><button type="button" class="glass-btn glass-btn--pri" id="sd-submit">${IC("paper-plane-tilt", "fill", 18)}Entregar examen</button></div>
    </div></div>`;
    a.querySelectorAll("[data-p]").forEach(b => b.onclick = () => goPos(+b.dataset.p));
    $("sd-submit").onclick = () => {
      const c = rec().cur; if(!isObj(c) || c.done) return;
      haptic("success"); put({cur: Object.assign({}, c, {done: Date.now()})}); done();
    };
  }else{
    const q = cur.qs[i];
    const qt = q.k === "g" ? `<span lang="${h(code)}">${h(q.s).replace(/_{2,}/g, '<span class="bl" aria-label="hueco"></span>')}</span>`
      : `¿Cómo se dice «${h(q.es)}» en ${h(langName(cur.lang).toLowerCase())}?`;
    a.innerHTML = `<div class="sd"><div class="card sd-q" id="sd-exam">
      ${head(`${h(langName(cur.lang))} · Pregunta ${i + 1} de ${n}`)}
      <p class="sd-qt" id="sd-qt">${qt}</p>
      <div class="sd-os" role="group" aria-labelledby="sd-qt">${q.o.map((o, j) => `<button type="button" class="sd-o${ans[i] === j ? " sel" : ""}" data-o="${j}" aria-pressed="${ans[i] === j}"><span lang="${h(code)}">${h(o)}</span>${q.k === "v" && q.ipa && q.ipa[j] && typeof ipaHtml === "function" ? ipaHtml(q.ipa[j], code) : ""}</button>`).join("")}</div>
      <div class="sd-nav"><button type="button" class="glass-btn" data-nav="prev"${i ? "" : " disabled"}>${IC("caret-left", "bold", 18)}Anterior</button>
        <button type="button" class="glass-btn" data-nav="next">${i < n - 1 ? "Siguiente" : "Revisar"}${IC("caret-right", "bold", 18)}</button></div>
      <button type="button" class="sd-tor" data-nav="rev">Revisar y entregar (${got} de ${n} respondidas)</button>
    </div></div>`;
    a.querySelectorAll("[data-o]").forEach(b => b.onclick = () => {
      const c = rec().cur; if(!isObj(c) || c.done || posOf(c) !== i) return;
      haptic("selection");
      const nx = (c.ans || []).slice(); while(nx.length < i) nx.push(null); nx[i] = +b.dataset.o;
      /* sigue a la próxima sin responder; tras la última, a la revisión */
      let p = i + 1; while(p < n && typeof nx[p] === "number") p++;
      put({cur: Object.assign({}, c, {ans: nx, pos: p})});
      examPaint();
    });
    a.querySelectorAll("[data-nav]").forEach(b => b.onclick = () => goPos(b.dataset.nav === "prev" ? Math.max(0, i - 1) : b.dataset.nav === "next" ? i + 1 : n));
  }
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
  const a = app();
  if(a) a.innerHTML = `<div class="sd"><div class="card sd-res"><h1 class="sd-qt" style="margin:0">Entregando tu examen…</h1><p class="sd-p">El registro lo está calificando.</p></div></div>`;
  const r = await finish();
  if(r){ location.replace(resultHash(r)); return; }
  if(hp() !== "soldado/examen") return;
  if(a) a.innerHTML = `<div class="sd"><div class="card sd-res" id="sd-pending"><h1 class="sd-qt" style="margin:0">Examen terminado</h1>
    <p class="sd-p">No se pudo entregar al registro ahora. Tus respuestas están guardadas y se entregarán solas cuando haya internet.</p>
    <div class="sd-acts" style="justify-content:center"><button type="button" class="glass-btn glass-btn--pri" id="sd-retry">${IC("arrows-clockwise", "bold", 18)}Entregar ahora</button>
      <a class="glass-btn" href="#/soldado">Zona Soldado</a></div></div></div>`;
  const b = $("sd-retry"); if(b) b.onclick = () => done();
}
function resultHtml(L, e){
  return `<div class="sd"><div class="card sd-res" id="sd-res">
    <h1 class="sd-qt" style="margin:0">${e.lv && valid(e) ? "¡Examen terminado!" : "Examen terminado"}</h1>
    ${valid(e) ? "" : `<p class="sd-msg bad">Registrado como «${h(e.estado || "no cuenta")}».</p>`}
    <p class="sd-p">${h(langName(L))} · ${h(dateEs(e.at))}</p>
    <div class="sd-big" aria-label="Tu nivel: ${h(lvText(e.lv))}">${h(e.lv || "—")}</div>
    <p class="sd-p"><b>${h(lvText(e.lv))}</b><br>${e.ok} de ${e.tot} respuestas correctas.</p>
    <div class="sd-steps" aria-label="Aciertos por nivel">${LV.map(x => `<span class="${e.lv && LV.indexOf(x) <= LV.indexOf(e.lv) ? "on" : ""}">${x}<small>${(e.det[x] || [0, 0])[0]}/${(e.det[x] || [0, 0])[1]}</small></span>`).join("")}</div>
    <p class="sd-p">${e.lv && valid(e) ? "Descarga tu certificado y enséñalo a tu superior: lo puede comprobar con el código QR." : "Sigue con las lecciones del camino: el próximo examen se abre en un mes."}</p>
    <div class="sd-acts" style="justify-content:center">
      ${e.lv && valid(e) ? `<button type="button" class="glass-btn glass-btn--pri" data-pdf="${h(L)}" data-id="${h(e.id)}">${IC("download-simple", "bold", 18)}Certificado PDF</button>` : ""}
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
    const pb = a.querySelector("[data-pdf]"); if(pb) pb.onclick = ev => download(L, e.id, ev.currentTarget);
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
try{ bus.on("boot", () => { setTimeout(() => { recheck(); if(on()) settle().catch(e => console.warn("[soldado]", e)); }, 1500); }); }catch(e){}

W.vocabSoldier = Object.freeze({on, rec, activate, deactivate, unitOf, digest, norm, canTake, cfg, start, finish, settle,
  certPdf, verifyUrl, exams, adultHtml});
})();
