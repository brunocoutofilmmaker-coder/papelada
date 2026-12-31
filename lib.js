// Funções sem ecrã: código QR das faturas, PDF, ZIP e valores.
'use strict';
const P = {};
P.enc = new TextEncoder();

P.num = v => {
  let s = String(v ?? '').replace(/[^\d,.\-]/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
};
P.okDate = s => {
  if (!/^\d{4}-\d\d-\d\d$/.test(s || '')) return false;
  const [y, m, d] = s.split('-').map(Number), x = new Date(y, m - 1, d);
  return y > 2000 && y < 2100 && x.getMonth() === m - 1 && x.getDate() === d;
};
P.today = () => {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
P.tri = s => { const [y, m] = s.split('-').map(Number); return `${y}-T${Math.floor((m - 1) / 3) + 1}`; };
P.triNome = t => `${t.slice(-1)}.º trimestre de ${t.slice(0, 4)}`;

// Código QR das faturas portuguesas (Portaria 195/2020)
P.parseQR = t => {
  if (!/^A:\d{9}\*/.test(t || '')) return null;
  const o = {};
  for (const p of t.split('*')) { const i = p.indexOf(':'); if (i > 0) o[p.slice(0, i)] = p.slice(i + 1); }
  if (!/^\d{8}$/.test(o.F || '') || o.O == null) return null;
  const data = `${o.F.slice(0, 4)}-${o.F.slice(4, 6)}-${o.F.slice(6)}`;
  if (!P.okDate(data)) return null;
  return { nif: o.A, nifCliente: o.B || '', tipo: o.D || '', data, numero: o.G || '', atcud: o.H || '',
    iva: P.num(((Number(o.N) || 0) - (Number(o.M) || 0)).toFixed(2)), total: P.num(o.O) };
};

// Nome de ficheiro legível e sem repetições: 2026-10-12_Restaurante_25,00.pdf
P.nomeEnvio = (d, usados) => {
  const n = (d.nome || 'Sem nome').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'Sem-nome', b = [d.data, n, d.total == null ? '' : (d.tipo === 'NC' ? '-' : '') + Math.abs(d.total).toFixed(2).replace('.', ',')].filter(Boolean).join('_');
  let f = b + '.pdf', i = 2; while (usados.has(f.toLowerCase())) f = `${b}_${i++}.pdf`; usados.add(f.toLowerCase()); return f;
};
P.join = parts => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0; for (const p of parts) { out.set(p, i); i += p.length; }
  return out;
};

// PDF A4 de uma página com uma foto JPEG
P.pdf = (jpg, w, h) => {
  const W = 595, H = 842, k = Math.min((W - 40) / w, (H - 40) / h), f = n => n.toFixed(2);
  const draw = `q ${f(w * k)} 0 0 ${f(h * k)} ${f((W - w * k) / 2)} ${f((H - h * k) / 2)} cm /I Do Q`;
  const parts = [], off = []; let len = 0;
  const add = x => { const b = typeof x === 'string' ? P.enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, ...x) => { off[n] = len; add(`${n} 0 obj\n`); x.forEach(add); add('\nendobj\n'); };
  add('%PDF-1.4\n');
  obj(1, '<</Type/Catalog/Pages 2 0 R>>');
  obj(2, '<</Type/Pages/Kids[3 0 R]/Count 1>>');
  obj(3, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>`);
  obj(4, `<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`, jpg, '\nendstream');
  obj(5, `<</Length ${draw.length}>>\nstream\n${draw}\nendstream`);
  const x = len;
  add('xref\n0 6\n0000000000 65535 f \n' + [1, 2, 3, 4, 5].map(n => String(off[n]).padStart(10, '0') + ' 00000 n \n').join(''));
  add(`trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return P.join(parts);
};

const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
P.crc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };

// ZIP sem compressão: fotos e PDF já vêm comprimidos
P.zip = files => {
  const parts = [], dir = []; let off = 0;
  for (const { name, data } of files) {
    const nm = P.enc.encode(name), crc = P.crc(data), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x21, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true);
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(14, 0x21, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    parts.push(new Uint8Array(h.buffer), nm, data); dir.push(new Uint8Array(c.buffer), nm);
    off += 30 + nm.length + data.length;
  }
  const d = P.join(dir), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, d.length, true); e.setUint32(16, off, true);
  return P.join([...parts, d, new Uint8Array(e.buffer)]);
};
P.unzip = buf => {
  const b = new Uint8Array(buf), v = new DataView(b.buffer, b.byteOffset, b.length), out = new Map(), bad = () => { throw Error('Este ficheiro não foi criado pela Papelada ou está estragado.'); };
  let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) bad();
  try {
    let p = v.getUint32(e + 16, true);
    for (let n = v.getUint16(e + 10, true); n; n--) {
      if (v.getUint32(p, true) !== 0x02014b50 || v.getUint16(p + 10, true) !== 0) bad();
      const size = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
      const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl)), s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), data = b.slice(s, s + size);
      if (data.length !== size || P.crc(data) !== v.getUint32(p + 16, true)) bad();
      out.set(name, data); p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
  } catch { bad(); }
  return out;
};

// Igual pelo ATCUD, ou "talvez igual" pelo NIF/nome, data e total
P.repetida = (d, all) => {
  for (const x of all) {
    if (x.id === d.id || (/-/.test(d.atcud || '') && x.atcud === d.atcud && x.nif === d.nif)) return 'certa';
  }
  return all.some(x => x.data === d.data && x.total === d.total && !(x.atcud && d.atcud) && ((d.nif && x.nif === d.nif) || (d.nome || '').toLowerCase() === (x.nome || '').toLowerCase())) ? 'talvez' : '';
};
P.nifOk = s => { if (!/^\d{9}$/.test(s || '')) return false; let t = 0; for (let i = 0; i < 8; i++) t += s[i] * (9 - i); const r = 11 - t % 11; return +s[8] === (r > 9 ? 0 : r); };
P.TIPOS = { FT: 'Fatura', FR: 'Fatura-recibo', FS: 'Fatura simplificada', NC: 'Nota de crédito', ND: 'Nota de débito', RC: 'Recibo', RG: 'Recibo', GT: 'Guia de transporte', PF: 'Fatura pró-forma', EX: 'Extrato bancário', OU: 'Outro documento' };
P.CATS = ['Combustível', 'Refeições', 'Transportes e portagens', 'Alojamento', 'Comunicações', 'Software e subscrições', 'Material de escritório', 'Água, luz e renda', 'Mercadorias', 'Serviços externos', 'Equipamento', 'Viatura', 'Seguros, bancos e taxas', 'Outros'];
P.PCATS = ['Alimentação', 'Casa', 'Farmácia', 'Transportes', 'Lazer', 'Outros'];
// Recibos, guias e pró-formas não somam; notas de crédito descontam
const SEM = new Set(['RC', 'RG', 'GT', 'GR', 'PF', 'OR', 'EX', 'CM', 'CC']);
P.soma = (d, k) => SEM.has(d.tipo) ? 0 : (d.tipo === 'NC' ? -1 : 1) * Math.abs(d[k] || 0);
P.mes = (ym, n) => { const i = +ym.slice(0, 4) * 12 + +ym.slice(5, 7) - 1 + n; return `${Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`; };
// Despesas repetidas que já deviam ter entrado até hoje
P.repetir = (r, hoje) => {
  const out = []; let u = r.ultimo;
  for (let m = P.mes(u, 1), i = 0; m <= hoje.slice(0, 7) && i < 120; m = P.mes(m, 1), i++) {
    const fim = new Date(+m.slice(0, 4), +m.slice(5), 0).getDate(), data = `${m}-${String(Math.min(r.dia, fim)).padStart(2, '0')}`;
    if (data > hoje) break;
    out.push({ id: `${r.id}m${m.replace('-', '')}`, data, valor: r.valor, cat: r.cat, desc: r.desc, rec: r.id }); u = m;
  }
  return { novas: out, ultimo: u };
};
// Fornecedores habituais sem fatura num mês já terminado do trimestre
P.emFalta = (ds, tri, hoje) => {
  const q = +tri.slice(-1), ms = [2, 1, 0].map(i => `${tri.slice(0, 4)}-${String(q * 3 - i).padStart(2, '0')}`).filter(m => m < hoje.slice(0, 7)), by = {}, out = [];
  for (const d of ds) if (d.nif && !SEM.has(d.tipo)) (by[d.nif] ??= { n: d.nome, m: new Set }).m.add(d.data.slice(0, 7));
  for (const k in by) for (const m of ms) if (!by[k].m.has(m) && [1, 2, 3].filter(i => by[k].m.has(P.mes(m, -i))).length >= 2) out.push({ nome: by[k].n || k, mes: m });
  return out;
};

// Texto lido da foto (sem QR): devolve só o que reconhece, para a pessoa confirmar
P.parseTexto = (txt, meu = '', hoje = P.today(), conf = null) => {
  const ls = String(txt || '').split('\n').map(l => l.trim()).filter(Boolean), low = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), all = low(ls.join('\n'));
  const o = { texto: true, nif: '', nifCliente: '', data: '', total: null, iva: null, nome: '', tipo: 'FT', numero: '', atcud: '' };
  o.mesa = /consulta de mesa|nao serve de fatura|nao serve como fatura|documento de conferencia/.test(all);
  if (/nota de credito/.test(all)) o.tipo = 'NC'; else if (/fatura simplificada|fact?ura simplif/.test(all)) o.tipo = 'FS'; else if (/fatura[ \-\/]*recibo/.test(all)) o.tipo = 'FR';
  const p = n => String(n).padStart(2, '0'), min = `${+hoje.slice(0, 4) - 3}-01-01`;
  for (const m of all.matchAll(/\b(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})\b|\b(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4}|\d{2})\b/g)) {
    const d = m[1] ? `${m[1]}-${p(m[2])}-${p(m[3])}` : `${m[6].length === 2 ? '20' + m[6] : m[6]}-${p(m[5])}-${p(m[4])}`;
    if (P.okDate(d) && d <= hoje && d >= min) { o.data = d; break; }
  }
  const nifs = [];
  for (const l of ls) { const t = low(l), com = /nif|nipc|contrib|n\.? ?i\.? ?f/.test(t); if (!com && /tel|tlm|fax|movel/.test(t)) continue; for (const m of l.matchAll(/(?<!\d)(\d{3})[ .]?(\d{3})[ .]?(\d{3})(?!\d)/g)) { const n = m[1] + m[2] + m[3]; if (P.nifOk(n) && !nifs.some(x => x.n === n)) nifs.push({ n, com }); } }
  if (nifs.some(x => x.n === meu)) o.nifCliente = meu; else if (nifs.some(x => x.n === '999999990')) o.nifCliente = '999999990';
  const em = nifs.filter(x => x.n !== '999999990' && x.n !== meu); o.nif = (em.find(x => x.com) || em[0])?.n || '';
  const din = l => [...l.matchAll(/(?<![\d,.])(\d{1,3}(?:[ .]\d{3})+|\d{1,6})\s?[,.]\s?(\d{2})(?![\d%])/g)].filter(m => !/^\s*%/.test(l.slice(m.index + m[0].length))).map(m => Number(m[1].replace(/[ .]/g, '') + '.' + m[2]));
  const cand = [];
  ls.forEach((l, i) => {
    const t = low(l).replace(/0/g, 'o'), v = din(l); if (/total/.test(t) && /iva|imposto/.test(t) && !/c\/ ?iva|com iva|iva incl/.test(t)) { if (v.length && o.iva == null) o.iva = v.at(-1); return; }
    if (!/t[o]ta[l1i]|a pagar/.test(t) || /sub ?-?total|iliquido|descont|poupan|artigos|liquido/.test(t)) return;
    const x = v.length ? v.at(-1) : din(ls[i + 1] || '')[0]; if (x != null) cand.push({ x, f: /pagar|pago|eur|€|document/.test(low(l)) ? 1 : 0 });
  });
  if (cand.length) { const f = cand.filter(c => c.f); o.total = Math.max(...(f.length ? f : cand).map(c => c.x)); }
  if (o.iva != null && (o.total == null || o.iva > o.total * .2)) o.iva = null;
  // Nome da loja: só com sinais claros. Um nome errado dá mais trabalho do que um campo vazio.
  const cand2 = ls.slice(0, 10).filter(l => { const t = low(l), w = l.match(/\p{L}{3,}/gu) || []; return w.length && w.join('').length >= 5 && (l.match(/[\p{L}\d &.,'\-]/gu) || []).length / l.length > .92 && !/fatura|factura|original|duplicado|nif|contrib|\brua\b|avenida|\bav\.|largo|praca|estrada|telef|\btel\b|www|http|@|capital|bem.?vindo|obrigad|consulta|cliente|data|hora|mesa|\d{4}-\d{3}/.test(t); });
  const emp = l => /\b(lda|l\.da|unipessoal|s\.? ?a\.?|sa|limitada)\b\.?|restaurante|cafe|pastelaria|farmacia|supermercad|hipermercad|padaria|tasca|cervejaria|talho|hotel|posto/.test(low(l));
  const seg = l => conf ? (conf.get(l) ?? 0) : 0, bom = cand2.find(l => emp(l) && (!conf || seg(l) >= 60)) || (conf && cand2.find(l => seg(l) >= 85));
  o.nome = (bom || '').replace(/^[^\p{L}\d]+|[^\p{L}\d.]+$/gu, '').slice(0, 60);
  o.algo = !!(o.data || o.nif) || o.total != null; return o;
};
if (typeof module !== 'undefined') module.exports = P;
