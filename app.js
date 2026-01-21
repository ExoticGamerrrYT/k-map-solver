const state = {
  varCount: 4,
  vars: ['A', 'B', 'C', 'D'],
  values: Array(16).fill(0),
  rowOrder: [0, 1],
  swapAxes: false
};

const layout = {
  2: { rowBits: 1, colBits: 1 },
  3: { rowBits: 1, colBits: 2 },
  4: { rowBits: 2, colBits: 2 }
};

const els = {
  kmap: document.getElementById('kmap'),
  varCount: document.getElementById('var-count'),
  varInputs: [
    document.getElementById('var-a'),
    document.getElementById('var-b'),
    document.getElementById('var-c'),
    document.getElementById('var-d')
  ],
  onesInput: document.getElementById('ones-input'),
  dcInput: document.getElementById('dc-input'),
  expr: document.getElementById('expr'),
  onesList: document.getElementById('ones-list'),
  dcList: document.getElementById('dc-list'),
  selftest: document.getElementById('selftest'),
  status: document.getElementById('status-msg'),
  counts: document.getElementById('counts'),
  rowSelects: document.getElementById('row-selects'),
  colPreview: document.getElementById('col-preview'),
  overlay: document.getElementById('group-overlay'),
  swapAxes: document.getElementById('swap-axes'),
  btnApply: document.getElementById('btn-apply'),
  btnReset: document.getElementById('btn-reset'),
  btnFillOnes: document.getElementById('btn-fill-ones'),
  btnFillZero: document.getElementById('btn-fill-zero'),
  btnRandom: document.getElementById('btn-random'),
  btnCopy: document.getElementById('btn-copy')
};

function graySequence(bits) {
  const length = 1 << bits;
  const seq = [];
  for (let i = 0; i < length; i += 1) {
    seq.push(i ^ (i >> 1));
  }
  return seq;
}

function padBits(num, size) {
  return num.toString(2).padStart(size, '0');
}

function getBits() {
  const base = layout[state.varCount];
  if (!state.swapAxes) return base;
  return { rowBits: base.colBits, colBits: base.rowBits };
}

function indexForCell(row, col) {
  const { rowBits, colBits } = getBits();
  const rowSeq = graySequence(rowBits);
  const colSeq = graySequence(colBits);
  const rowBitsStr = padBits(rowSeq[row], rowBits);
  const colBitsStr = padBits(colSeq[col], colBits);
  const rowVars = getRowVars();
  const colVars = getColVars();
  const bits = Array(state.varCount).fill('0');
  rowVars.forEach((varIdx, i) => { bits[varIdx] = rowBitsStr[i] || '0'; });
  colVars.forEach((varIdx, i) => { bits[varIdx] = colBitsStr[i] || '0'; });
  return parseInt(bits.join(''), 2);
}

function renderMap() {
  const { rowBits, colBits } = getBits();
  const rows = 1 << rowBits;
  const cols = 1 << colBits;

  const rowSeq = graySequence(rowBits);
  const colSeq = graySequence(colBits);
  normalizeRowOrder();
  const rowVarIdx = getRowVars();
  const colVarIdx = getColVars();
  const rowVars = rowVarIdx.map((i) => state.vars[i]);
  const colVars = colVarIdx.map((i) => state.vars[i]);

  els.kmap.innerHTML = '';
  els.kmap.style.gridTemplateColumns = `auto repeat(${cols}, minmax(0, 1fr))`;
  els.kmap.style.gridTemplateRows = `auto repeat(${rows}, minmax(0, 1fr))`;

  const corner = document.createElement('div');
  corner.className = 'klabel corner';
  const rowTitle = rowVars.length ? rowVars.join('') : 'Fila';
  const colTitle = colVars.length ? colVars.join('') : 'Col';
  corner.textContent = `${rowTitle} / ${colTitle}`;
  els.kmap.appendChild(corner);

  for (let c = 0; c < cols; c += 1) {
    const label = document.createElement('div');
    label.className = 'klabel';
    const bits = padBits(colSeq[c], colBits);
    label.textContent = `${colTitle}=${bits}`;
    els.kmap.appendChild(label);
  }

  for (let r = 0; r < rows; r += 1) {
    const label = document.createElement('div');
    label.className = 'klabel';
    label.textContent = `${rowTitle}=${padBits(rowSeq[r], rowBits)}`;
    els.kmap.appendChild(label);
    for (let c = 0; c < cols; c += 1) {
      const idx = indexForCell(r, c);
      const cell = document.createElement('div');
      cell.className = 'kcell';
      cell.dataset.index = idx;
      cell.dataset.value = state.values[idx];
      cell.textContent = state.values[idx];
      cell.addEventListener('click', () => cycleCell(idx));
      els.kmap.appendChild(cell);
    }
  }
}

function cycleCell(idx) {
  const current = state.values[idx];
  const next = current === 0 ? 1 : current === 1 ? 'X' : 0;
  state.values[idx] = next;
  renderMap();
  refresh();
}

function parseList(raw, max) {
  const tokens = (raw || '').split(',').map((v) => v.trim()).filter(Boolean);
  const valid = new Set();
  const invalid = [];

  tokens.forEach((tok) => {
    const num = Number(tok);
    if (Number.isInteger(num) && num >= 0 && num < max) {
      valid.add(num);
    } else {
      invalid.push(tok || '');
    }
  });

  return { valid: Array.from(valid), invalid };
}

function applyLists() {
  const total = 1 << state.varCount;
  const onesParsed = parseList(els.onesInput.value, total);
  const dcsParsed = parseList(els.dcInput.value, total);
  const ones = new Set(onesParsed.valid);
  const dcs = new Set(dcsParsed.valid);

  state.values = Array(total).fill(0);
  ones.forEach((i) => { state.values[i] = 1; });
  dcs.forEach((i) => { if (!ones.has(i)) state.values[i] = 'X'; });
  renderMap();
  refresh();

  if (onesParsed.invalid.length || dcsParsed.invalid.length) {
    const bad = onesParsed.invalid.concat(dcsParsed.invalid).filter(Boolean);
    setStatus(`Índices fuera de rango u omitidos: ${bad.join(', ')}`, 'warn');
  } else {
    setStatus('Listo');
  }
}

function fillAll(value) {
  const total = 1 << state.varCount;
  state.values = Array(total).fill(value);
  renderMap();
  refresh();
}

function refresh() {
  const ones = [];
  const dcs = [];
  const zeros = [];
  state.values.forEach((val, idx) => {
    if (val === 1) ones.push(idx);
    else if (val === 'X') dcs.push(idx);
    else zeros.push(idx);
  });

  els.onesList.textContent = ones.length ? ones.join(', ') : '—';
  els.dcList.textContent = dcs.length ? dcs.join(', ') : '—';
  els.counts.textContent = `${ones.length} / ${dcs.length} / ${zeros.length}`;

  const simplified = simplify(state.varCount, ones, dcs);
  els.expr.textContent = simplified.expression;

  updateAxisPreview();
  drawGroups(simplified.terms);
}

function simplify(varCount, ones, dontCares) {
  const total = 1 << varCount;
  if (ones.length === 0) return { terms: [], expression: '0' };
  if (ones.length + dontCares.length === total) return { terms: ['1'], expression: '1' };

  const terms = ones.concat(dontCares).map((m) => padBits(m, varCount));
  let groups = new Map();
  terms.forEach((t) => {
    const key = t.split('').filter((b) => b === '1').length;
    if (!groups.has(key)) groups.set(key, new Set());
    groups.get(key).add(t);
  });

  const primeImplicants = new Set();
  let canCombine = true;

  while (canCombine) {
    const newGroups = new Map();
    const used = new Set();
    canCombine = false;

    const keys = Array.from(groups.keys()).sort((a, b) => a - b);
    for (let i = 0; i < keys.length - 1; i += 1) {
      const groupA = groups.get(keys[i]);
      const groupB = groups.get(keys[i + 1]);
      groupA.forEach((a) => {
        groupB.forEach((b) => {
          const combined = combineTerms(a, b);
          if (combined) {
            canCombine = true;
            used.add(a);
            used.add(b);
            const onesCount = combined.split('').filter((v) => v === '1').length;
            if (!newGroups.has(onesCount)) newGroups.set(onesCount, new Set());
            newGroups.get(onesCount).add(combined);
          }
        });
      });
    }

    groups.forEach((set) => set.forEach((term) => {
      if (!used.has(term)) primeImplicants.add(term);
    }));

    groups = newGroups;
  }

  const primeArray = Array.from(primeImplicants);
  const essential = new Set();
  const uncovered = new Set(ones);
  const coverage = new Map();

  ones.forEach((m) => {
    const covering = [];
    primeArray.forEach((p, idx) => { if (covers(p, m)) covering.push(idx); });
    coverage.set(m, covering);
    if (covering.length === 1) {
      essential.add(covering[0]);
    }
  });

  essential.forEach((idx) => {
    ones.forEach((m) => { if (covers(primeArray[idx], m)) uncovered.delete(m); });
  });

  if (uncovered.size) {
    const extra = petrick(Array.from(uncovered), coverage, primeArray);
    extra.forEach((idx) => essential.add(idx));
  }

  const selectedTerms = Array.from(essential).map((i) => primeArray[i]);
  const expression = formatExpression(selectedTerms, state.vars.slice(0, varCount));
  return { terms: selectedTerms, expression };
}

function combineTerms(a, b) {
  let diff = 0;
  let res = '';
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] === b[i]) {
      res += a[i];
      continue;
    }
    if (a[i] === '-' || b[i] === '-') return null;
    diff += 1;
    if (diff > 1) return null;
    res += '-';
  }
  return diff === 1 ? res : null;
}

function covers(term, minterm) {
  const bits = padBits(minterm, term.length);
  for (let i = 0; i < term.length; i += 1) {
    if (term[i] === '-') continue;
    if (term[i] !== bits[i]) return false;
  }
  return true;
}

function petrick(uncovered, coverage, primes) {
  let products = [[]];
  uncovered.forEach((m) => {
    const sum = coverage.get(m) || [];
    const newProducts = [];
    products.forEach((prod) => {
      sum.forEach((idx) => {
        const merged = [...prod, idx];
        newProducts.push(merged);
      });
    });
    products = minimizeProducts(newProducts);
  });

  products = minimizeProducts(products);
  products.sort((a, b) => {
    if (a.length !== b.length) return a.length - b.length;
    return cost(a, primes) - cost(b, primes);
  });
  return new Set(products[0] || []);
}

function minimizeProducts(products) {
  const unique = [];
  products.forEach((p) => {
    const set = Array.from(new Set(p)).sort();
    if (!unique.some((u) => isSubset(u, set))) unique.push(set);
  });
  return unique;
}

function isSubset(a, b) {
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
    } else {
      j += 1;
    }
  }
  return i === a.length;
}

function cost(indices, primes) {
  return indices.reduce((acc, idx) => acc + literalCount(primes[idx]), 0);
}

function literalCount(term) {
  return term.split('').filter((c) => c !== '-').length;
}

function formatExpression(terms, vars) {
  if (!terms.length) return '0';
  if (terms.includes('1')) return '1';
  const unique = Array.from(new Set(terms));
  const ranked = unique.sort((a, b) => {
    const diff = literalCount(a) - literalCount(b);
    if (diff !== 0) return diff;
    const norm = (s) => s.replace(/-/g, '2');
    return norm(a).localeCompare(norm(b));
  });
  const formatted = ranked.map((t) => termToExpr(t, vars));
  return formatted.join(' + ');
}

function termToExpr(term, vars) {
  const parts = [];
  term.split('').forEach((bit, idx) => {
    if (bit === '-') return;
    parts.push(bit === '1' ? vars[idx] : `!${vars[idx]}`);
  });
  return parts.length ? parts.join('*') : '1';
}

function updateVarNames() {
  state.vars = els.varInputs.map((input, idx) => input.value.trim() || String.fromCharCode(65 + idx));
  renderRowSelectors();
  renderMap();
  refresh();
}

function changeVarCount(newCount) {
  state.varCount = newCount;
  const total = 1 << newCount;
  state.values = Array(total).fill(0);
  els.onesInput.value = '';
  els.dcInput.value = '';
  const { rowBits } = layout[newCount];
  state.rowOrder = Array.from({ length: rowBits }, (_, i) => i);
  renderRowSelectors();
  renderMap();
  refresh();
}

function randomize() {
  const total = 1 << state.varCount;
  const choices = [0, 1, 'X'];
  state.values = Array.from({ length: total }, () => choices[Math.floor(Math.random() * choices.length)]);
  renderMap();
  refresh();
}

function copyExpression() {
  const text = els.expr.textContent;
  if (!text || text === '—') return;
  navigator.clipboard.writeText(text).then(() => {
    els.btnCopy.textContent = 'Copiado';
    setTimeout(() => { els.btnCopy.textContent = 'Copiar'; }, 1200);
  }).catch(() => {
    els.btnCopy.textContent = 'Error';
    setTimeout(() => { els.btnCopy.textContent = 'Copiar'; }, 1200);
  });
}

function runSelfTest() {
  const tests = [
    {
      n: 2,
      ones: [1, 2, 3],
      dcs: [],
      expect: 'A + B'
    },
    {
      n: 3,
      ones: [2, 3, 6, 7],
      dcs: [],
      expect: 'B'
    },
    {
      n: 4,
      ones: [0, 1, 2, 3, 8, 9, 10, 11],
      dcs: [],
      expect: '!B'
    },
    {
      n: 3,
      ones: [1, 3, 7],
      dcs: [5],
      expect: 'C'
    },
    {
      n: 4,
      ones: [0, 1, 2, 3],
      dcs: [],
      expect: '!A*!B'
    }
  ];

  let passed = 0;
  tests.forEach((t) => {
    const res = simplify(t.n, t.ones, t.dcs).expression;
    if (res === t.expect) passed += 1;
  });

  els.selftest.textContent = passed === tests.length ? `OK · ${passed}/${tests.length}` : `Fallo · ${passed}/${tests.length}`;
  els.selftest.style.background = passed === tests.length ? 'rgba(103, 227, 255, 0.18)' : 'rgba(248, 126, 126, 0.25)';
}

function setStatus(text, tone = 'ok') {
  if (!els.status) return;
  els.status.textContent = text;
  els.status.classList.remove('ok', 'warn', 'error');
  els.status.classList.add(tone);
}

function init() {
  renderMap();
  refresh();
  runSelfTest();
  setStatus('Listo');
  renderRowSelectors();

  els.varCount.addEventListener('change', (e) => changeVarCount(Number(e.target.value)));
  els.varInputs.forEach((input) => input.addEventListener('input', updateVarNames));
  els.btnApply.addEventListener('click', applyLists);
  els.btnReset.addEventListener('click', () => fillAll(0));
  els.btnFillOnes.addEventListener('click', () => fillAll(1));
  els.btnFillZero.addEventListener('click', () => fillAll(0));
  els.btnRandom.addEventListener('click', randomize);
  els.btnCopy.addEventListener('click', copyExpression);
  els.rowSelects.addEventListener('change', handleRowSelectChange);
  els.swapAxes.addEventListener('change', handleSwapChange);
}

init();

function normalizeRowOrder() {
  const { rowBits } = getBits();
  const maxVars = state.varCount;
  const unique = [];
  state.rowOrder.forEach((idx) => {
    if (Number.isInteger(idx) && idx >= 0 && idx < maxVars && !unique.includes(idx)) unique.push(idx);
  });
  for (let i = 0; unique.length < rowBits && i < maxVars; i += 1) {
    if (!unique.includes(i)) unique.push(i);
  }
  state.rowOrder = unique.slice(0, rowBits);
}

function getRowVars() {
  normalizeRowOrder();
  return state.rowOrder.slice();
}

function getColVars() {
  const rows = new Set(getRowVars());
  const col = [];
  for (let i = 0; i < state.varCount; i += 1) {
    if (!rows.has(i)) col.push(i);
  }
  return col;
}

function renderRowSelectors() {
  if (!els.rowSelects) return;
  const { rowBits } = getBits();
  normalizeRowOrder();
  els.rowSelects.innerHTML = '';
  for (let i = 0; i < rowBits; i += 1) {
    const select = document.createElement('select');
    select.dataset.slot = String(i);
    for (let v = 0; v < state.varCount; v += 1) {
      const opt = document.createElement('option');
      opt.value = String(v);
      opt.textContent = state.vars[v];
      if (state.rowOrder[i] === v) opt.selected = true;
      select.appendChild(opt);
    }
    els.rowSelects.appendChild(select);
  }
  updateAxisPreview();
}

function handleRowSelectChange(e) {
  const slot = Number(e.target.dataset.slot);
  const value = Number(e.target.value);
  if (Number.isInteger(slot) && Number.isInteger(value)) {
    state.rowOrder[slot] = value;
    normalizeRowOrder();
    renderRowSelectors();
    renderMap();
    refresh();
  }
}

function handleSwapChange(e) {
  state.swapAxes = !!e.target.checked;
  normalizeRowOrder();
  renderRowSelectors();
  renderMap();
  refresh();
}

function updateAxisPreview() {
  if (!els.colPreview) return;
  const colVars = getColVars().map((i) => state.vars[i]);
  els.colPreview.textContent = colVars.length ? colVars.join(', ') : '—';
}

function cellPosition(index) {
  const bits = padBits(index, state.varCount).split('');
  const { rowBits, colBits } = getBits();
  const rowVars = getRowVars();
  const colVars = getColVars();
  const rowBitsStr = rowVars.map((i) => bits[i]).join('');
  const colBitsStr = colVars.map((i) => bits[i]).join('');
  const rowSeq = graySequence(rowBits);
  const colSeq = graySequence(colBits);
  const rowVal = parseInt(rowBitsStr || '0', 2);
  const colVal = parseInt(colBitsStr || '0', 2);
  const row = rowSeq.indexOf(rowVal);
  const col = colSeq.indexOf(colVal);
  return { row, col };
}

function cellsForTerm(term) {
  const total = 1 << state.varCount;
  const cells = [];
  for (let i = 0; i < total; i += 1) {
    if (state.values[i] === 0) continue;
    if (covers(term, i)) cells.push(i);
  }
  return cells;
}

function segmentsFromSet(values, size) {
  const uniq = Array.from(new Set(values)).sort((a, b) => a - b);
  if (!uniq.length) return [];
  const doubled = uniq.concat(uniq.map((v) => v + size));
  let best = null;
  for (let startIdx = 0; startIdx < uniq.length; startIdx += 1) {
    let len = 1;
    for (let k = startIdx + 1; k < doubled.length; k += 1) {
      if (doubled[k] === doubled[k - 1] + 1) {
        len += 1;
      } else {
        break;
      }
    }
    if (!best || len > best.len) best = { start: uniq[startIdx], len };
  }
  if (!best) return [];
  if (best.len >= size) return [{ start: 0, len: size }];
  const wrapped = best.start + best.len - 1 >= size;
  if (!wrapped) return [{ start: best.start, len: best.len }];
  const firstLen = size - best.start;
  const secondLen = best.len - firstLen;
  return [
    { start: best.start, len: firstLen },
    { start: 0, len: secondLen }
  ];
}

function drawGroups(terms) {
  if (!els.overlay) return;
  els.overlay.innerHTML = '';
  if (!terms || !terms.length) return;

  const palette = [
    'rgba(103, 227, 255, 0.5)',
    'rgba(248, 199, 126, 0.5)',
    'rgba(159, 244, 201, 0.5)',
    'rgba(255, 166, 193, 0.5)',
    'rgba(180, 166, 255, 0.5)'
  ];

  const cells = Array.from(els.kmap.querySelectorAll('.kcell')).map((el) => ({
    el,
    idx: Number(el.dataset.index),
    rect: el.getBoundingClientRect()
  }));
  const mapRect = els.kmap.getBoundingClientRect();
  const { rowBits, colBits } = getBits();
  const rows = 1 << rowBits;
  const cols = 1 << colBits;

  terms.forEach((term, termIdx) => {
    const covered = cellsForTerm(term);
    if (!covered.length) return;
    const positions = covered.map((i) => ({ idx: i, pos: cellPosition(i) }));
    const rowSet = positions.map((p) => p.pos.row);
    const colSet = positions.map((p) => p.pos.col);
    const rowSegs = segmentsFromSet(rowSet, rows);
    const colSegs = segmentsFromSet(colSet, cols);

    rowSegs.forEach((rseg) => {
      colSegs.forEach((cseg) => {
        const rectCells = positions.filter((p) => {
          const r = p.pos.row;
          const c = p.pos.col;
          const rIn = rseg.len === rows || ((r - rseg.start + rows) % rows) < rseg.len;
          const cIn = cseg.len === cols || ((c - cseg.start + cols) % cols) < cseg.len;
          return rIn && cIn;
        }).map((p) => p.idx);
        if (!rectCells.length) return;
        const boxes = cells.filter((c) => rectCells.includes(c.idx));
        const left = Math.min(...boxes.map((b) => b.rect.left)) - mapRect.left;
        const right = Math.max(...boxes.map((b) => b.rect.right)) - mapRect.left;
        const top = Math.min(...boxes.map((b) => b.rect.top)) - mapRect.top;
        const bottom = Math.max(...boxes.map((b) => b.rect.bottom)) - mapRect.top;

        const box = document.createElement('div');
        box.className = 'group-box';
        const color = palette[termIdx % palette.length];
        box.style.borderColor = color;
        box.style.backgroundColor = color.replace('0.5', '0.14');
        box.style.left = `${left - 2}px`;
        box.style.top = `${top - 2}px`;
        box.style.width = `${right - left + 4}px`;
        box.style.height = `${bottom - top + 4}px`;
        els.overlay.appendChild(box);
      });
    });
  });
}
