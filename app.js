'use strict';
const $ = i => document.getElementById(i);
const eur = n => n == null ? '—' : new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR', useGrouping: 'always' }).format(n);
const pt = s => s.split('-').reverse().join('/'), cv = n => n == null ? '' : n.toFixed(2).replace('.', ',');
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const mesNome = m => MES[+m.slice(5) - 1], cap = s => s[0].toUpperCase() + s.slice(1);
const tel = /iPhone|iPad|Android/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const id = () => Date.now().toString(36) + crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
let docs = [], pess = [], recs = [], cfg = {}, tri = P.tri(P.today()), mes = P.today().slice(0, 7), grp = 'data', aba = 'trab', busca = '';
let shot = null, edit = null, pcat = 'Alimentação', busy = false, fila = [];
document.body.classList.toggle('pc', !tel);

function el(tag, text, cls) { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; }
function say(t, bad, btn, fn) { const m = $('msg'); m.replaceChildren(el('p', t)); m.className = 'k ' + (bad ? 'bad' : 'ok'); m.hidden = !t; if (btn) { const b = el('button', btn); b.onclick = fn; m.append(el('div'), b); } if (t) m.scrollIntoView({ block: 'nearest' }); }
function show(v) { document.querySelectorAll('.v').forEach(x => x.hidden = x.id !== 'v-' + v); $('abas').hidden = !['trab', 'pess'].includes(v); document.querySelectorAll('[data-aba]').forEach(b => b.setAttribute('aria-pressed', b.dataset.aba === aba)); scrollTo(0, 0); }
const home = () => { edit = null; show(aba); };
const run = f => async (...a) => { if (busy) return; busy = true; try { await f(...a); } catch (e) { say(e.message || 'Algo correu mal. Tenta outra vez.', 1); } finally { busy = false; } };

/* Dados neste aparelho */
const dbp = new Promise((ok, no) => {
  const r = indexedDB.open('papelada', 2);
  r.onupgradeneeded = () => { for (const s of ['docs', 'pess', 'recs', 'cfg']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); };
  r.onblocked = () => say('Fecha as outras janelas da Papelada para acabar a atualização.', 1);
  r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => no(r.error);
});
async function tx(stores, fn) { const db = await dbp; return new Promise((ok, no) => { const t = db.transaction(stores, 'readwrite'); let r; t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(Error('Não consegui guardar. Vê se há espaço no aparelho.')); r = fn(...stores.map(s => t.objectStore(s))); }); }
const put = (s, ...ds) => tx([s], o => { ds.forEach(d => o.put(d)); });
async function load() {
  [docs, pess, recs] = await Promise.all(['docs', 'pess', 'recs'].map(s => tx([s], o => o.getAll())));
  const c = await tx(['cfg'], o => o.get('main')); cfg = c || { id: 'main' };
  for (const r of recs) { const { novas, ultimo } = P.repetir(r, P.today()); if (novas.length) { r.ultimo = ultimo; await tx(['pess', 'recs'], (a, b) => { novas.forEach(d => a.put(d)); b.put(r); }); pess.push(...novas); } }
  for (const d of docs) { d.cat ||= 'Outros'; d.nota ||= ''; d.tipo ||= 'FT'; }
  render(); renderP();
}

/* Trabalho */
const venda = d => !!cfg.nif && d.nif === cfg.nif, semNif = d => !!cfg.nif && !!d.nifCliente && d.nifCliente !== cfg.nif && !venda(d);
const tipo = d => P.TIPOS[d.tipo] || d.tipo, doTri = () => docs.filter(d => P.tri(d.data) === tri).sort((a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : a.id < b.id ? -1 : 1);
const marcas = d => [d.rever && 'Rever', semNif(d) && 'Sem o teu NIF', d.talvez && 'Pode ser repetida', tel && d.origem === 'iphone' && !d.exportado && 'Por exportar'].filter(Boolean);
const S = (a, k) => a.reduce((t, d) => t + P.soma(d, k), 0);
function bloco(titulo, valor, linhas) { const s = el('section', null, 'grupo'), h = el('h3'), k = el('div', null, 'k lista'); h.append(el('span', titulo), el('span', valor)); k.append(...linhas); s.append(h, k); return s; }
function linha(nome, sub, valor, tags, fn) { const b = el('button', null, 'r'), i = el('span'); i.append(el('b', nome), el('div', sub, 's')); tags.forEach(t => i.append(el('span', t, 'tag'))); b.append(i, el('b', valor)); b.onclick = fn; return b; }
const dia = s => { const [y, m, d] = s.split('-').map(Number); return cap(new Date(y, m - 1, d).toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' })); };
function grupos(a) {
  const g = new Map, key = d => grp === 'cat' ? d.cat : grp === 'tipo' ? tipo(d) : grp === 'nome' ? d.nome || 'Sem nome' : d.data; for (const d of a) { const k = key(d); g.has(k) ? g.get(k).push(d) : g.set(k, [d]); }
  return [...g].sort(([a], [b]) => grp === 'data' ? (a < b ? 1 : -1) : a.localeCompare(b, 'pt')).map(([k, x]) => bloco(grp === 'data' ? dia(k) : k, eur(S(x, 'total')), x.map(d => linha(d.nome || 'Sem nome', [grp !== 'data' && pt(d.data), !venda(d) && grp !== 'cat' && d.cat, grp !== 'tipo' && tipo(d)].filter(Boolean).join(' · '), eur(d.total == null ? null : d.tipo === 'NC' ? -Math.abs(d.total) : d.total), marcas(d), () => abrirDoc(d)))));
}
function render() {
  $('tnome').textContent = P.triNome(tri); const a = doTri(), de = a.filter(d => !venda(d)), ve = a.filter(venda), sum = $('tsum'); sum.replaceChildren();
  for (const [v, t] of [[eur(S(de, 'total')), 'despesas'], [eur(S(de, 'iva')), 'IVA das despesas'], ...(ve.length ? [[eur(S(ve, 'total')), 'serviços prestados']] : []), [a.length, a.length === 1 ? 'documento' : 'documentos']]) { const x = el('div'); x.append(el('strong', v), el('span', t)); sum.append(x); }
  const n = docs.filter(d => d.origem === 'iphone' && !d.exportado).length; $('exp').textContent = n ? `Exportar para o Mac (${n})` : 'Exportar tudo outra vez'; $('exp').disabled = !docs.length;
  $('grupos').replaceChildren(...[['data', 'Dia'], ['cat', 'Categoria'], ['tipo', 'Tipo'], ['nome', 'Loja']].map(([k, t]) => { const b = el('button', t); b.setAttribute('aria-pressed', grp === k); b.onclick = () => { grp = k; render(); }; return b; }));
  const f = P.emFalta(docs.filter(d => !venda(d)), tri, P.today()); $('falta').replaceChildren(...(f.length ? [Object.assign(el('p', 'Costumas ter fatura e ainda falta: ' + f.map(x => `${x.nome} (${mesNome(x.mes)})`).join(', ') + '.', 'k')) ] : []));
  const q = busca.toLowerCase(), v = a.filter(d => !q || [d.nome, d.nif, d.numero, d.cat, d.nota, tipo(d), pt(d.data), cv(d.total)].join(' ').toLowerCase().includes(q)), l = $('list'); l.replaceChildren();
  if (!v.length) l.append(el('p', a.length ? 'Nada encontrado.' : 'Ainda não há faturas neste trimestre.', 'k s'));
  else { const vd = v.filter(d => !venda(d)), vv = v.filter(venda), w = el('div', null, 'lados'); for (const [t, x] of [['Despesas', vd], ['Serviços prestados', vv]]) if (x.length) { const c = el('div'); if (vv.length) c.append(el('h2', t)); c.append(...grupos(x)); w.append(c); } l.append(w); }
  $('envio').hidden = !a.length; const rv = a.filter(d => d.rever).length, sn = a.filter(semNif).length;
  $('chk').replaceChildren(...[rv ? `${rv} por rever` : 'Tudo revisto', cfg.nif ? sn ? `${sn} sem o teu NIF: pergunta à contabilidade se contam` : 'Nenhuma sem o teu NIF' : 'Indica o teu NIF nas Definições para ver as que não o têm', a.some(d => d.talvez) && 'Há documentos que podem ser repetidos'].filter(Boolean).map(t => el('li', t)));
}
const mexe = n => { const [y, q] = [+tri.slice(0, 4), +tri.slice(-1)], i = y * 4 + q - 1 + n; tri = `${Math.floor(i / 4)}-T${i % 4 + 1}`; render(); };
$('tprev').onclick = () => mexe(-1); $('tnext').onclick = () => mexe(1); $('busca').oninput = e => { busca = e.target.value.trim(); render(); };
document.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { aba = b.dataset.aba; say(''); home(); });

/* Formulário de fatura */
const opt = (s, xs, v) => { s.replaceChildren(...xs.map(([k, t]) => { const o = el('option', t); o.value = k; return o; })); s.value = v; };
const DF = ['nome', 'data', 'total', 'iva', 'tipo', 'cat', 'nif', 'nifCliente', 'nota'];
function formDoc(d, novo) {
  edit = { d, novo }; const cats = P.CATS.includes(d.cat) ? P.CATS : [...P.CATS, d.cat], tp = Object.entries(P.TIPOS).filter(([k]) => k !== 'RG' || d.tipo === 'RG'); if (!P.TIPOS[d.tipo]) tp.push([d.tipo, d.tipo]);
  opt($('d-cat'), cats.map(c => [c, c]), d.cat); opt($('d-tipo'), tp, d.tipo); for (const k of DF) if (!['cat', 'tipo'].includes(k)) $('d-' + k).value = ['total', 'iva'].includes(k) ? cv(d[k]) : d[k] || '';
  $('dtit').textContent = novo ? 'Está certo?' : 'Fatura'; const av = [semNif(d) && 'Esta fatura não tem o teu NIF. Se ainda estás na loja, pede para a corrigirem.', d.anulado && 'O código QR diz que este documento foi anulado.', d.talvez && 'Pode ser repetida: vê se já a tinhas.', edit.novo && shot?.qr?.texto && 'Estes dados foram lidos do texto e podem ter erros. Confirma todos.', edit.novo && !shot?.qr && 'Não consegui ler os dados. Escreve-os a partir do talão.', d.rever && 'Confirma os dados desta fatura.'].filter(Boolean).join(' '); $('davi').textContent = av; $('davi').hidden = !av;
  $('derr').hidden = true; $('ddel').textContent = 'Apagar'; for (const b of ['dver', 'ddel']) $(b).hidden = novo; $('dmuda').hidden = novo || !tel; $('doutra').hidden = !novo; show('doc');
  if (novo && !d.nome && shot?.nomeP) { $('d-nome').placeholder = 'A procurar o nome…'; const e = edit; shot.nomeP.then(n => { if (edit === e) { $('d-nome').placeholder = ''; if (n && !$('d-nome').value) $('d-nome').value = n; } }); } else $('d-nome').placeholder = '';
}
const abrirDoc = d => { say(''); formDoc(d, false); };
async function gravarDoc() {
  const erro = t => { $('derr').textContent = t; $('derr').hidden = false; return false; }, v = Object.fromEntries(DF.map(k => [k, $('d-' + k).value.trim()])), { d, novo } = edit;
  const n = { ...d, ...v, total: P.num(v.total), iva: P.num(v.iva), nif: v.nif.replace(/\D/g, ''), nifCliente: v.nifCliente.replace(/\D/g, ''), rever: false };
  if (!P.okDate(n.data)) return erro('Indica a data.'); if (n.total == null && n.tipo !== 'EX') return erro('Indica o total.');
  if (novo) { const r = P.repetida(n, docs); if (r === 'certa') return erro('Já tens esta fatura guardada.'); n.talvez = r === 'talvez'; } else n.talvez = false;
  delete n.anulado; if (novo) n.bytes = ficheiro(); try { await put('docs', n); } catch (e) { return erro(e.message); }
  guardarSempre(); tri = P.tri(n.data); await load(); say(`Guardada no ${P.triNome(tri)}.` + (n.talvez ? ' Pode ser repetida: vê se já a tinhas.' : '') + (!novo && tel && n.exportado ? ' Já a tinhas exportado: faz a mesma correção no Mac.' : '')); return true;
}
$('v-doc').onsubmit = e => { e.preventDefault(); run(async () => { if (await gravarDoc()) home(); })(); };
$('doutra').onclick = () => { if (busy) return; const p = run(async () => { if (await gravarDoc()) { home(); abrirCam(); } })(); return p; };
$('dver').onclick = () => run(() => partilhar(fich(edit.d)))();
$('ddel').onclick = run(async () => { if ($('ddel').textContent === 'Apagar') { $('ddel').textContent = 'Apagar de vez?'; return; } const x = edit.d.id; await tx(['docs'], o => { o.delete(x); }); await load(); home(); say('Fatura apagada.'); });
$('dmuda').onclick = run(async () => { const d = edit.d; if (d.total == null) throw Error('Indica primeiro o total e guarda.'); const n = { id: d.id, data: d.data, valor: d.total, cat: { 'Refeições': 'Alimentação', 'Combustível': 'Transportes', 'Transportes e portagens': 'Transportes', 'Água, luz e renda': 'Casa' }[d.cat] || 'Outros', desc: d.nome, bytes: d.bytes, ext: d.ext, nif: d.nif, orig: { ...d, bytes: null } }; await tx(['docs', 'pess'], (a, b) => { a.delete(d.id); b.put(n); }); await load(); aba = 'pess'; mes = n.data.slice(0, 7); renderP(); home(); say('Passou para as despesas pessoais.' + (d.exportado ? ' Como já a tinhas exportado, apaga-a também no Mac.' : '')); });

/* Pessoal */
const catsP = () => [...new Set([...P.PCATS, ...(cfg.pcats || []), ...pess.map(d => d.cat)])];
const totM = m => pess.filter(d => d.data.startsWith(m)).reduce((t, d) => t + d.valor, 0);
function renderP() {
  $('mnome').textContent = `${cap(mesNome(mes))} de ${mes.slice(0, 4)}`; const a = pess.filter(d => d.data.startsWith(mes)).sort((x, y) => x.data < y.data ? 1 : x.data > y.data ? -1 : 0), t = totM(mes), m0 = P.mes(mes, -1), t0 = totM(m0), df = Math.round((t - t0) * 100) / 100;
  $('mtot').textContent = eur(t); $('mdif').textContent = !t0 ? `Sem despesas em ${mesNome(m0)} para comparar` : !df ? `Igual a ${mesNome(m0)}` : `${df > 0 ? 'Mais' : 'Menos'} ${eur(Math.abs(df))} do que em ${mesNome(m0)}`;
  const by = {}; for (const d of a) by[d.cat] = (by[d.cat] || 0) + d.valor; const o = Object.entries(by).sort((x, y) => y[1] - x[1]), mx = Math.max(...o.map(x => x[1]), .01), w = $('onde'); w.replaceChildren(el('b', 'Para onde foi'));
  if (!o.length) w.append(el('p', 'Ainda não há despesas neste mês. Adiciona a primeira à mão ou com uma foto.', 's'));
  for (const [c, v] of o) { const x = el('div', null, 'barra'), l = el('div'), i = el('i'), s = el('span'); l.append(el('span', `${c} · ${Math.round(v / (t || 1) * 100)}%`), el('b', eur(v))); s.style.width = Math.max(1, v / mx * 100) + '%'; i.append(s); x.append(l, i); w.append(x); }
  $('pexp').hidden = !pess.some(d => d.data.startsWith(mes.slice(0, 4))); { const v = $('pper').value.length === 4; opt($('pper'), [[mes, `${cap(mesNome(mes))} de ${mes.slice(0, 4)}`], [mes.slice(0, 4), `Ano de ${mes.slice(0, 4)}`]], v ? mes.slice(0, 4) : mes); }
  const g = new Map; for (const d of a) g.has(d.data) ? g.get(d.data).push(d) : g.set(d.data, [d]);
  $('plist').replaceChildren(...[...g].map(([k, x]) => bloco(dia(k), eur(x.reduce((s, d) => s + d.valor, 0)), x.map(d => linha(d.desc || d.cat, [d.desc && d.cat, d.rec && recs.some(r => r.id === d.rec) && 'todos os meses', d.bytes && 'com talão'].filter(Boolean).join(' · '), eur(d.valor), [], () => formPes(d, false))))));
}
const doPer = () => { const p = $('pper').value || mes; return pess.filter(d => d.data.startsWith(p)).sort((a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : 0); }, nomePer = () => { const p = $('pper').value; return p.length === 4 ? p : `${mesNome(p)} de ${p.slice(0, 4)}`; };
$('pcsv').onclick = run(async () => { const a = doPer(); if (!a.length) throw Error('Não há despesas neste período.'); await entregar(new File([emCSV([['Data', 'Categoria', 'Descrição', 'Valor'], ...a.map(d => [pt(d.data), d.cat, d.desc, cv(d.valor)])])], `Despesas_pessoais_${$('pper').value}.csv`, { type: 'text/csv' }), dito('Ficheiro da lista')); });
$('ppdf').onclick = run(async () => { const a = doPer(); if (!a.length) throw Error('Não há despesas neste período.'); say('A criar o resumo…'); await entregar(new File([await pdfPess(a, cap(nomePer()), $('pper').value.length === 4)], `Despesas_pessoais_${$('pper').value}.pdf`, { type: 'application/pdf' }), dito('Resumo em PDF')); });
async function pdfPess(a, titulo, ano) {
  const L = await script('vendor/pdf-lib.min.js', 'PDFLib'), { rgb } = L, out = await L.PDFDocument.create(), R = await out.embedFont('Helvetica'), B = await out.embedFont('Helvetica-Bold'), W = 595, H = 842, ink = rgb(.05, .05, .05), gray = rgb(.4, .4, .4), w = rgb(1, 1, 1), or = rgb(1, .35, .12), soma = x => x.reduce((t, d) => t + d.valor, 0), tot = soma(a);
  const T = (t, x, y, f, s, m, c = ink) => { t = ans(t); if (f.widthOfTextAtSize(t, s) > m) { while (t && f.widthOfTextAtSize(t + '…', s) > m) t = t.slice(0, -1); t += '…'; } p.drawText(t, { x, y, size: s, font: f, color: c }); }, D = (t, x, y, f, s = 10) => { t = ans(t); p.drawText(t, { x: x - f.widthOfTextAtSize(t, s), y, size: s, font: f, color: ink }); };
  let p = out.addPage([W, H]), y = H - 175; const cabe = n => { if (y - n < 40) { p = out.addPage([W, H]); y = H - 50; } };
  p.drawRectangle({ x: 0, y: H - 135, width: W, height: 135, color: rgb(.03, .03, .03) }); T('Despesas pessoais', 30, H - 50, B, 20, 500, w); T(titulo, 30, H - 72, R, 13, 500, w); T(eur(tot), 30, H - 114, B, 28, 500, w);
  const barras = (t, g) => { cabe(60); T(t, 30, y, B, 14, 500); y -= 24; const mx = Math.max(...g.map(x => x[1])); for (const [n, v] of g) { cabe(26); T(n, 30, y, R, 10, 140); p.drawRectangle({ x: 180, y: y - 1, width: Math.max(2, 230 * v / mx), height: 9, color: or }); D(`${Math.round(v / tot * 100)}%`, 455, y, R); D(eur(v), 565, y, B); y -= 21; } y -= 14; };
  const por = k => { const o = new Map; for (const d of a) o.set(k(d), (o.get(k(d)) || 0) + d.valor); return [...o]; }; barras('Para onde foi', por(d => d.cat).sort((x, y) => y[1] - x[1])); if (ano) barras('Mês a mês', por(d => d.data.slice(0, 7)).sort().map(([m, v]) => [cap(mesNome(m)), v]));
  cabe(60); T('Todas as despesas', 30, y, B, 14, 500); y -= 22; for (const d of a) { cabe(20); T(pt(d.data), 30, y, R, 10, 70); T(d.desc || d.cat, 105, y, R, 10, 230); T(d.desc ? d.cat : '', 345, y, R, 10, 130, gray); D(eur(d.valor), 565, y, R); y -= 18; }
  out.setTitle(ans(`Despesas pessoais ${titulo}`)); return out.save();
}
$('mprev').onclick = () => { mes = P.mes(mes, -1); renderP(); }; $('mnext').onclick = () => { mes = P.mes(mes, 1); renderP(); };
function chipsP() { $('pcats').replaceChildren(...[...catsP(), '+ Nova'].map(c => { const b = el('button', c); b.type = 'button'; b.setAttribute('aria-pressed', c === pcat); b.onclick = () => { pcat = c; chipsP(); if (c === '+ Nova') $('p-nova').focus(); }; return b; })); $('lnova').hidden = pcat !== '+ Nova'; }
function formPes(d, novo) {
  edit = { p: d, novo }; say(''); pcat = d.cat || 'Alimentação'; chipsP(); $('p-nova').value = ''; $('p-valor').value = cv(d.valor); $('p-data').value = d.data; $('p-desc').value = d.desc || ''; $('p-rep').checked = !!d.rec && recs.some(r => r.id === d.rec);
  $('ptit').textContent = novo ? 'Nova despesa pessoal' : 'Despesa pessoal'; $('perr').hidden = true; $('pdel').textContent = 'Apagar'; $('pdel').hidden = novo; $('pver').hidden = novo || !d.bytes; $('pmuda').hidden = novo || !d.bytes; $('poutra').hidden = !novo; show('pes'); if (novo && d.valor == null) $('p-valor').focus();
}
const novaPes = () => formPes({ id: id(), data: P.today(), valor: null, cat: 'Alimentação', desc: '' }, true); $('padd').onclick = novaPes;
async function gravarPes() {
  const erro = t => { $('perr').textContent = t; $('perr').hidden = false; return false; }, { p, novo } = edit, valor = P.num($('p-valor').value), data = $('p-data').value, nova = $('p-nova').value.trim(), cat = pcat === '+ Nova' ? nova : pcat;
  if (valor == null || valor <= 0) return erro('Indica o valor.'); if (!P.okDate(data)) return erro('Indica a data.'); if (!cat) return erro('Escreve o nome da categoria.');
  const n = { ...p, valor, data, cat, desc: $('p-desc').value.trim() }, rep = $('p-rep').checked, r = recs.find(x => x.id === p.rec); if (p.comFoto) { n.bytes = ficheiro(); delete n.comFoto; }
  let nr = null, del = null;
  if (rep && !r) { nr = { id: 'r' + id(), dia: +data.slice(8), ultimo: data.slice(0, 7), valor, cat, desc: n.desc }; n.rec = nr.id; } else if (rep && r) nr = { ...r, valor, cat, desc: n.desc, dia: +data.slice(8) }; else if (r) { del = r.id; }
  try { await tx(['pess', 'recs', 'cfg'], (a, b, c) => { a.put(n); if (nr) b.put(nr); if (del) b.delete(del); if (pcat === '+ Nova' && !catsP().includes(cat)) c.put({ ...cfg, id: 'main', pcats: [...(cfg.pcats || []), cat] }); }); } catch (e) { return erro(e.message); }
  if (p.comFoto) guardarSempre(); persistir(); mes = data.slice(0, 7); await load(); say(`${eur(valor)} em ${cat}.` + (rep && !r ? ' Entra sozinha todos os meses, quando abrires a app.' : '')); return true;
}
$('v-pes').onsubmit = e => { e.preventDefault(); run(async () => { if (await gravarPes()) home(); })(); };
$('poutra').onclick = run(async () => { if (await gravarPes()) novaPes(); });
$('pver').onclick = () => run(() => partilhar(fich({ ...edit.p, nome: edit.p.desc || edit.p.cat })))();
$('pdel').onclick = run(async () => { if ($('pdel').textContent === 'Apagar') { $('pdel').textContent = 'Apagar de vez?'; return; } const x = edit.p; await tx(['pess'], o => { o.delete(x.id); }); await load(); home(); say('Despesa apagada.' + (recs.some(r => r.id === x.rec) ? ' Continua a repetir-se nos próximos meses. Para parar, abre outra igual e desliga a repetição.' : '')); });
$('pmuda').onclick = run(async () => { const p = edit.p, n = { nome: p.desc, tipo: 'FT', cat: 'Outros', nif: p.nif || '', nifCliente: '', numero: '', atcud: '', iva: null, nota: '', origem: 'iphone', exportado: false, ...p.orig, id: p.id, data: p.data, total: p.valor, bytes: p.bytes, ext: p.ext, rever: !p.orig }; if (P.repetida(n, docs) === 'certa') throw Error('Essa fatura já está no Trabalho.'); await tx(['pess', 'docs'], (a, b) => { a.delete(p.id); b.put(n); }); await load(); aba = 'trab'; tri = P.tri(n.data); render(); home(); say('Passou para as faturas de trabalho.'); });

/* Ficheiros */
const nomeF = d => `${d.data}_${(d.nome || 'fatura').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'fatura'}_${d.id.slice(-5)}.${d.ext}`;
const fich = d => new File([d.bytes], nomeF(d), { type: d.ext === 'pdf' ? 'application/pdf' : 'image/jpeg' });
async function partilhar(f) {
  if (tel && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return 'partilhado'; } catch (e) { if (e.name === 'AbortError') return 'cancelado'; if (e.name === 'NotAllowedError') return 'toque'; } }
  const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return 'guardado';
}
// O iPhone só abre a partilha logo após um toque: se o ficheiro demorou, pede outro toque
async function entregar(f, fim) { const r = await partilhar(f); if (r === 'toque') say(`${f.name} está pronto.`, 0, 'Partilhar', async () => fim(await partilhar(f))); else await fim(r); }
const dito = t => r => say(r === 'cancelado' ? 'Partilha cancelada.' : r === 'partilhado' ? `${t} partilhado.` : `${t} guardado nas transferências${tel ? '. Abre a app Ficheiros para o enviares.' : '.'}`, r === 'cancelado');
const persistir = () => navigator.storage?.persist?.().catch(() => { });

/* Foto, PDF e código QR */
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
function corte(src, max, x = 0, y = 0, w = src.width, h = src.height) { const k = Math.min(1, max / Math.max(w, h)), c = canvas(w * k, h * k), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, x, y, w, h, 0, 0, c.width, c.height); return c; }
async function imagem(f) { const u = URL.createObjectURL(f), i = new Image; i.src = u; try { await i.decode(); const k = Math.min(1, 4032 / Math.max(i.naturalWidth, i.naturalHeight)), c = canvas(i.naturalWidth * k, i.naturalHeight * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c; } catch { throw Error(`Não consegui abrir ${f.name || 'esta foto'}.`); } finally { URL.revokeObjectURL(u); } }
async function paginas(bytes) {
  const L = await import('./vendor/pdf.min.mjs'); L.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.mjs', location.href).href; const out = []; let t;
  try { t = L.getDocument({ data: bytes.slice(), isEvalSupported: false }); const d = await t.promise; for (let i = 1; i <= Math.min(3, d.numPages); i++) { const p = await d.getPage(i), v = p.getViewport({ scale: 2200 / Math.max(...p.view.slice(2)) }), c = canvas(v.width, v.height); await p.render({ canvas: c, viewport: v }).promise; out.push(c); } }
  catch (e) { throw Error(e?.name === 'PasswordException' ? 'Este PDF tem palavra-passe. Guarda uma cópia sem ela.' : 'Não consegui abrir este PDF.'); } finally { t?.destroy?.(); } return out;
}
const scr = {}, script = (src, g, cors) => scr[src] ??= new Promise((ok, no) => { if (window[g]) return ok(window[g]); const s = document.createElement('script'); s.src = src; if (cors) s.crossOrigin = 'anonymous'; s.onload = () => ok(window[g]); s.onerror = () => { delete scr[src]; no(Error('Falta uma parte da app. Liga-te à internet e tenta outra vez.')); }; document.head.append(s); });
const jsqr = () => script('https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js', 'jsQR', true);
// Leitor principal: ZXing. Se não carregar, usa o leitor antigo.
const ZX = 'https://cdn.jsdelivr.net/npm/zxing-wasm@3.1.3/dist/';
let zxP; const zxing = () => zxP ??= script(ZX + 'iife/reader/index.js', 'ZXingWASM', true).then(z => { z.prepareZXingModule({ overrides: { locateFile: (p, pre) => p.endsWith('.wasm') ? ZX + 'reader/' + p : pre + p } }); return z; }).catch(e => { zxP = null; throw e; });
const px = c => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
const zonas = c => { const W = c.width, H = c.height, t = []; for (const y of [.5, .25, 0]) for (const x of [.2, 0, .4]) t.push([2000, W * x, H * y, W * .6, H * .5]); return t; };
async function lerQR(c) {
  let leu = false;
  try { const z = await zxing(); for (const a of [[2000], [4032], [1100], ...zonas(c)]) { const x = await z.readBarcodes(px(corte(c, ...a)), { formats: ['QRCode'], tryHarder: true, maxNumberOfSymbols: 4 }); leu = true; for (const b of x) { const r = P.parseQR(b.text); if (r) return r; } } } catch { }
  try { if ('BarcodeDetector' in window) for (const x of await new BarcodeDetector({ formats: ['qr_code'] }).detect(c)) { const r = P.parseQR(x.rawValue); if (r) return r; } } catch { }
  try { const q = await jsqr(); leu = true; for (const a of [[1000], [1700]]) { await new Promise(r => setTimeout(r)); const d = px(corte(c, ...a)), r = P.parseQR(q(d.data, d.width, d.height)?.data); if (r) return r; } } catch { }
  return leu ? null : { semRede: true };
}
// Leitura do texto no próprio aparelho, quando não há QR
let ocrP; const ocr = () => ocrP ??= script('https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js', 'Tesseract', true).then(T => T.createWorker('por')).catch(e => { ocrP = null; throw e; });
async function lerTexto(c) {
  const k = corte(c, 2200), g = k.getContext('2d', { willReadFrequently: true }), d = g.getImageData(0, 0, k.width, k.height), a = d.data, h = new Uint32Array(256);
  for (let i = 0; i < a.length; i += 4) { const v = a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11 | 0; a[i] = v; h[v]++; } let lo = 0, hi = 255, n = 0; const lim = a.length / 4 * .02; while (lo < 254 && (n += h[lo]) < lim) lo++; n = 0; while (hi > lo + 1 && (n += h[hi]) < lim) hi--;
  for (let i = 0; i < a.length; i += 4) a[i] = a[i + 1] = a[i + 2] = (a[i] - lo) * 255 / (hi - lo); g.putImageData(d, 0, 0);
  const vai = ocr().then(w => w.recognize(k, {}, { text: true, blocks: true })).then(r => { let m = null; for (const b of r.data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) (m ??= new Map).set(l.text.trim(), l.confidence); return P.parseTexto(r.data.text, cfg.nif || '', P.today(), m); }), t = new Promise((_, no) => setTimeout(() => no(Error('tempo')), 60000)); return Promise.race([vai, t]).catch(() => null);
}
const conhecida = nif => nif && docs.filter(d => d.nif === nif && d.nome).sort((a, b) => a.id < b.id ? 1 : -1)[0];
function dados(q, ext, origem) { q ||= {}; const k = venda(q) ? null : conhecida(q.nif); return { id: id(), nome: k?.nome || q.nome || '', data: q.data || P.today(), total: q.total ?? null, iva: q.iva ?? null, nif: q.nif || '', nifCliente: q.nifCliente || '', tipo: q.tipo || 'FT', numero: q.numero || '', atcud: q.atcud || '', cat: venda(q) ? 'Outros' : k?.cat || 'Outros', nota: '', ext, origem, exportado: origem !== 'iphone' }; }
const ficheiro = () => shot.pdf || (shot.ext === 'pdf' ? P.pdf(shot.jpg, shot.w, shot.h) : shot.jpg);
const guardarSempre = () => { if (shot?.sempre) { shot.sempre = false; cfg.formato = shot.ext; put('cfg', { ...cfg, id: 'main' }).catch(() => { }); } persistir(); };
async function jpeg(c) { const p = corte(c, 1900), b = await new Promise(r => p.toBlob(r, 'image/jpeg', .82)); if (!b) throw Error('Não consegui preparar a foto.'); return { jpg: new Uint8Array(await b.arrayBuffer()), w: p.width, h: p.height, blob: b }; }
async function foto(f, lido) {
  say('');
  if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) { const pdf = new Uint8Array(await f.arrayBuffer()); let q = null; const pg = await paginas(pdf), t1 = pg[0]; for (const c of pg) { q = await lerQR(c); if (q && !q.semRede) break; q = null; } if (!q && t1) { say('A ler o texto do PDF…'); const x = await lerTexto(t1); if (x?.algo) q = x; say(''); } shot = { pdf, ext: 'pdf', qr: q }; return seguinte(); }
  const c = await imagem(f), j = await jpeg(c); if (shot?.url) URL.revokeObjectURL(shot.url); const s = shot = { ...j, url: URL.createObjectURL(j.blob), qr: lido || null };
  $('pv').src = s.url; $('sempre').checked = false; $('qr').className = 'k'; $('qr').textContent = 'À procura do código QR…'; for (const b of ['aspdf', 'asjpg', 'sempre']) $(b).closest('label,button').hidden = !!cfg.formato; show('ask');
  const diz = (t, ok) => { if (s === shot) { $('qr').className = 'k ' + (ok == null ? '' : ok ? 'ok' : 'bad'); $('qr').textContent = t; } };
  s.espera = (async () => {
    const r = lido || await lerQR(c); if (s !== shot) return;
    if (r && !r.semRede) { s.qr = r; const sn = semNif(r) && aba === 'trab'; diz(`Código QR lido: ${eur(r.total)}, ${pt(r.data)}.` + (sn ? ' Não tem o teu NIF: pede para corrigirem antes de saíres.' : ''), !sn); if (!venda(r) && !conhecida(r.nif)) s.nomeP = lerTexto(c).then(x => x?.nome || ''); return; }
    diz('Não encontrei o código QR. A ler o texto do talão… Da primeira vez pode demorar um minuto.'); const x = await lerTexto(c); if (s !== shot) return;
    if (x?.mesa) return diz('Isto parece ser a consulta de mesa, que não é a fatura. Pede a fatura antes de saíres.', false);
    if (x?.algo) { s.qr = x; diz(`Li no texto: ${[x.total != null && eur(x.total), x.data && pt(x.data), x.nif && 'NIF ' + x.nif].filter(Boolean).join(', ')}. Confirma os dados a seguir.`, true); }
    else diz(r?.semRede && !x ? 'A leitura precisa de internet na primeira vez. Podes escrever os dados.' : 'Não consegui ler o talão. Repete a foto mais perto, com boa luz, ou escreve os dados.', false);
  })();
  if (cfg.formato) { await s.espera; if (s === shot && !$('v-ask').hidden) { s.ext = cfg.formato; seguinte(); } }
}
function seguinte() { const d = dados(shot.qr, shot.ext, 'iphone'); if (shot.qr?.anulado) d.anulado = true; if (aba === 'pess') { const { data, nif, ext, nome, total } = d, u = pess.find(x => nif && x.nif === nif); formPes({ id: d.id, data, valor: total, cat: u?.cat || 'Alimentação', desc: u?.desc || nome, nif, ext, comFoto: true, ...(shot.qr && { orig: { ...d, anulado: undefined } }) }, true); } else formDoc(d, true); }
const escolher = ext => async () => { const s = shot; if (s.ocup) return; s.ocup = true; $('aspdf').disabled = $('asjpg').disabled = true; try { await s.espera; } catch { } s.ocup = false; $('aspdf').disabled = $('asjpg').disabled = false; if (s !== shot || $('v-ask').hidden) return; s.ext = ext; s.sempre = $('sempre').checked; seguinte(); };
$('aspdf').onclick = escolher('pdf'); $('asjpg').onclick = escolher('jpg');
$('cam').onclick = $('pcam').onclick = () => abrirCam(); $('again').onclick = () => { qrLido = shot?.qr && !shot.qr.texto ? shot.qr : null; $('fcam').click(); }; $('gal').onclick = () => $('fgal').click();
$('fcam').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const q = qrLido; qrLido = null; fecharCam(); const vai = () => busy ? setTimeout(vai, 100) : run(foto)(f, q); vai(); };
$('fgal').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length === 1) run(foto)(f[0]); else if (f.length) run(lote)(f, 'iphone'); };
document.querySelectorAll('.cancel').forEach(b => b.onclick = () => { fecharCam(); qrLido = null; home(); });

/* Código QR em direto pela câmara */
let qrLido = null, cam = null;
function fecharCam() { if (!cam) return; cam.fim = true; cam.st?.getTracks().forEach(t => t.stop()); $('vid').srcObject = null; cam = null; }
async function abrirCam() {
  fecharCam(); say(''); qrLido = null; const c = cam = { fim: false }, diz = (t, k = '') => { $('cmsg').textContent = t; $('cmsg').className = 'k ' + k; };
  $('vbox').hidden = false; $('cluz').hidden = true; $('cfoto').textContent = 'Fotografar sem ler o QR'; diz('A abrir a câmara…'); show('cam');
  try { if (!navigator.mediaDevices?.getUserMedia) throw Error(); const st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } }); if (c.fim) return st.getTracks().forEach(t => t.stop()); c.st = st; $('vid').srcObject = st; await $('vid').play(); }
  catch (e) { if (c.fim) return; $('vbox').hidden = true; return diz(e.name === 'NotAllowedError' ? 'A app não tem acesso à câmara. Podes fotografar na mesma, ou autorizar a câmara quando o iPhone voltar a perguntar.' : 'Não consegui abrir a câmara em direto. Fotografa o talão normalmente.', 'bad'); }
  const tr = c.st.getVideoTracks()[0]; try { const k = tr.getCapabilities?.() || {}; if (k.zoom?.max >= 2) await tr.applyConstraints({ advanced: [{ zoom: 2 }] }); if (k.torch) { $('cluz').hidden = false; let on = false; $('cluz').textContent = 'Ligar a luz'; $('cluz').onclick = () => { on = !on; tr.applyConstraints({ advanced: [{ torch: on }] }).catch(() => { }); $('cluz').textContent = on ? 'Desligar a luz' : 'Ligar a luz'; }; } } catch { }
  diz('Põe o QR dentro do quadrado, a um palmo de distância. Lê sozinho.'); const v = $('vid'), t0 = Date.now(); let z = null, q = null, i = 0;
  try { z = await zxing(); } catch { try { q = await jsqr(); } catch { if (!c.fim) diz('O leitor de QR não carregou. Vê a ligação à internet ou fotografa sem o QR.', 'bad'); return; } }
  while (!c.fim) {
    await new Promise(r => setTimeout(r, 120)); if (c.fim || !v.videoWidth) continue; const W = v.videoWidth, H = v.videoHeight, l = Math.min(W, H) * (i++ % 3 ? .8 : 1), k = canvas(Math.min(l, 1100), Math.min(l, 1100)); k.getContext('2d', { willReadFrequently: true }).drawImage(v, (W - l) / 2, (H - l) / 2, l, l, 0, 0, k.width, k.height); const d = px(k); let ts = [];
    try { ts = z ? (await z.readBarcodes(d, { formats: ['QRCode'], tryHarder: true, maxNumberOfSymbols: 2 })).map(x => x.text) : [q(d.data, d.width, d.height)?.data]; } catch (e) { if (!q) { try { z = null; q = await jsqr(); } catch { diz('O leitor de QR falhou. Fotografa sem o QR.', 'bad'); return; } } }
    if (c.fim) return; const r = ts.map(P.parseQR).find(Boolean);
    if (r) { qrLido = r; fecharCam(); const sn = aba === 'trab' && semNif(r); $('vbox').hidden = true; $('cluz').hidden = true; diz(`Código QR lido: ${eur(r.total)}, ${pt(r.data)}.` + (sn ? ' Não tem o teu NIF: pede para corrigirem antes de saíres.' : ' Agora fotografa o talão inteiro.'), sn ? 'bad' : 'ok'); $('cfoto').textContent = 'Fotografar o talão inteiro'; return; }
    if (ts.some(Boolean)) diz('Este QR não é o da fatura. Procura o que está junto ao ATCUD.'); else if (Date.now() - t0 > 12000) diz('Ainda não consegui ler. Estica o talão, afasta um pouco e evita sombras, ou fotografa sem o QR.');
  }
}
$('cfoto').onclick = () => $('fcam').click();
$('bteste').onclick = run(async () => {
  const t = $('tres'); t.hidden = false; t.textContent = 'A testar…'; const i = new Image; i.src = 'teste-qr.png'; await i.decode(); const c = canvas(i.naturalWidth, i.naturalHeight); c.getContext('2d').drawImage(i, 0, 0); const d = px(c), o = [];
  for (const [n, f] of [['Leitor principal', async () => (await (await zxing()).readBarcodes(d, { formats: ['QRCode'], tryHarder: true }))[0]?.text], ['Leitor de reserva', async () => (await jsqr())(d.data, d.width, d.height)?.data]]) { try { o.push(`${n}: ${P.parseQR(await f())?.total === 12.3 ? 'funciona' : 'abriu, mas não leu'}`); } catch (e) { o.push(`${n}: falhou (${String(e?.message || e).slice(0, 90)})`); } }
  o.push(`Câmara em direto: ${navigator.mediaDevices?.getUserMedia ? 'disponível' : 'não disponível'}`); t.textContent = o.join('. ') + '.';
});

/* Vários ficheiros de uma vez */
async function lote(fs, origem) {
  let ok = 0, rep = 0, rev = 0; const onde = {}, erros = [];
  for (const [i, f] of fs.entries()) {
    say(`A ler ${i + 1} de ${fs.length}…`);
    try {
      const pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name); let bytes, q = null, ext;
      if (pdf) { bytes = new Uint8Array(await f.arrayBuffer()); ext = 'pdf'; const pg = await paginas(bytes); for (const c of pg) { q = await lerQR(c); if (q && !q.semRede) break; q = null; } if (!q) q = await lerTexto(pg[0]); }
      else { const c = await imagem(f), j = await jpeg(c); q = await lerQR(c); if (!q || q.semRede) q = await lerTexto(c); ext = cfg.formato || 'pdf'; bytes = ext === 'pdf' ? P.pdf(j.jpg, j.w, j.h) : j.jpg; }
      if (q && !q.algo && q.texto) q = null; const d = { ...dados(q, ext, origem), bytes }, r = P.repetida(d, docs); if (q && r === 'certa') { rep++; continue; } d.talvez = !!q && r === 'talvez'; d.rever = !q || !!q.texto || !d.nome || d.total == null || !!q.anulado; if (d.rever) rev++; 
      if (!d.nome && !q) d.nome = f.name.replace(/\.\w+$/, '').slice(0, 60); await put('docs', d); docs.push(d); ok++; tri = P.tri(d.data); onde[tri] = (onde[tri] || 0) + 1;
    } catch (e) { erros.push(`${f.name}: ${e.message}`); }
  }
  persistir(); await load(); say([`${ok} ${ok === 1 ? 'documento guardado' : 'documentos guardados'}` + (ok ? ': ' + Object.entries(onde).map(([t, n]) => `${n} no ${P.triNome(t)}`).join(', ') : '') + '.', rep && `${rep} já cá ${rep === 1 ? 'estava' : 'estavam'}.`, rev && `${rev} por rever: abre e completa os dados.`, ...erros].filter(Boolean).join(' '), erros.length);
}

/* iPhone → Mac e cópias de segurança */
const pacote = (meta, files) => P.zip([{ name: 'papelada.json', data: P.enc.encode(JSON.stringify({ app: 'papelada', versao: 2, ...meta })) }, ...files]);
const semB = ({ bytes, ...m }) => ({ ...m, ...(bytes && { ficheiro: nomeF({ nome: m.desc || m.cat, ...m }) }) }), junta = a => a.filter(d => d.bytes).map(d => ({ name: semB(d).ficheiro, data: d.bytes }));
const zipF = (n, z) => new File([z], `${n} ${P.today()}.zip`, { type: 'application/zip' });
$('exp').onclick = run(async () => {
  const novas = docs.filter(d => d.origem === 'iphone' && !d.exportado), a = novas.length ? novas : docs;
  await entregar(zipF('Papelada', pacote({ faturas: a.map(semB) }, junta(a))), async r => { if (r === 'cancelado') return say('Exportação cancelada. As faturas continuam por exportar.', 1); await put('docs', ...novas.map(d => ({ ...d, exportado: true }))); await load(); say(r === 'partilhado' ? `${a.length} ${a.length === 1 ? 'fatura exportada' : 'faturas exportadas'}. Confirma no Mac que chegaram.` : 'Ficheiro guardado nas transferências. Abre a app Ficheiros e envia-o por AirDrop.'); });
});
$('bk-trab').onclick = run(() => entregar(zipF('Papelada copia faturas', pacote({ conteudo: 'trabalho', faturas: docs.map(semB) }, junta(docs))), dito('Ficheiro da cópia')));
$('bk-pess').onclick = run(() => entregar(zipF('Papelada copia pessoal', pacote({ conteudo: 'pessoal', despesas: pess.map(semB), repetidas: recs, categorias: cfg.pcats || [] }, junta(pess))), dito('Ficheiro da cópia')));
const TX = (v, n = 200) => typeof v === 'string' ? v.slice(0, n) : '', NM = v => typeof v === 'number' && Number.isFinite(v) ? v : null, ID = v => /^[a-z0-9]{6,40}$/.test(v), EXT = v => ['pdf', 'jpg'].includes(v);
function limpaDoc(m, bytes) { if (!bytes || !m || !P.okDate(m.data) || !ID(m.id) || !EXT(m.ext) || (NM(m.total) == null && !m.rever && m.tipo !== 'EX')) return null; return { id: m.id, nome: TX(m.nome), data: m.data, total: NM(m.total), iva: NM(m.iva), nif: TX(m.nif), nifCliente: TX(m.nifCliente), tipo: TX(m.tipo, 4) || 'FT', numero: TX(m.numero), atcud: TX(m.atcud), cat: TX(m.cat, 60) || 'Outros', nota: TX(m.nota, 500), rever: !!m.rever, ext: m.ext, bytes }; }
async function importar(f) {
  if (f.size > 1500 * 1048576) throw Error('Este ficheiro é demasiado grande.'); const z = P.unzip(await f.arrayBuffer()); let j; try { j = JSON.parse(new TextDecoder().decode(z.get('papelada.json'))); } catch { } if (j?.app !== 'papelada') throw Error('Este ficheiro não foi criado pela Papelada.');
  if (j.conteudo === 'pessoal') {
    const nv = [], tem = new Set(pess.map(d => d.id)); for (const m of Array.isArray(j.despesas) ? j.despesas : []) { if (!m || !ID(m.id) || tem.has(m.id) || !P.okDate(m.data) || !(NM(m.valor) > 0)) continue; const b = z.get(TX(m.ficheiro)), o = b && m.orig ? limpaDoc(m.orig, b) : null; nv.push({ id: m.id, data: m.data, valor: m.valor, cat: TX(m.cat, 60) || 'Outros', desc: TX(m.desc), nif: TX(m.nif), ...(ID(m.rec) && { rec: m.rec }), ...(b && EXT(m.ext) && { bytes: b, ext: m.ext }), ...(o && { orig: { ...o, bytes: null, origem: 'iphone', exportado: false } }) }); }
    const nr = (Array.isArray(j.repetidas) ? j.repetidas : []).filter(r => r && ID(r.id) && !recs.some(x => x.id === r.id) && /^\d{4}-(0[1-9]|1[0-2])$/.test(r.ultimo) && r.dia >= 1 && r.dia <= 31 && NM(r.valor) > 0).map(r => ({ id: r.id, ultimo: r.ultimo, dia: Math.floor(r.dia), valor: r.valor, cat: TX(r.cat, 60) || 'Outros', desc: TX(r.desc) }));
    const c = { ...cfg, id: 'main', pcats: [...new Set([...(cfg.pcats || []), ...(Array.isArray(j.categorias) ? j.categorias : []).map(x => TX(x, 30)).filter(Boolean)])] }; await tx(['pess', 'recs', 'cfg'], (a, b, o) => { nv.forEach(d => a.put(d)); nr.forEach(d => b.put(d)); o.put(c); }); await load(); return say(`${nv.length} despesas pessoais recuperadas.`);
  }
  if (!Array.isArray(j.faturas)) throw Error('Este ficheiro não foi criado pela Papelada.'); const copia = j.conteudo === 'trabalho', novas = [], onde = {}; let rep = 0, falhas = 0, tv = 0;
  for (const m of j.faturas) { const d = limpaDoc(m, z.get(TX(m?.ficheiro))); if (!d) { falhas++; continue; } d.origem = copia && ['iphone', 'mac'].includes(m.origem) ? m.origem : 'importada'; d.exportado = copia ? !!m.exportado : true; const r = P.repetida(d, [...docs, ...novas]); if (r === 'certa') { rep++; continue; } d.talvez = r === 'talvez'; if (d.talvez) tv++; novas.push(d); const t = P.tri(d.data); onde[t] = (onde[t] || 0) + 1; }
  await put('docs', ...novas); persistir(); const ts = Object.keys(onde).sort(); if (ts.length) tri = ts.at(-1); await load();
  say([`${novas.length} ${novas.length === 1 ? 'fatura nova' : 'faturas novas'}` + (novas.length ? ': ' + ts.map(t => `${onde[t]} no ${P.triNome(t)}`).join(', ') : '') + '.', rep && `${rep} já cá ${rep === 1 ? 'estava' : 'estavam'}.`, tv && `${tv} para confirmares se ${tv === 1 ? 'é repetida' : 'são repetidas'}.`, falhas && `${falhas} não ${falhas === 1 ? 'foi lida' : 'foram lidas'}.`].filter(Boolean).join(' '), falhas);
}
const recebe = run(async fs => { const z = fs.filter(f => /\.zip$/i.test(f.name)), o = fs.filter(f => !/\.zip$/i.test(f.name) && (f.type === 'application/pdf' || /\.pdf$/i.test(f.name) || f.type.startsWith('image/'))); if (!z.length && !o.length) throw Error('Escolhe um ficheiro da Papelada, um PDF ou uma foto.'); for (const f of z) await importar(f); if (o.length) await lote(o, tel ? 'iphone' : 'mac'); if (!$('v-cfg').hidden) home(); });
$('drop').onclick = $('bk-in').onclick = () => $('fzip').click(); $('fzip').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) recebe(f); };
addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('on'); }); addEventListener('dragleave', () => $('drop').classList.remove('on')); addEventListener('drop', e => { e.preventDefault(); $('drop').classList.remove('on'); const f = [...e.dataTransfer.files]; if (f.length) recebe(f); });

/* Envio à contabilidade */
const WIN = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ', ans = s => [...String(s ?? '').normalize('NFC').replace(/\s/g, ' ')].map(c => { const n = c.codePointAt(0); return (n > 31 && n < 127) || (n > 160 && n < 256) || WIN.includes(c) ? c : '?'; }).join('');
async function pdfTri(ds) {
  const L = await script('vendor/pdf-lib.min.js', 'PDFLib'), { rgb } = L, out = await L.PDFDocument.create(), R = await out.embedFont('Helvetica'), B = await out.embedFont('Helvetica-Bold'), W = 595, H = 842, ink = rgb(.07, .1, .2), blue = rgb(.03, .03, .03), gray = rgb(.35, .4, .52), w = rgb(1, 1, 1), falhas = []; let lg = null; try { lg = await out.embedPng(await (await fetch('logo.png')).arrayBuffer()); } catch { }
  const fit = (t, f, s, m) => { t = ans(t); if (f.widthOfTextAtSize(t, s) <= m) return t; while (t && f.widthOfTextAtSize(t + '…', s) > m) t = t.slice(0, -1); return t + '…'; }, T = (p, t, x, y, f, s, m, c = ink) => p.drawText(fit(t, f, s, m), { x, y, size: s, font: f, color: c }), D = (p, t, x, y, f) => { t = ans(t); p.drawText(t, { x: x - f.widthOfTextAtSize(t, 9), y, size: 9, font: f, color: ink }); };
  const n1 = 25, n2 = 31, nI = 1 + Math.max(0, Math.ceil((ds.length - n1) / n2)), idx = Array.from({ length: nI }, () => out.addPage([W, H])), pag = [];
  for (const [i, d] of ds.entries()) {
    say(`A juntar ${i + 1} de ${ds.length}…`); pag.push(out.getPageCount() + 1); const cab = `${i + 1}. ${pt(d.data)} · ${d.nome || 'Sem nome'} · ${tipo(d)} ${d.numero || ''} · ${eur(d.total)}`;
    try { if (d.ext === 'pdf') { const s = await L.PDFDocument.load(d.bytes); for (const p of await out.copyPages(s, s.getPageIndices())) out.addPage(p); } else { const im = await out.embedJpg(d.bytes), p = out.addPage([W, H]), k = Math.min((W - 50) / im.width, (H - 85) / im.height); T(p, cab, 25, H - 28, B, 9.5, W - 50); p.drawImage(im, { x: (W - im.width * k) / 2, y: H - 45 - im.height * k, width: im.width * k, height: im.height * k }); } }
    catch { falhas.push(i + 1); const p = out.addPage([W, H]); T(p, cab, 25, H - 28, B, 9.5, W - 50); T(p, 'Não foi possível juntar este ficheiro. Segue à parte.', 25, H - 60, R, 12, W - 50); }
  }
  let n = 0; const de = ds.filter(d => !venda(d)), ve = ds.filter(venda);
  idx.forEach((p, i) => {
    let y = H - 40; if (!i) { p.drawRectangle({ x: 0, y: H - 150, width: W, height: 150, color: blue }); if (lg) p.drawImage(lg, { x: 425, y: H - 74, width: 145, height: 145 * lg.height / lg.width }); T(p, 'Documentos para a contabilidade', 25, H - 48, B, 20, 380, w); T(p, P.triNome(tri), 25, H - 72, R, 14, 545, w); T(p, [cfg.nome, cfg.nif && 'NIF ' + cfg.nif].filter(Boolean).join(' · '), 25, H - 92, R, 11, 545, w); T(p, `${ds.length} documentos · Despesas ${eur(S(de, 'total'))} · IVA ${eur(S(de, 'iva'))}${ve.length ? ` · Serviços ${eur(S(ve, 'total'))}` : ''}`, 25, H - 126, B, 12, 545, w); y = H - 178; }
    T(p, 'Data', 48, y, B, 9, 60, gray); T(p, 'Nome e documento', 108, y, B, 9, 180, gray); T(p, 'Categoria', 300, y, B, 9, 90, gray); D(p, 'IVA', 455, y, B); D(p, 'Total', 525, y, B); D(p, 'Pág.', 570, y, B); y -= 21;
    for (let c = 0; c < (i ? n2 : n1) && n < ds.length; c++, n++) { const d = ds[n], g = d.tipo === 'NC' ? -1 : 1; T(p, String(n + 1), 25, y, R, 9, 22); T(p, pt(d.data), 48, y, R, 9, 58); T(p, d.nome || 'Sem nome', 108, y, B, 9.5, 185); T(p, [d.nif && 'NIF ' + d.nif, tipo(d), d.numero, d.nota].filter(Boolean).join(' · '), 108, y - 10, R, 7.5, 185, gray); T(p, venda(d) ? 'Serviço prestado' : d.cat, 300, y, R, 8.5, 98); if (d.iva != null) D(p, eur(g * Math.abs(d.iva)), 455, y, R); if (d.total != null) D(p, eur(g * Math.abs(d.total)), 525, y, B); D(p, String(pag[n]), 570, y, R); y -= 24; }
  }); return { data: await out.save(), falhas, pags: out.getPageCount() };
}
const ordem = () => { const a = doTri(); return [...a.filter(d => !venda(d)), ...a.filter(venda)]; };
$('bpdf').onclick = run(async () => { const r = await pdfTri(ordem()), mb = r.data.length / 1048576; await entregar(new File([r.data], `Contabilidade_${tri}.pdf`, { type: 'application/pdf' }), x => { dito(`PDF com ${r.pags} páginas (${mb.toFixed(1).replace('.', ',')} MB)`)(x); if (r.falhas.length) say(`Os documentos n.º ${r.falhas.join(', ')} não entraram no PDF. Envia-os à parte.`, 1); }); });
const cel = v => { let s = String(v ?? ''); if (/^[=+\-@\t]/.test(s) && !/^-?[\d.,]+$/.test(s)) s = "'" + s; return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }, emCSV = r => '\ufeff' + r.map(l => l.map(cel).join(';')).join('\r\n');
function csv(ds) { const m = (d, k) => d[k] == null ? '' : cv((d.tipo === 'NC' ? -1 : 1) * Math.abs(d[k])); return emCSV([['N.º', 'Data', 'Nome', 'NIF de quem emitiu', 'NIF do cliente', 'Tipo', 'Número', 'ATCUD', 'Categoria', 'IVA', 'Total', 'Despesa ou serviço', 'Nota'], ...ds.map((d, i) => [i + 1, pt(d.data), d.nome, d.nif, d.nifCliente, tipo(d), d.numero, d.atcud, venda(d) ? '' : d.cat, m(d, 'iva'), m(d, 'total'), venda(d) ? 'Serviço' : 'Despesa', d.nota])]); }
async function emPDF(d) { if (d.ext === 'pdf') return d.bytes; const u = URL.createObjectURL(new Blob([d.bytes], { type: 'image/jpeg' })), i = new Image; i.src = u; try { await i.decode(); return P.pdf(d.bytes, i.naturalWidth, i.naturalHeight); } finally { URL.revokeObjectURL(u); } }
$('bsep').onclick = run(async () => {
  const a = ordem(), dois = a.some(venda), us = { d: new Set, s: new Set }, fs = [], falhas = []; for (const [i, d] of a.entries()) { say(`A preparar ${i + 1} de ${a.length}…`); const v = venda(d), n = P.nomeEnvio(d, us[v ? 's' : 'd']); try { fs.push({ name: (dois ? v ? 'Servicos prestados/' : 'Despesas/' : '') + n, data: await emPDF(d) }); } catch { falhas.push(d.nome || pt(d.data)); } }
  const n = fs.length; fs.push({ name: `Lista_${tri}.csv`, data: P.enc.encode(csv(a)) }); await entregar(new File([P.zip(fs)], `Contabilidade_${tri}_separados.zip`, { type: 'application/zip' }), r => { dito(`Ficheiro com ${n} ${n === 1 ? 'PDF' : 'PDF separados'} e a lista`)(r); if (falhas.length) say(`Não consegui juntar: ${falhas.join(', ')}. Envia à parte.`, 1); });
});
$('bcsv').onclick = run(() => entregar(new File([csv(ordem())], `Contabilidade_${tri}.csv`, { type: 'text/csv' }), dito('Ficheiro da lista')));
$('bpasta').hidden = !window.showDirectoryPicker;
$('bpasta').onclick = run(async () => { let h; try { h = await showDirectoryPicker({ id: 'papelada', mode: 'readwrite' }); } catch (e) { if (e.name === 'AbortError') return; throw Error('O Chrome não deixou abrir essa pasta.'); } const a = ordem(), t = await h.getDirectoryHandle(tri, { create: true }); for (const d of a) { const p = await t.getDirectoryHandle(venda(d) ? 'Serviços prestados' : 'Despesas', { create: true }), w = await (await p.getFileHandle(nomeF(d), { create: true })).createWritable(); await w.write(d.bytes); await w.close(); } say(`${a.length} ficheiros guardados na pasta ${tri}.`); });

/* Definições */
$('bcfg').onclick = () => { say(''); $('c-nif').value = cfg.nif || ''; $('c-nome').value = cfg.nome || ''; $('c-formato').value = cfg.formato || ''; $('cerr').hidden = true; show('cfg'); };
$('v-cfg').onsubmit = e => { e.preventDefault(); run(async () => { const nif = $('c-nif').value.replace(/\D/g, ''); if (nif && !P.nifOk(nif)) { $('cerr').textContent = 'Este NIF não é válido. Confirma os 9 dígitos.'; $('cerr').hidden = false; return; } cfg = { ...cfg, id: 'main', nif, nome: $('c-nome').value.trim(), formato: $('c-formato').value }; await put('cfg', cfg); await load(); home(); say('Definições guardadas.'); })(); };

/* Atualizações: o iPhone pode manter a app antiga aberta durante dias */
const VERSAO = 7;
async function ultima() { const r = await fetch(`versao.json?t=${Date.now()}`, { cache: 'no-store' }); if (!r.ok) throw Error(); return (await r.json()).v; }
async function atualizar() { try { await (await navigator.serviceWorker?.getRegistration())?.update(); for (const k of await caches.keys()) if (/^papelada-\d+$/.test(k)) await caches.delete(k); } catch { } location.replace(`./?a=${Date.now()}`); }
let avisada = 0;
async function verVersao() { try { const v = await ultima(); if (v > VERSAO && v !== avisada && !busy && ['v-trab', 'v-pess'].some(x => !$(x).hidden)) { avisada = v; say(`Há uma versão nova da Papelada (${v}). As tuas faturas mantêm-se.`, 0, 'Atualizar', atualizar); } } catch { } }
$('batual').onclick = run(async () => { let v; try { v = await ultima(); } catch { throw Error('Não consegui verificar. Vê a ligação à internet.'); } if (v > VERSAO) await atualizar(); else say(`Já tens a versão mais recente (${VERSAO}).`); });

$('inst').hidden = !(/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (cam) { fecharCam(); $('vbox').hidden = true; $('cmsg').textContent = 'A câmara parou. Cancela e abre outra vez, ou fotografa sem o QR.'; } } else if (!busy && ['v-trab', 'v-pess'].some(v => !$(v).hidden)) { load().catch(() => { }); verVersao(); } });
load().then(() => { home(); setTimeout(verVersao, 2500); if (!cfg.nif) say('Indica o teu NIF para a app avisar quando uma fatura não o tem.', 0, 'Indicar NIF', () => $('bcfg').click()); }).catch(() => say('Não consegui abrir os dados neste browser. Não uses uma janela privada.', 1));
zxing().catch(() => { });
