'use strict';
const $ = i => document.getElementById(i);
const eur = n => n == null ? '—' : new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR', useGrouping: 'always' }).format(n);
const pt = s => s.split('-').reverse().join('/');
const cv = n => n == null ? '' : n.toFixed(2).replace('.', ',');
let docs = [], shot = null, busy = false;

function say(t, bad) { const m = $('msg'); m.textContent = t; m.className = 'k ' + (bad ? 'bad' : 'ok'); m.hidden = !t; if (t) m.scrollIntoView({ block: 'nearest' }); }
function show(id) { for (const x of ['home', 'ask', 'form']) $(x).hidden = x !== id; scrollTo(0, 0); }

/* Base de dados no próprio aparelho */
const dbp = new Promise((ok, no) => { const r = indexedDB.open('papelada', 1); r.onupgradeneeded = () => r.result.createObjectStore('docs', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function tx(mode, fn) { const db = await dbp; return new Promise((ok, no) => { const t = db.transaction('docs', mode), r = fn(t.objectStore('docs')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error || Error('Não consegui guardar. Vê se há espaço no aparelho.')); }); }
async function load() { docs = await tx('readonly', s => s.getAll()); docs.sort((a, b) => a.data < b.data ? 1 : a.data > b.data ? -1 : 0); render(); }

function el(tag, text, cls) { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; }
function render() {
  const n = docs.filter(d => d.origem === 'iphone' && !d.exportado).length, l = $('list'); l.replaceChildren();
  $('exp').textContent = n ? `Exportar para o Mac (${n})` : 'Exportar tudo outra vez'; $('exp').disabled = !docs.length;
  if (!docs.length) { l.append(el('p', 'Ainda não há faturas neste aparelho.', 'k s')); return; }
  const g = new Map; for (const d of docs) { const t = P.tri(d.data); g.has(t) ? g.get(t).push(d) : g.set(t, [d]); }
  for (const [t, a] of g) {
    const k = el('section', null, 'k'); k.style.marginBottom = '13px'; k.append(el('h2', P.triNome(t)), el('p', `${a.length} ${a.length === 1 ? 'fatura' : 'faturas'}`, 's'));
    for (const d of a) {
      const r = el('div', null, 'r'), i = el('div'), act = el('div', null, 'act'), o = el('button', 'Abrir'), x = el('button', 'Apagar'); o.style.color = 'var(--blue)';
      i.append(el('b', d.nome || 'Sem fornecedor'), el('div', [pt(d.data), d.ext.toUpperCase(), d.origem === 'iphone' ? (d.exportado ? 'exportada' : 'por exportar') : 'veio do iPhone'].join(' · '), 's'));
      if (d.talvez) i.append(el('div', 'Pode ser repetida', 's'));
      o.onclick = () => abrir(d);
      x.onclick = async () => { if (x.textContent === 'Apagar') { x.textContent = 'Apagar de vez?'; return; } try { await tx('readwrite', s => { s.delete(d.id); }); await load(); } catch (e) { say(e.message, 1); } };
      act.append(o, x); r.append(i, el('b', eur(d.total)), act); k.append(r);
    }
    l.append(k);
  }
}
const mime = e => e === 'pdf' ? 'application/pdf' : 'image/jpeg';
function abrir(d) { const f = new File([d.bytes], nome(d), { type: mime(d.ext) }); partilhar(f).catch(e => say(e.message, 1)); }
const nome = d => `${d.data}_${(d.nome || 'fatura').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').slice(0, 40)}_${d.id.slice(-4)}.${d.ext}`;

/* Partilhar no iPhone; descarregar no computador ou se a partilha não aceitar o ficheiro */
async function partilhar(f) {
  if (/iPhone|iPad/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return 'partilhado'; } catch (e) { if (e.name === 'AbortError') return 'cancelado'; }
  }
  const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  return 'guardado';
}

/* Foto e código QR */
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
function corte(src, max, x = 0, y = 0, w = src.width, h = src.height) { const k = Math.min(1, max / Math.max(w, h)), c = canvas(w * k, h * k), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, x, y, w, h, 0, 0, c.width, c.height); return c; }
async function imagem(f) {
  const u = URL.createObjectURL(f), i = new Image; i.src = u;
  try { await i.decode(); const k = Math.min(1, 3000 / Math.max(i.naturalWidth, i.naturalHeight)), c = canvas(i.naturalWidth * k, i.naturalHeight * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c; }
  catch { throw Error('Não consegui abrir esta foto. Tenta outra vez.'); } finally { URL.revokeObjectURL(u); }
}
let lib;
const jsqr = () => lib ??= new Promise((ok, no) => { if (window.jsQR) return ok(window.jsQR); const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'; s.crossOrigin = 'anonymous'; s.onload = () => ok(window.jsQR); s.onerror = () => { lib = null; no(Error('sem leitor')); }; document.head.append(s); });
async function lerQR(c) {
  let q; try { q = await jsqr(); } catch { return { semRede: true }; }
  const W = c.width, H = c.height, t = [[1000], [1700], [2600]]; for (const y of [.5, 0, .25]) for (const x of [0, .4]) t.push([1500, W * x, H * y, W * .6, H * .5]);
  for (const a of t) { await new Promise(r => setTimeout(r)); const k = corte(c, ...a), d = k.getContext('2d').getImageData(0, 0, k.width, k.height), r = P.parseQR(q(d.data, k.width, k.height)?.data); if (r) return r; }
  return null;
}
async function foto(e) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; say('');
  try {
    const c = await imagem(f), p = corte(c, 1900), b = await new Promise(r => p.toBlob(r, 'image/jpeg', .82)); if (!b) throw Error('Não consegui preparar a foto.');
    if (shot) URL.revokeObjectURL(shot.url);
    const s = shot = { jpg: new Uint8Array(await b.arrayBuffer()), w: p.width, h: p.height, url: URL.createObjectURL(b), qr: null };
    $('pv').src = s.url; $('qr').className = 'k'; $('qr').textContent = 'À procura do código QR…'; show('ask');
    s.espera = lerQR(c).then(r => { if (s !== shot) return; if (r && !r.semRede) s.qr = r; $('qr').className = 'k ' + (s.qr ? 'ok' : 'bad'); $('qr').textContent = s.qr ? `Código QR lido: ${eur(s.qr.total)}, ${pt(s.qr.data)}` : r?.semRede ? 'O leitor de QR precisa de internet na primeira vez. Podes escrever os dados.' : 'Não consegui ler o QR. Repete com o talão esticado ou escreve os dados.'; });
  } catch (x) { say(x.message, 1); show('home'); }
}
async function escolher(ext) {
  if (busy) return; busy = true; $('aspdf').disabled = $('asjpg').disabled = true;
  try { await shot.espera; } catch { } busy = false; $('aspdf').disabled = $('asjpg').disabled = false;
  shot.ext = ext; const q = shot.qr || {}, k = q.nif && docs.find(d => d.nif === q.nif && d.nome);
  $('nome').value = k ? k.nome : ''; $('data').value = q.data || P.today(); $('total').value = cv(q.total); $('iva').value = cv(q.iva); $('nif').value = q.nif || ''; $('err').hidden = true; show('form');
}
$('cam').onclick = $('again').onclick = () => $('fcam').click(); $('gal').onclick = () => $('fgal').click(); $('fcam').onchange = $('fgal').onchange = foto;
$('aspdf').onclick = () => escolher('pdf'); $('asjpg').onclick = () => escolher('jpg');
document.querySelectorAll('.cancel').forEach(b => b.onclick = () => show('home'));
$('form').onsubmit = async e => {
  e.preventDefault(); if (busy) return; const erro = t => { $('err').textContent = t; $('err').hidden = false; }, q = shot.qr || {};
  const d = { id: Date.now().toString(36) + crypto.getRandomValues(new Uint32Array(1))[0].toString(36), nome: $('nome').value.trim(), data: $('data').value, total: P.num($('total').value), iva: P.num($('iva').value), nif: $('nif').value.replace(/\D/g, ''), nifCliente: q.nifCliente || '', tipo: q.tipo || '', numero: q.numero || '', atcud: q.atcud || '', ext: shot.ext, origem: 'iphone', exportado: false };
  if (!P.okDate(d.data)) return erro('Indica a data.'); if (d.total == null) return erro('Indica o total.');
  const rep = P.repetida(d, docs); if (rep === 'certa') return erro('Já tens esta fatura guardada.'); d.talvez = rep === 'talvez';
  busy = true; try { d.bytes = d.ext === 'pdf' ? P.pdf(shot.jpg, shot.w, shot.h) : shot.jpg; await tx('readwrite', s => { s.put(d); }); if (navigator.storage?.persist) navigator.storage.persist().catch(() => { }); await load(); show('home'); say(`Guardada no ${P.triNome(P.tri(d.data))}.` + (d.talvez ? ' Pode ser repetida: vê se já a tinhas.' : '')); } catch (x) { erro(x.message); } busy = false;
};

/* iPhone → Mac */
$('exp').onclick = async () => {
  if (busy) return; const novas = docs.filter(d => d.origem === 'iphone' && !d.exportado), a = novas.length ? novas : docs;
  const meta = a.map(({ bytes, exportado, talvez, ...m }) => ({ ...m, ficheiro: nome(m) }));
  const z = P.zip([{ name: 'papelada.json', data: P.enc.encode(JSON.stringify({ app: 'papelada', versao: 1, faturas: meta })) }, ...a.map((d, i) => ({ name: meta[i].ficheiro, data: d.bytes }))]);
  busy = true;
  try {
    const r = await partilhar(new File([z], `Papelada ${P.today()}.zip`, { type: 'application/zip' }));
    if (r === 'cancelado') say('Exportação cancelada. As faturas continuam por exportar.', 1);
    else { await tx('readwrite', s => { for (const d of novas) s.put({ ...d, exportado: true }); }); await load(); say(r === 'partilhado' ? `${a.length} exportadas. Confirma no Mac que chegaram.` : 'O ficheiro foi guardado nas transferências. No iPhone, abre a app Ficheiros e envia-o por AirDrop.'); }
  } catch (e) { say(e.message, 1); } busy = false;
};
const TX = v => typeof v === 'string' ? v.slice(0, 200) : '', NM = v => typeof v === 'number' && Number.isFinite(v) ? v : null;
async function importar(f) {
  if (!f || busy) return; busy = true;
  try {
    if (f.size > 500 * 1048576) throw Error('Este ficheiro é demasiado grande.');
    const z = P.unzip(await f.arrayBuffer()), raw = z.get('papelada.json'); let j; try { j = JSON.parse(new TextDecoder().decode(raw)); } catch { }
    if (j?.app !== 'papelada' || !Array.isArray(j.faturas)) throw Error('Este ficheiro não foi criado pela Papelada.');
    const novas = [], onde = {}; let rep = 0, falhas = 0, talvez = 0;
    for (const m of j.faturas) {
      const bytes = z.get(TX(m?.ficheiro)), total = NM(m?.total);
      if (!bytes || !P.okDate(m.data) || !/^[a-z0-9]{6,40}$/.test(m.id) || !['pdf', 'jpg'].includes(m.ext) || total == null) { falhas++; continue; }
      const d = { id: m.id, nome: TX(m.nome), data: m.data, total, iva: NM(m.iva), nif: TX(m.nif), nifCliente: TX(m.nifCliente), tipo: TX(m.tipo), numero: TX(m.numero), atcud: TX(m.atcud), ext: m.ext, origem: 'importada', exportado: true, bytes };
      const r = P.repetida(d, [...docs, ...novas]); if (r === 'certa') { rep++; continue; } d.talvez = r === 'talvez'; if (d.talvez) talvez++;
      novas.push(d); const t = P.triNome(P.tri(d.data)); onde[t] = (onde[t] || 0) + 1;
    }
    await tx('readwrite', s => { for (const d of novas) s.put(d); }); await load();
    say([`${novas.length} ${novas.length === 1 ? 'fatura nova' : 'faturas novas'}` + (novas.length ? ': ' + Object.entries(onde).map(([t, n]) => `${n} no ${t}`).join(', ') : '') + '.', rep && `${rep} já cá ${rep === 1 ? 'estava' : 'estavam'}.`, talvez && `${talvez} para confirmares se ${talvez === 1 ? 'é repetida' : 'são repetidas'}.`, falhas && `${falhas} não ${falhas === 1 ? 'foi lida' : 'foram lidas'}.`].filter(Boolean).join(' '), falhas);
  } catch (e) { say(e.message, 1); } busy = false;
}
$('drop').onclick = () => $('fzip').click(); $('fzip').onchange = e => { const f = e.target.files[0]; e.target.value = ''; importar(f); };
addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('on'); }); addEventListener('dragleave', () => $('drop').classList.remove('on'));
addEventListener('drop', e => { e.preventDefault(); $('drop').classList.remove('on'); importar(e.dataTransfer.files[0]); });

$('inst').hidden = !(/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
load().catch(() => say('Não consegui abrir os dados neste browser. Não uses uma janela privada.', 1));
jsqr().catch(() => { });
