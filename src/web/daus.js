/*
 * Quadern del Mestre — daus: tirades compartides amb tota la taula.
 * Llicència GPL-3.0 o posterior.
 */
const dice = {adv: ''};
/** Interpreta expressions com 1d20+5, 2d6-1, 4d6kh3, d100. Torna null si no l'entén. */
function rollExpr(expr, adv) {
  const s = String(expr).replace(/\s+/g, '').toLowerCase().replace(/^d/, '1d');
  if (!/^[-+]?(\d*d\d+(k[hl]\d+)?|\d+)([-+](\d*d\d+(k[hl]\d+)?|\d+))*$/.test(s)) return null;
  const terms = s.match(/[-+]?(\d*d\d+(k[hl]\d+)?|\d+)/g);
  const dieTerms = terms.filter(x => x.includes('d'));
  const singleD20 = dieTerms.length === 1 && /^[-+]?1?d20$/.test(dieTerms[0]) && dieTerms[0][0] !== '-';
  let total = 0, parts = [], crit = null, count = 0, nat, faces = 20; const daus = [];
  for (const tm of terms) {
    const neg = tm[0] === '-', body = tm.replace(/^[-+]/, '');
    if (body.includes('d')) {
      const m = body.match(/^(\d*)d(\d+)(?:k([hl])(\d+))?$/); let n = m[1] === '' ? 1 : +m[1]; const f = +m[2];
      if (n < 1 || f < 2 || f > 1000) return null; count += n; if (count > 100) return null;
      let vals, kept;
      if (singleD20 && adv) {const a = rnd(20), b = rnd(20); kept = adv === 'adv' ? Math.max(a, b) : Math.min(a, b); vals = [a, b];
        const bo = a === kept ? 0 : 1; vals.forEach((v, i) => daus.push({f: 20, v, fora: i !== bo}));
        parts.push(`${t(adv === 'adv' ? 'avantatge' : 'desavantatge')} d20 [${a}, ${b}]`)}
      else {
        vals = Array.from({length: n}, () => rnd(f));
        let keep = vals;
        if (m[3]) {const k = clamp(+m[4], 1, n); keep = [...vals].sort((a, b) => m[3] === 'h' ? b - a : a - b).slice(0, k)}
        kept = keep.reduce((x, y) => x + y, 0);
        const queden = [...keep]; vals.forEach(v => {const i = queden.indexOf(v); if (i >= 0) queden.splice(i, 1); daus.push({f, v, fora: i < 0})});
        parts.push(`${neg ? '− ' : parts.length ? '+ ' : ''}${body} [${vals.join(', ')}]`);
      }
      if (nat === undefined) {nat = (n === 1 || (singleD20 && adv)) ? kept : null; faces = f} else nat = null;
      total += neg ? -kept : kept;
      if (singleD20) crit = kept === 20 ? 'hit' : kept === 1 ? 'miss' : null;
    } else {total += neg ? -+body : +body; parts.push(`${neg ? '−' : '+'} ${body}`)}
  }
  return {total, detail: parts.join(' '), crit, adv: singleD20 ? adv : '', nat: nat ?? null, faces, daus};
}
// Cares de cada dau (quadre de 40 × 40): [dibuix, to]. El to 0 és la cara de davant, on va el número;
// els altres són més suaus. El color el posa el CSS (.d4, .d6…), i així servix per al mode clar i el fosc.
const CARES = {
  4: [['M18.1 4.3L18.0 4.1L17.9 4.0L17.7 4.0L17.6 4.1L17.4 4.2L3.0 31.2L3.0 31.4L3.0 31.5L3.1 31.7L3.3 31.7L27.1 37.1L27.3 37.1L27.5 37.0L27.5 36.9L27.5 36.7Z', 0],
    ['M20.4 5.9L20.3 5.8L20.1 5.8L19.9 5.9L19.8 6.0L19.8 6.2L28.6 36.3L28.7 36.4L28.8 36.5L29.0 36.5L29.2 36.4L37.1 27.2L37.2 27.1L37.2 26.9L37.1 26.8Z', 2]],
  6: [['M3.4 12.1L3.2 12.1L3.1 12.2L3.0 12.4L3.0 36.6L3.1 36.8L3.2 36.9L3.4 37.0L27.6 37.0L27.8 36.9L27.9 36.8L27.9 36.6L27.9 12.4L27.9 12.2L27.8 12.1L27.6 12.1Z', 0],
    ['M4.4 10.4L4.3 10.5L4.3 10.7L4.5 10.9L4.7 10.9L28.1 10.9L28.3 10.9L28.4 10.8L35.6 3.6L35.7 3.5L35.7 3.3L35.6 3.2L35.5 3.1L35.3 3.0L11.9 3.0L11.6 3.2Z', 1],
    ['M29.2 11.6L29.1 11.9L29.1 35.3L29.1 35.5L29.2 35.6L29.3 35.7L29.5 35.7L29.6 35.6L36.8 28.4L36.9 28.3L37.0 28.1L37.0 4.7L36.9 4.5L36.7 4.3L36.5 4.3L36.4 4.4Z', 2]],
  8: [['M18.9 3.5L18.8 3.3L18.6 3.2L18.4 3.2L18.2 3.3L3.8 21.7L3.8 21.9L3.8 22.0L3.9 22.2L4.0 22.3L23.3 26.2L23.4 26.2L23.6 26.1L23.7 25.9L23.7 25.8Z', 0],
    ['M20.8 4.0L20.6 3.9L20.4 3.9L20.3 4.0L20.2 4.1L20.2 4.3L24.8 25.7L24.8 25.8L25.0 25.9L25.1 26.0L25.3 25.9L36.2 19.6L36.3 19.5L36.4 19.4L36.3 19.2L36.3 19.1Z', 1],
    ['M5.9 23.7L5.7 23.8L5.5 23.9L5.4 24.0L5.5 24.2L5.6 24.4L20.8 37.2L20.9 37.2L21.1 37.2L21.2 37.1L21.3 37.0L23.7 27.8L23.7 27.6L23.6 27.4L23.5 27.3Z', 2],
    ['M25.1 27.3L25.0 27.4L24.9 27.5L23.0 34.8L23.0 35.0L23.1 35.1L23.3 35.2L23.5 35.2L23.6 35.1L33.8 23.1L33.9 22.9L33.8 22.7L33.7 22.6L33.5 22.5L33.3 22.5Z', 3]],
  10: [['M20.3 3.3L20.2 3.2L20.0 3.1L19.8 3.2L19.7 3.3L10.4 21.5L10.3 21.7L10.4 21.8L10.5 22.0L19.8 27.7L20.0 27.8L20.2 27.7L29.5 22.0L29.6 21.8L29.7 21.7L29.6 21.5Z', 0],
    ['M23.3 5.3L23.1 5.2L22.9 5.2L22.8 5.3L22.7 5.5L22.8 5.7L30.8 21.3L30.9 21.4L31.0 21.5L36.6 21.9L36.8 21.8L36.9 21.7L37.0 21.5L37.0 17.9L36.9 17.8L36.8 17.6Z', 1],
    ['M17.2 5.7L17.3 5.5L17.2 5.3L17.1 5.2L16.9 5.2L16.7 5.3L3.2 17.6L3.1 17.8L3.0 17.9L3.0 21.5L3.1 21.7L3.2 21.8L3.4 21.9L9.0 21.5L9.1 21.4L9.2 21.3Z', 2],
    ['M30.8 22.6L30.5 22.6L20.7 28.7L20.6 28.8L20.6 29.0L20.6 36.5L20.6 36.6L20.8 36.8L21.0 36.8L21.1 36.7L35.6 23.5L35.7 23.3L35.7 23.1L35.6 23.0L35.4 22.9Z', 2],
    ['M9.5 22.6L9.2 22.6L4.6 22.9L4.4 23.0L4.3 23.1L4.3 23.3L4.4 23.5L18.9 36.7L19.0 36.8L19.2 36.8L19.4 36.6L19.4 36.5L19.4 29.0L19.4 28.8L19.3 28.7Z', 3]],
  12: [['M20.2 10.0L20.0 10.0L19.8 10.0L10.6 16.7L10.5 16.9L10.5 17.1L14.0 27.9L14.1 28.1L14.3 28.2L25.7 28.2L25.9 28.1L26.0 27.9L29.5 17.1L29.5 16.9L29.4 16.7Z', 0],
    ['M20.6 8.7L20.6 8.9L20.7 9.0L30.2 15.9L30.4 16.0L30.5 16.0L36.3 14.1L36.5 14.0L36.6 13.9L36.6 13.7L36.5 13.6L30.7 5.5L30.5 5.4L21.0 2.3L20.8 2.3L20.7 2.4L20.6 2.5L20.6 2.6Z', 1],
    ['M30.9 17.0L30.7 17.1L30.7 17.3L27.0 28.5L27.0 28.6L27.1 28.8L30.6 33.7L30.8 33.8L30.9 33.9L31.1 33.8L31.2 33.7L37.1 25.7L37.1 25.5L37.1 15.5L37.1 15.3L37.0 15.2L36.8 15.1L36.7 15.2Z', 2],
    ['M26.2 29.4L26.0 29.3L25.9 29.3L14.1 29.3L14.0 29.3L13.8 29.4L10.2 34.4L10.2 34.5L10.2 34.7L10.3 34.8L10.4 34.9L19.9 38.0L20.1 38.0L29.6 34.9L29.7 34.8L29.8 34.7L29.8 34.5L29.8 34.4Z', 3],
    ['M12.9 28.8L13.0 28.6L13.0 28.5L9.3 17.3L9.3 17.1L9.1 17.0L3.3 15.2L3.2 15.1L3.0 15.2L2.9 15.3L2.9 15.5L2.9 25.5L2.9 25.7L8.8 33.7L8.9 33.8L9.1 33.9L9.2 33.8L9.4 33.7Z', 3],
    ['M9.5 16.0L9.6 16.0L9.8 15.9L19.3 9.0L19.4 8.9L19.4 8.7L19.4 2.6L19.4 2.5L19.3 2.4L19.2 2.3L19.0 2.3L9.5 5.4L9.3 5.5L3.5 13.6L3.4 13.7L3.4 13.9L3.5 14.0L3.7 14.1Z', 2]],
  20: [['M20.3 10.2L20.2 10.1L20.0 10.0L19.8 10.1L19.7 10.2L10.1 26.5L10.0 26.7L10.1 26.9L10.2 27.0L10.4 27.1L29.6 27.1L29.8 27.0L29.9 26.9L30.0 26.7L29.9 26.5Z', 0],
    ['M21.1 2.7L20.9 2.7L20.7 2.7L20.6 2.9L20.6 3.0L20.6 7.8L20.6 8.0L20.7 8.1L20.9 8.2L31.9 9.6L32.1 9.6L32.3 9.5L32.3 9.3L32.3 9.1L32.2 9.0Z', 1],
    ['M19.4 3.0L19.4 2.9L19.3 2.7L19.1 2.7L18.9 2.7L7.8 9.0L7.7 9.1L7.7 9.3L7.7 9.5L7.9 9.6L8.1 9.6L19.1 8.2L19.3 8.1L19.4 8.0L19.4 7.8Z', 2],
    ['M35.7 11.7L35.7 11.5L35.5 11.3L35.4 11.2L21.8 9.4L21.6 9.4L21.4 9.5L21.4 9.7L21.4 9.9L30.6 25.6L30.8 25.7L31.0 25.8L31.2 25.7L31.3 25.5Z', 2],
    ['M4.6 11.2L4.5 11.3L4.3 11.5L4.3 11.7L8.7 25.5L8.8 25.7L9.0 25.8L9.2 25.7L9.4 25.6L18.6 9.9L18.6 9.7L18.6 9.5L18.4 9.4L18.2 9.4Z', 3],
    ['M36.0 16.6L35.9 16.5L35.7 16.3L35.6 16.3L35.4 16.4L35.3 16.5L32.0 26.9L32.0 27.1L32.1 27.2L32.2 27.3L35.5 28.3L35.7 28.3L35.8 28.3L35.9 28.1L36.0 28.0Z', 1],
    ['M4.7 16.5L4.6 16.4L4.4 16.3L4.3 16.3L4.1 16.5L4.0 16.6L4.0 28.0L4.1 28.1L4.2 28.3L4.3 28.3L4.5 28.3L7.8 27.3L7.9 27.2L8.0 27.1L8.0 26.9Z', 2],
    ['M19.8 37.5L19.9 37.6L20.1 37.6L20.2 37.5L29.2 28.8L29.3 28.6L29.3 28.4L29.3 28.3L29.1 28.2L29.0 28.2L11.0 28.2L10.9 28.2L10.7 28.3L10.7 28.4L10.7 28.6L10.8 28.8Z', 3],
    ['M34.4 29.8L34.5 29.6L34.6 29.4L34.5 29.2L34.3 29.1L31.5 28.3L31.4 28.3L31.2 28.4L25.3 34.1L25.3 34.2L25.2 34.4L25.3 34.5L25.4 34.6L25.6 34.7L25.8 34.6Z', 2],
    ['M5.7 29.1L5.5 29.2L5.4 29.4L5.5 29.6L5.6 29.8L14.2 34.6L14.4 34.7L14.6 34.6L14.7 34.5L14.8 34.4L14.7 34.2L14.7 34.1L8.8 28.4L8.6 28.3L8.5 28.3Z', 3]]
};
// On va el número (x, y) i la mida de la lletra
const LLOC = {4: [16.5, 25.5, 12], 6: [15.5, 24.8, 15], 8: [15.6, 18, 11.5], 10: [20, 18, 11.5], 12: [20, 20, 11.5], 20: [20, 21.8, 10]};
const tipusDau = f => f === 100 ? 100 : CARES[f] ? f : 20;
const unDau = (k, n, extra = '') => `<g${extra}>${CARES[k].map(([d, to]) => `<path class="to${to}" d="${d}"/>`).join('')}${n === undefined ? '' : `<text class="num" x="${LLOC[k][0]}" y="${LLOC[k][1]}" dy=".35em" font-size="${LLOC[k][2]}">${n}</text>`}</g>`;
/** El dibuix d'un dau de f cares, amb el número n si se'n dona. El d100 són dos d10: desenes i unitats. */
function dieSvg(f, n) {
  const k = tipusDau(f), te = n !== undefined;
  const dins = k !== 100 ? unDau(k, te ? n : undefined)
    : unDau(10, te ? (n === '' ? '' : String(Math.floor(n % 100 / 10) * 10).padStart(2, '0')) : undefined, ' transform="translate(-1 -1) scale(.64)"')
      + unDau(10, te ? (n === '' ? '' : n % 10) : undefined, ' transform="translate(15.4 15.4) scale(.64)"');
  return `<svg class="dau d${k}" viewBox="0 0 40 40" aria-hidden="true">${dins}</svg>`;
}
$$('.die').forEach(b => {const f = +b.dataset.die.split('d')[1]; b.insertAdjacentHTML('afterbegin', dieSvg(f))});
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let rollTimer = null, localRolls = [];
/** Tira i ho comparteix. label pot ser un text o un missatge {k,v}. */
function doRoll(label, expr, opts = {}) {
  const adv = opts.adv !== undefined ? opts.adv : dice.adv;
  const r = rollExpr(expr, adv);
  if (!r) {toast(t('No entenc aquesta tirada. Prova amb un format com 2d6+3 o d20-1.')); return null}
  const priv = opts.secret || (dm() && (opts.priv ?? $('#dice-secret').checked));
  const e = {label: label || expr, expr, total: r.total, detail: r.detail, crit: r.crit, priv, ts: Date.now(), uid: S.uid, ...(opts.kind ? {kind: opts.kind} : {})};
  showLast(e, r);
  if (S.token) api('api/roll', {roll: e}).catch(() => toast(t("No s'ha pogut compartir la tirada.")));
  else {localRolls = [e, ...localRolls].slice(0, 30); renderLog()}
  if (window.matchMedia('(max-width:1000px)').matches && !opts.quiet) $('#dice').classList.add('open');
  return r;
}
const MAX_DAUS = 9;   // més daus que açò no hi caben: se'n dibuixa un sense número
function showLast(e, r) {
  const box = $('#dice-last'); clearInterval(rollTimer);
  const faces = r?.faces || 20, tots = r?.daus || [], daus = tots.length && tots.length <= MAX_DAUS ? tots : [{f: tots[0]?.f || faces}];
  const pinta = valor => daus.map(d => `<span class="un${d.fora ? ' fora' : ''}">${dieSvg(d.f, d.v === undefined ? undefined : valor(d))}</span>`).join('');
  const files = daus.length === 1 ? 1 : daus.length <= 4 ? 2 : 3;
  box.className = 'last';
  box.innerHTML = `<div class="die-shape" style="--files:${files}"></div><span class="lb">${esc(T(e.label))}${e.priv ? ` <span class="sec-tag">${esc(t('secreta'))}</span>` : ''}</span><span class="tot ${e.crit || ''}">${e.total}</span><span class="dt">${esc(e.detail)}${e.crit === 'hit' ? ' · ' + esc(t('crític!')) : e.crit === 'miss' ? ' · ' + esc(t('pífia')) : ''}</span>`;
  const shape = $('.die-shape', box);
  const land = () => {shape.innerHTML = pinta(d => d.v); box.classList.remove('rolling'); box.classList.add('landed'); if (e.crit) box.classList.add('crit-' + e.crit)};
  if (reduceMotion()) {land(); return}
  const gira = () => {shape.innerHTML = pinta(d => 1 + Math.floor(Math.random() * d.f))};
  gira(); void box.offsetWidth; box.classList.add('rolling');
  const t0 = Date.now();
  rollTimer = setInterval(() => {gira(); if (Date.now() - t0 > 700) {clearInterval(rollTimer); land()}}, 55);
}
let lastSeenRoll = 0;
function renderLog() {
  const list = S.token ? (mem.get('rolls/main')?.list || []) : localRolls;
  const ol = $('#dice-log');
  ol.innerHTML = list.slice(0, 40).map(r => `<li><span class="who">${esc(r.uid === S.uid ? t('tu') : userName(r.uid))} · ${ago(r.ts)}${r.priv ? ` · <span class="sec-tag">${esc(t('secreta'))}</span>` : ''}</span><span class="tot ${r.crit || ''}">${r.total}</span><span class="lb">${esc(T(r.label))}</span><span class="dt">${esc(r.detail)}</span></li>`).join('') || `<li class="muted small" style="display:block">${esc(t('Encara no ha tirat ningú.'))}</li>`;
  // Si algú altre tira, ho mostrem també a dalt (sense animació si no és meu)
  const top = list[0];
  if (top && top.ts > lastSeenRoll) {if (lastSeenRoll && top.uid !== S.uid) showLast(top, {faces: 20, nat: null}); lastSeenRoll = top.ts}
}
function applyDiceStatic() {$('#secret-wrap').hidden = !dm()}
$('.dice-btns').addEventListener('click', e => {const b = e.target.closest('[data-die]'); if (b) doRoll(b.dataset.die.replace(/^1/, ''), b.dataset.die)});
$('.seg').addEventListener('click', e => {const b = e.target.closest('[data-adv]'); if (!b) return; dice.adv = b.dataset.adv; $$('.seg button').forEach(x => x.setAttribute('aria-pressed', x === b))});
$('#dice-form').addEventListener('submit', e => {e.preventDefault(); const v = $('#dice-expr').value.trim(); if (v) doRoll(v, v)});
$('#dice-fab').addEventListener('click', () => $('#dice').classList.add('open'));
$('#dice-close').addEventListener('click', () => $('#dice').classList.remove('open'));
// Botons [data-roll] a qualsevol lloc: tiren l'expressió amb l'etiqueta indicada
document.addEventListener('click', e => {const b = e.target.closest('[data-roll]'); if (!b) return; e.preventDefault();
  const death = b.dataset.rollKind === 'death', secret = death && rules().deathSaves === 'dm';
  doRoll(b.dataset.rollLabel || b.dataset.roll, b.dataset.roll, death ? {kind: 'death', secret} : {})});
setInterval(() => {if (document.visibilityState === 'visible' && st.loaded) renderLog()}, 30000);
