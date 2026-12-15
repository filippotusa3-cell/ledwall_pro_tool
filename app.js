// =====================================================================
//  Ledwall Pro Tools – logica
//  Testi: i18n.js  (UI: IT/EN · documenti cliente: IT/EN/ES/FR/DE)
// =====================================================================
const $ = id => document.getElementById(id);
const num = id => { const v = parseFloat($(id).value); return isFinite(v) ? v : 0; };
const fx = (v, d = 1) => (isFinite(v) ? v.toFixed(d) : '—');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
};
// numeri formattati nella lingua dell'interfaccia (nf) o del documento (dn)
const LOCALES = { it: 'it-IT', en: 'en-GB', es: 'es-ES', fr: 'fr-FR', de: 'de-DE' };
const fmtNum = (loc, v, d) => isFinite(v) ? (+v.toFixed(d)).toLocaleString(loc, { maximumFractionDigits: d }) : '—';
const nf = (v, d = 2) => fmtNum(LOCALES[LANG], v, d);
const dn = (v, d = 2) => fmtNum(LOCALES[DLANG], v, d);

function copyText(txt) {
    navigator.clipboard.writeText(txt).then(showToast).catch(() => alert(t('copyfail') + '\n\n' + txt));
}
function showToast() { const el = $('toast'); el.style.display = 'block'; setTimeout(() => el.style.display = 'none', 2500); }

// =====================================================================
//  LINGUA
// =====================================================================
let LANG = store.get('lpt-lang', null) || ((navigator.language || 'en').toLowerCase().startsWith('it') ? 'it' : 'en');
let DLANG = store.get('lpt-doclang', null) || LANG;
function fill(str, a) { return String(str).replace(/\{(\d)\}/g, (m, i) => a[i] ?? ''); }
function t(k, ...a) { const v = (UI[LANG] && UI[LANG][k]) ?? UI.it[k] ?? k; return typeof v === 'function' ? v(...a) : fill(v, a); }
function d(k, ...a) { const v = (DOC[DLANG] && DOC[DLANG][k]) ?? DOC.en[k] ?? k; return typeof v === 'function' ? v(...a) : fill(v, a); }

function applyI18n() {
    document.documentElement.lang = LANG;
    document.querySelectorAll('[data-t]').forEach(el => el.innerHTML = t(el.dataset.t));
    document.querySelectorAll('[data-tp]').forEach(el => el.placeholder = t(el.dataset.tp));
    document.title = LITE ? t('doc.titleLite') : t('doc.title');
    syncSeg('ui-lang', LANG);
}
function setLang(l) {
    LANG = l; store.set('lpt-lang', l);
    applyI18n(); renderSettings(); paramStrip(); fillPresets($('panel-type').value, $('preset').value); fillMultiModules();
    updateVisibility(); recompute('base'); renderMulti(true);
    if ($('page-scheda').classList.contains('active')) buildSheet();
}
function renderDocLang() {
    document.querySelectorAll('.doc-lang').forEach(box => {
        box.innerHTML = Object.keys(DOC).map(l => `<button data-v="${l}" class="${l === DLANG ? 'on' : ''}">${l.toUpperCase()}</button>`).join('');
        box.querySelectorAll('button').forEach(b => b.addEventListener('click', () => setDocLang(b.dataset.v)));
    });
}
function setDocLang(l) {
    DLANG = l; store.set('lpt-doclang', l);
    document.querySelectorAll('.doc-lang button').forEach(b => b.classList.toggle('on', b.dataset.v === l));
    if ($('email-modal').style.display === 'block') $('email-text').value = multiEmailText();
    if ($('page-scheda').classList.contains('active')) buildSheet();
}
$('ui-lang').querySelectorAll('button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.v)));

// =====================================================================
//  PARAMETRI (globali)
// =====================================================================
const DEFAULTS = {
    led: 35, staffaPasso: 50, staffaKg: 7, caviPerPannello: 2, cavoKg: 1, margine: 20, maxPt: 90,
    wPerM2: 800, kw16: 2.5, max16: 3, kw32: 20,
    minDepth: 35, tolW: 2, tolH: 1,
    px26: 192, px28: 176, px29: 168, px18: 268, px6: 84
};
const SETTINGS_SCHEMA = [
    { title: 'st.g.w', items: [['led', 0.5], ['staffaPasso', 1], ['staffaKg', 0.5], ['caviPerPannello', 1], ['cavoKg', 0.1], ['margine', 1], ['maxPt', 1]] },
    { title: 'st.g.e', items: [['wPerM2', 10], ['kw16', 0.1], ['max16', 1], ['kw32', 0.5]] },
    { title: 'st.g.n', items: [['minDepth', 1], ['tolW', 0.5], ['tolH', 0.5]] },
    { title: 'st.g.v', items: [['px26', 1], ['px28', 1], ['px29', 1], ['px18', 1], ['px6', 1]] }
];
let S = Object.assign({}, DEFAULTS, store.get('lpt-settings', {}));

function renderSettings() {
    $('settings-grid').innerHTML = SETTINGS_SCHEMA.map(g => `
        <div class="card"><h3 style="color:var(--accent);">${t(g.title)}</h3>
        ${g.items.map(([k, st]) => `<div class="set-row"><div>${t('st.' + k)}<small>${t('st.' + k + '.u')}</small></div>
            <input type="number" step="${st}" min="0" value="${S[k]}" data-k="${k}"></div>`).join('')}
        </div>`).join('') + `<div class="card"><h3 style="color:var(--accent);">${t('st.g.eq')}</h3><div id="eq-box" style="font-size:13px;line-height:1.7;color:var(--text-dim)"></div></div>`;
    $('settings-grid').querySelectorAll('input').forEach(inp => inp.addEventListener('input', () => {
        const v = parseFloat(inp.value); if (!isFinite(v)) return;
        S[inp.dataset.k] = v; store.set('lpt-settings', S); onSettingsChange();
    }));
    updateEq();
}
function updateEq() {
    const b = $('eq-box'); if (!b) return;
    const w = x => `<b style="color:#fff">${x}</b>`;
    b.innerHTML = `${t('eq.p1')}: ${w(nf(S.led * 0.25) + ' kg')}<br>${t('eq.p2')}: ${w(nf(S.led * 0.5) + ' kg')}<br>
        ${t('eq.m2')}: ${w(S.wPerM2 + ' W')} · ${w(S.led + ' kg')}<br>
        ${t('eq.hang')}: ${w(nf(100 / S.staffaPasso, 1) + ' ' + t('w.brackets'))} (${nf(100 / S.staffaPasso * S.staffaKg)} kg)<br>
        ${t('eq.pt', S.maxPt)}`;
}
function resetSettings() { S = Object.assign({}, DEFAULTS); store.set('lpt-settings', S); renderSettings(); onSettingsChange(); }
function onSettingsChange() {
    updateEq(); paramStrip(); fillPitch();
    $('kg-show').innerText = S.led;
    recompute('base'); renderMulti(false);
}
function paramStrip() {
    $('param-strip').innerHTML = `<span>${t('ps.w')} <b>${S.led} kg/m²</b></span><span>${t('ps.br')} <b>${S.staffaKg} kg / ${S.staffaPasso} cm</b></span>
        <span>${t('ps.cab', `<b>${S.caviPerPannello} × ${S.cavoKg} kg</b>`)}</span><span>${t('ps.mg')} <b>+${S.margine}%</b></span>
        <span>${t('ps.pt')} <b>${S.maxPt} kg</b></span><span>${t('ps.pw')} <b>${S.wPerM2} W/m²</b></span><span>${t('ps.dp')} <b>${S.minDepth} cm</b></span>`;
}

// ---- Calcoli condivisi ----
function hangCalc(panels, moduleAreaM2, widthCm) {
    const staffe = Math.ceil(widthCm / S.staffaPasso - 1e-6);
    const cavi = Math.round(panels * S.caviPerPannello);
    const kgPan = panels * moduleAreaM2 * S.led, kgSt = staffe * S.staffaKg, kgCa = cavi * S.cavoKg;
    const tot = kgPan + kgSt + kgCa;
    const cap = Math.ceil(tot * (1 + S.margine / 100) - 1e-9);
    // punti minimi per rispettare il carico massimo per punto (sulla portata con margine)
    const minPts = Math.max(2, S.maxPt > 0 ? Math.ceil(cap / S.maxPt - 1e-9) : 2);
    return { panels, staffe, cavi, kgPan, kgSt, kgCa, tot, cap, minPts };
}
function elecCalc(areaM2) {
    const kw = areaM2 * S.wPerM2 / 1000;
    let n16 = Math.max(1, Math.ceil(kw / S.kw16 - 1e-9)), n32 = 0;
    if (n16 > S.max16) { n32 = Math.ceil(kw / S.kw32 - 1e-9); n16 = 0; }
    return { kw, n16, n32 };
}
const portata = areaM2 => Math.ceil(areaM2 * S.led - 1e-9);

// =====================================================================
//  ROUTER
// =====================================================================
// Versione leggera (?lite): solo calcolatore dritto/curvo/cerchio + parametri, per chi non usa schede e multi-faccia
const LITE = new URLSearchParams(location.search).has('lite');
if (LITE) { document.body.classList.add('lite'); document.querySelector('.topbar .brand').textContent = 'Ledwall Curve Calculator'; }
function go(page) {
    if (LITE && !['curvo', 'settings'].includes(page)) page = 'curvo';
    document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === 'page-' + page));
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.go === page));
    if (location.hash !== '#' + page) history.replaceState(null, '', '#' + page);
    if (page === 'scheda') buildSheet();
    window.scrollTo(0, 0);
}
document.querySelectorAll('#nav button').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));
window.addEventListener('hashchange', () => go(location.hash.slice(1) || 'home'));
function openSheet(src) { $('sh-src').value = src; syncSeg('seg-src', src); go('scheda'); }
function syncSeg(segId, val) { $(segId).querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === val)); }

// =====================================================================
//  CALCOLATORE DRITTO / CURVO / CERCHIO
// =====================================================================
const SAFE_AREA = 10.0;
const THETA_MAX = 2 * Math.PI * 0.97;
const PRESETS = {
    classico: [
        { id: 'c50x50', w: 50, h: 50, t: 8.5 },
        { id: 'c50x100', w: 50, h: 100, t: 8.5 },
        { id: 'c100x100', w: 100, h: 100, t: 9 },
        { id: 'custom' }
    ],
    flessibile: [
        { id: 'f32x16', w: 32, h: 16, t: 5 },
        { id: 'f24x24', w: 24, h: 24, t: 5 },
        { id: 'custom' }
    ]
};
const presetLabel = p => p.id === 'custom' ? t('pr.custom') : `${p.w} × ${p.h} cm${t('pr.' + p.id) ? ' ' + t('pr.' + p.id) : ''}`;
const canvas = $('canvas'), ctx = canvas.getContext('2d');
const canvasE = $('canvas-elev'), ctxE = canvasE.getContext('2d');
let last = null;

function params() {
    return {
        type: $('panel-type').value, shape: $('shape').value, concave: $('curve-mode').value === 'concavo',
        w: Math.max(1, num('w-val')), h: Math.max(1, num('h-val')),
        n: Math.max(1, Math.round(num('n-val'))), m: Math.max(1, Math.round(num('m-val'))),
        t: Math.max(0, num('t-val')), maxA: num('maxa-val'), minR: num('minr-val'),
        mount: $('mount').value, baseH: Math.max(0, num('baseh-val')), hangH: Math.max(0, num('hangh-val')),
        barH: Math.max(0, num('barh-val')), pts: Math.max(0, Math.round(num('pts-val'))), wood: $('wood').checked
    };
}
function radiusFromTheta(P, theta) {
    if (theta < 1e-6) return Infinity;
    return P.type === 'classico' ? P.w / (2 * Math.sin(theta / (2 * P.n))) : (P.w * P.n) / theta;
}
function thetaFromRadius(P, R) {
    if (!isFinite(R) || R <= 0) return 0;
    if (P.type === 'classico') { if (R <= P.w / 2) return THETA_MAX; return Math.min(THETA_MAX, 2 * P.n * Math.asin(P.w / (2 * R))); }
    return Math.min(THETA_MAX, (P.w * P.n) / R);
}

function solveGeometry(P, theta) {
    const isCircle = P.shape === 'cerchio';
    const k = P.type === 'flessibile' ? 8 : 1;
    const N = P.n * k, seg = P.w / k, a = theta / N;
    let ang = P.concave ? (N - 1) * a / 2 : -(N - 1) * a / 2;
    const step = P.concave ? -a : a;
    const front = [{ x: 0, y: 0 }], segNorm = [];
    let x = 0, y = 0;
    for (let i = 0; i < N; i++) {
        x += seg * Math.cos(ang); y += seg * Math.sin(ang);
        front.push({ x, y }); segNorm.push(ang + Math.PI / 2); ang += step;
    }
    const modules = [];
    if (k === 1) {
        for (let i = 0; i < N; i++) {
            const c = Math.cos(segNorm[i]), s = Math.sin(segNorm[i]);
            modules.push({ f: [front[i], front[i + 1]], r: [{ x: front[i].x + P.t * c, y: front[i].y + P.t * s }, { x: front[i + 1].x + P.t * c, y: front[i + 1].y + P.t * s }], nAng: segNorm[i] });
        }
    } else {
        const rear = [];
        for (let j = 0; j <= N; j++) {
            let n1, n2;
            if (j === 0) { n1 = isCircle ? segNorm[N - 1] : segNorm[0]; n2 = segNorm[0]; }
            else if (j === N) { n1 = segNorm[N - 1]; n2 = isCircle ? segNorm[0] : segNorm[N - 1]; }
            else { n1 = segNorm[j - 1]; n2 = segNorm[j]; }
            const vx = Math.cos(n1) + Math.cos(n2), vy = Math.sin(n1) + Math.sin(n2);
            const len = Math.hypot(vx, vy) || 1, dd = P.t / Math.max(len / 2, 0.2);
            rear.push({ x: front[j].x + dd * vx / len, y: front[j].y + dd * vy / len });
        }
        for (let mI = 0; mI < P.n; mI++) modules.push({ f: front.slice(mI * k, mI * k + k + 1), r: rear.slice(mI * k, mI * k + k + 1), nAng: segNorm[mI * k + Math.floor(k / 2)] });
    }
    const rearAll = modules.flatMap(m => m.r);
    const xs = arr => arr.map(p => p.x), ys = arr => arr.map(p => p.y);
    const fMinX = Math.min(...xs(front)), fMaxX = Math.max(...xs(front)), fMinY = Math.min(...ys(front)), fMaxY = Math.max(...ys(front));
    const rMinX = Math.min(...xs(rearAll)), rMaxX = Math.max(...xs(rearAll)), rMinY = Math.min(...ys(rearAll)), rMaxY = Math.max(...ys(rearAll));
    const G = { front, modules, rearAll, k, isCircle, concave: P.concave };
    G.c1 = fMaxX - fMinX; G.c2 = rMaxX - rMinX; G.h_arc = fMaxY - fMinY;
    G.h_metal_only = Math.max(rMaxY, fMaxY) - Math.min(rMinY, fMinY);
    G.h_tot = G.h_metal_only + SAFE_AREA;
    G.minX = Math.min(fMinX, rMinX); G.maxX = Math.max(fMaxX, rMaxX); G.minY = Math.min(fMinY, rMinY);
    if (isCircle) {
        const verts = front.slice(0, N);
        const cx = verts.reduce((s, p) => s + p.x, 0) / N, cy = verts.reduce((s, p) => s + p.y, 0) / N;
        const dist = p => Math.hypot(p.x - cx, p.y - cy);
        const mids = []; for (let i = 0; i < N; i++) mids.push({ x: (front[i].x + front[i + 1].x) / 2, y: (front[i].y + front[i + 1].y) / 2 });
        G.center = { x: cx, y: cy }; G.rVert = Math.max(...verts.map(dist)); G.rApo = Math.min(...mids.map(dist));
        G.rRearMin = Math.min(...rearAll.map(dist)); G.rRearMax = Math.max(...rearAll.map(dist));
        if (!P.concave) { G.dLed = 2 * G.rVert; G.dBack = 2 * G.rRearMin; G.dFree = 2 * (G.rRearMin - SAFE_AREA); G.footprint = G.dLed; }
        else { G.dLed = 2 * G.rApo; G.dBack = 2 * G.rRearMax; G.dFree = 2 * G.rApo; G.footprint = 2 * (G.rRearMax + SAFE_AREA); }
    }
    return G;
}

function solveMount(P, G) {
    const L = P.w * P.n, H = P.m * P.h, area = (L * H) / 10000;
    const hanging = P.mount === 'appeso';
    const bottom = hanging ? P.hangH : P.baseH, top = bottom + H;
    const rig = hanging ? top + P.barH : null;
    const hc = hangCalc(P.n * P.m, (P.w * P.h) / 10000, L);
    // punti automatici: almeno 1 ogni metro (+1 sul dritto) e mai oltre il carico massimo per punto
    const geoPts = G.isCircle ? Math.max(3, Math.ceil(L / 100)) : Math.max(2, Math.ceil(L / 100) + 1);
    const autoPts = Math.max(geoPts, hc.minPts);
    const pts = P.pts > 0 ? P.pts : autoPts;
    const projW = G.isCircle ? G.footprint : G.c1;
    const ledKg = area * S.led;
    return { L, H, area, bottom, top, rig, maxH: rig !== null ? rig : top, pts, autoPts: P.pts === 0, projW,
        ledKg, portata: portata(area), hc, loadPt: hc.cap / pts, linear: ledKg / Math.max(projW / 100, 0.01), modules: P.n * P.m,
        elec: elecCalc(area) };
}

function recompute(src) {
    const P = params();
    let theta;
    if (P.shape === 'cerchio') {
        if (src === 'radius') {
            const R = num('r-val') * 100;
            let nn = P.type === 'classico' ? (R > P.w / 2 ? Math.round(Math.PI / Math.asin(P.w / (2 * R))) : 3) : Math.round((2 * Math.PI * R) / P.w);
            nn = Math.max(3, Math.min(400, nn)); P.n = nn; $('n-val').value = nn; $('n-slider').value = nn;
        }
        if (P.n < 3) { P.n = 3; $('n-val').value = 3; $('n-slider').value = 3; }
        theta = 2 * Math.PI;
    } else if (src === 'chord') {
        const L = P.w * P.n, target = Math.min(Math.max(num('c-val'), 1), L);
        if (target >= L - 0.01) theta = 0;
        else { let lo = 0, hi = THETA_MAX; for (let i = 0; i < 45; i++) { const mid = (lo + hi) / 2; if (solveGeometry(P, mid).c1 > target) lo = mid; else hi = mid; } theta = (lo + hi) / 2; }
    } else if (src === 'radius') {
        theta = $('r-val').value === '' ? 0 : thetaFromRadius(P, num('r-val') * 100);
    } else {
        const a = num('a-val') * Math.PI / 180;
        theta = Math.min(THETA_MAX, Math.max(0, P.type === 'classico' ? P.n * a : a));
    }
    const G = solveGeometry(P, theta), M = solveMount(P, G), R = radiusFromTheta(P, theta);
    const jointDeg = (theta / P.n) * 180 / Math.PI, totalDeg = theta * 180 / Math.PI;
    const L = P.w * P.n;
    $('l-text').innerText = `${fx(L, 1)} cm  (${fx(L / 100, 2)} m)`;
    $('c-slider').max = L;
    if (src !== 'angle') { const av = P.type === 'classico' ? jointDeg : totalDeg; $('a-val').value = +av.toFixed(2); $('a-slider').value = av; }
    if (src !== 'chord' && P.shape === 'arco') { $('c-val').value = G.c1.toFixed(1); $('c-slider').value = G.c1; }
    if (src !== 'radius') {
        if (isFinite(R)) { $('r-val').value = (R / 100).toFixed(2); $('r-slider').value = Math.min(50, R / 100); }
        else { $('r-val').value = ''; $('r-slider').value = 50; }
    }
    $('leg-t').innerText = P.t; $('kg-show').innerText = S.led;
    const badge = $('mode-badge');
    const modes = { angle: ['mode.angle', 'var(--accent)'], chord: ['mode.chord', 'var(--accent-warn)'], radius: ['mode.radius', 'var(--accent-blue)'] };
    if (P.shape === 'cerchio') { badge.innerHTML = t('mode.circle'); badge.style.color = badge.style.borderColor = 'var(--accent-purple)'; }
    else if (theta < 1e-6) { badge.innerHTML = t('mode.flat'); badge.style.color = badge.style.borderColor = '#fff'; }
    else { const md = modes[src] || modes[badge.dataset.mode] || modes.angle; badge.innerHTML = t(md[0]); badge.style.color = badge.style.borderColor = md[1]; if (modes[src]) badge.dataset.mode = src; }
    last = { P, G, M, R, theta, jointDeg, totalDeg };
    renderResults(last); drawTop(last); drawElevation(last); saveCurvo();
    if ($('page-scheda').classList.contains('active')) buildSheet();
}

// snodo commerciale: i cabinet regolano a scatti di 1°, fino al massimo impostato
function closestStep(a) { const mx = num('maxa-val'); const s = Math.round(a); return mx > 0 ? Math.min(s, Math.floor(mx)) : s; }

function getWarnings(D) {
    const { P, G, M, R, jointDeg } = D, w = [];
    if (P.type === 'classico') {
        if (P.maxA > 0 && jointDeg > P.maxA + 1e-6) {
            if (P.shape === 'cerchio') { const nm = Math.ceil(360 / P.maxA); w.push(t('w.circleMax', P.n, fx(jointDeg, 2), P.maxA, nm, fx(P.w / Math.sin(Math.PI / nm) / 100, 2))); }
            else w.push(t('w.jointMax', fx(jointDeg, 2), P.maxA));
        }
    } else {
        if (P.minR > 0 && isFinite(R) && R < P.minR * 100) w.push(t('w.minR', fx(R / 100, 2), P.minR));
        if (P.mount === 'appeso') w.push(t('w.flexHang'));
    }
    if (G.isCircle && !P.concave && G.dFree < 0) w.push(t('w.circleFree'));
    if (P.mount === 'appeso') {
        if (M.loadPt > S.maxPt + 1e-6) w.push(t('w.ptOver', M.pts, fx(M.loadPt, 0), S.maxPt, M.hc.minPts));
        w.push(t('w.hangInfo', M.hc.cap, S.margine, M.pts, fx(M.loadPt, 0), S.maxPt));
    } else w.push(t('w.baseInfo', M.portata, S.led, fx(M.linear, 0)));
    return w;
}

function renderResults(D) {
    const { P, G, M, R, jointDeg, totalDeg } = D, rows = [];
    const sec = s => rows.push(`<tr class="sec"><td colspan="2">${s}</td></tr>`);
    const row = (ti, sub, v, color, vsub) => rows.push(`<tr><th><strong>${ti}</strong>${sub}</th><td class="val" style="color:${color || 'var(--accent)'}">${v}${vsub ? `<span class="val-sub">${vsub}</span>` : ''}</td></tr>`);
    sec(t('r.top'));
    row(t('r.R'), t('r.R.s'), isFinite(R) ? `${fx(R / 100, 2)} m` : t('r.flat'), 'var(--accent-blue)', isFinite(R) ? `Ø ${fx(R / 50, 2)} m` : '');
    if (!G.isCircle) {
        row(t('r.c1'), t('r.c1.s'), `${fx(G.c1)} cm`);
        row(t('r.c2'), t('r.c2.s'), `${fx(G.c2)} cm`, 'var(--accent-purple)');
        row(t('r.H'), t('r.H.s'), `${fx(G.h_tot)} cm`, 'var(--accent-warn)', t('r.H.v', fx(G.h_metal_only)));
        row(t('r.sag'), t('r.sag.s'), `${fx(G.h_arc)} cm`, '#fff');
    } else if (!P.concave) {
        row(t('r.dLedOut'), t('r.dLedOut.s'), `${fx(G.dLed)} cm`);
        row(t('r.dBack'), t('r.dBackIn.s'), `${fx(G.dBack)} cm`, 'var(--accent-purple)');
        row(t('r.dFree'), t('r.dFree.s'), `${fx(G.dFree)} cm`, G.dFree < 0 ? 'var(--accent-safe)' : 'var(--accent-warn)');
    } else {
        row(t('r.dLedIn'), t('r.dLedIn.s'), `${fx(G.dLed)} cm`);
        row(t('r.dBack'), t('r.dBackOut.s'), `${fx(G.dBack)} cm`, 'var(--accent-purple)');
        row(t('r.foot'), t('r.foot.s'), `${fx(G.footprint)} cm`, 'var(--accent-warn)');
    }
    if (P.type === 'classico') {
        const cs = closestStep(jointDeg);
        row(t('r.joint'), t('r.joint.s'), `${fx(jointDeg, 2)}°`, 'var(--accent-blue)', t('r.totArc', fx(totalDeg, 1)));
        if (!G.isCircle && jointDeg > 0.01 && Math.abs(cs - jointDeg) > 0.01) row(t('r.step'), t('r.step.s'), `${cs}° <button class="mini-btn" onclick="applyStep(${cs})">${t('apply')}</button>`, 'var(--accent-blue)');
    } else row(t('r.arcTot'), t('r.arcTot.s'), `${fx(totalDeg, 1)}°`, 'var(--accent-blue)', isFinite(R) && P.minR > 0 ? (R >= P.minR * 100 ? t('r.minrOk') : t('r.minrKo')) : '');

    sec(t('r.elev'));
    row(t('r.surf'), t('r.surf.s', P.n, P.m, M.modules, P.w, P.h), `${fx(M.L)} × ${fx(M.H)} cm`, '#fff', `${nf(M.area)} m²`);
    row(t('r.projW'), '', `${fx(M.projW)} cm`, 'var(--accent-warn)');
    row(t('r.edges'), t('mount.' + P.mount), `${fx(M.bottom, 0)} / ${fx(M.top, 0)} cm`, '#fff');
    if (P.mount === 'appeso') {
        row(t('r.rig'), t('r.rig.s'), `${fx(M.rig, 0)} cm`, 'var(--accent-warn)');
        row(t('r.hw'), t('r.hw.s', S.staffaPasso, S.caviPerPannello), `${M.hc.staffe} · ${M.hc.cavi}`, '#fff');
        row(t('r.tot'), t('r.tot.s', nf(M.hc.kgPan, 1), nf(M.hc.kgSt, 1), nf(M.hc.kgCa, 1)), `${nf(M.hc.tot, 1)} kg`, 'var(--accent-safe)');
        const over = M.loadPt > S.maxPt + 1e-6;
        row(t('r.cap'), t('r.cap.s', S.margine, M.pts, M.autoPts ? t('auto') : ''), `${M.hc.cap} kg`, 'var(--accent-safe)',
            `<span style="color:${over ? 'var(--accent-safe)' : 'inherit'}">${t('r.perPt', fx(M.loadPt, 0), S.maxPt)}</span>`);
    } else {
        row(t('r.baseLoad'), `${S.led} kg/m²`, `${M.portata} kg`, 'var(--accent-safe)', t('r.linear', fx(M.linear, 0)));
    }
    row(t('r.power'), t('r.power.s', S.wPerM2), `${nf(M.elec.kw)} kW`, 'var(--accent-blue)', M.elec.n32 ? t('s32', M.elec.n32) : t('s16', M.elec.n16));
    $('res-table').innerHTML = rows.join('');
    const w = getWarnings(D), wb = $('warnings');
    wb.innerHTML = w.map(x => `<div>${x}</div>`).join(''); wb.classList.toggle('hidden', w.length === 0);
}
function applyStep(a) { $('a-val').value = a; $('a-slider').value = a; recompute('angle'); }

// ---------- Disegno pianta (canvas) ----------
function drawTop(D) {
    const { P, G } = D, W = canvas.width;
    const boxW = G.maxX - G.minX, boxH = G.h_tot;
    const scale = Math.min((W - 170) / Math.max(boxW, 1), 300 / Math.max(boxH, 1), 4);
    canvas.height = G.isCircle ? 500 : Math.round(Math.max(300, 130 + boxH * scale + 70));
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#08090c'; ctx.fillRect(0, 0, W, H);
    if (G.isCircle) return drawTopCircle(D);
    const ox = W / 2 - ((G.minX + G.maxX) / 2) * scale, oy = 130 - G.minY * scale;
    const X = p => p.x * scale + ox, Y = p => p.y * scale + oy;
    const boxX = G.minX * scale + ox, boxY = 130, bw = boxW * scale, bh = boxH * scale;
    ctx.strokeStyle = '#ffaa00'; ctx.setLineDash([6, 6]); ctx.lineWidth = 1.5; ctx.strokeRect(boxX, boxY, bw, bh); ctx.setLineDash([]);
    drawModules(G, X, Y);
    ctx.strokeStyle = '#c56cf0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(boxX, boxY + bh); ctx.lineTo(boxX + bw, boxY + bh); ctx.stroke();
    const fS = G.front[0], fE = G.front[G.front.length - 1];
    const topEdgeY = Math.min(...G.front.map(Y)), chordY = topEdgeY - 25;
    ctx.strokeStyle = '#ff4444'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(X(fS), chordY); ctx.lineTo(X(fS), Y(fS)); ctx.moveTo(X(fE), chordY); ctx.lineTo(X(fE), Y(fE)); ctx.stroke(); ctx.setLineDash([]);
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(fS), chordY); ctx.lineTo(X(fE), chordY); ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = '#00ff88'; ctx.font = 'bold 13px Segoe UI';
    ctx.fillText(t('cv.public'), W / 2, Math.max(18, topEdgeY - 65));
    ctx.fillStyle = '#ff4444'; ctx.font = 'bold 12px Segoe UI'; ctx.fillText(`${t('r.c1')}: ${fx(G.c1)} cm`, W / 2, chordY - 8);
    ctx.fillStyle = '#c56cf0'; ctx.fillText(t('cv.wall', fx(G.c2)), W / 2, boxY + bh + 22);
    const deepest = Math.max(...G.rearAll.map(Y), ...G.front.map(Y));
    ctx.fillStyle = '#ff4757'; ctx.font = '11px Segoe UI'; ctx.fillText('+10 cm SAFE AREA', W / 2, (deepest + boxY + bh) / 2 + 4);
    ctx.fillStyle = '#ffaa00'; ctx.font = 'bold 12px Segoe UI'; ctx.textAlign = 'left';
    ctx.fillText('H', boxX + bw + 8, boxY + bh / 2 - 4); ctx.fillText(`${fx(G.h_tot)} cm`, boxX + bw + 8, boxY + bh / 2 + 12);
    drawTag(P);
}
function drawModules(G, X, Y) {
    G.modules.forEach(mod => {
        ctx.beginPath(); mod.f.forEach((p, i) => i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p)));
        [...mod.r].reverse().forEach(p => ctx.lineTo(X(p), Y(p))); ctx.closePath();
        ctx.fillStyle = '#232733'; ctx.fill(); ctx.strokeStyle = '#383e52'; ctx.lineWidth = 1.2; ctx.stroke();
    });
    ctx.strokeStyle = '#ff4757'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.2;
    ctx.beginPath(); G.rearAll.forEach((p, i) => i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p))); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#00ff88'; ctx.lineWidth = 4; ctx.lineJoin = 'round';
    ctx.beginPath(); G.front.forEach((p, i) => i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p))); ctx.stroke();
}
function drawTopCircle(D) {
    const { P, G } = D, W = canvas.width, H = canvas.height;
    const rFit = P.concave ? G.rRearMax + SAFE_AREA : Math.max(G.rVert, G.rRearMax);
    const scale = Math.min((W - 160) / (2 * rFit), (H - 130) / (2 * rFit));
    const cx = W / 2, cy = H / 2 + 15;
    const X = p => (p.x - G.center.x) * scale + cx, Y = p => (p.y - G.center.y) * scale + cy;
    const half = (G.footprint / 2) * scale;
    ctx.strokeStyle = '#ffaa00'; ctx.setLineDash([6, 6]); ctx.lineWidth = 1.5; ctx.strokeRect(cx - half, cy - half, half * 2, half * 2);
    ctx.strokeStyle = '#ff4757'; ctx.setLineDash([3, 5]);
    const rs = P.concave ? G.rRearMax + SAFE_AREA : G.rRearMin - SAFE_AREA;
    if (rs > 0) { ctx.beginPath(); ctx.arc(cx, cy, rs * scale, 0, Math.PI * 2); ctx.stroke(); }
    ctx.setLineDash([]);
    drawModules(G, X, Y);
    const rD = (G.dLed / 2) * scale;
    ctx.strokeStyle = '#ff4444'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx - rD, cy); ctx.lineTo(cx + rD, cy); ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = '#ff4444'; ctx.font = 'bold 12px Segoe UI';
    ctx.fillText(`${P.concave ? t('r.dLedIn') : t('r.dLedOut')}: ${fx(G.dLed)} cm`, cx, cy - 8);
    ctx.fillStyle = '#00ff88'; ctx.font = 'bold 13px Segoe UI';
    ctx.fillText(P.concave ? t('cv.pubIn') : t('cv.pubOut'), W / 2, 24);
    ctx.fillStyle = '#ffaa00'; ctx.font = 'bold 12px Segoe UI'; ctx.fillText(`${t('r.foot')}: ${fx(G.footprint)} × ${fx(G.footprint)} cm`, cx, cy + half + 18);
    if (rs > 0) { ctx.fillStyle = '#ff4757'; ctx.font = '11px Segoe UI'; ctx.fillText(P.concave ? t('cv.safeOut') : `${t('r.dFree')} ${fx(G.dFree)} cm`, cx, cy + 22); }
    drawTag(P);
}
function drawTag(P) {
    ctx.textAlign = 'left'; ctx.font = '11px Segoe UI'; ctx.fillStyle = '#8e92a4';
    const dir = P.shape === 'cerchio' ? (P.concave ? t('tag.ledIn') : t('tag.ledOut')) : (P.concave ? t('tag.concave') : t('tag.convex'));
    ctx.fillText(`${t('tag.' + P.type)} · ${t('tag.' + P.shape)} · ${dir} · ${t('tag.mods', P.n, P.m, P.w, P.h)}`, 10, canvas.height - 10);
}

// ---------- Disegno prospetto (canvas) ----------
function projCols(G, P) {
    if (!G.isCircle) return G.modules.map(m => ({ x0: Math.min(...m.f.map(p => p.x)), x1: Math.max(...m.f.map(p => p.x)) }));
    if (!P.concave) return G.modules.filter(m => Math.sin(m.nAng) > 0.02).map(m => ({ x0: Math.min(...m.f.map(p => p.x)), x1: Math.max(...m.f.map(p => p.x)) }));
    return [];
}
function projRange(G, P) {
    if (G.isCircle) { const dd = P.concave ? G.footprint : G.dLed; return [G.center.x - dd / 2, G.center.x + dd / 2]; }
    return [Math.min(...G.front.map(p => p.x)), Math.max(...G.front.map(p => p.x))];
}
function drawElevation(D) {
    const { P, G, M } = D, c = ctxE, W = canvasE.width, H = canvasE.height;
    c.clearRect(0, 0, W, H); c.fillStyle = '#08090c'; c.fillRect(0, 0, W, H);
    const cols = projCols(G, P);
    const [xMin, xMax] = projRange(G, P), projW = xMax - xMin;
    const hanging = P.mount === 'appeso';
    const ground = H - 40, totalH = M.maxH + (hanging ? 90 : 20);
    const s = Math.min((W - 260) / Math.max(projW, 1), (ground - 30) / Math.max(totalH, 1));
    const left = 50 + ((W - 260) - projW * s) / 2;
    const X = x => left + (x - xMin) * s, Yh = h => ground - h * s, xL = X(xMin), xR = X(xMax);
    c.strokeStyle = '#555b70'; c.lineWidth = 2; c.beginPath(); c.moveTo(10, ground); c.lineTo(W - 10, ground); c.stroke();
    c.strokeStyle = '#2d3142'; c.lineWidth = 1;
    for (let x = 10; x < W - 10; x += 12) { c.beginPath(); c.moveTo(x, ground); c.lineTo(x - 8, ground + 8); c.stroke(); }
    if (P.mount === 'terra' && P.baseH > 0) {
        c.fillStyle = '#3a3f52'; const fw = Math.max(6, 20 * s), nF = Math.max(2, Math.ceil(projW / 100) + 1);
        for (let i = 0; i < nF; i++) c.fillRect(xL + (xR - xL) * (i / (nF - 1)) - fw / 2, Yh(P.baseH), fw, P.baseH * s);
    } else if (P.mount === 'rialzata' && P.baseH > 0) {
        const ext = 20 * s;
        c.fillStyle = '#2a2418'; c.fillRect(xL - ext, Yh(P.baseH), xR - xL + 2 * ext, P.baseH * s);
        c.strokeStyle = '#8a6d3b'; c.lineWidth = 1.5; c.strokeRect(xL - ext, Yh(P.baseH), xR - xL + 2 * ext, P.baseH * s);
        c.fillStyle = '#c9a46a'; c.font = '11px Segoe UI'; c.textAlign = 'center';
        if (P.baseH * s > 14) c.fillText(t('el.base', fx(P.baseH, 0)), (xL + xR) / 2, Yh(P.baseH / 2) + 4);
    } else if (hanging) {
        // flybar/staffe sopra il ledwall, tiranti fino all'americana, americana sopra
        const bh = Math.max(3, P.barH * s), barTop = Yh(M.top) - bh;
        const trussH = Math.max(10, 30 * s), trussY = Math.max(8, barTop - Math.max(30, 60 * s) - trussH);
        c.strokeStyle = '#555b70'; c.setLineDash([3, 4]); c.lineWidth = 1;
        c.beginPath(); c.moveTo((xL + xR) / 2, ground); c.lineTo((xL + xR) / 2, Yh(M.bottom)); c.stroke(); c.setLineDash([]);
        c.fillStyle = '#6b7186'; c.fillRect(xL, barTop, xR - xL, bh);
        const tx0 = xL - 20, tx1 = xR + 20;
        c.strokeStyle = '#9aa0ab'; c.lineWidth = 1.5; c.strokeRect(tx0, trussY, tx1 - tx0, trussH);
        c.lineWidth = 0.8; for (let x = tx0; x < tx1; x += trussH) { c.beginPath(); c.moveTo(x, trussY + trussH); c.lineTo(Math.min(x + trussH, tx1), trussY); c.stroke(); }
        c.fillStyle = '#9aa0ab'; c.font = '11px Segoe UI'; c.textAlign = 'center'; c.fillText(t('el.truss'), (tx0 + tx1) / 2, trussY - 5);
        for (let i = 0; i < M.pts; i++) {
            const px = M.pts === 1 ? (xL + xR) / 2 : xL + (xR - xL) * (i / (M.pts - 1));
            c.strokeStyle = '#ff4757'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(px, barTop); c.lineTo(px, trussY + trussH); c.stroke();
            c.fillStyle = '#ff4757'; c.beginPath(); c.arc(px, trussY + trussH, 3, 0, Math.PI * 2); c.fill();
        }
    }
    const yB = Yh(M.bottom), yT = Yh(M.top);
    if (G.isCircle && P.concave) {
        c.fillStyle = '#232733'; c.fillRect(xL, yT, xR - xL, yB - yT); c.strokeStyle = '#383e52'; c.strokeRect(xL, yT, xR - xL, yB - yT);
        c.fillStyle = '#8e92a4'; c.font = '11px Segoe UI'; c.textAlign = 'center'; c.fillText(t('el.outside'), (xL + xR) / 2, (yT + yB) / 2 + 4);
    } else {
        const rowH = P.h * s;
        cols.forEach(col => {
            const x0 = X(col.x0), x1 = X(col.x1);
            c.fillStyle = '#0c2a20'; c.fillRect(x0, yT, x1 - x0, yB - yT);
            c.strokeStyle = 'rgba(0,255,136,0.35)'; c.lineWidth = 1;
            if (rowH >= 3) for (let r = 1; r < P.m; r++) { c.beginPath(); c.moveTo(x0, yB - r * rowH); c.lineTo(x1, yB - r * rowH); c.stroke(); }
            if (x1 - x0 >= 2) { c.beginPath(); c.moveTo(x0, yT); c.lineTo(x0, yB); c.stroke(); }
        });
        c.strokeStyle = '#00ff88'; c.lineWidth = 2; c.strokeRect(xL, yT, xR - xL, yB - yT);
    }
    c.fillStyle = '#ffaa00'; c.font = 'bold 12px Segoe UI'; c.textAlign = 'center';
    const wLabel = `${t('r.projW')}: ${fx(projW)} cm`;
    c.fillText(wLabel, (xL + xR) / 2, hanging ? yB + 16 : yT - 8);
    const dx = Math.max(xR, (xL + xR) / 2 + c.measureText(wLabel).width / 2) + 20;
    const dim = (h0, h1, label, color, off) => {
        const y0 = Yh(h0), y1 = Yh(h1), x = dx + off;
        c.strokeStyle = color; c.fillStyle = color; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.moveTo(x - 4, y0); c.lineTo(x + 4, y0); c.moveTo(x - 4, y1); c.lineTo(x + 4, y1); c.stroke();
        c.font = 'bold 11px Segoe UI'; c.textAlign = 'left'; c.fillText(label, x + 7, (y0 + y1) / 2 + 4);
    };
    if (M.bottom > 0) dim(0, M.bottom, `${fx(M.bottom, 0)} cm`, '#8e92a4', 0);
    dim(M.bottom, M.top, `LED ${fx(M.H, 0)} cm`, '#00ff88', 0);
    dim(0, M.maxH, `${hanging ? t('el.hook') : 'Top'} ${fx(M.maxH, 0)} cm`, '#ffaa00', 95);
    c.fillStyle = '#8e92a4'; c.font = '11px Segoe UI'; c.textAlign = 'left';
    c.fillText(hanging ? t('el.tagHang', M.hc.staffe, M.pts, M.hc.cap) : t('el.tagBase', t('mount.' + P.mount).toUpperCase(), M.portata), 10, H - 10);
}

// ---------- Email curvo (lingua documento) ----------
function generateEmailText() {
    if (!last) return;
    const { P, G, M, R, jointDeg, totalDeg } = last;
    const tipo = d('type.' + P.type);
    const forma = d('shape.' + shapeKey(P, G, last.theta));
    const raggio = isFinite(R) ? `${fx(R / 100, 2)} m` : d('flat');
    const curva = P.type === 'classico'
        ? `- ${d('em.joint')}: ${fx(jointDeg, 2)}°${P.shape === 'arco' && jointDeg > 0.01 ? ` (${d('em.suggested')}: ${closestStep(jointDeg)}°)` : ''}`
        : `- ${d('em.totArc')}: ${fx(totalDeg, 1)}°`;
    let pianta;
    if (P.shape === 'arco') pianta = `🏛️ ${d('em.nicheH')}:
- ${d('em.c1')}: ${fx(G.c1)} cm
- ${d('em.c2')}: ${fx(G.c2)} cm
- ${d('em.depth')}: ${fx(G.h_tot)} cm
- ${d('em.sag')}: ${fx(G.h_arc)} cm`;
    else if (!P.concave) pianta = `🏛️ ${d('em.footH')}:
- ${d('em.dOutLed')}: ${fx(G.dLed)} cm
- ${d('em.dInChassis')}: ${fx(G.dBack)} cm
- ${d('em.dFree')}: ${fx(G.dFree)} cm`;
    else pianta = `🏛️ ${d('em.footH')}:
- ${d('em.dInLed')}: ${fx(G.dLed)} cm
- ${d('em.dOutChassis')}: ${fx(G.dBack)} cm
- ${d('em.dTot')}: ${fx(G.footprint)} cm`;
    let alzato = `📏 ${d('em.heightsH')}:
- ${d('em.mount')}: ${d('mount.' + P.mount, fx(P.mount === 'appeso' ? P.hangH : P.baseH, 0))}
- ${d('em.bottom')}: ${fx(M.bottom, 0)} cm
- ${d('em.top')}: ${fx(M.top, 0)} cm`;
    if (P.mount === 'appeso') alzato += `
- ${d('em.rig')}: ${fx(M.rig, 0)} cm
- ${d('panels')}: ${M.hc.panels} · ${d('bars')}: ${M.hc.staffe} · ${d('cables')}: ${M.hc.cavi}
- ${d('totalWeight')}: ${dn(M.hc.tot, 1)} kg
- ${d('capReq', S.margine)} ${M.hc.cap} kg
- ${d('em.pts', M.pts, fx(M.loadPt, 0), S.maxPt)}`;
    else alzato += `\n- ${d('em.baseLoad', S.led)}: ${M.portata} kg`;
    alzato += `\n- ${d('em.power')}: ${dn(M.elec.kw)} kW (${M.elec.n32 ? d('em.s32', M.elec.n32) : d('em.s16', M.elec.n16)})`;
    let note = d('em.safe', P.t);
    if (P.wood && P.mount !== 'appeso') note += `\n\n${d('em.wood')}`;
    if (P.mount === 'appeso') note += `\n\n${d('impTruss1')} ${d('impTruss2')}`;
    copyText(`${d('em.greet')}

${d('em.intro', tipo, forma)}

📐 ${d('em.specsH')}:
- ${d('em.layout')}: ${P.n} × ${P.m} ${d('em.modules')} ${P.w}×${P.h} cm (${M.modules})
- ${d('em.surface')}: ${fx(M.L)} × ${fx(M.H)} cm (${dn(M.area)} m²)
- ${d('em.thick')}: ${P.t} cm
- ${d('em.radius')}: ${raggio}
${curva}

${pianta}

${alzato}

⚠️ ${d('em.noteH')}:
${note}

${d('em.attach')}

${d('em.bye')}`);
}
function shapeKey(P, G, theta) {
    if (G.isCircle) return P.concave ? 'circIn' : 'circOut';
    if (theta < 1e-6) return 'flat';
    return P.concave ? 'concave' : 'convex';
}
function exportCanvasPNG() {
    if (!last) return;
    const head = 50, out = document.createElement('canvas');
    out.width = canvas.width; out.height = head + canvas.height + canvasE.height + 10;
    const o = out.getContext('2d');
    o.fillStyle = '#08090c'; o.fillRect(0, 0, out.width, out.height);
    o.fillStyle = '#00ff88'; o.font = 'bold 16px Segoe UI'; o.fillText(t('png.title'), 12, 24);
    o.fillStyle = '#8e92a4'; o.font = '12px Segoe UI'; o.fillText(new Date().toLocaleDateString(LOCALES[LANG]), 12, 42);
    o.drawImage(canvas, 0, head); o.drawImage(canvasE, 0, head + canvas.height + 10);
    const { P } = last, a = document.createElement('a');
    a.download = `Ledwall_${P.type}_${P.shape}_${P.mount}.png`; a.href = out.toDataURL('image/png'); a.click();
}

// ---------- UI curvo ----------
function fillPresets(type, sel) { $('preset').innerHTML = PRESETS[type].map(p => `<option value="${p.id}">${presetLabel(p)}</option>`).join(''); if (sel) $('preset').value = sel; }
function applyPreset(id) {
    const p = PRESETS[$('panel-type').value].find(x => x.id === id);
    if (!p || p.id === 'custom') return;
    $('w-val').value = p.w; $('h-val').value = p.h; $('t-val').value = p.t; $('t-slider').value = p.t;
}
function matchPreset() { const w = num('w-val'), h = num('h-val'); const p = PRESETS[$('panel-type').value].find(x => x.w === w && x.h === h); $('preset').value = p ? p.id : 'custom'; }
function updateVisibility() {
    const type = $('panel-type').value, shape = $('shape').value, mount = $('mount').value;
    const isFlex = type === 'flessibile', isCircle = shape === 'cerchio';
    $('grp-maxa').classList.toggle('hidden', isFlex); $('grp-minr').classList.toggle('hidden', !isFlex);
    $('grp-chord').classList.toggle('hidden', isCircle); $('grp-angle').classList.toggle('hidden', isCircle);
    $('a-label').innerHTML = isFlex ? t('cv.aFlex') : t('cv.aJoint');
    $('a-slider').max = isFlex ? 340 : 25; $('a-slider').step = isFlex ? 1 : 0.5;
    $('r-label').innerHTML = isCircle ? t('cv.rCircle') : t('cv.rArc');
    const cm = $('curve-mode');
    cm.options[0].text = isCircle ? t('cv.ledIn') : t('cv.concave');
    cm.options[1].text = isCircle ? t('cv.ledOut') : t('cv.convex');
    $('grp-baseh').classList.toggle('hidden', mount === 'appeso'); $('grp-hang').classList.toggle('hidden', mount !== 'appeso');
    $('grp-wood').classList.toggle('hidden', mount === 'appeso');
    $('baseh-label').innerHTML = mount === 'rialzata' ? t('cv.baseh') : t('cv.feet');
    syncSeg('seg-type', type); syncSeg('seg-shape', shape); syncSeg('seg-mount', mount);
}
function setupSeg(segId, hiddenId, onChange) {
    $(segId).querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
        if ($(hiddenId).value === b.dataset.v) return;
        const prev = $(hiddenId).value; $(hiddenId).value = b.dataset.v; syncSeg(segId, b.dataset.v); onChange(prev, b.dataset.v);
    }));
}
setupSeg('seg-type', 'panel-type', (prev, next) => {
    const oldL = num('w-val') * num('n-val'), oldH = num('h-val') * num('m-val'), oldTheta = last ? last.theta : 0;
    fillPresets(next); applyPreset(PRESETS[next][0].id);
    const nn = Math.max($('shape').value === 'cerchio' ? 3 : 1, Math.round(oldL / num('w-val'))), mm = Math.max(1, Math.round(oldH / num('h-val')));
    $('n-val').value = nn; $('n-slider').value = nn; $('m-val').value = mm; $('m-slider').value = mm;
    const a = next === 'classico' ? (oldTheta / nn) * 180 / Math.PI : oldTheta * 180 / Math.PI;
    $('a-val').value = +a.toFixed(2); $('a-slider').value = a;
    updateVisibility(); recompute('angle');
});
setupSeg('seg-shape', 'shape', (prev, next) => {
    if (next === 'cerchio' && num('n-val') < 12) { const nn = $('panel-type').value === 'classico' ? Math.max(12, Math.ceil(360 / Math.max(num('maxa-val'), 1))) : 30; $('n-val').value = nn; $('n-slider').value = nn; }
    updateVisibility(); recompute(next === 'cerchio' ? 'base' : 'angle');
});
setupSeg('seg-mount', 'mount', (prev, next) => {
    if (next === 'rialzata' && num('baseh-val') < 20) { $('baseh-val').value = 50; $('baseh-slider').value = 50; }
    if (next === 'terra' && num('baseh-val') > 30) { $('baseh-val').value = 10; $('baseh-slider').value = 10; }
    updateVisibility(); recompute('base');
});
$('curve-mode').addEventListener('change', () => recompute('base'));
$('preset').addEventListener('change', () => { applyPreset($('preset').value); recompute('base'); });
$('wood').addEventListener('change', () => recompute('base'));
function bindPair(sl, val, src) {
    if (sl) $(sl).addEventListener('input', () => { $(val).value = $(sl).value; recompute(src); });
    $(val).addEventListener('input', () => { if (sl) $(sl).value = $(val).value; recompute(src); });
}
bindPair('n-slider', 'n-val', 'base'); bindPair('m-slider', 'm-val', 'base'); bindPair('t-slider', 't-val', 'base');
bindPair('a-slider', 'a-val', 'angle'); bindPair('c-slider', 'c-val', 'chord'); bindPair('r-slider', 'r-val', 'radius');
bindPair('baseh-slider', 'baseh-val', 'base'); bindPair('hangh-slider', 'hangh-val', 'base');
['maxa-val', 'minr-val', 'barh-val', 'pts-val'].forEach(id => bindPair(null, id, 'base'));
['w-val', 'h-val'].forEach(id => $(id).addEventListener('input', () => { matchPreset(); recompute('base'); }));

const CURVO_IDS = ['panel-type', 'shape', 'curve-mode', 'mount', 'w-val', 'h-val', 'n-val', 'm-val', 't-val', 'a-val', 'maxa-val', 'minr-val', 'baseh-val', 'hangh-val', 'barh-val', 'pts-val'];
function saveCurvo() { const s = {}; CURVO_IDS.forEach(id => s[id] = $(id).value); s.wood = $('wood').checked; s.preset = $('preset').value; store.set('lpt-curvo', s); }
function loadCurvo() {
    const s = store.get('lpt-curvo', null);
    if (!s) { fillPresets('classico', 'c50x50'); return; }
    fillPresets(s['panel-type'] || 'classico', s.preset);
    CURVO_IDS.forEach(id => { if (s[id] !== undefined) $(id).value = s[id]; });
    $('wood').checked = s.wood !== false;
    [['n-slider', 'n-val'], ['m-slider', 'm-val'], ['t-slider', 't-val'], ['a-slider', 'a-val'], ['baseh-slider', 'baseh-val'], ['hangh-slider', 'hangh-val']].forEach(([sl, v]) => $(sl).value = $(v).value);
}

// =====================================================================
//  MULTI-FACCIA
// =====================================================================
const MODULES_ALL = [...PRESETS.classico, ...PRESETS.flessibile].filter(p => p.id !== 'custom');
let faces = [], multiModule = 'c50x50', faceSeq = 1;
const newFace = (o = {}) => Object.assign({ id: faceSeq++, name: '', w: 2, h: 1, mount: 'appeso', quota: 300, orient: 'verticale', turn: 0, curve: 0 }, o);
const MULTI_PRESETS = {
    dritto: () => [newFace({ w: 4, h: 2.5, mount: 'rialzata', quota: 50 })],
    L: () => [newFace({ w: 3, h: 2, mount: 'rialzata', quota: 50 }), newFace({ w: 2, h: 2, mount: 'rialzata', quota: 50, turn: 90 })],
    U: () => [newFace({ w: 2, h: 2, mount: 'rialzata', quota: 50 }), newFace({ w: 4, h: 2, mount: 'rialzata', quota: 50, turn: 90 }), newFace({ w: 2, h: 2, mount: 'rialzata', quota: 50, turn: 90 })],
    anello: () => [newFace({ w: 2, h: 1 }), newFace({ w: 4, h: 1, turn: 90 }), newFace({ w: 2, h: 1, turn: 90 }), newFace({ w: 4, h: 1, turn: 90 })],
    fascia: () => [newFace({ w: 8, h: 0.5, quota: 350 })],
    soffitto: () => [newFace({ w: 4, h: 3, orient: 'orizzontale', quota: 400 })]
};
const AUTO_NAME = /^Ledwall \d+$/;
function multiPreset(k) { faces = MULTI_PRESETS[k](); renameFaces(); renderMulti(true); }
function renameFaces() { faces.forEach((f, i) => { if (!f.name || AUTO_NAME.test(f.name)) f.name = `Ledwall ${i + 1}`; }); }
function addFace() { const lastF = faces[faces.length - 1] || {}; faces.push(newFace({ mount: lastF.mount || 'appeso', quota: lastF.quota ?? 300, h: lastF.h || 1, w: 3 })); renameFaces(); renderMulti(true); }
function removeFace(id) { faces = faces.filter(f => f.id !== id); faces.forEach((f, i) => { if (AUTO_NAME.test(f.name)) f.name = `Ledwall ${i + 1}`; }); renderMulti(true); }
function moduleSpec() { return MODULES_ALL.find(m => m.id === multiModule) || MODULES_ALL[0]; }
function fillMultiModules() { $('mp-preset').innerHTML = MODULES_ALL.map(m => `<option value="${m.id}">${presetLabel(m)}</option>`).join(''); $('mp-preset').value = multiModule; }

function faceCalc(f) {
    const md = moduleSpec();
    const cols = Math.max(1, Math.ceil(f.w * 100 / md.w - 1e-6)), rows = Math.max(1, Math.ceil(f.h * 100 / md.h - 1e-6));
    const exact = Math.abs(cols * md.w - f.w * 100) < 0.5 && Math.abs(rows * md.h - f.h * 100) < 0.5;
    const panels = cols * rows, mArea = md.w * md.h / 10000, area = panels * mArea, wCm = cols * md.w, hCm = rows * md.h;
    const hanging = f.mount === 'appeso';
    return { cols, rows, panels, exact, area, wCm, hCm, hanging, hc: hanging ? hangCalc(panels, mArea, wCm) : null, portata: portata(area) };
}
const quotaLabel = f => f.mount === 'appeso' ? (f.orient === 'orizzontale' ? t('mu.q.plane') : t('mu.q.bottom')) : (f.mount === 'rialzata' ? t('mu.q.base') : t('mu.q.feet'));

function renderMulti(rebuild) {
    if (rebuild) {
        $('faces').innerHTML = faces.map((f, i) => `
        <div class="face-card" data-id="${f.id}">
            <div class="face-head">
                <input type="text" value="${esc(f.name)}" data-f="name">
                ${faces.length > 1 ? `<button class="btn-remove" onclick="removeFace(${f.id})">${t('mu.remove')}</button>` : ''}
            </div>
            <div class="face-grid">
                <div><label>${t('mu.w')}</label><input type="number" step="0.5" min="0.5" value="${f.w}" data-f="w"></div>
                <div><label>${f.orient === 'orizzontale' ? t('mu.depth') : t('mu.h')}</label><input type="number" step="0.5" min="0.5" value="${f.h}" data-f="h"></div>
                <div><label>${t('mu.mount')}</label><select data-f="mount">
                    ${['appeso', 'rialzata', 'terra'].map(m => `<option value="${m}" ${f.mount === m ? 'selected' : ''}>${t('mount.' + m)}</option>`).join('')}</select></div>
                <div><label class="ql">${quotaLabel(f)}</label><input type="number" step="5" min="0" value="${f.quota}" data-f="quota"></div>
                <div><label>${t('mu.orient')}</label><select data-f="orient">
                    <option value="verticale" ${f.orient === 'verticale' ? 'selected' : ''}>${t('mu.vert')}</option>
                    <option value="orizzontale" ${f.orient === 'orizzontale' ? 'selected' : ''}>${t('mu.hor')}</option></select></div>
                <div><label>${t('mu.turn')}</label><input type="number" step="5" value="${f.turn}" data-f="turn" ${i === 0 ? 'disabled' : ''}></div>
                <div><label>${t('mu.curve')}</label><input type="number" step="5" value="${f.curve}" data-f="curve" ${f.orient === 'orizzontale' ? 'disabled' : ''}></div>
                <div style="display:flex;align-items:flex-end;"><span style="font-size:11px;color:var(--text-dim)" class="fmod"></span></div>
            </div>
            <div class="face-stats"></div>
        </div>`).join('');
        $('faces').querySelectorAll('[data-f]').forEach(el => el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => {
            const f = faces.find(x => x.id === +el.closest('.face-card').dataset.id);
            const k = el.dataset.f;
            f[k] = (k === 'name' || k === 'mount' || k === 'orient') ? el.value : (parseFloat(el.value) || 0);
            if (k === 'mount' || k === 'orient') { if (k === 'mount') f.quota = f.mount === 'appeso' ? 300 : (f.mount === 'rialzata' ? 50 : 10); renderMulti(true); }
            else renderMulti(false);
        }));
    }
    const T = { panels: 0, staffe: 0, cavi: 0, kgPan: 0, kgSt: 0, kgCa: 0, tot: 0, area: 0, ground: 0, pts: 0 };
    const warns = [];
    faces.forEach(f => {
        const c = faceCalc(f), card = $('faces').querySelector(`[data-id="${f.id}"]`);
        T.area += c.area; T.panels += c.panels;
        if (c.hanging) { T.staffe += c.hc.staffe; T.cavi += c.hc.cavi; T.kgPan += c.hc.kgPan; T.kgSt += c.hc.kgSt; T.kgCa += c.hc.kgCa; T.tot += c.hc.tot; T.pts += c.hc.minPts; }
        else T.ground += c.portata;
        if (!c.exact) warns.push(t('w.notMult', esc(f.name), f.w, f.h, c.cols, c.rows, fx(c.wCm / 100, 2), fx(c.hCm / 100, 2)));
        if (f.orient === 'orizzontale' && c.hanging) warns.push(t('w.horHang', esc(f.name)));
        if (card) {
            card.querySelector('.fmod').innerText = t('mu.mods', c.cols, c.rows);
            card.querySelector('.face-stats').innerHTML = c.hanging
                ? `<span>${t('mu.st.panels')} <b>${c.panels}</b></span><span>${t('mu.st.bars')} <b>${c.hc.staffe}</b></span><span>${t('mu.st.cables')} <b>${c.hc.cavi}</b></span><span>${nf(c.area)} m²</span><span>${t('mu.st.weight')} <b style="color:var(--accent-safe)">${nf(c.hc.tot, 1)} kg</b></span><span>${t('mu.st.pts', S.maxPt)} <b>${c.hc.minPts}</b></span>`
                : `<span>${t('mu.st.panels')} <b>${c.panels}</b></span><span>${nf(c.area)} m²</span><span>${t('mu.st.base')} <b style="color:var(--accent-safe)">${c.portata} kg</b></span>`;
        }
    });
    const cap = Math.ceil(T.tot * (1 + S.margine / 100) - 1e-9), el = elecCalc(T.area);
    const si = (l, v, col) => `<div class="sum-item"><span>${l}</span><strong style="color:${col || '#fff'}">${v}</strong></div>`;
    $('multi-sum').innerHTML = si(t('mu.s.panels'), T.panels) + si(t('mu.s.area'), nf(T.area) + ' m²') + si(t('mu.s.bars'), T.staffe) + si(t('mu.s.cables'), T.cavi)
        + si(t('mu.s.weight'), nf(T.tot, 1) + ' kg', 'var(--accent-safe)') + si(t('mu.s.margin', S.margine), nf(T.tot * S.margine / 100, 1) + ' kg')
        + (T.pts ? si(t('mu.s.pts', S.maxPt), T.pts, 'var(--accent-safe)') : '')
        + (T.ground ? si(t('mu.s.ground'), T.ground + ' kg', 'var(--accent-warn)') : '')
        + si(t('mu.s.power'), `${nf(el.kw)} kW`, 'var(--accent-blue)') + si(t('mu.s.sockets'), el.n32 ? `${el.n32} × 32 A` : `${el.n16} × 16 A`, 'var(--accent-blue)');
    $('multi-cap').innerText = cap + ' kg';
    $('mu-cap-title').innerText = t('mu.captitle', S.margine);
    const chain = chainGeom();
    if (faces.length > 1 && chain.closed) warns.push(t('w.closed'));
    $('multi-warn').innerHTML = warns.map(w => `<div>${w}</div>`).join(''); $('multi-warn').classList.toggle('hidden', !warns.length);
    $('multi-plan').innerHTML = svgChainPlan(chain, DARK, 700, 360);
    $('multi-elev').innerHTML = svgDevElev(DARK, 700, 300);
    store.set('lpt-multi', { faces, multiModule });
    if ($('page-scheda').classList.contains('active')) buildSheet();
}
$('mp-preset').addEventListener('change', () => { multiModule = $('mp-preset').value; renderMulti(false); });

// ---------- Geometria catena di facce ----------
function chainGeom() {
    let x = 0, y = 0, h = 0; const out = [];
    faces.forEach((f, i) => {
        if (i > 0) h += (f.turn || 0) * Math.PI / 180;
        const c = faceCalc(f), L = c.wCm;
        const th = f.orient === 'orizzontale' ? 0 : (f.curve || 0) * Math.PI / 180;
        const k = Math.abs(th) > 1e-4 ? 24 : 1;
        const pts = [{ x, y }], norms = [];
        for (let j = 0; j < k; j++) { const a = h + th * (j + 0.5) / k; x += (L / k) * Math.cos(a); y += (L / k) * Math.sin(a); pts.push({ x, y }); norms.push(a + Math.PI / 2); }
        h += th;
        const depth = f.orient === 'orizzontale' ? c.hCm : 10;
        const rear = pts.map((p, j) => { const n = norms[Math.min(j, norms.length - 1)]; return { x: p.x + depth * Math.cos(n), y: p.y + depth * Math.sin(n) }; });
        out.push({ f, c, pts, rear, norms });
    });
    const allP = out.flatMap(o => [...o.pts, ...o.rear]);
    const first = out[0]?.pts[0], lastP = out[out.length - 1]?.pts.slice(-1)[0];
    return { faces: out, all: allP, closed: !!(first && lastP && Math.hypot(first.x - lastP.x, first.y - lastP.y) < 5) };
}
const DARK = { bg: '#08090c', led: '#00ff88', cab: '#232733', cabS: '#383e52', text: '#cfd3e0', dim: '#8e92a4', hor: 'rgba(0,255,136,0.18)', wood: '#2a2418', woodS: '#8a6d3b', truss: '#6b7186', red: '#ff4757', ground: '#555b70' };
const LIGHT = { bg: '#ffffff', led: '#12a8e6', cab: '#5b606b', cabS: '#3d414a', text: '#222', dim: '#666', hor: 'rgba(18,168,230,0.18)', wood: '#ead9b5', woodS: '#b8955a', truss: '#9aa0ab', red: '#d92b2b', ground: '#888' };

function svgChainPlan(chain, T, W, H, horLabel) {
    if (!chain.faces.length) return '';
    const xs = chain.all.map(p => p.x), ys = chain.all.map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const pad = 50, s = Math.min((W - 2 * pad) / Math.max(maxX - minX, 1), (H - 2 * pad) / Math.max(maxY - minY, 1));
    const ox = (W - (maxX - minX) * s) / 2 - minX * s, oy = (H - (maxY - minY) * s) / 2 - minY * s;
    const P = p => `${(p.x * s + ox).toFixed(1)},${(p.y * s + oy).toFixed(1)}`;
    let g = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${T.bg}"/>`;
    chain.faces.forEach(o => {
        const hor = o.f.orient === 'orizzontale';
        const poly = [...o.pts, ...[...o.rear].reverse()].map(P).join(' ');
        if (hor) g += `<polygon points="${poly}" fill="${T.hor}" stroke="${T.led}" stroke-width="1.5" stroke-dasharray="5 3"/>`;
        else { g += `<polygon points="${poly}" fill="${T.cab}" stroke="${T.cabS}" stroke-width="1"/>`; g += `<polyline points="${o.pts.map(P).join(' ')}" fill="none" stroke="${T.led}" stroke-width="4" stroke-linejoin="round"/>`; }
        const mid = o.pts.length > 2 ? o.pts[Math.floor(o.pts.length / 2)] : { x: (o.pts[0].x + o.pts[1].x) / 2, y: (o.pts[0].y + o.pts[1].y) / 2 };
        const n = o.norms[Math.floor(o.norms.length / 2)], off = hor ? -(o.c.hCm / 2) * s : 20;
        const lx = mid.x * s + ox - Math.cos(n) * off, ly = mid.y * s + oy - Math.sin(n) * off;
        const nx = -Math.cos(n), anc = hor ? 'middle' : (nx > 0.5 ? 'start' : (nx < -0.5 ? 'end' : 'middle'));
        g += `<text x="${lx.toFixed(1)}" y="${(ly - 2).toFixed(1)}" fill="${T.text}" font-size="12" font-weight="bold" text-anchor="${anc}" font-family="Segoe UI,Arial">${esc(o.f.name)}</text>`;
        g += `<text x="${lx.toFixed(1)}" y="${(ly + 12).toFixed(1)}" fill="${T.dim}" font-size="10.5" text-anchor="${anc}" font-family="Segoe UI,Arial">${fx(o.c.wCm / 100, 2)}×${fx(o.c.hCm / 100, 2)} m${hor ? ' · ' + (horLabel || t('mu.horShort')) : ''}</text>`;
    });
    const p0 = chain.faces[0].pts[0];
    g += `<circle cx="${(p0.x * s + ox).toFixed(1)}" cy="${(p0.y * s + oy).toFixed(1)}" r="4" fill="${T.red}"/>`;
    return g + '</svg>';
}
function svgDevElev(T, W, H, trussLabel) {
    if (!faces.length) return '';
    const cs = faces.map(faceCalc), gap = 40;
    const totW = cs.reduce((s, c) => s + c.wCm, 0) + gap * (faces.length - 1);
    const tops = faces.map((f, i) => f.quota + (f.orient === 'orizzontale' ? 12 : cs[i].hCm) + (f.mount === 'appeso' ? 70 : 0));
    const maxH = Math.max(...tops, 100);
    const ground = H - 30, s = Math.min((W - 60) / totW, (ground - 30) / maxH);
    let x = (W - totW * s) / 2;
    let g = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${T.bg}"/>`;
    g += `<line x1="10" y1="${ground}" x2="${W - 10}" y2="${ground}" stroke="${T.ground}" stroke-width="2"/>`;
    faces.forEach((f, i) => {
        const c = cs[i], w = c.wCm * s, hor = f.orient === 'orizzontale';
        const hh = (hor ? 12 : c.hCm) * s, yB = ground - f.quota * s, yT = yB - hh;
        if (f.mount === 'rialzata' && f.quota > 0) g += `<rect x="${x}" y="${yB}" width="${w}" height="${f.quota * s}" fill="${T.wood}" stroke="${T.woodS}"/>`;
        if (f.mount === 'terra' && f.quota > 0) { g += `<rect x="${x}" y="${yB}" width="${Math.max(4, 15 * s)}" height="${f.quota * s}" fill="${T.cab}"/><rect x="${x + w - Math.max(4, 15 * s)}" y="${yB}" width="${Math.max(4, 15 * s)}" height="${f.quota * s}" fill="${T.cab}"/>`; }
        let labelY = yT - 6;
        if (f.mount === 'appeso') {
            // americana (truss) + staffe/flybar + tiranti ai punti di appendimento
            const th = Math.max(6, 25 * s), ty = yT - 45 * s - th;
            g += `<rect x="${x - 6}" y="${ty}" width="${w + 12}" height="${th}" fill="none" stroke="${T.truss}" stroke-width="1.5"/>`;
            for (let xx = x - 6; xx < x + w + 6 - 1; xx += th) g += `<line x1="${xx}" y1="${ty + th}" x2="${Math.min(xx + th, x + w + 6)}" y2="${ty}" stroke="${T.truss}" stroke-width="0.8"/>`;
            g += `<rect x="${x}" y="${yT - 4}" width="${w}" height="4" fill="${T.cabS}"/>`;
            const nP = c.hc.minPts;
            for (let j = 0; j < nP; j++) { const sx = nP === 1 ? x + w / 2 : x + w * j / (nP - 1); g += `<line x1="${sx}" y1="${ty + th}" x2="${sx}" y2="${yT - 4}" stroke="${T.red}" stroke-width="1.2"/><circle cx="${sx}" cy="${ty + th}" r="2.5" fill="${T.red}"/>`; }
            labelY = ty - 5;
        }
        g += `<rect x="${x}" y="${yT}" width="${w}" height="${hh}" fill="${hor ? T.hor : (T === DARK ? '#0c2a20' : '#dfe9f0')}" stroke="${T.led}" stroke-width="1.5"/>`;
        if (!hor && c.rows > 1 && hh / c.rows > 3) for (let r = 1; r < c.rows; r++) g += `<line x1="${x}" y1="${yB - r * hh / c.rows}" x2="${x + w}" y2="${yB - r * hh / c.rows}" stroke="${T.led}" stroke-opacity="0.3"/>`;
        if (!hor && w / c.cols > 3) for (let r = 1; r < c.cols; r++) g += `<line x1="${x + r * w / c.cols}" y1="${yT}" x2="${x + r * w / c.cols}" y2="${yB}" stroke="${T.led}" stroke-opacity="0.3"/>`;
        g += `<text x="${x + w / 2}" y="${labelY}" fill="${T.text}" font-size="11" font-weight="bold" text-anchor="middle" font-family="Segoe UI,Arial">${esc(f.name)}</text>`;
        g += `<text x="${x + w / 2}" y="${ground + 16}" fill="${T.dim}" font-size="10" text-anchor="middle" font-family="Segoe UI,Arial">${fx(c.wCm / 100, 2)}×${fx(c.hCm / 100, 2)} m · h ${fx(f.quota, 0)} cm</text>`;
        x += w + gap * s;
    });
    return g + '</svg>';
}

// ---------- Email multi (lingua documento) ----------
function multiEmailText() {
    const n = v => dn(v, 1);
    let txt = '', tot = 0; const parts = [], grounds = [];
    faces.forEach(f => {
        const c = faceCalc(f);
        if (!c.hanging) { grounds.push(`${f.name} (${n(c.wCm / 100)} m x ${n(c.hCm / 100)} m): ${d('me.gport')} ${c.portata} kg`); return; }
        const h = c.hc;
        txt += `${f.name} (${n(c.wCm / 100)} m x ${n(c.hCm / 100)} m)\n${d('panels')}: ${h.panels}\n${d('bars')}: ${h.staffe}\n${d('cables')}: ${h.cavi}\n`;
        txt += `${d('totalWeight')}: ${n(h.kgPan)} kg (${d('panels')}) + ${n(h.kgSt)} kg (${d('bars')}) + ${n(h.kgCa)} kg (${d('cables')}) = ${n(h.tot)} kg\n`;
        txt += `${d('minPts', S.maxPt)}: ${h.minPts}\n\n`;
        parts.push(`${n(h.tot)} kg (${f.name})`); tot += h.tot;
    });
    if (parts.length) {
        const cap = Math.ceil(tot * (1 + S.margine / 100) - 1e-9);
        txt += `${d('me.all')}:\n${parts.join(' + ')} = ${n(tot)} kg\n\n${d('me.safety', S.margine)}\n\n${n(tot)} kg + ${S.margine}% = ${n(tot * (1 + S.margine / 100))} kg\n\n${d('me.min')} ${cap} kg.\n\n`;
    }
    if (grounds.length) txt += `${d('me.ground')}:\n${grounds.join('\n')}\n\n`;
    return txt + d('excl');
}
function openMultiEmail() { $('email-text').value = multiEmailText(); $('email-modal').style.display = 'block'; }
function closeModal() { $('email-modal').style.display = 'none'; }
function openMailClient() { location.href = `mailto:?subject=${encodeURIComponent(d('me.subject'))}&body=${encodeURIComponent(multiEmailText())}`; }

// =====================================================================
//  SCHEDA TECNICA (lingua documento)
// =====================================================================
const SH_IDS = ['sh-cliente', 'sh-evento', 'sh-stand', 'sh-data', 'sh-struct', 'sh-n16', 'sh-n32', 'sh-note', 'sh-kind', 'sh-pitch', 'sh-deadline'];
function sheetModel() {
    const src = $('sh-src').value, items = [];
    let curveInfo = null, single = null;
    if (src === 'curvo' && last) {
        const { P, G, M, R, jointDeg, theta } = last;
        const curved = theta > 1e-6;
        const it0 = { name: 'Ledwall', wCm: M.L, hCm: M.H, area: M.area, hanging: P.mount === 'appeso', hc: M.hc, pts: M.pts, portata: M.portata, mount: P.mount, circle: G.isCircle };
        it0.depth = G.isCircle ? null : Math.max(S.minDepth, Math.ceil(curved ? G.h_tot : 0));
        it0.ab = G.isCircle ? null : Math.round((curved ? Math.ceil(G.c1) : M.L) + S.tolW);
        it0.bc = Math.round(M.H + S.tolH);
        items.push(it0); single = last;
        if (curved) curveInfo = { shape: shapeKey(P, G, theta), R, c1: G.c1, hTot: G.h_tot, joint: P.type === 'classico' ? jointDeg : null, total: last.totalDeg, footprint: G.footprint };
    } else if (src === 'multi') {
        faces.forEach(f => {
            const c = faceCalc(f);
            items.push({ name: f.name, wCm: c.wCm, hCm: c.hCm, area: c.area, hanging: c.hanging, hc: c.hc, pts: c.hc ? c.hc.minPts : 0, portata: c.portata, mount: f.mount, orient: f.orient,
                depth: S.minDepth, ab: Math.round(c.wCm + S.tolW), bc: Math.round(c.hCm + S.tolH) });
        });
    }
    const area = items.reduce((s, i) => s + i.area, 0);
    const el = elecCalc(area);
    const o16 = $('sh-n16').value, o32 = $('sh-n32').value;
    if (o16 !== '' || o32 !== '') { el.n16 = o16 === '' ? 0 : +o16; el.n32 = o32 === '' ? 0 : +o32; }
    return { src, items, area, el, curveInfo, single, hanging: items.filter(i => i.hanging), ground: items.filter(i => !i.hanging) };
}

function svgFront(it0, T, W = 420, H = 300, cols) {
    // Prospetto: foro A-B-C con base e spalle (a terra) oppure americana + tiranti (appeso)
    const hang = it0.hanging;
    const wC = it0.wCm, hC = it0.hCm, baseH = hang ? 0 : 40, sp = hang ? 0 : 12;
    const s = Math.min((W - 210) / (wC + 2 * sp), (H - 90) / (hC + baseH + (hang ? 60 : 10)));
    const w = wC * s, h = hC * s, x0 = (W - w) / 2, yB = H - 40 - baseH * s, yT = yB - h;
    let g = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Helvetica,Arial">`;
    if (!hang) {
        g += `<rect x="${x0 - sp * s}" y="${yB}" width="${w + 2 * sp * s}" height="${baseH * s}" fill="${T.wood}" stroke="${T.woodS}"/>`;
        g += `<rect x="${x0 - sp * s}" y="${yT - 6}" width="${sp * s}" height="${h + 6}" fill="${T.wood}" stroke="${T.woodS}"/>`;
        g += `<rect x="${x0 + w}" y="${yT - 6}" width="${sp * s}" height="${h + 6}" fill="${T.wood}" stroke="${T.woodS}"/>`;
        g += `<text x="${x0 + w / 2}" y="${yB + baseH * s / 2 + 4}" font-size="11" text-anchor="middle" fill="#6b5326">${esc(d('svg.base'))}</text>`;
        g += `<text x="${x0 - sp * s - 6}" y="${yT + h / 2}" font-size="10" text-anchor="end" fill="#6b5326">${esc(d('svg.sh1'))}</text>`;
        g += `<text x="${x0 - sp * s - 6}" y="${yT + h / 2 + 12}" font-size="10" text-anchor="end" fill="#6b5326">${esc(d('svg.sh2'))}</text>`;
    } else {
        const ty = yT - 50;
        g += `<rect x="${x0 - 20}" y="${ty}" width="${w + 40}" height="16" fill="none" stroke="${T.truss}" stroke-width="2"/>`;
        for (let xx = x0 - 20; xx < x0 + w + 20; xx += 16) g += `<line x1="${xx}" y1="${ty + 16}" x2="${Math.min(xx + 16, x0 + w + 20)}" y2="${ty}" stroke="${T.truss}"/>`;
        g += `<text x="${x0 + w / 2}" y="${ty - 6}" font-size="11" text-anchor="middle" fill="${T.dim}">${esc(d('svg.truss'))}</text>`;
        const n = it0.pts || it0.hc.minPts;
        for (let j = 0; j < n; j++) { const sx = n === 1 ? x0 + w / 2 : x0 + w * j / (n - 1); g += `<line x1="${sx}" y1="${ty + 16}" x2="${sx}" y2="${yT - 5}" stroke="${T.red}" stroke-width="1.2"/><circle cx="${sx}" cy="${ty + 16}" r="2.5" fill="${T.red}"/>`; }
        g += `<rect x="${x0}" y="${yT - 5}" width="${w}" height="5" fill="${T.cabS}"/>`;
    }
    g += `<rect x="${x0}" y="${yT}" width="${w}" height="${h}" fill="#4b505b" stroke="#2c2f36" stroke-width="1.5"/>`;
    if (cols && cols.length) cols.forEach(cx => g += `<line x1="${x0 + cx * w}" y1="${yT}" x2="${x0 + cx * w}" y2="${yT + h}" stroke="#6d7380" stroke-width="0.8"/>`);
    g += `<rect x="${x0 + 6}" y="${yT + 6}" width="${w - 12}" height="${h - 12}" fill="none" stroke="#6d7380" stroke-width="0.6"/>`;
    if (!hang) {
        [['A', x0, yB, -12, 14], ['B', x0 + w, yB, 6, 14], ['C', x0 + w, yT, 6, -4]].forEach(([l, x, y, dx, dy]) => {
            g += `<circle cx="${x}" cy="${y}" r="3.2" fill="#111"/><text x="${x + dx}" y="${y + dy}" font-size="13" font-weight="bold" fill="#111">${l}</text>`;
        });
        g += `<line x1="${x0}" y1="${yB + baseH * s + 16}" x2="${x0 + w}" y2="${yB + baseH * s + 16}" stroke="${T.led}" stroke-width="1.2"/>`;
        g += `<text x="${x0 + w / 2}" y="${yB + baseH * s + 30}" font-size="11" text-anchor="middle" fill="${T.led}" font-weight="bold">AB = ${it0.ab} cm</text>`;
        g += `<line x1="${x0 + w + sp * s + 14}" y1="${yT}" x2="${x0 + w + sp * s + 14}" y2="${yB}" stroke="${T.led}" stroke-width="1.2"/>`;
        g += `<text x="${x0 + w + sp * s + 20}" y="${(yT + yB) / 2 + 4}" font-size="11" fill="${T.led}" font-weight="bold">BC = ${it0.bc} cm</text>`;
    } else {
        g += `<text x="${x0 + w / 2}" y="${yB + 18}" font-size="11" text-anchor="middle" fill="${T.led}" font-weight="bold">${fx(it0.wCm, 0)} × ${fx(it0.hCm, 0)} cm</text>`;
    }
    return g + '</svg>';
}
function svgPlanSingle(D, T, W = 420, H = 140) {
    const { G } = D;
    let g = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Helvetica,Arial">`;
    const allX = [...G.front.map(p => p.x), ...G.rearAll.map(p => p.x)], allY = [...G.front.map(p => p.y), ...G.rearAll.map(p => p.y)];
    const minX = Math.min(...allX), maxX = Math.max(...allX), minY = Math.min(...allY), maxY = G.isCircle ? Math.max(...allY) : minY + Math.max(G.h_tot, S.minDepth);
    const s = Math.min((W - 60) / (maxX - minX), (H - 40) / (maxY - minY));
    const ox = (W - (maxX - minX) * s) / 2 - minX * s, oy = 24 - minY * s;
    const P = p => `${(p.x * s + ox).toFixed(1)},${(p.y * s + oy).toFixed(1)}`;
    if (!G.isCircle) g += `<rect x="${minX * s + ox}" y="${minY * s + oy}" width="${(maxX - minX) * s}" height="${(maxY - minY) * s}" fill="${T.wood}" stroke="${T.woodS}"/>`;
    G.modules.forEach(m => { g += `<polygon points="${[...m.f, ...[...m.r].reverse()].map(P).join(' ')}" fill="${T.cab}" stroke="${T.cabS}" stroke-width="0.8"/>`; });
    g += `<polyline points="${G.front.map(P).join(' ')}" fill="none" stroke="${T.led}" stroke-width="3"/>`;
    g += `<text x="${W / 2}" y="${H - 4}" font-size="11" text-anchor="middle" fill="${T.dim}">${esc(G.isCircle ? d('svg.planCircle', fx(G.footprint, 0)) : d('svg.planBase'))}</text>`;
    return g + '</svg>';
}

function buildSheet() {
    const M = sheetModel();
    const v = id => esc($(id).value.trim());
    const struct = $('sh-struct').value, photos = $('sh-photos').checked, showCurve = $('sh-curve').checked;
    const allHang = M.items.length && M.hanging.length === M.items.length;
    $('sh-src-info').innerHTML = M.items.length
        ? `${t('sh.info', M.items.length, nf(M.area))}${M.hanging.length ? ' · ' + t('sh.info.hang', M.hanging.length) : ''}${M.ground.length ? ' · ' + t('sh.info.ground', M.ground.length) : ''} · <button class="link-btn" onclick="go('${M.src}')">${t('sh.info.edit')}</button>`
        : t('sh.info.none');
    const kind = $('sh-kind').value;
    $('sh-video-opts').classList.toggle('hidden', kind !== 'video');
    $('sh-tech-opts').classList.toggle('hidden', kind === 'video');
    if (kind === 'video') return buildVideoSheet(M);
    const cb = on => `<span class="cb">${on ? '✕' : ''}</span>`;
    const ref = [[d('client'), v('sh-cliente')], [d('event'), v('sh-evento')], [d('stand'), v('sh-stand')], [d('date'), $('sh-data').value ? new Date($('sh-data').value).toLocaleDateString(LOCALES[DLANG]) : '']].filter(r => r[1]);
    const refHtml = ref.length ? `<div class="ref">${ref.map(r => `<b>${r[0]}:</b> ${r[1]}`).join(' &nbsp;·&nbsp; ')}</div>` : '';
    const pages = [];
    let pn = 0;
    const page = (html, cls = '') => pages.push(`<div class="sp ${cls}">${html}<div class="pagenum">${d('pageOf', ++pn, '__TOT__')}</div></div>`);
    const frame = html => `<div class="frame"></div><div class="dots"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="inner">${html}</div>`;

    // ---- PAGINA 1 ----
    let p1 = `<img class="logo-c" src="img/logo.png" alt="">
        <h2>${d('title')}${allHang ? d('titleHang') : ''}</h2>
        <div class="sub">${d('sub')}</div>
        ${refHtml}
        <p>${d('intro1')}</p>
        <p>${d('intro2')}</p>
        <h4>${d('elecH')}</h4>
        <p>${d('elecP', S.wPerM2)}</p>
        <p style="margin:0">${d('sqm')}: <span class="fill">${dn(M.area)} m²</span><br>${d('cons')}: <span class="fill">${dn(M.el.kw)} kW</span></p>
        <p style="margin:4mm 0 1mm">${d('supplied')}</p>
        <div>${cb(M.el.n16 > 0)}${d('qty')} <span class="fill" style="min-width:12mm">${M.el.n16 || ''}</span> ${d('s16')}</div>
        <div style="margin-top:1.5mm">${cb(M.el.n32 > 0)}${d('qty')} <span class="fill" style="min-width:12mm">${M.el.n32 || ''}</span> ${d('s32')}</div>`;
    if (M.hanging.length) p1 += `<div class="imp">${d('important')}</div><ul><li>${d('impH1')}</li><li>${d('impH2')}</li><li>${d('impH3')}</li></ul>`;
    else p1 += `<p style="margin-top:3mm">${d('recDedicated')}</p>`;
    p1 += `<h4>${d('structH')}</h4>`;
    if (allHang) {
        p1 += `<p style="margin:0 0 2mm"><b>${d('dimsLabel')}</b></p>` + M.items.map(i => `<div class="kv"><span>${esc(i.name)}${i.orient === 'orizzontale' ? ' ' + d('horiz') : ''}</span><b>${fx(i.wCm, 0)} × ${fx(i.hCm, 0)} cm · ${dn(i.area)} m²</b></div>`).join('')
            + `<p style="margin-top:3mm">${d('weightsNext')}</p>`;
    } else {
        p1 += `<div>${cb(struct === 'nessuna')}${d('structNo')}</div>
            <div style="margin-top:2mm">${cb(struct === 'necessaria')}${d('structYes')}</div>`;
        if (M.hanging.length) p1 += `<div style="margin-top:2mm">${cb(true)}${d('structTruss')}</div>`;
    }
    page(p1);

    // ---- PAGINA 2: base di supporto (ledwall a terra / su base) ----
    if (M.ground.length) {
        const single1 = M.single && M.ground.length === 1 && !M.single.G.isCircle ? M.single : null;
        const i0 = M.ground[0];
        let left = '', right = '';
        let colFr = null;
        if (single1) { const colsN = projCols(single1.G, single1.P); if (colsN.length) { const [a, b] = projRange(single1.G, single1.P); colFr = colsN.slice(1).map(c => (c.x0 - a) / (b - a)); } }
        if (M.ground.length === 1) {
            left = svgFront(i0, LIGHT, 420, 330, colFr);
            right = `<div class="pill">${d('dimsLabel')}</div>
                <div class="kv"><span>${d('base')}</span><b>${fx(i0.wCm, 0)}</b></div><div class="kv"><span>${d('height')}</span><b>${fx(i0.hCm, 0)}</b></div>
                <div class="pill">${d('supportBase')}</div>
                ${i0.circle ? '' : `<div class="kv"><span>${d('minDepth')}</span><b>${i0.depth}</b></div>`}
                <div class="kv"><span>${d('loadCap', S.led)}</span><b>${i0.portata} kg</b></div>
                ${i0.circle ? `<div class="pill">${d('footprint')}</div><div class="kv"><span>${d('diameter')}</span><b>${fx(M.curveInfo?.footprint, 0)}</b></div>`
                    : `<div class="pill">${d('hole')}</div><div class="kv"><span>AB (cm)${M.curveInfo ? d('inChord') : ''}</span><b>${i0.ab}</b></div><div class="kv"><span>BC (cm)</span><b>${i0.bc}</b></div>`}`;
        } else {
            left = `<table class="t"><tr><th>Ledwall</th><th>${d('t.bxh')}</th><th>${d('t.depth')}</th><th>${d('t.load')}</th><th>${d('t.hole')}</th></tr>
                ${M.ground.map(i => `<tr><td>${esc(i.name)}</td><td class="n">${fx(i.wCm, 0)} × ${fx(i.hCm, 0)}</td><td class="n">${i.depth} cm</td><td class="n">${i.portata} kg</td><td class="n">${i.ab} × ${i.bc}</td></tr>`).join('')}
                <tr><th colspan="3">${d('total')}</th><th class="n">${M.ground.reduce((s, i) => s + i.portata, 0)} kg</th><th></th></tr></table>`
                + `<div style="margin-top:4mm">${svgFront(i0, LIGHT, 420, 260)}</div><p style="font-size:8.5pt;color:#666;text-align:center;margin:0">${d('typical')} (${esc(i0.name)})</p>`;
            right = `<div class="pill">${d('supportBase')}</div><div class="kv"><span>${d('t.load')}</span><b>${S.led} kg/m²</b></div><div class="kv"><span>${d('minDepth')}</span><b>${S.minDepth}</b></div>
                <div class="pill">${d('holeShort')}</div><div class="kv"><span>AB</span><b>${d('basePlus', S.tolW)}</b></div><div class="kv"><span>BC</span><b>${d('heightPlus', S.tolH)}</b></div>`;
        }
        if (M.curveInfo && showCurve) {
            const c = M.curveInfo;
            right += `<div class="pill">${d('curvature')}</div><div class="kv"><span>${d('shapeL')}</span><b>${d('shape.' + c.shape)}</b></div>
                <div class="kv"><span>${d('radius')}</span><b>${isFinite(c.R) ? fx(c.R / 100, 2) + ' m' : '—'}</b></div>
                ${c.joint !== null ? `<div class="kv"><span>${d('em.joint')}</span><b>${fx(c.joint, 1)}°</b></div>` : `<div class="kv"><span>${d('em.totArc')}</span><b>${fx(c.total, 0)}°</b></div>`}
                ${i0.circle ? '' : `<div class="kv"><span>${d('frontChord')}</span><b>${fx(c.c1, 0)} cm</b></div><div class="kv"><span>${d('depthCurve')}</span><b>${fx(c.hTot, 0)} cm</b></div>`}`;
        }
        const extra = $('sh-note').value.trim();
        right += `<div class="pill">${d('notesH')}</div>
            <p style="font-size:9.5pt;margin:0 0 2mm">- ${d('note1')}</p>
            <p style="font-size:9.5pt;margin:0 0 2mm">- ${d('note2')}</p>
            ${extra ? `<p style="font-size:9.5pt;margin:0">- ${esc(extra).replace(/\n/g, '<br>- ')}</p>` : ''}`;
        const plan = single1 ? `<div style="width:62%;margin:-2mm 0 0 auto">${svgPlanSingle(single1, LIGHT)}</div>`
            : (M.src === 'multi' ? `<div style="width:62%;margin:-2mm 0 0 auto">${svgChainPlan(chainGeom(), LIGHT, 420, 150, d('horShort'))}</div>` : (M.single ? `<div style="width:45%;margin:-2mm 0 0 auto">${svgPlanSingle(M.single, LIGHT, 300, 220)}</div>` : ''));
        page(frame(`<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:4mm"><img class="logo-l" src="img/logo.png" alt="">${plan}</div>
            <div class="p2grid"><div>${left}</div><div>${right}</div></div>`), 'framed');
    }

    // ---- PAGINA: calcolo pesi in appendimento ----
    if (M.hanging.length) {
        const T = M.hanging.reduce((a, i) => { ['panels', 'staffe', 'cavi', 'kgPan', 'kgSt', 'kgCa', 'tot'].forEach(k => a[k] = (a[k] || 0) + i.hc[k]); a.pts = (a.pts || 0) + i.pts; return a; }, {});
        const cap = Math.ceil(T.tot * (1 + S.margine / 100) - 1e-9);
        let h = `<img class="logo-l" src="img/logo.png" alt="" style="margin-bottom:4mm">`;
        if (M.hanging.length > 1) {
            h += `<p><b>${d('perLedwall')}</b></p><table class="t"><tr><th>Ledwall</th><th>${d('dims')}</th><th>${d('panels')}</th><th>${d('bars')}</th><th>${d('cables')}</th><th>${d('weight')}</th><th>${d('ptsShort')}</th></tr>
                ${M.hanging.map(i => `<tr><td>${esc(i.name)}</td><td class="n">${fx(i.wCm, 0)} × ${fx(i.hCm, 0)} cm</td><td class="n">${i.hc.panels}</td><td class="n">${i.hc.staffe}</td><td class="n">${i.hc.cavi}</td><td class="n">${dn(i.hc.tot, 1)} kg</td><td class="n">${i.pts}</td></tr>`).join('')}</table>`;
        }
        h += `<p style="margin-top:5mm"><b>${d('calcW')}${M.hanging.length > 1 ? d('totalSuffix') : ''}:</b></p>
            <div class="kv"><span>${d('nPanels')}</span><b>${T.panels}</b></div>
            <div class="kv"><span>${d('nBars', S.staffaPasso)}</span><b>${T.staffe}</b></div>
            <div class="kv"><span>${d('nCables', S.caviPerPannello)}</span><b>${T.cavi}</b></div>
            <p style="margin-top:5mm"><b>${d('totW')}</b></p>
            <div class="kv"><span>${d('panelsKg', S.led)}</span><b>${dn(T.kgPan, 1)} kg</b></div>
            <div class="kv"><span>${d('barsKg', S.staffaKg)}</span><b>${dn(T.kgSt, 1)} kg</b></div>
            <div class="kv"><span>${d('cablesKg', S.cavoKg)}</span><b>${dn(T.kgCa, 1)} kg</b></div>
            <div class="kv"><span><b>${d('totalWeight')}</b></span><b>${dn(T.tot, 1)} kg</b></div>
            <div class="big-cap">${d('capReq', S.margine)} <span class="fill">${cap} kg</span></div>
            <div class="kv"><span>${d('minPts', S.maxPt)}</span><b>${T.pts}</b></div>
            <div class="imp">${d('important')}</div><ul>
            <li>${d('impTruss1')}</li>
            <li>${d('impTruss2')}</li></ul>
            <p style="font-size:9pt;color:#555">${d('excl')}</p>`;
        h += M.hanging.length === 1 ? `<div style="width:80%;margin:4mm auto 0">${svgFront(M.hanging[0], LIGHT, 420, 260)}</div>`
            : `<div style="margin:3mm auto 0;width:78%">${svgDevElev(LIGHT, 700, 260)}</div>`;
        page(h);
    }

    // ---- PAGINE FOTO ----
    if (M.ground.length && struct === 'necessaria' && photos) {
        page(`<h2 style="margin-top:2mm">${d('photosH')}</h2><div class="photo-title">${d('photoBase')}</div>
            <div class="photos"><img src="img/foto-base-1.jpg" alt=""><img src="img/foto-base-2.jpg" alt="" style="max-height:95mm"></div><img class="foot-logo" src="img/logo.png" alt="">`);
        page(`<div class="photo-title" style="margin-top:4mm">${d('photoShoulders')}</div>
            <div class="photos" style="flex-direction:row;justify-content:center;align-items:flex-start;gap:8mm"><img src="img/foto-spalle-1.jpg" alt="" style="max-width:75mm"><img src="img/foto-spalle-2.jpg" alt="" style="max-width:75mm;margin-top:40mm"></div><img class="foot-logo" src="img/logo.png" alt="">`);
    }
    $('sheet').innerHTML = pages.join('').replace(/__TOT__/g, pn);
    const s = {}; SH_IDS.forEach(id => s[id] = $(id).value); s.photos = photos; s.curve = showCurve; store.set('lpt-sheet', s);
}

SH_IDS.filter(id => id !== 'sh-kind').concat(['sh-photos', 'sh-curve']).forEach(id => $(id).addEventListener(['sh-struct', 'sh-photos', 'sh-curve', 'sh-pitch'].includes(id) ? 'change' : 'input', buildSheet));
setupSeg('seg-src', 'sh-src', buildSheet);
setupSeg('seg-kind', 'sh-kind', buildSheet);

// =====================================================================
//  PIXEL MAP PER CONTENUTI VIDEO
//  Pixel per modulo = (pixel per 50 cm del pitch scelto) × larghezza modulo / 50
// =====================================================================
const PITCHES = [['26', '2.6'], ['28', '2.8'], ['29', '2.9'], ['18', '1.8'], ['6', '6 outdoor']];
function fillPitch() {
    const sel = $('sh-pitch'), cur = sel.value || '26';
    sel.innerHTML = PITCHES.map(([k, l]) => `<option value="${k}">P ${l} · ${S['px' + k]} px / 50 cm</option>`).join('');
    sel.value = cur;
}
function pixelFaces() {
    const px50 = S['px' + ($('sh-pitch').value || '26')] || 192;
    const pxOf = cm => Math.max(1, Math.round(px50 * cm / 50));
    const out = [];
    if ($('sh-src').value === 'multi') {
        const md = moduleSpec();
        faces.forEach(f => { const c = faceCalc(f); out.push({ name: f.name, cols: c.cols, rows: c.rows, pw: pxOf(md.w), ph: pxOf(md.h), hor: f.orient === 'orizzontale', curved: Math.abs(f.curve || 0) > 0.1 }); });
    } else if (last) {
        const { P, G, theta } = last;
        out.push({ name: 'Ledwall', cols: P.n, rows: P.m, pw: pxOf(P.w), ph: pxOf(P.h), circle: G.isCircle, curved: theta > 1e-6 && !G.isCircle });
    }
    out.forEach(f => { f.W = f.cols * f.pw; f.H = f.rows * f.ph; });
    return { faces: out, W: out.reduce((a, f) => a + f.W, 0), H: Math.max(0, ...out.map(f => f.H)) };
}
function drawPixelMap(PM) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, PM.W); c.height = Math.max(1, PM.H);
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    let x0 = 0;
    PM.faces.forEach((f, i) => {
        const hue = (200 + i * 67) % 360;
        for (let r = 0; r < f.rows; r++) for (let col = 0; col < f.cols; col++) {
            const x = x0 + col * f.pw, y = r * f.ph;
            g.fillStyle = `hsl(${hue},55%,${(r + col) % 2 ? 22 : 32}%)`; g.fillRect(x, y, f.pw, f.ph);
            g.strokeStyle = `hsl(${hue},70%,60%)`; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, f.pw - 1, f.ph - 1);
            const fs = Math.floor(Math.min(f.pw, f.ph) / 5);
            if (fs >= 9) { g.fillStyle = 'rgba(255,255,255,.55)'; g.font = `${fs}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${col + 1}.${r + 1}`, x + f.pw / 2, y + f.ph / 2); }
        }
        // centro, diagonali leggere e contorno della faccia
        g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = Math.max(1, Math.round(f.H / 300));
        g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0 + f.W, f.H); g.moveTo(x0 + f.W, 0); g.lineTo(x0, f.H);
        g.moveTo(x0 + f.W / 2, 0); g.lineTo(x0 + f.W / 2, f.H); g.moveTo(x0, f.H / 2); g.lineTo(x0 + f.W, f.H / 2); g.stroke();
        g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(x0 + 1, 1, f.W - 2, f.H - 2);
        const label = `${PM.faces.length > 1 ? f.name + ' · ' : ''}${f.W} × ${f.H} px`;
        const fs = Math.max(10, Math.min(Math.floor(f.H / 6), Math.floor(f.W / (label.length * 0.62))));
        g.font = `bold ${fs}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
        const tw = g.measureText(label).width;
        g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(x0 + f.W / 2 - tw / 2 - fs * .4, f.H / 2 - fs * .75, tw + fs * .8, fs * 1.5);
        g.fillStyle = '#fff'; g.fillText(label, x0 + f.W / 2, f.H / 2);
        x0 += f.W;
    });
    return c;
}
function downloadPixelMap() {
    const PM = pixelFaces(); if (!PM.W) return;
    drawPixelMap(PM).toBlob(b => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(b); a.download = `PixelMap_${PM.W}x${PM.H}.png`; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, 'image/png');
}
function buildVideoSheet(M) {
    const PM = pixelFaces(), v = id => esc($(id).value.trim());
    $('sh-px-info').innerHTML = PM.faces.length ? PM.faces.map(f => `${esc(f.name)}: <b>${f.W} × ${f.H} px</b> (${f.cols}×${f.rows} · ${f.pw}×${f.ph} px)`).join('<br>') + (PM.faces.length > 1 ? `<br>${t('sh.pxTotal')}: <b>${PM.W} × ${PM.H} px</b>` : '') : t('sh.info.none');
    if (!PM.faces.length) { $('sheet').innerHTML = ''; return; }
    const ref = [[d('client'), v('sh-cliente')], [d('event'), v('sh-evento')], [d('stand'), v('sh-stand')], [d('date'), $('sh-data').value ? new Date($('sh-data').value).toLocaleDateString(LOCALES[DLANG]) : '']].filter(r => r[1]);
    const res = PM.faces.length === 1 ? `<span class="fill">${PM.W} × ${PM.H} pixel</span>`
        : `<table class="t" style="margin-top:2mm"><tr><th>Ledwall</th><th>${d('v.res.short')}</th></tr>${PM.faces.map(f => `<tr><td>${esc(f.name)}${f.hor ? ' ' + d('horiz') : ''}</td><td class="n"><b>${f.W} × ${f.H} px</b></td></tr>`).join('')}
           <tr><th>${d('v.totalRow')}</th><th class="n">${PM.W} × ${PM.H} px</th></tr></table>`;
    const extra = [];
    if (PM.faces.some(f => f.circle)) extra.push(d('v.circle'));
    else if (PM.faces.some(f => f.curved)) extra.push(d('v.curve'));
    if (PM.faces.length > 1) extra.push(d('v.multi'));
    const note = $('sh-note').value.trim();
    if (note) extra.push(esc(note).replace(/\n/g, '<br>'));
    const img = drawPixelMap(PM), scale = Math.min(1, 1600 / img.width);
    let src = img.toDataURL('image/png');
    if (scale < 1) { const s2 = document.createElement('canvas'); s2.width = Math.round(img.width * scale); s2.height = Math.max(1, Math.round(img.height * scale)); s2.getContext('2d').drawImage(img, 0, 0, s2.width, s2.height); src = s2.toDataURL('image/png'); }
    const f0 = PM.faces[0];
    $('sheet').innerHTML = `<div class="sp"><img class="logo-c" src="img/logo.png" alt="">
        <h2>${d('v.title')}</h2>
        <div class="sub" style="color:#12a8e6;text-decoration:underline;">${d('v.sub')}</div>
        ${ref.length ? `<div class="ref">${ref.map(r => `<b>${r[0]}:</b> ${r[1]}`).join(' &nbsp;·&nbsp; ')}</div>` : ''}
        <p>${d('v.intro1')}</p>
        <p>${d('v.intro2')}</p>
        <h4>${d('v.formatH')}</h4>
        <p style="margin-bottom:1mm">${d('v.res')} ${PM.faces.length === 1 ? res : ''}</p>${PM.faces.length > 1 ? res : ''}
        <p style="margin-top:4mm;margin-bottom:0">${d('v.deadline')} <span class="fill">${v('sh-deadline') || d('v.seeMail')}</span><br><span style="font-size:9.5pt">${d('v.wetransfer')}</span></p>
        <h4>${d('v.infoH')}</h4>
        <ul><li>${d('v.i1')}</li><li>${d('v.i2')}</li><li>${d('v.i3')}</li>${extra.map(e => `<li>${e}</li>`).join('')}</ul>
        <h4>${d('v.mapH')}</h4>
        <img src="${src}" alt="pixel map" style="display:block;width:100%;max-height:85mm;object-fit:contain;background:#000;border:1px solid #ccc">
        <p style="font-size:9pt;color:#555;text-align:center;margin:1.5mm 0 0">${d('v.mapNote', f0.pw, f0.ph)}</p>
        <div class="pagenum">${d('pageOf', 1, 1)}</div></div>`;
    const st = {}; SH_IDS.forEach(id => st[id] = $(id).value); st.photos = $('sh-photos').checked; st.curve = $('sh-curve').checked; store.set('lpt-sheet', st);
}

// =====================================================================
//  AVVIO
// =====================================================================
(function init() {
    applyI18n(); renderDocLang();
    renderSettings(); paramStrip();
    $('kg-show').innerText = S.led;
    loadCurvo(); updateVisibility(); recompute('angle');
    const mp = store.get('lpt-multi', null);
    if (mp && mp.faces && mp.faces.length) { faces = mp.faces.map(f => newFace(f)); faces.forEach(f => f.id = faceSeq++); multiModule = mp.multiModule || 'c50x50'; }
    else faces = MULTI_PRESETS.anello();
    renameFaces(); fillMultiModules(); renderMulti(true);
    fillPitch();
    const sh = store.get('lpt-sheet', null);
    if (sh) { SH_IDS.forEach(id => { if (sh[id] !== undefined && sh[id] !== '') $(id).value = sh[id]; }); $('sh-photos').checked = sh.photos !== false; $('sh-curve').checked = sh.curve !== false; }
    syncSeg('seg-kind', $('sh-kind').value || 'tech');
    go(location.hash.slice(1) || 'home');
})();

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(err => console.warn('SW:', err)));
}
