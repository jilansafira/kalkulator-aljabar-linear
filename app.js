const $ = id => document.getElementById(id);
const descriptions = {
  rref: 'Reduksi matriks ke bentuk eselon baris tereduksi (RREF).',
  det: 'Hitung determinan matriks persegi hingga ukuran 6 × 6.',
  inverse: 'Cari invers matriks persegi dengan eliminasi Gauss-Jordan.',
  system: 'Selesaikan sistem persamaan linear hingga 6 persamaan dan 6 variabel.'
};
const states = Object.fromEntries(
  ['rref', 'det', 'inverse', 'system'].map(key => {
    const rows = key === 'rref' ? 3 : 2;
    const cols = rows;
    return [key, {
      rows, cols,
      matrix: Array.from({ length: rows }, () =>
        Array(cols + (key === 'system' ? 1 : 0)).fill(''))
    }];
  })
);
let operation = 'rref';
let revision = 0;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function clearResult() {
  revision++;
  $('error').hidden = true;
  $('result').replaceChildren();
  const empty = element('div', undefined, 'empty');
  empty.append(element('span', '=', 'empty-symbol'),
    element('p', 'Hasil akan muncul di sini setelah Anda menghitung.'));
  $('result').append(empty);
}

function dimensionSelect(label, value, max, onChange) {
  const wrapper = element('label', label);
  const select = element('select');
  select.setAttribute('aria-label', label);
  for (let i = 1; i <= max; i++) {
    const option = element('option', String(i));
    option.value = String(i);
    select.append(option);
  }
  select.value = String(value);
  select.addEventListener('change', () => onChange(Number(select.value)));
  wrapper.append(select);
  return wrapper;
}

function resize(rows, cols) {
  const state = states[operation];
  const old = state.matrix;
  const oldCols = state.cols;
  const isSystem = operation === 'system';
  state.matrix = Array.from({ length: rows }, (_, i) =>
    Array.from({ length: cols + (isSystem ? 1 : 0) }, (_, j) => {
      const sourceCol = isSystem && j === cols ? oldCols : j;
      if (isSystem && j < cols && j >= oldCols) return '';
      return old[i]?.[sourceCol] ?? '';
    }));
  state.rows = rows;
  state.cols = cols;
  renderInput();
  clearResult();
}

function renderDimensions() {
  const state = states[operation];
  const container = $('dimensions');
  container.replaceChildren();
  if (operation === 'det' || operation === 'inverse') {
    container.append(dimensionSelect('Ukuran persegi', state.rows, 6, n => resize(n, n)));
  } else {
    container.append(dimensionSelect(operation === 'system' ? 'Persamaan' : 'Baris',
      state.rows, 6, n => resize(n, state.cols)));
    container.append(dimensionSelect(operation === 'system' ? 'Variabel' : 'Kolom',
      state.cols, 6, n => resize(state.rows, n)));
  }
}

function renderInput() {
  const state = states[operation];
  const container = $('matrix-input');
  const count = state.cols + (operation === 'system' ? 1 : 0);
  container.replaceChildren();
  container.style.gridTemplateColumns = `repeat(${count}, minmax(var(--cell-min, 49px), 1fr))`;
  state.matrix.forEach((row, i) => row.forEach((value, j) => {
    const constant = operation === 'system' && j === state.cols;
    const label = element('label', undefined, constant ? 'cell-label constant' : 'cell-label');
    const input = element('input');
    input.type = 'text';
    input.inputMode = 'text';
    input.maxLength = 24;
    input.value = value;
    input.autocomplete = 'off';
    input.setAttribute('aria-label', constant ? `Konstanta persamaan ${i + 1}` : `Baris ${i + 1} kolom ${j + 1}`);
    input.addEventListener('input', () => {
      state.matrix[i][j] = input.value;
      input.removeAttribute('aria-invalid');
      clearResult();
    });
    label.append(input);
    container.append(label);
  }));
}

function switchOperation(next) {
  operation = next;
  document.querySelectorAll('[data-operation]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.operation === next));
  });
  $('input-title').textContent = next === 'system' ? 'Input persamaan' : 'Input matriks';
  $('operation-description').textContent = descriptions[next];
  renderDimensions();
  renderInput();
  clearResult();
}

function validNumber(value) {
  const s = value.trim().replace(',', '.');
  if (!s || s.length > 24) return false;
  if (/^[+-]?\d+\s*\/\s*[+-]?\d+$/.test(s)) {
    return BigInt(s.split('/')[1].trim()) !== 0n;
  }
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s);
}

function validate() {
  const state = states[operation];
  const inputs = [...$('matrix-input').querySelectorAll('input')];
  inputs.forEach(input => input.removeAttribute('aria-invalid'));
  let first = null;
  state.matrix.flat().forEach((value, i) => {
    if (!validNumber(value)) {
      inputs[i].setAttribute('aria-invalid', 'true');
      if (!first) first = inputs[i];
    }
  });
  if (first) {
    showError('Periksa sel yang ditandai. Gunakan angka atau pecahan dengan penyebut bukan nol.');
    first.focus();
    return false;
  }
  $('error').hidden = true;
  return true;
}

function showError(message) {
  $('error').textContent = message;
  $('error').hidden = false;
}

function matrixView(matrix, split = -1) {
  const wrapper = element('div', undefined, 'matrix-display');
  const table = element('table');
  table.setAttribute('aria-label', 'Matriks hasil');
  const body = element('tbody');
  matrix.forEach(row => {
    const tr = element('tr');
    row.forEach((value, j) => tr.append(element('td', value, j === split ? 'divider' : '')));
    body.append(tr);
  });
  table.append(body);
  wrapper.append(table);
  return wrapper;
}

function renderResult(data, op, state) {
  const content = element('div', undefined, 'result-content');
  if (op === 'det') {
    content.append(element('h3', 'Determinan'), element('div', data.value, 'big-value'));
  } else if (op === 'system') {
    const titles = { none: 'Tidak ada solusi', unique: 'Solusi tunggal', infinite: 'Tak hingga solusi' };
    content.append(element('h3', titles[data.kind]));
    if (data.solutions) {
      const list = element('ul', undefined, 'solution-list');
      data.solutions.forEach((value, i) => list.append(element('li', `x${i + 1} = ${value}`)));
      content.append(list);
      if (data.parameters.length) content.append(element('p', `Parameter bebas: ${data.parameters.join(', ')}.`));
    }
    content.append(element('h3', 'RREF matriks augmented'), matrixView(data.matrix, state.cols));
  } else if (op === 'inverse' && data.kind === 'singular') {
    content.append(element('h3', 'Invers tidak tersedia'));
  } else {
    content.append(element('h3', op === 'rref' ? 'Matriks RREF' : 'Matriks invers'), matrixView(data.matrix));
    if (op === 'rref') content.append(element('p', `Rank matriks = ${data.rank}`));
  }
  if (data.note) content.append(element('p', data.note));
  if (data.steps?.length) {
    const details = element('details', undefined, 'calculation-steps');
    details.append(element('summary', 'Lihat langkah perhitungan'));
    const split = op === 'system' || op === 'inverse' ? state.cols : -1;
    data.steps.forEach((step, index) => {
      const item = element('div', undefined, 'calculation-step');
      item.append(element('p', `${index + 1}. ${step.label}`),
        matrixView(step.matrix, split));
      details.append(item);
    });
    if (op === 'det') {
      if (data.pivots) {
        const factors = data.pivots.map(value => `(${value})`).join(' × ');
        details.append(element('p', `Perkalian diagonal: (−1)^${data.swaps} × ${factors}`));
      } else {
        details.append(element('p', 'Kolom tanpa pivot membuat determinan bernilai nol.'));
      }
      details.append(element('p', `Hasil akhir: det(A) = ${data.value}`));
    }
    content.append(details);
  }
  $('result').replaceChildren(content);
}

document.querySelectorAll('[data-operation]').forEach(button => {
  button.addEventListener('click', () => switchOperation(button.dataset.operation));
});
$('reset').addEventListener('click', () => {
  states[operation].matrix = states[operation].matrix.map(row => row.map(() => ''));
  renderInput();
  clearResult();
  $('matrix-input').querySelector('input')?.focus();
});
$('matrix-form').addEventListener('submit', event => {
  event.preventDefault();
  if (!validate()) return;
  try {
    const state = states[operation];
    const data = globalThis.LinearMatrix.calculate(operation, state.matrix);
    renderResult(data, operation, state);
  } catch (error) {
    showError(error.message);
  }
});
switchOperation('rref');
