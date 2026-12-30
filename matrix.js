// Operasi matriks dengan pecahan eksak. Tidak memerlukan paket tambahan.
class Fraction {
  constructor(n, d = 1n) {
    if (d === 0n) throw new Error('Penyebut tidak boleh nol.');
    if (d < 0n) { n = -n; d = -d; }
    let a = n < 0n ? -n : n, b = d;
    while (b !== 0n) [a, b] = [b, a % b];
    this.n = n / a;
    this.d = d / a;
  }
  add(b) { return new Fraction(this.n * b.d + b.n * this.d, this.d * b.d); }
  sub(b) { return new Fraction(this.n * b.d - b.n * this.d, this.d * b.d); }
  mul(b) { return new Fraction(this.n * b.n, this.d * b.d); }
  div(b) { return new Fraction(this.n * b.d, this.d * b.n); }
  get zero() { return this.n === 0n; }
  toString() { return this.d === 1n ? String(this.n) : `${this.n}/${this.d}`; }
}

const ZERO = new Fraction(0n);
const ONE = new Fraction(1n);

function parseFraction(value) {
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new Error('Setiap sel harus berisi angka.');
  }
  const text = String(value).trim().replace(',', '.');
  if (!text || text.length > 24) throw new Error('Isi setiap sel dengan angka maksimal 24 karakter.');
  if (/^[+-]?\d+\s*\/\s*[+-]?\d+$/.test(text)) {
    const [n, d] = text.split('/').map(s => BigInt(s.trim()));
    return new Fraction(n, d);
  }
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) {
    throw new Error('Gunakan bilangan bulat, desimal, atau pecahan seperti 1/2.');
  }
  const negative = text.startsWith('-');
  const unsigned = text.replace(/^[+-]/, '');
  const [whole, decimal = ''] = unsigned.split('.');
  const n = BigInt((whole || '0') + decimal) * (negative ? -1n : 1n);
  return new Fraction(n, 10n ** BigInt(decimal.length));
}

function readMatrix(raw, maxRows, maxCols) {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > maxRows ||
      !Array.isArray(raw[0]) || raw[0].length < 1 || raw[0].length > maxCols) {
    throw new Error(`Ukuran matriks harus 1–${maxRows} baris dan 1–${maxCols} kolom.`);
  }
  const cols = raw[0].length;
  return raw.map((row, i) => {
    if (!Array.isArray(row) || row.length !== cols) throw new Error('Jumlah kolom setiap baris harus sama.');
    return row.map((value, j) => {
      try { return parseFraction(value); }
      catch (error) { throw new Error(`Baris ${i + 1}, kolom ${j + 1}. ${error.message}`); }
    });
  });
}

function serialize(matrix) { return matrix.map(row => row.map(String)); }
function copy(matrix) { return matrix.map(row => row.slice()); }
function record(steps, label, matrix) {
  steps.push({ label, matrix: serialize(matrix) });
}

// Batas kolom pivot memudahkan reduksi [A | I] tanpa memutar kolom identitas.
function reduce(matrix, pivotLimit = matrix[0].length) {
  const a = copy(matrix), steps = [], pivots = [];
  let r = 0;
  record(steps, 'Matriks awal', a);
  for (let c = 0; c < pivotLimit && r < a.length; c++) {
    let p = r;
    while (p < a.length && a[p][c].zero) p++;
    if (p === a.length) continue;
    if (p !== r) {
      [a[p], a[r]] = [a[r], a[p]];
      record(steps, `Tukar B${r + 1} dan B${p + 1}`, a);
    }
    const pivot = a[r][c];
    if (pivot.toString() !== '1') {
      a[r] = a[r].map(v => v.div(pivot));
      record(steps, `B${r + 1} ← B${r + 1} ÷ (${pivot})`, a);
    }
    for (let i = 0; i < a.length; i++) {
      if (i === r || a[i][c].zero) continue;
      const factor = a[i][c];
      a[i] = a[i].map((v, j) => v.sub(factor.mul(a[r][j])));
      record(steps, `B${i + 1} ← B${i + 1} − (${factor}) B${r + 1}`, a);
    }
    pivots.push(c);
    r++;
  }
  return { matrix: a, steps, pivots };
}

function determinant(matrix) {
  const a = copy(matrix), steps = [];
  let det = ONE;
  let swaps = 0;
  const pivots = [];
  record(steps, 'Matriks awal', a);
  for (let c = 0; c < a.length; c++) {
    let p = c;
    while (p < a.length && a[p][c].zero) p++;
    if (p === a.length) return { value: '0', steps, note: 'Ada kolom tanpa pivot. Determinan bernilai nol.' };
    if (p !== c) {
      [a[p], a[c]] = [a[c], a[p]];
      det = ZERO.sub(det);
      swaps++;
      record(steps, `Tukar B${c + 1} dan B${p + 1}; tanda determinan berubah`, a);
    }
    const pivot = a[c][c];
    pivots.push(String(pivot));
    det = det.mul(pivot);
    for (let i = c + 1; i < a.length; i++) {
      if (a[i][c].zero) continue;
      const factor = a[i][c].div(pivot);
      a[i] = a[i].map((v, j) => v.sub(factor.mul(a[c][j])));
      record(steps, `B${i + 1} ← B${i + 1} − (${factor}) B${c + 1}`, a);
    }
  }
  return { value: String(det), steps, swaps, pivots, note: 'Kalikan elemen diagonal matriks segitiga atas dan perhitungkan tanda pertukaran baris.' };
}

function linearExpression(constant, terms) {
  let out = String(constant);
  for (const [coefficient, name] of terms) {
    if (coefficient.zero) continue;
    const negative = coefficient.n < 0n;
    const magnitude = negative ? ZERO.sub(coefficient) : coefficient;
    const term = magnitude.toString() === '1' ? name : `(${magnitude})${name}`;
    if (out === '0') out = (negative ? '−' : '') + term;
    else out += (negative ? ' − ' : ' + ') + term;
  }
  return out;
}

function solveSystem(matrix) {
  const n = matrix[0].length - 1;
  const reduced = reduce(matrix);
  const a = reduced.matrix;
  const inconsistent = a.some(row => row.slice(0, n).every(v => v.zero) && !row[n].zero);
  const common = { matrix: serialize(a), steps: reduced.steps };
  if (inconsistent) return { ...common, kind: 'none', note: 'Ada baris 0 = c dengan c ≠ 0. Sistem tidak memiliki solusi.' };
  const pivots = reduced.pivots.filter(c => c < n);
  const free = Array.from({ length: n }, (_, i) => i).filter(i => !pivots.includes(i));
  const parameters = free.map((col, i) => ({ col, name: `t${i + 1}` }));
  const solutions = Array.from({ length: n }, (_, col) => {
    const r = pivots.indexOf(col);
    if (r < 0) return parameters.find(p => p.col === col).name;
    return linearExpression(a[r][n], parameters.map(p => [ZERO.sub(a[r][p.col]), p.name]));
  });
  return { ...common, kind: free.length ? 'infinite' : 'unique', solutions,
    parameters: parameters.map(p => p.name),
    note: free.length ? 'Variabel bebas dapat mengambil nilai real apa pun.' : 'Setiap variabel memiliki satu nilai yang unik.' };
}

function calculate(operation, raw) {
  if (!['rref', 'det', 'inverse', 'system'].includes(operation)) throw new Error('Operasi tidak dikenal.');
  const matrix = readMatrix(raw, 6, operation === 'system' ? 7 : 6);
  const rows = matrix.length, cols = matrix[0].length;
  if (operation === 'system' && cols < 2) throw new Error('SPL memerlukan minimal satu variabel dan satu kolom konstanta.');
  if ((operation === 'det' || operation === 'inverse') && rows !== cols) {
    throw new Error('Determinan dan invers memerlukan matriks persegi.');
  }
  if (operation === 'rref') {
    const result = reduce(matrix);
    return { matrix: serialize(result.matrix), steps: result.steps, rank: result.pivots.length, note: 'Matriks eselon baris tereduksi.' };
  }
  if (operation === 'det') return determinant(matrix);
  if (operation === 'system') return solveSystem(matrix);
  const augmented = matrix.map((row, i) => [...row, ...Array.from({ length: rows }, (_, j) => i === j ? ONE : ZERO)]);
  const result = reduce(augmented, rows);
  if (result.pivots.length !== rows) return { kind: 'singular', steps: result.steps, note: 'Matriks singular sehingga tidak memiliki invers.' };
  return { matrix: serialize(result.matrix.map(row => row.slice(rows))), steps: result.steps, note: 'Bagian kanan dari [A | I] setelah reduksi adalah invers A.' };
}

globalThis.LinearMatrix = { Fraction, parseFraction, reduce, calculate };
