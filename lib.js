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
if (typeof module !== 'undefined') module.exports = P;
