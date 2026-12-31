// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: blue; icon-glyph: check-circle;

// Control Center: widgets para iPhone (V29)
// Marca hábitos y anota gastos sin abrir la app.
// Parámetro del widget: habitos o gastos. El tamaño grande muestra los dos.
// También avisa antes de tu hora de dormir y cuando sale el resumen de la semana.
// Aquí no hay datos ni contraseñas: la conexión se guarda en el llavero del iPhone.

const VER = 29;
const K_SES = "cc.sesion", K_TOK = "cc.pase";
let state = {};

// ---- mismas reglas que la app (se copian solas al publicar) ----
const gymDue = () => null, currentRoutine = () => null;
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function localISO(date) {
  const d = date || new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y  }-${  m  }-${  day}`;
}
function todayISO() {
  return localISO(new Date(Date.now() - 4 * 36e5)); // V21: tu día termina a las 4 a. m.
}
function dateFromISO(iso) {
  return new Date(`${iso  }T00:00:00`);
}
function shiftISO(iso, delta) {
  const d = dateFromISO(iso);
  d.setDate(d.getDate() + delta);
  return localISO(d);
}
function sanitizeDays(days) {
  if (!Array.isArray(days) || !days.length) return ALL_DAYS.slice();
  return days
    .map((d) => {
      return Number(d);
    })
    .filter((d) => {
      return d >= 0 && d <= 6;
    });
}
function normText(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}
const EXPENSE_CATEGORIES = ["Comida", "Comida fuera", "Transporte", "Entretenimiento", "Servicios", "Salud", "Otros"];
const EXPENSE_KEYWORDS = {
  "Comida fuera": ["fuera", "afuera", "restaurante", "restaurant", "fonda", "cafeteria", "taqueria", "taco", "hamburguesa", "pizza", "torta", "starbucks", "sushi", "kfc", "mcdonalds", "burrito", "elote", "tamal", "pozole", "antojo", "rappi", "ubereats", "didifood", "wings", "hotdog", "dogos", "carnitas", "birria"],
  Comida: ["taco", "comida", "cafe", "desayuno", "cena", "pizza", "super", "restaurante", "hamburguesa", "torta", "antojo", "snack", "refresco", "coca", "helado", "pan", "fruta", "despensa", "mandado", "tienda", "oxxo", "starbucks", "sushi", "pollo", "carne", "almuerzo", "postre", "botana", "jugo", "elote", "tamal", "pozole", "burrito", "kfc", "mcdonalds"],
  Transporte: ["uber", "didi", "gasolina", "gas", "camion", "taxi", "metro", "tren", "estacionamiento", "caseta", "pasaje", "transporte", "bus", "autobus", "macrobus", "peaje", "cabify", "pasajes"],
  Entretenimiento: ["cine", "netflix", "spotify", "juego", "steam", "bar", "fiesta", "antro", "concierto", "salida", "chela", "cerveza", "disney", "hbo", "youtube", "xbox", "playstation", "ps5", "boliche", "videojuego", "evento", "boleto"],
  Servicios: ["luz", "internet", "renta", "telefono", "celular", "recarga", "cfe", "suscripcion", "plan", "seguro", "predial", "mantenimiento", "lavanderia", "tarjeta"],
  Salud: ["doctor", "farmacia", "medicina", "dentista", "consulta", "vitamina", "proteina", "suplemento", "creatina", "gym", "gimnasio", "lentes", "terapia", "analisis"],
};
function guessExpenseCategory(note) {
  const key = normText(note);
  if (key && state.expenses.catMemory[key]) return state.expenses.catMemory[key];
  const tokens = key.split(/[^a-z0-9]+/).filter(Boolean);
  const guessOrder = ["Comida fuera"].concat(EXPENSE_CATEGORIES.filter((c) => c !== "Comida fuera"));
  for (let i = 0; i < guessOrder.length; i++) {
    const words = EXPENSE_KEYWORDS[guessOrder[i]] || [];
    const hit = tokens.some((t) => {
      return words.indexOf(t) !== -1 || words.indexOf(t.replace(/s$/, "")) !== -1;
    });
    if (hit) return guessOrder[i];
  }
  return "Otros";
}
const VZ_UNITS = { cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29 };
const VZ_TENS = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
const VZ_HUND = { cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500, seiscientos: 600, seiscientas: 600, setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800, novecientos: 900, novecientas: 900 };
const vzIsNum = (w) => w in VZ_UNITS || w in VZ_TENS || w in VZ_HUND || w === "mil";
function vzWordsToDigits(text) {
  const parts = String(text).split(/(\s+)/);
  const out = [];
  let i = 0;
  while (i < parts.length) {
    const w = normText(parts[i]).replace(/[^a-z]/g, "");
    if (parts[i].trim() && vzIsNum(w)) {
      let j = i, total = 0, cur = 0, words = 0, onlyUn = true;
      let lastIdx = i;
      while (j < parts.length) {
        const t = parts[j];
        if (!t.trim()) { j++; continue; }
        const x = normText(t).replace(/[^a-z]/g, "");
        if (x === "y" && words) {
          // "treinta y cinco": solo si viene de decena y sigue unidad
          let k = j + 1; while (k < parts.length && !parts[k].trim()) k++;
          const nx = k < parts.length ? normText(parts[k]).replace(/[^a-z]/g, "") : "";
          if (cur % 100 >= 30 && cur % 10 === 0 && x === "y" && nx in VZ_UNITS && VZ_UNITS[nx] < 10) { j = k; continue; }
          break;
        }
        if (!vzIsNum(x)) break;
        words++;
        if (x === "mil") { total += (cur || 1) * 1000; cur = 0; onlyUn = false; }
        else if (x in VZ_HUND) { cur += VZ_HUND[x]; onlyUn = false; }
        else if (x in VZ_TENS) { cur += VZ_TENS[x]; onlyUn = false; }
        else { cur += VZ_UNITS[x]; if (!(x === "un" || x === "uno" || x === "una")) onlyUn = false; }
        lastIdx = j; j++;
      }
      if (onlyUn) { out.push(parts[i]); i++; continue; }
      out.push(String(total + cur));
      i = lastIdx + 1;
      continue;
    }
    out.push(parts[i]); i++;
  }
  return out.join("");
}
const VZ_AMT = /(\$\s*)?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)(\s*(?:pesos|pesitos|varos|mxn|mx|\$))?/gi;
const VZ_LEAD = /^(?:(?:agrega(?:r|me)?|a[nñ]ade|anota(?:r|me)?|registra(?:r|me)?|guarda(?:r|me)?|apunta(?:r|me)?)\s+)?(?:(?:un|otro)\s+)?(?:gastos?\s+)?(?:(?:me\s+)?(?:gast[eé]|gastaron|pagu[eé]|compr[eé]|cost[oó]|cuesta|sac[eé]|cobraron|fue|fueron|son|es|ayer|hoy|antier|anteayer)\s+)*/i;
const VZ_PREP = /^(?:(?:en|de|del|por|para|con|al|a|el|la|los|las|un|una|unos|unas|que|y)\s+)+/i;
function vzDayShift(seg) {
  const n = normText(seg);
  if (/\b(anteayer|antier|antes de ayer)\b/.test(n)) return -2;
  if (/\bayer\b/.test(n)) return -1;
  return 0;
}
function vzClean(note) {
  let n = String(note || "").replace(/\b(anteayer|antier|antes de ayer|ayer|hoy|pesos|pesitos|varos|mxn)\b/gi, " ");
  n = n.replace(/\u0001/g, ",").replace(/\u0002/g, ".").replace(/\s+/g, " ").trim();
  let prev = "";
  while (prev !== n) { prev = n; n = n.replace(VZ_LEAD, "").replace(VZ_PREP, "").trim(); }
  n = n.replace(/\s+(?:en|de|por|para|con|y|a)$/i, "").replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, "").trim();
  return n ? n.charAt(0).toUpperCase() + n.slice(1) : "";
}
function vzParse(raw, baseISO) {
  let t = vzWordsToDigits(String(raw || "").replace(/\r/g, "\n"));
  t = t.replace(/(\d)([.,])(\d)/g, (m, a, s, b) => a + (s === "," ? "\u0001" : "\u0002") + b);
  const rough = t.split(/\s*(?:[;,.\n]+|\s\by\b\s|\bademas\b|\btambien\b|\by luego\b|\bluego\b|\bdespues\b)\s*/i).map((s) => s.trim()).filter(Boolean);
  const hasNum = (s) => /\d/.test(s);
  const segs = [];
  let carry = "";
  rough.forEach((s) => {
    if (!hasNum(s)) { carry = (carry ? carry + " y " : "") + s; return; }
    segs.push(carry ? carry + " y " + s : s); carry = "";
  });
  if (carry && segs.length) segs[segs.length - 1] += " y " + carry;
  const base = baseISO || todayISO();
  const items = [];
  segs.forEach((seg) => {
    const s = seg.replace(/\u0001/g, ",").replace(/\u0002/g, ".");
    const cands = [];
    let m;
    VZ_AMT.lastIndex = 0;
    while ((m = VZ_AMT.exec(s)) !== null) {
      const val = Number(m[2].replace(/,/g, ""));
      if (val > 0) cands.push({ val, idx: m.index, len: m[0].length, cur: !!(m[1] || m[3]) });
    }
    if (!cands.length) return;
    const withCur = cands.filter((c) => c.cur);
    const pick = withCur.length ? withCur[withCur.length - 1] : cands.reduce((a, b) => (b.val >= a.val ? b : a));
    const rest = s.slice(0, pick.idx) + " " + s.slice(pick.idx + pick.len);
    const note = vzClean(rest);
    const shift = vzDayShift(seg);
    items.push({ amount: pick.val, note: note || "Gasto", category: guessExpenseCategory(note), iso: shift ? shiftISO(base, shift) : base });
  });
  return items;
}
function finFixGuess(e) { return !!(e.rid || e.auto || (e.category === "Servicios" && !/\b(nuev[oa]s?|funda|cargador|repar\w*|lavanderia|mantenimiento)\b/.test(normText(e.note)))); }
function finIsFix(e) { return typeof e.fix === "boolean" ? e.fix : finFixGuess(e); }
function finDayCap() { return Number(state.expenses.dailyBudget) || 0; }
function finDaySplit(iso) {
  const r = { day: 0, fix: 0 };
  (state.expensesLog[iso] || []).forEach((e) => { r[finIsFix(e) ? "fix" : "day"] += Number(e.amount) || 0; });
  return r;
}
function finRulePaid(rid, ym) { let hit = null; Object.keys(state.expensesLog || {}).forEach((d) => { if (d.slice(0, 7) === ym) (state.expensesLog[d] || []).forEach((e) => { if (e.rid === rid) hit = { iso: d, e }; }); }); return hit; }
function finRuleFor(note, amount) {
  const n = normText(note);
  if (n.length < 3) return null;
  return (state.expenses.recurring || []).find((r) => {
    const k = normText(r.name);
    return r.active && r.kind !== "income" && r.freq !== "weekly" && k.length >= 3 && (n.indexOf(k) !== -1 || k.indexOf(n) !== -1) && (!amount || Math.abs(r.amount - amount) <= r.amount * 0.35);
  }) || null;
}
function finTagNew(entry, iso, data) {
  if (data && typeof data.fix === "boolean" && data.fix !== finFixGuess(entry)) entry.fix = data.fix;
  if (entry.fix === false) return;
  const r = finRuleFor(entry.note, entry.amount);
  if (r && !finRulePaid(r.id, iso.slice(0, 7))) entry.rid = r.id;
  else if (data && data.monthly && !r && finIsFix(entry)) {
    const n = { id: uid(), name: onCap(entry.note || entry.category), amount: entry.amount, kind: "expense", category: entry.category, freq: "monthly", day: Number(iso.slice(8)), remind: 0, active: true, lastApplied: todayISO() };
    (state.expenses.recurring = state.expenses.recurring || []).push(n);
    entry.rid = n.id;
  }
}
const ON_STOP = "a al algo con de del dia diario el en hacer hice la las lo los me mi mis para por que se sin su tomar tome un una uno ya y hoy min minutos hora horas ml litros veces mas menos cada".split(" ");
const ON_IRREG = { leer: ["lei", "leo", "leido", "lectura", "leyendo"], ejercicio: ["ejercite", "ejercitarme", "ejercicios"], gym: ["gimnasio", "entrene", "pesas"], ir: ["fui"], dormir: ["dormi", "dormido"] };
function onTokens(s) { return normText(s).split(/[^a-z0-9]+/).filter((t) => t.length > 1 && !/^\d+$/.test(t) && ON_STOP.indexOf(t) === -1); }
function onTok(name, said) {
  if (name === said || name + "s" === said || said + "s" === name) return true;
  if ((ON_IRREG[name] || []).indexOf(said) !== -1) return true;
  if (/(ar|er|ir)$/.test(name) && name.length >= 5) { const st = name.slice(0, -2); return said.indexOf(st) === 0 && said.length - st.length <= 5; }
  return name.length >= 5 && said.length >= 5 && (name.indexOf(said) === 0 || said.indexOf(name) === 0);
}
function onBest(list, nameOf, said, min) {
  const st = onTokens(said);
  let best = null, top = 0;
  list.forEach((x) => {
    const nt = onTokens(nameOf(x));
    if (!nt.length) return;
    const sc = nt.filter((a) => st.some((b) => onTok(a, b))).length / nt.length;
    if (sc > top) { top = sc; best = x; }
  });
  return top >= min ? best : null;
}
function onOn(x, iso) { return sanitizeDays(x.days).indexOf(dateFromISO(iso).getDay()) !== -1; }
function onCap(s) { const t = String(s).replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, ""); return t.charAt(0).toUpperCase() + t.slice(1); }
const ON_MEALS = [[/^desayun/, /desayun/], [/^(comi|comida|comido|almorc|almuerz)/, /^(comida|almuerzo)/], [/^(cene|cena|cenar|cenado)$/, /^cena/]];
function onClassify(seg, base) {
  const s = seg.replace(/\u0001/g, ",").replace(/\u0002/g, ".").trim();
  const n = normText(s), sh = vzDayShift(s), iso = sh ? shiftISO(base, sh) : base;
  if (!n) return null;
  const money = /\$|\b(pesos|varos|mxn)\b/.test(n) && /\d/.test(n);
  const num = Number(((n.match(/\d+(?:[.,]\d+)?/) || [""])[0]).replace(",", ".")) || 0;
  if (/^(hoy )?no (he )?(gaste|compre|gastado)|^(sin|cero|0) gastos?$/.test(n)) return { k: "nospend", iso };
  if (/^no\b/.test(n)) return { k: "note", iso, text: onCap(s), weak: true };
  const td = s.match(/^(?:pendientes?|recordar|recu[eé]rdame|tengo que|hay que|falta)\b\s*:?\s*(.+)$/i);
  if (td) return { k: "todo", iso, text: onCap(td[1]) };
  if (!money && num >= 30 && num <= 250 && (/\b(pese|peso)\b/.test(n) || /^(ya )?\d+([.,]\d+)?\s*(kg|kilos)$/.test(n))) return { k: "weight", iso, val: num };
  if (/\bagua\b/.test(n) && !money && !(num > 10 && num < 50)) {
    if (num || /\b(vaso|vasos|botella|litro)\b/.test(n)) {
      const q = num || 1;
      return { k: "water", iso, ml: Math.round(/\b(l|litros?)\b/.test(n) ? q * 1000 : /\bvasos?\b/.test(n) ? q * 250 : /\bbotellas?\b/.test(n) ? q * 500 : q >= 50 ? q : q * 250) };
    }
    const wh = state.habits.find((h) => /agua/i.test(h.name || "") && onOn(h, iso));
    return wh ? { k: "habit", iso, x: wh } : { k: "water", iso, ml: 250 };
  }
  const idn = s.match(/^(?:tengo\s+)?(?:una\s+)?idea\s+(?:de\s+(?:contenido|video|tiktok|reel)\s*:?\s*|para\s+(?:un\s+)?(?:contenido|video|tiktok|reel)\s*:?\s*|:?\s*)(.{3,})$/i);
  if (idn) return { k: "idea", iso, text: onCap(idn[1]) };
  if (!money && (/\bpublique\b/.test(n) || /\b(subi|postee)\b.*\b(videos?|tiktoks?|reels?|shorts?|contenido|post|clip|historias?)\b/.test(n))) return { k: "pub", iso };
  const bare = n.replace(/\d+(?:[.,]\d+)?\s*(?:min|minutos?|mins|hrs?|horas?|h|km|kms|kilometros?|pags?|paginas?|pasos|veces|reps?|l|litros?|ml|kg|series|capitulos?)\b/g, " ");
  const hs = state.habits.filter((h) => onOn(h, iso));
  const hb = onBest(hs, (h) => h.name, s, 0.34);
  if (hb && !money && num && normText(hb.name).split(/\D+/).indexOf(String(num)) !== -1) return { k: "habit", iso, x: hb };
  if (money || /\d/.test(bare)) {
    const e = vzParse(s, base)[0];
    if (e) return { k: "expense", iso: e.iso, amount: e.amount, note: e.note, category: e.category, fix: finFixGuess(e) || !!finRuleFor(e.note, e.amount) };
  }
  if (/^(todos?|ya)( mis| los)? habitos|^todo$/.test(n)) return { k: "habits", iso };
  const words = n.replace(/^(?:ya|hoy|ayer|me)\s+/, "").split(/\s+/);
  for (const [say, nm] of ON_MEALS) {
    if (!say.test(words[0])) continue;
    const m = state.diet.find((d) => onOn(d, iso) && nm.test(normText(d.name)));
    if (m) { const rest = s.replace(/^\s*(?:(?:ya|hoy|ayer|me)\s+)?\S+\s*/i, "").replace(/\b(ayer|hoy)\b/gi, "").trim(); return { k: "meal", iso, x: m, text: /^(bien|ya|mal)?$/i.test(rest) ? "" : onCap(rest) }; }
  }
  const ml = onBest(state.diet.filter((d) => onOn(d, iso)), (d) => d.name, s, 1);
  if (ml) return { k: "meal", iso, x: ml, text: "" };
  if (hb) return { k: "habit", iso, x: hb };
  if (/\b(gym|gimnasio|entrene|entrenamiento|pesas)\b/.test(n) && gymDue(iso)) return { k: "gym", iso, x: onBest(state.gym.gymRoutines || [], (r) => r.name, s, 1) || gymDue(iso) };
  const t = onBest(state.todos.filter((q) => !q.done), (q) => q.text, s, 0.6);
  if (t) return { k: "tododone", iso, x: t };
  const rs = (state.routines || []).filter((r) => r.steps.length);
  if (/\brutina\b/.test(n) && rs.length) return { k: "routine", iso, x: onBest(rs, (r) => r.name, s, 1) || currentRoutine() || rs[0] };
  if (/\b(grabe|edite|guion|contenido)\b/.test(n)) return { k: "content", iso };
  if (/^[a-z]{3,}(ar|er|ir)(le|la|lo|me|les|los|las)?$/.test(words[0])) return { k: "todo", iso, text: onCap(s), weak: true };
  return { k: "note", iso, text: onCap(s), weak: true };
}
function onParse(raw, base) {
  const nt = String(raw).match(/^([\s\S]*?)(?:^|[,.;\n]\s*)(nota|diario|idea)\s*:\s*([\s\S]+)$/i);
  const tail = nt ? [{ k: /idea/i.test(nt[2]) ? "idea" : "note", iso: base, text: onCap(nt[3]) }] : [];
  let t = vzWordsToDigits(nt ? nt[1] : String(raw)).replace(/(\d)([.,])(\d)/g, (m, a, q, b) => a + (q === "," ? "\u0001" : "\u0002") + b);
  const parts = t.split(/(\s*[;,.\n]+\s*|\s+(?:y|e)\s+|\s+(?:adem[aá]s|tambi[eé]n|luego|despu[eé]s)\s+)/i);
  const out = [];
  for (let i = 0; i < parts.length; i += 2) {
    const seg = parts[i].trim().replace(/^(?:y|tambi[eé]n|luego|despu[eé]s|adem[aá]s)\s+/i, ""), and = i > 0 && /\s(y|e)\s/i.test(parts[i - 1]);
    if (!seg) continue;
    const it = onClassify(seg, base);
    if (!it) continue;
    it.src = seg;
    const p = out[out.length - 1];
    // "huevos y café", "tacos y refresco 85": lo que no se entiende solo se une a su vecino
    if (p && and && it.weak && (p.k === "meal" || p.k === "note")) { p.text = (p.text ? p.text + " y " : "") + (p.text ? it.text.toLowerCase() : it.text); continue; }
    if (p && p.weak && it.k === "expense" && (and || it.note === "Gasto")) { const e = onClassify(p.src + (and ? " y " : " ") + seg, base); if (e && e.k === "expense") { out[out.length - 1] = e; continue; } }
    if (out.some((o) => o.k === it.k && o.x && o.x === it.x && o.iso === it.iso)) continue;
    out.push(it);
  }
  return out.concat(tail);
}
const slPad = (n) => String(n).padStart(2, "0");
const slMin = (t) => { const p = String(t || "0:0").split(":").map(Number); return (p[0] || 0) * 60 + (p[1] || 0); };
const slScale = (m) => (m - 18 * 60 + 1440) % 1440;
const slUnscale = (s) => (s + 18 * 60) % 1440;
function sleepCfg() {
  if (!state.sleep || typeof state.sleep !== "object") state.sleep = {};
  const s = state.sleep;
  const tm = /^\d{2}:\d{2}$/;
  if (!tm.test(s.bed || "")) s.bed = "23:00";
  if (!tm.test(s.wake || "")) s.wake = "08:00";
  if (!s.step || typeof s.step !== "object") s.step = {};
  if (typeof s.step.on !== "boolean") s.step.on = true;
  if (!tm.test(s.step.from || "")) s.step.from = "00:45";
  s.step.every = [2, 3, 4, 7].indexOf(Number(s.step.every)) !== -1 ? Number(s.step.every) : 3;
  s.step.by = [10, 15, 20, 30].indexOf(Number(s.step.by)) !== -1 ? Number(s.step.by) : 15;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.step.start || "")) s.step.start = todayISO();
  if (typeof s.night !== "boolean") s.night = true;
  if (!s.log || typeof s.log !== "object") s.log = {};
  return s;
}
function slDiffDays(a, b) { return Math.round((dateFromISO(b) - dateFromISO(a)) / 864e5); }
function slDayISO(now) { return now.getHours() < 5 ? shiftISO(localISO(now), -1) : localISO(now); }
function slTargetMin(sd) {
  const s = sleepCfg();
  const goal = slScale(slMin(s.bed));
  if (!s.step.on) return slMin(s.bed);
  const from = slScale(slMin(s.step.from));
  if (from <= goal) return slMin(s.bed);
  const k = Math.floor(Math.max(0, slDiffDays(s.step.start, sd)) / s.step.every);
  return slUnscale(Math.max(goal, from - k * s.step.by));
}
function slAbs(sd, minOfDay) {
  const p = sd.split("-").map(Number);
  return new Date(p[0], p[1] - 1, p[2] + (minOfDay < 18 * 60 ? 1 : 0), Math.floor(minOfDay / 60) % 24, minOfDay % 60, 0);
}
function slBedAbs(sd, hhmm) { return slAbs(sd, slMin(hhmm)); }
function slLate(sd, hhmm) { return Math.round((slBedAbs(sd, hhmm) - slAbs(sd, slTargetMin(sd))) / 60000); }
function avAntes(n) {
  if ([15, 30, 45, 60].indexOf(Number(n && n.antes)) !== -1) return Number(n.antes);
  return n && /^\d{2}:\d{2}$/.test(n.hora || "") && n.hora !== "22:30" ? 0 : 30;
}

// ---------------------------------------------------------------- guardado local
const fm = FileManager.local();
const BOX = fm.joinPath(fm.documentsDirectory(), "control-center-widget.json");
function boxGet() { try { const b = JSON.parse(fm.readString(BOX)); return b && typeof b === "object" ? b : {}; } catch (e) { return {}; } }
function boxSet(b) { try { fm.writeString(BOX, JSON.stringify(b)); } catch (e) { console.warn(e); } }
function boxEdit(f) { const b = boxGet(); f(b); boxSet(b); return b; }
function keyGet(k) { try { return Keychain.contains(k) ? JSON.parse(Keychain.get(k)) : null; } catch (e) { return null; } }
function keyDel(k) { if (Keychain.contains(k)) Keychain.remove(k); }

// ---------------------------------------------------------------- conexión
class Falla extends Error { constructor(kind, msg) { super(msg); this.kind = kind; } }
async function http(method, url, headers, body) {
  const r = new Request(url);
  r.method = method; r.headers = headers || {}; r.timeoutInterval = 12;
  if (body) r.body = body;
  let t;
  try { t = await r.loadString(); } catch (e) { throw new Falla("red", "Sin internet"); }
  let j = null;
  try { j = JSON.parse(t); } catch (e) { /* respuesta vacía */ }
  return { code: r.response.statusCode, json: j };
}
async function pase(ses, nuevo) {
  const c = keyGet(K_TOK);
  if (!nuevo && c && c.u === ses.u && c.exp > Date.now() + 60000) return c.t;
  const r = await http("POST", "https://securetoken.googleapis.com/v1/token?key=" + encodeURIComponent(ses.k), { "Content-Type": "application/x-www-form-urlencoded" }, "grant_type=refresh_token&refresh_token=" + encodeURIComponent(ses.r));
  if (r.code !== 200 || !r.json || !r.json.id_token) {
    if (r.code >= 500 || r.code === 429) throw new Falla("red", "Google no respondió");
    throw new Falla("sesion", "Hay que volver a conectar");
  }
  if (r.json.user_id !== ses.u) throw new Falla("sesion", "El código no corresponde a esta cuenta");
  if (r.json.refresh_token && r.json.refresh_token !== ses.r && Keychain.contains(K_SES)) { ses.r = r.json.refresh_token; Keychain.set(K_SES, JSON.stringify(ses)); }
  Keychain.set(K_TOK, JSON.stringify({ u: ses.u, t: r.json.id_token, exp: Date.now() + (Number(r.json.expires_in) || 3600) * 1000 }));
  return r.json.id_token;
}
// Solo se pide lo que usa el widget: hábitos, gastos y tu hora de dormir. Nada más sale de tu cuenta.
function campos(cola) {
  const noches = {}; noches[slDayISO(new Date())] = 1;
  (cola || []).forEach((o) => { if (o.t === "cama") noches[o.sd] = 1; });
  return ["habits", "expensesLog", "expenses", "noSpend", "settings.accentColor", "settings.avisos", "sleep.bed", "sleep.step", "sleep.autoHabit", "_rev"].concat(Object.keys(noches).map((d) => "sleep.log.`" + d + "`"));
}
const docURL = (ses) => "https://firestore.googleapis.com/v1/projects/" + ses.p + "/databases/(default)/documents/users/" + encodeURIComponent(ses.u);
async function nube(ses, method, q, body) {
  for (let i = 0; i < 2; i++) {
    const t = await pase(ses, i > 0);
    const r = await http(method, docURL(ses) + "?" + q, { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body);
    if (r.code !== 401) return r;
  }
  throw new Falla("sesion", "Hay que volver a conectar");
}
async function leer(ses, cola) {
  const r = await nube(ses, "GET", campos(cola).map((c) => "mask.fieldPaths=" + encodeURIComponent(c)).join("&"));
  if (r.code === 200 && r.json && r.json.fields) return r.json;
  if (r.code === 404) throw new Falla("datos", "Abre primero la app en Safari");
  if (r.code === 403) throw new Falla("sesion", "Tu cuenta no dio permiso");
  throw new Falla("red", "La nube no respondió");
}

// ---------------------------------------------------------------- formato de Firestore
function dec(v) {
  if (!v) return undefined;
  if ("mapValue" in v) { const o = {}, f = v.mapValue.fields || {}; Object.keys(f).forEach((k) => { o[k] = dec(f[k]); }); return o; }
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(dec);
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("nullValue" in v) return null;
  return v[Object.keys(v)[0]];
}
function enc(x) {
  if (x === null) return { nullValue: null };
  if (typeof x === "boolean") return { booleanValue: x };
  if (typeof x === "number") return Number.isInteger(x) ? { integerValue: String(x) } : { doubleValue: x };
  if (Array.isArray(x)) return { arrayValue: { values: x.map(enc) } };
  if (typeof x === "object") { const f = {}; Object.keys(x).forEach((k) => { if (x[k] !== undefined) f[k] = enc(x[k]); }); return { mapValue: { fields: f } }; }
  return { stringValue: String(x) };
}
const mapa = (F, k) => { if (!F[k] || !F[k].mapValue) F[k] = { mapValue: { fields: {} } }; return (F[k].mapValue.fields = F[k].mapValue.fields || {}); };
const lista = (v) => (v && v.arrayValue && v.arrayValue.values) || [];
const idDe = (v) => { const f = v && v.mapValue && v.mapValue.fields; return f && f.id ? dec(f.id) : undefined; };

// Cada cambio toca solo su campo. Repetirlo no lo duplica.
function aplicar(F, op, toca) {
  if (op.t === "hab") {
    const h = lista(F.habits).find((x) => idDe(x) === op.id);
    if (!h) return;
    const log = mapa(h.mapValue.fields, "doneLog");
    if (!!(log[op.iso] && dec(log[op.iso])) === !!op.v) return;
    if (op.v) log[op.iso] = { booleanValue: true }; else delete log[op.iso];
    toca.add("habits");
  } else if (op.t === "exp" || op.t === "quita") {
    const id = op.t === "exp" ? op.e.id : op.id, log = mapa(F, "expensesLog"), l = lista(log[op.iso]).slice(), i = l.findIndex((x) => idDe(x) === id);
    if (op.t === "exp") {
      if (i !== -1) return;
      l.push(enc(op.e));
      const ns = mapa(F, "noSpend");
      if (ns[op.iso]) { delete ns[op.iso]; toca.add("noSpend/" + op.iso); }
    } else { if (i === -1) return; l.splice(i, 1); }
    if (l.length) log[op.iso] = { arrayValue: { values: l } }; else delete log[op.iso];
    toca.add("expensesLog/" + op.iso);
  } else if (op.t === "cero") {
    const ns = mapa(F, "noSpend");
    if (op.v && lista(mapa(F, "expensesLog")[op.iso]).length) return;
    if (!!ns[op.iso] === !!op.v) return;
    if (op.v) ns[op.iso] = { booleanValue: true }; else delete ns[op.iso];
    toca.add("noSpend/" + op.iso);
  } else if (op.t === "cama") {
    const log = mapa(mapa(F, "sleep"), "log"), noche = mapa(log, op.sd);
    if (noche.bed && dec(noche.bed) === op.v.bed) return;
    Object.keys(op.v).forEach((k) => { noche[k] = enc(op.v[k]); });
    toca.add("sleep/log/" + op.sd);
  }
}
async function guardar(ses, ops) {
  for (let i = 0; i < 5; i++) {
    const doc = await leer(ses, ops), F = doc.fields, toca = new Set();
    ops.forEach((o) => aplicar(F, o, toca));
    if (!toca.size) return F;
    F._rev = { integerValue: String((Number(dec(F._rev)) || 0) + 1) };
    toca.add("_rev");
    const q = [], body = {};
    toca.forEach((c) => {
      const p = c.split("/"), fin = p.pop();
      q.push("updateMask.fieldPaths=" + encodeURIComponent(p.concat(p.length ? "`" + fin + "`" : fin).join(".")));
      let de = F, a = body;
      p.forEach((k) => { de = de[k].mapValue.fields; a = mapa(a, k); });
      if (de[fin]) a[fin] = de[fin]; // si ya no existe, la nube lo borra
    });
    // si la app guardó algo entre la lectura y este envío, la nube lo rechaza y se vuelve a leer
    q.push("currentDocument.updateTime=" + encodeURIComponent(doc.updateTime));
    const r = await nube(ses, "PATCH", q.join("&") + "&mask.fieldPaths=_rev", JSON.stringify({ fields: body }));
    if (r.code === 200) return F;
    const st = String((r.json && r.json.error && r.json.error.status) || "");
    if (r.code === 409 || r.code === 412 || /FAILED_PRECONDITION|ABORTED/.test(st)) { await espera(120 * (i + 1)); continue; }
    if (r.code === 403) throw new Falla("sesion", "Tu cuenta no dio permiso");
    throw new Falla("red", "La nube no respondió");
  }
  throw new Falla("red", "La nube está ocupada");
}
function espera(ms) { return new Promise((ok) => { Timer.schedule(ms, false, ok); }); }

// Guarda (o deja en espera si no hay internet) y devuelve lo que se debe mostrar.
async function sincronizar(ops) {
  const ses = keyGet(K_SES);
  if (!ses) return { falla: new Falla("sesion", "Falta conectar") };
  if (ops && ops.length) boxEdit((b) => { b.cola = (b.cola || []).concat(ops.map((o) => Object.assign({ n: uid() }, o))).slice(-200); });
  const cola = boxGet().cola || [];
  try {
    const F = cola.length ? await guardar(ses, cola) : (await leer(ses)).fields;
    const listos = cola.map((o) => o.n);
    boxEdit((b) => { b.cola = (b.cola || []).filter((o) => listos.indexOf(o.n) === -1); b.F = F; b.u = ses.u; b.at = Date.now(); });
    return { F };
  } catch (e) {
    const b = boxGet(), falla = e instanceof Falla ? e : new Falla("red", String(e.message || e));
    if (!(e instanceof Falla)) console.error(e);
    if (!b.F || b.u !== ses.u) return { falla };
    const F = b.F, x = new Set();
    (b.cola || []).forEach((o) => aplicar(F, o, x));
    return { F, falla };
  }
}
function cargar(F) {
  state = dec({ mapValue: { fields: F } });
  if (!Array.isArray(state.habits)) state.habits = [];
  ["expensesLog", "expenses", "noSpend", "settings", "sleep"].forEach((k) => { if (!state[k] || typeof state[k] !== "object") state[k] = {}; });
  if (!state.expenses.catMemory) state.expenses.catMemory = {};
  Object.assign(state, { diet: [], todos: [], routines: [], gym: {} }); // el widget no pide estas secciones
}

// ---------------------------------------------------------------- lo que se muestra
const dinero = (n) => "$" + (Math.round(n * 100) / 100).toLocaleString("es-MX", { maximumFractionDigits: 2 });
function resumen() {
  const iso = todayISO(), hs = state.habits.filter((h) => String(h.name || "").trim() && onOn(h, iso));
  const list = hs.map((h) => ({ id: h.id, name: String(h.name).trim(), done: !!(h.doneLog && h.doneLog[iso]) }));
  const tope = finDayCap(), hoy = finDaySplit(iso).day;
  return { iso, list, hechos: list.filter((h) => h.done).length, tope, hoy, queda: tope - hoy, cero: !!state.noSpend[iso], hay: (state.expensesLog[iso] || []).length > 0, frec: frecuentes(iso) };
}
// Lo que más repites en los últimos 60 días, con el monto que más usas.
function frecuentes(iso) {
  const desde = shiftISO(iso, -60), g = {};
  Object.keys(state.expensesLog).filter((d) => d >= desde && d <= iso).sort().forEach((d) => (state.expensesLog[d] || []).forEach((e) => {
    const k = normText(e.note), m = Number(e.amount);
    if (!k || k === "gasto" || !(m > 0) || e.auto || finIsFix(e)) return;
    const x = g[k] || (g[k] = { note: e.note, n: 0, m: {} });
    x.n++; x.note = e.note; x.ult = d; x.m[m] = (x.m[m] || 0) + 1; x.fin = m;
  }));
  return Object.keys(g).map((k) => g[k]).filter((x) => x.n >= 2).sort((a, b) => b.n - a.n || (a.ult < b.ult ? 1 : -1)).slice(0, 3).map((x) => {
    const ms = Object.keys(x.m).map(Number), top = Math.max.apply(null, ms.map((m) => x.m[m]));
    return { note: onCap(x.note), amount: x.m[x.fin] === top ? x.fin : ms.find((m) => x.m[m] === top) };
  });
}
function gastoNuevo(it) {
  const hoy = todayISO(), iso = it.iso && it.iso < hoy ? it.iso : hoy;
  const e = { id: uid(), amount: it.amount, category: it.category || guessExpenseCategory(it.note), note: it.note || "", src: "widget" };
  finTagNew(e, iso, it.fix === undefined ? null : { fix: !!it.fix });
  return { t: "exp", iso, e };
}

// ---------------------------------------------------------------- toques en el widget
function alTocar(id) {
  const b = boxGet(), hoy = todayISO(), p = String(id).split("|");
  if (p[0] === "h") { boxEdit((x) => { x.hab = { id: p[1], at: Date.now() }; }); return [{ t: "hab", iso: hoy, id: p[1], v: p[2] === "1" }]; }
  if (p[0] === "0") return [{ t: "cero", iso: hoy, v: p[1] === "1" }];
  if (p[0] === "e") {
    if (b.toque && b.toque.id === id && Date.now() - b.toque.at < 2500) return []; // doble toque sin querer
    cargar(b.F || {});
    const op = gastoNuevo({ amount: Number(p[1]), note: p.slice(2).join("|") });
    boxEdit((x) => { x.toque = { id, at: Date.now() }; x.ult = { iso: op.iso, id: op.e.id, note: op.e.note, amount: op.e.amount, at: Date.now() }; });
    return [op];
  }
  if (p[0] === "u" && b.ult) { boxEdit((x) => { delete x.ult; delete x.toque; }); return [{ t: "quita", iso: b.ult.iso, id: b.ult.id }]; }
  return [];
}

// ---------------------------------------------------------------- dibujo
const dos = (l, d) => Color.dynamic(new Color(l), new Color(d));
const C = { fondo: dos("#ffffff", "#14171d"), caja: dos("#f0f2f6", "#1f242c"), texto: dos("#14181f", "#f2f4f7"), suave: dos("#5b6270", "#a3abb8"), raya: dos("#dfe3ea", "#2b313b"), acento: new Color("#0a84ff") };
const SERIF = (n) => new Font("Palatino-Roman", n);
const enlace = (a) => URLScheme.forRunningScript() + (URLScheme.forRunningScript().indexOf("?") === -1 ? "?" : "&") + "a=" + a;
function tam(fam) {
  const s = Device.screenSize(), w = Math.min(s.width, s.height), h = Math.max(s.width, s.height);
  const med = { 320: 292, 375: h < 700 ? 321 : 329, 390: 338, 393: 338, 402: 344, 414: 360, 420: 356, 428: 364, 430: 364, 440: 370 }[w] || Math.round(w * 0.85);
  const alto = { 320: 141, 375: h < 700 ? 148 : 155, 390: 158, 393: 158, 402: 160, 414: 160, 420: 160, 428: 170, 430: 170, 440: 170 }[w] || Math.round(w * 0.39);
  return { w: fam === "small" ? alto : med, h: fam === "large" ? Math.round(med * (h < 700 ? 1 : 1.04)) : alto };
}
function txt(p, s, font, color, lineas) { const t = p.addText(String(s)); t.font = font; t.textColor = color || C.texto; t.lineLimit = lineas || 1; t.minimumScaleFactor = 0.7; return t; }
function icono(p, n, z, color) { const s = SFSymbol.named(n); s.applyFont(Font.mediumSystemFont(z)); const i = p.addImage(s.image); i.imageSize = new Size(z, z); i.tintColor = color; i.resizable = true; return i; }
function boton(st, nombre, id) { if (typeof st.setAction === "function") st.setAction(nombre, { id }); else st.url = enlace("abrir"); }
function caja(p, w, h, r) { const s = p.addStack(); s.size = new Size(w, h); s.cornerRadius = r; s.backgroundColor = C.caja; s.centerAlignContent(); s.setPadding(0, 10, 0, 10); return s; }
function refrescar(p, info) {
  const s = p.addStack(); s.size = new Size(26, 22); s.centerAlignContent();
  icono(s, info.falla ? "wifi.slash" : "arrow.clockwise", 12, C.suave);
  boton(s, "Actualizar", "r");
}
function filaHabito(p, h, w, alto) {
  const s = caja(p, w, alto, 10);
  s.setPadding(0, 9, 0, 9); s.spacing = 7;
  icono(s, h.done ? "checkmark.circle.fill" : "circle", 16, h.done ? C.acento : C.suave);
  txt(s, h.name, Font.mediumSystemFont(13), h.done ? C.suave : C.texto);
  s.addSpacer();
  boton(s, (h.done ? "Desmarcar " : "Marcar ") + h.name, "h|" + h.id + "|" + (h.done ? "0" : "1"));
}
function bloqueHabitos(p, r, info, w, cols, filas, alto) {
  const cab = p.addStack(); cab.centerAlignContent(); cab.size = new Size(w, 22);
  const todos = r.list.length > 0 && r.hechos === r.list.length;
  txt(cab, todos ? "Todo listo" : r.hechos + " de " + r.list.length, SERIF(18));
  if (!todos && cols > 1) { cab.addSpacer(6); txt(cab, "hábitos", Font.regularSystemFont(13), C.suave); }
  cab.addSpacer();
  refrescar(cab, info);
  p.addSpacer(6);
  if (!r.list.length) { p.addSpacer(); txt(p, "Hoy no tienes hábitos programados", Font.regularSystemFont(13), C.suave, 3); p.addSpacer(); return; }
  const cabe = cols * filas, gap = 5;
  // primero lo pendiente; lo recién marcado se queda en su lugar por si fue sin querer
  const u = boxGet().hab, atras = (h) => h.done && !(u && u.id === h.id && Date.now() - u.at < 10 * 60000);
  const ver = (r.list.length <= cabe ? r.list : r.list.filter((h) => !atras(h)).concat(r.list.filter(atras))).slice(0, cabe);
  const cw = Math.floor((w - gap * (cols - 1)) / cols);
  for (let i = 0; i < ver.length; i += cols) {
    const f = p.addStack(); f.spacing = gap;
    for (let j = i; j < i + cols && j < ver.length; j++) filaHabito(f, ver[j], cw, alto);
    if (i + cols < ver.length) p.addSpacer(gap);
  }
  p.addSpacer();
}
// Tocar la cifra la pone al día con lo que hayas anotado en la app.
function cifra(q, r, n, w) {
  const p = q.addStack(); p.layoutVertically();
  const f = (t, font, color) => { const l = p.addStack(); l.size = new Size(w, 0); txt(l, t, font, color); l.addSpacer(); };
  const pasa = r.tope > 0 && r.queda < 0;
  f(!r.tope || pasa ? "Hoy llevas" : "Te quedan", Font.regularSystemFont(13), C.suave);
  f(dinero(!r.tope || pasa ? r.hoy : r.queda), SERIF(n));
  if (r.tope) f("de " + dinero(r.tope) + (pasa ? "" : " hoy"), Font.regularSystemFont(12), C.suave);
  boton(p, "Actualizar saldo", "r");
}
function barra(p, r, w) {
  if (!r.tope || typeof p.addProgress !== "function") return;
  const b = p.addProgress(Math.min(100, Math.round((r.hoy / r.tope) * 100)), { style: "linear", progressColor: C.acento, trackColor: C.raya, thickness: 5 });
  b.size = new Size(w, 5);
}
function pieGasto(p, r, w) {
  const u = boxGet().ult, b = p.addStack(); b.size = new Size(w, 26); b.centerAlignContent();
  if (u && u.iso === r.iso && Date.now() - u.at < 10 * 60000) {
    icono(b, "arrow.uturn.backward", 11, C.acento); b.addSpacer(5);
    txt(b, "Quitar " + dinero(u.amount), Font.mediumSystemFont(13), C.acento); b.addSpacer();
    return boton(b, "Quitar " + u.note, "u");
  }
  if (r.hay) { barra(b, r, w - 14); b.addSpacer(); return; }
  icono(b, r.cero ? "checkmark.circle.fill" : "circle", 14, r.cero ? C.acento : C.suave); b.addSpacer(6);
  txt(b, "No gasté", Font.mediumSystemFont(13), r.cero ? C.suave : C.texto); b.addSpacer();
  boton(b, r.cero ? "Desmarcar no gasté" : "Hoy no gasté", "0|" + (r.cero ? "0" : "1"));
}
function bloqueGastos(p, r, info, w, alto) {
  const fila = p.addStack(); fila.size = new Size(w, alto); fila.topAlignContent();
  const izq = Math.floor(w * 0.36), der = w - izq - 8, a = fila.addStack();
  a.layoutVertically(); a.size = new Size(izq, alto);
  cifra(a, r, 30, izq); a.addSpacer(); pieGasto(a, r, izq);
  fila.addSpacer(8);
  const c = fila.addStack(); c.layoutVertically(); c.spacing = 6;
  const cw = Math.floor((der - 6) / 2), ch = Math.floor((alto - 6) / 2);
  const ops = r.frec.map((f) => ({ a: f.note, b: dinero(f.amount), id: "e|" + f.amount + "|" + f.note }));
  ["Comida", "Transporte", "Súper"].forEach((n) => { if (ops.length < 3 && !ops.some((o) => normText(o.a) === normText(n))) ops.push({ a: n, b: "Anotar", ir: "gasto&nota=" + encodeURIComponent(n) }); });
  ops.push({ a: "Otro", b: "", mas: true, ir: "gasto" });
  for (let i = 0; i < 4; i += 2) {
    const f = c.addStack(); f.spacing = 6;
    [ops[i], ops[i + 1]].forEach((o) => {
      const s = caja(f, cw, ch, 12); s.layoutVertically(); s.setPadding(0, 10, 0, 10);
      const linea = (g) => { const l = s.addStack(); g(l); l.addSpacer(); };
      s.addSpacer();
      if (o.mas) { linea((l) => icono(l, "plus", 15, C.acento)); s.addSpacer(3); linea((l) => txt(l, "Otro gasto", Font.mediumSystemFont(13))); }
      else { linea((l) => txt(l, o.a, Font.mediumSystemFont(13))); s.addSpacer(1); linea((l) => txt(l, o.b, Font.regularSystemFont(13), C.suave)); }
      s.addSpacer();
      if (o.ir) s.url = enlace(o.ir); else boton(s, "Anotar " + o.a + " " + o.b, o.id);
    });
  }
}
function widgetAviso(fam, info) {
  const w = new ListWidget(); w.backgroundColor = C.fondo; w.setPadding(14, 14, 14, 14);
  w.addSpacer();
  txt(w, info.falla.kind === "sesion" ? "Conecta tu cuenta" : info.falla.message, SERIF(18), C.texto, 2);
  w.addSpacer(4);
  txt(w, info.falla.kind === "sesion" ? "Toca aquí y sigue los pasos" : "Se intenta de nuevo en unos minutos", Font.regularSystemFont(13), C.suave, 3);
  w.addSpacer();
  w.url = enlace("conectar");
  return w;
}
function hacerWidget(fam, que, info) {
  const w = new ListWidget();
  w.refreshAfterDate = new Date(Date.now() + 15 * 60000);
  if (!info.F || info.falla && info.falla.kind === "sesion") {
    if (/^accessory/.test(fam || "")) { txt(w, "Conecta Control Center", Font.mediumSystemFont(12), Color.white(), 2); w.url = enlace("conectar"); return w; }
    return widgetAviso(fam, info);
  }
  cargar(info.F);
  if (/^#[0-9a-f]{6}$/i.test(state.settings.accentColor || "")) C.acento = new Color(state.settings.accentColor);
  const r = resumen(), corto = r.tope ? (r.queda >= 0 ? "Quedan " + dinero(r.queda) : "Llevas " + dinero(r.hoy)) : "Llevas " + dinero(r.hoy);
  if (fam === "accessoryInline") { txt(w, corto + ", hábitos " + r.hechos + "/" + r.list.length, Font.regularSystemFont(14), Color.white()); w.url = enlace("gasto"); return w; }
  if (fam === "accessoryRectangular") {
    txt(w, corto, Font.semiboldSystemFont(17), Color.white());
    txt(w, r.hechos + " de " + r.list.length + " hábitos", Font.regularSystemFont(13), Color.white());
    w.url = enlace(que === "habitos" ? "habitos" : "gasto"); return w;
  }
  if (fam === "accessoryCircular") {
    const v = que === "gastos" ? (r.tope ? Math.max(0, r.queda) / r.tope : 0) : r.list.length ? r.hechos / r.list.length : 0;
    const c = typeof w.addProgress === "function" ? w.addProgress(Math.round(v * 100), { style: "circular", progressColor: Color.white(), trackColor: new Color("#ffffff", 0.3), thickness: 5 }) : w.addStack();
    c.size = new Size(54, 54); c.centerAlignContent();
    txt(c, que === "gastos" ? dinero(Math.max(0, r.queda)) : r.hechos + "/" + r.list.length, Font.semiboldSystemFont(14), Color.white());
    w.url = enlace(que === "gastos" ? "gasto" : "habitos"); return w;
  }
  w.backgroundColor = C.fondo;
  const t = tam(fam), pad = fam === "large" ? 16 : 13, ancho = t.w - pad * 2, alto = t.h - pad * 2;
  w.setPadding(pad, pad, pad, pad);
  if (fam === "large") {
    bloqueGastos(w, r, info, ancho, 104);
    w.addSpacer(12);
    const filas = Math.max(3, Math.min(5, Math.ceil(r.list.length / 2)));
    bloqueHabitos(w, r, info, ancho, 2, 5, Math.min(40, Math.floor((alto - 104 - 12 - 28 - 5 * (filas - 1)) / filas)));
  } else if (que === "gastos") {
    if (fam === "small") {
      cifra(w, r, 34, ancho); w.addSpacer(7); barra(w, r, ancho); w.addSpacer();
      const b = caja(w, ancho, 34, 12); b.addSpacer(); icono(b, "plus", 12, C.acento); b.addSpacer(6); txt(b, "Gasto", Font.semiboldSystemFont(14)); b.addSpacer();
      w.url = enlace("gasto");
    } else bloqueGastos(w, r, info, ancho, alto);
  } else bloqueHabitos(w, r, info, ancho, fam === "small" ? 1 : 2, 3, Math.min(32, Math.floor((alto - 28 - 10) / 3)));
  return w;
}

// ---------------------------------------------------------------- avisos del iPhone
// Quedan programados en el teléfono, siete noches por adelantado: llegan aunque la app esté cerrada
// y aunque no tengas el widget en tu pantalla. Se ajustan cada vez que corre este script.
const A_NOCHE = "cc-noche", A_SEMANA = "cc-semana";
function ajustesAviso() {
  const a = state.settings.avisos || {}, n = a.noche || {}, s = a.semana || {};
  return { noche: n.on !== false, antes: avAntes(n), hora: /^\d{2}:\d{2}$/.test(n.hora || "") ? n.hora : "22:30", semana: s.on !== false, cuando: s.cuando === "lun" ? "lun" : "dom", url: /^https:\/\/[^\s?#]+$/.test(a.url || "") ? a.url : "", ver: Number(a.ver) || 0 };
}
// Dormir no cuenta como pendiente antes de acostarte.
function pendientes(r) { return r.list.filter((h) => !h.done && h.id !== state.sleep.autoHabit && !/dormir|acostar/.test(normText(h.name))).length; }
function hora(iso, hhmm) { const p = iso.split("-").map(Number), t = hhmm.split(":").map(Number); return new Date(p[0], p[1] - 1, p[2] + (t[0] < 4 ? 1 : 0), t[0], t[1], 0); }
const reloj = (hhmm) => { const t = hhmm.split(":").map(Number); return (t[0] % 12 || 12) + ":" + String(t[1]).padStart(2, "0"); };
function textoNoche(r) {
  const n = pendientes(r), g = !r.hay && !r.cero;
  if (n) return (n === 1 ? "Te falta 1 hábito" : "Te faltan " + n + " hábitos") + (g ? " y anotar tus gastos." : ".") + " Toca para marcar.";
  return g ? "Falta anotar tus gastos de hoy. Toca para hacerlo." : "Ya marcaste todo. Deja el celular y descansa.";
}
async function programar(id, titulo, texto, url, cuando) {
  const n = new Notification();
  n.identifier = id; n.title = titulo; n.body = texto; n.sound = "default"; n.openURL = url;
  n.setTriggerDate(cuando);
  await n.schedule();
}
async function quitarNoches(salvo) {
  const ids = (await Notification.allPending()).map((n) => n.identifier).filter((x) => String(x).indexOf(A_NOCHE) === 0 && salvo.indexOf(x) === -1);
  if (ids.length) await Notification.removePending(ids);
}
// Devuelve lo que quedó programado, para poder enseñarlo en «Mis avisos».
async function avisos() {
  const e = { noche: null, semana: null, duerme: false, error: "" };
  try {
    const a = ajustesAviso(), r = resumen(), ya = Date.now() + 20000, sd = slDayISO(new Date()), ids = [];
    e.duerme = !!((state.sleep.log || {})[sd] || {}).bed;
    if (e.duerme) await Notification.removeDelivered([A_NOCHE + "-" + sd]);
    for (let i = 0; a.noche && i < 7; i++) {
      // sigue tu hora de dormir de cada noche, que puede ir bajando poco a poco
      const n = shiftISO(sd, i), d = a.antes ? new Date(slAbs(n, slTargetMin(n)) - a.antes * 60000) : hora(n, a.hora);
      if (d.getTime() <= ya || (!i && e.duerme)) continue;
      const id = A_NOCHE + "-" + n;
      await programar(id, !a.antes ? "Son las " + reloj(a.hora) : a.antes === 60 ? "En 1 hora a dormir" : "En " + a.antes + " minutos a dormir", i ? "Marca lo que te falte y deja el celular." : textoNoche(r), enlace("noche"), d);
      ids.push(id);
      if (!e.noche) e.noche = d;
    }
    await quitarNoches(ids);
    if (!a.semana || !a.url) await Notification.removePending([A_SEMANA]);
    else {
      const dia = a.cuando === "lun" ? 1 : 0, hh = a.cuando === "lun" ? "09:00" : "20:00", hoy = localISO(new Date());
      let f = shiftISO(hoy, (dia - dateFromISO(hoy).getDay() + 7) % 7);
      if (hora(f, hh).getTime() <= ya) f = shiftISO(f, 7);
      await programar(A_SEMANA, "Tu semana está lista", "Mira cómo te fue y comparte tu cartel.", a.url + "?go=semana", hora(f, hh));
      e.semana = hora(f, hh);
    }
  } catch (x) { console.warn(x); e.error = String(x.message || x); } // sin permiso de avisos, el widget sigue funcionando
  return e;
}
function cuandoEs(d) {
  const iso = localISO(d), hoy = localISO(new Date()), h = d.getHours();
  const dia = iso === hoy ? "hoy" : iso === shiftISO(hoy, 1) ? "mañana" : "el " + ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"][d.getDay()];
  return dia + " a las " + (h % 12 || 12) + ":" + slPad(d.getMinutes()) + (h < 12 ? " a. m." : " p. m.");
}
async function misAvisos() {
  const info = await sincronizar();
  if (!info.F) return aviso("No se pudo abrir", info.falla.message + ".");
  cargar(info.F);
  const e = await avisos(), a = ajustesAviso();
  if (e.error) return aviso("Tus avisos no se programaron", "Abre Ajustes > Notificaciones > Scriptable y permite las notificaciones. Luego vuelve a entrar aquí.");
  const n = await aviso("Mis avisos", "Dormir: " + (e.noche ? cuandoEs(e.noche) : "apagado") + "\nTu semana: " + (e.semana ? cuandoEs(e.semana) : "apagado") + "\n\n" + (a.noche ? "La hora sale de tu horario en Sueño." : "Los enciendes en Sueño, dentro de la app."), ["Mandar uno de prueba"]);
  if (n !== 0) return;
  await programar("cc-prueba", "Así te va a avisar", "Toca para marcar lo que falte.", enlace("noche"), new Date(Date.now() + 6000));
  return aviso("Sal de Scriptable ahora", "Llega en unos segundos. Tus otros avisos ya quedaron programados.");
}
// Reemplaza este mismo script por el que está publicado con la app.
async function actualizar() {
  try {
    const r = new Request(ajustesAviso().url + "widget.js?v=" + Date.now()); r.timeoutInterval = 20;
    const t = await r.loadString(), v = /^const VER = (\d+);$/m.exec(t);
    if (r.response.statusCode !== 200 || t.indexOf("// Variables used by Scriptable.") !== 0 || !v || Number(v[1]) <= VER || !/Script\.complete\(\);\s*$/.test(t)) return aviso("Todavía no hay versión nueva", "Prueba más tarde.");
    const f = fm.isFileStoredIniCloud(module.filename) ? FileManager.iCloud() : fm;
    f.writeString(module.filename, t);
    return aviso("Widget actualizado", "Cierra Control Center y ábrelo otra vez.");
  } catch (e) { return aviso("No se pudo actualizar", "Revisa tu internet y prueba otra vez."); }
}

// ---------------------------------------------------------------- dentro de Scriptable
async function aviso(titulo, texto, botones) {
  const a = new Alert(); a.title = titulo; a.message = texto || "";
  (botones || []).forEach((b) => a.addAction(b));
  a.addCancelAction(botones && botones.length ? "Listo" : "Cerrar");
  return a.presentAlert();
}
async function conectar() {
  let s = "";
  try { s = String(Pasteboard.paste() || "").trim(); } catch (e) { /* sin permiso para leer */ }
  if (!/^CC1\.[\w-]{40,}$/.test(s)) {
    const a = new Alert(); a.title = "Conecta tu cuenta";
    a.message = "En Control Center abre Apariencia > Widgets del iPhone, toca «Copiar mi código» y pégalo aquí.";
    a.addSecureTextField("Tu código", ""); a.addAction("Conectar"); a.addCancelAction("Cancelar");
    if ((await a.presentAlert()) === -1) return false;
    s = a.textFieldValue(0).trim();
  }
  let ses = null;
  try {
    const x = s.slice(4).replace(/-/g, "+").replace(/_/g, "/");
    const j = JSON.parse(Data.fromBase64String(x + "===".slice((x.length + 3) % 4)).toRawString());
    if (j.k && j.u && j.r && /^[a-z0-9-]+$/.test(j.p)) ses = { k: j.k, p: j.p, u: j.u, r: j.r };
  } catch (e) { /* código incompleto */ }
  if (!ses) { await aviso("Ese código no sirve", "Vuelve a copiarlo desde Control Center y prueba otra vez."); return false; }
  try { keyDel(K_TOK); await pase(ses, true); await leer(ses); } catch (e) {
    keyDel(K_TOK);
    await aviso("No se pudo conectar", e.kind === "red" ? "Revisa tu internet y prueba otra vez." : e.message + ". Copia un código nuevo desde Control Center.");
    return false;
  }
  Keychain.set(K_SES, JSON.stringify(ses));
  boxSet({});
  try { Pasteboard.copyString(""); } catch (e) { /* el código se queda en el portapapeles */ }
  const info = await sincronizar();
  if (info.F) { cargar(info.F); await avisos(); }
  await aviso("Conectado", "Ahora agrega el widget: deja presionada tu pantalla de inicio, toca Editar > Agregar widget y busca Scriptable.");
  return true;
}
function desconectar() { keyDel(K_SES); keyDel(K_TOK); if (fm.fileExists(BOX)) fm.remove(BOX); }
function fraseSaldo() { const r = resumen(); return !r.tope ? "Hoy llevas " + dinero(r.hoy) + "." : r.queda >= 0 ? "Te quedan " + dinero(r.queda) + " hoy." : "Hoy llevas " + dinero(r.hoy) + " de " + dinero(r.tope) + "."; }
const enEspera = (info) => (info.falla ? " Se sube cuando vuelva el internet." : "");
async function pedirGasto(nota) {
  const a = new Alert(); a.title = nota ? nota : "Nuevo gasto";
  const m = a.addTextField("¿Cuánto?", ""); if (m && m.setDecimalPadKeyboard) m.setDecimalPadKeyboard();
  a.addTextField("¿En qué?", nota || "");
  a.addAction("Guardar"); a.addCancelAction("Cancelar");
  if ((await a.presentAlert()) === -1) return;
  const amount = Number(a.textFieldValue(0).replace(/[^0-9.,]/g, "").replace(/,(\d{1,2})$/, ".$1").replace(/,/g, "")), note = onCap(a.textFieldValue(1).trim().slice(0, 80)) || "Gasto";
  if (!(amount > 0)) { await aviso("Falta el monto", "Escribe cuánto fue, por ejemplo 85."); return pedirGasto(nota); }
  if (!boxGet().F) await sincronizar();
  cargar(boxGet().F || {});
  const op = gastoNuevo({ amount, note, category: guessExpenseCategory(note) });
  const info = await sincronizar([op]);
  if (!info.F) return aviso("No se guardó", info.falla.message + ".");
  cargar(info.F);
  boxEdit((x) => { x.ult = { iso: op.iso, id: op.e.id, note, amount, at: Date.now() }; });
  await avisos();
  const n = await aviso("Guardado: " + note + " " + dinero(amount), fraseSaldo() + enEspera(info), ["Otro gasto", "Deshacer"]);
  if (n === 0) return pedirGasto();
  if (n === 1) { boxEdit((x) => { delete x.ult; }); await sincronizar([{ t: "quita", iso: op.iso, id: op.e.id }]); }
}
async function verHabitos() {
  const info = await sincronizar();
  if (!info.F) return aviso("No se pudo abrir", info.falla.message + ".");
  cargar(info.F);
  const t = new UITable(), tareas = []; t.showSeparators = true;
  const h0 = new Date().getHours(), noche = h0 >= 20 || h0 < 5, sd = slDayISO(new Date());
  const fila = (texto, alTocarla) => {
    const f = new UITableRow(); f.height = 52; f.dismissOnSelect = false; f.addText(texto);
    if (alTocarla) f.onSelect = () => { const ops = alTocarla(); pinta(); t.reload(); tareas.push(sincronizar(ops).then(avisos)); };
    t.addRow(f);
  };
  const pinta = () => {
    t.removeAllRows();
    const r = resumen(), h = new UITableRow(); h.isHeader = true; h.addText(r.hechos + " de " + r.list.length + " hábitos"); t.addRow(h);
    r.list.forEach((x) => fila((x.done ? "✓  " : "○  ") + x.name, () => { setLocal(state.habits.find((q) => q.id === x.id), r.iso, !x.done); return [{ t: "hab", iso: r.iso, id: x.id, v: !x.done }]; }));
    if (!r.hay) fila((r.cero ? "✓  " : "○  ") + "Hoy no gasté", () => { if (r.cero) delete state.noSpend[r.iso]; else state.noSpend[r.iso] = true; return [{ t: "cero", iso: r.iso, v: !r.cero }]; });
    if (!noche) return;
    const log = (state.sleep.log || {})[sd] || {};
    if (log.bed) return fila("✓  Te acostaste a las " + log.bed + ". Descansa.");
    fila("☾  Ya me acosté", () => {
      const now = new Date(), bed = slPad(now.getHours()) + ":" + slPad(now.getMinutes()), late = slLate(sd, bed), v = { bed, late }, a = state.habits.find((q) => q.id === state.sleep.autoHabit);
      state.sleep.log = state.sleep.log || {}; state.sleep.log[sd] = Object.assign({}, log, v);
      if (a) setLocal(a, sd, late <= 20);
      return [{ t: "cama", sd, v }].concat(a ? [{ t: "hab", iso: sd, id: a.id, v: late <= 20 }] : []);
    });
  };
  pinta();
  await avisos();
  await t.present();
  await Promise.all(tareas);
}
function setLocal(h, iso, v) { if (!h.doneLog) h.doneLog = {}; if (v) h.doneLog[iso] = true; else delete h.doneLog[iso]; }
async function menu() {
  // primero se programan los avisos: así quedan listos aunque salgas sin cerrar el menú
  const i = await sincronizar();
  if (i.F) { cargar(i.F); await avisos(); }
  const a = new Alert(), nuevo = i.F && ajustesAviso().ver > VER && ajustesAviso().url; a.title = "Control Center";
  const op = [["Anotar gasto", () => pedirGasto()], ["Marcar hábitos", verHabitos], ["Hoy no gasté", noGaste], ["Ver el widget", async () => hacerWidget("large", "todo", await sincronizar()).presentLarge()], ["Mis avisos", misAvisos]];
  if (nuevo) op.unshift(["Actualizar el widget", actualizar]);
  op.forEach((x) => a.addAction(x[0]));
  a.addDestructiveAction("Desconectar mi cuenta"); a.addCancelAction("Cerrar");
  const n = await a.presentSheet();
  if (op[n]) return op[n][1]();
  if (n === op.length) {
    desconectar();
    try { await quitarNoches([]); await Notification.removePending([A_SEMANA]); } catch (e) { console.warn(e); }
    return aviso("Desconectado", "El iPhone ya no guarda el acceso a tu cuenta.");
  }
}
async function noGaste() {
  const i = await sincronizar([{ t: "cero", iso: todayISO(), v: true }]);
  if (!i.F) return aviso("No se guardó", i.falla.message + ".");
  cargar(i.F);
  return state.noSpend[todayISO()] ? aviso("Listo, hoy sin gastos", enEspera(i).trim()) : aviso("Hoy ya tienes gastos", fraseSaldo());
}
// Desde Siri o Atajos: «gasté 45 en café y ya leí»
async function porTexto(s) {
  const a = await sincronizar();
  if (!a.F) return a.falla.kind === "sesion" ? "Abre Scriptable y conecta tu cuenta." : a.falla.message + ". Inténtalo de nuevo.";
  cargar(a.F);
  const hoy = todayISO(), ops = [], ya = [], no = [];
  onParse(s, hoy).forEach((it) => {
    const iso = it.iso > hoy ? hoy : it.iso;
    if (it.k === "expense") { const o = gastoNuevo(it); ops.push(o); ya.push(o.e.note + " " + dinero(o.e.amount)); }
    else if (it.k === "habit") { ops.push({ t: "hab", iso, id: it.x.id, v: true }); ya.push(it.x.name); }
    else if (it.k === "habits") { state.habits.filter((h) => onOn(h, iso)).forEach((h) => ops.push({ t: "hab", iso, id: h.id, v: true })); ya.push("todos tus hábitos"); }
    else if (it.k === "nospend") { ops.push({ t: "cero", iso, v: true }); ya.push("sin gastos"); }
    else no.push(it.src || it.text);
  });
  if (!ops.length) return "No entendí un gasto ni un hábito. Prueba con: 45 café.";
  const i = await sincronizar(ops);
  if (!i.F) return "No se guardó: " + i.falla.message + ".";
  cargar(i.F);
  return "Guardé " + ya.join(", ") + ". " + fraseSaldo() + enEspera(i) + (no.length ? " No anoté: " + no.join(", ") + "." : "");
}

// lo que acabas de marcar cambia el aviso de la noche
async function alFinal() { const b = boxGet(); if (keyGet(K_SES) && b.F) { cargar(b.F); await avisos(); } }

// ---------------------------------------------------------------- arranque
const PARAM = normText(args.widgetParameter), QUE = /gast|diner/.test(PARAM) ? "gastos" : "habitos";
if (config.runsInWidget) {
  const tocado = args.widgetAction && args.widgetAction.id;
  const info = await sincronizar(tocado ? alTocar(tocado) : []);
  Script.setWidget(hacerWidget(config.widgetFamily || "medium", QUE, info));
  if (info.F && !(info.falla && info.falla.kind === "sesion")) await avisos();
} else if (args.shortcutParameter) {
  Script.setShortcutOutput(await porTexto(String(args.shortcutParameter)));
  await alFinal();
} else {
  const q = args.queryParameters || {};
  if (!Keychain.contains(K_SES)) await conectar();
  else {
    if (q.a === "gasto" || (!q.a && args.widgetParameter && QUE === "gastos")) await pedirGasto(q.nota || "");
    else if (q.a === "habitos" || q.a === "noche") await verHabitos();
    else await menu();
    await alFinal();
  }
}
Script.complete();
