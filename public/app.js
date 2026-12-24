import {
  calculateSplit,
  formatCents,
  formatCustomMismatchWarning,
  formatLineLabels,
  formatRoundingNote,
  formatSplitText,
  formatSummaryText,
  validateInputs,
} from './calc.js';

const DEFAULT_STATE = {
  taxMode: 'percent',
  tipMode: 'percent',
  tipBase: 'pre-tax',
  splitMode: 'even',
};

const state = {
  ...DEFAULT_STATE,
  lastValidPeople: 2,
  customShares: ['', ''],
};

let lastSummaryText = '';
let copyResetTimer = null;

const billForm = document.getElementById('bill-form');
const subtotalInput = document.getElementById('subtotal');
const taxInput = document.getElementById('tax');
const tipInput = document.getElementById('tip');
const peopleInput = document.getElementById('people');
const customSplitToggle = document.getElementById('custom-split-toggle');
const customSplitPanel = document.getElementById('custom-split-panel');
const customSharesContainer = document.getElementById('custom-shares-container');
const customAllocatedStatus = document.getElementById('custom-allocated-status');
const customSplitWarning = document.getElementById('custom-split-warning');
const fillEvenBtn = document.getElementById('fill-even-btn');

const taxPrefix = document.getElementById('tax-prefix');
const taxSuffix = document.getElementById('tax-suffix');
const tipPrefix = document.getElementById('tip-prefix');
const tipSuffix = document.getElementById('tip-suffix');
const tipBaseField = document.getElementById('tip-base-field');

const taxModeButtons = Array.from(document.querySelectorAll('[data-tax-mode]'));
const tipModeButtons = Array.from(document.querySelectorAll('[data-tip-mode]'));
const tipBaseButtons = Array.from(document.querySelectorAll('[data-tip-base]'));
const presetButtons = Array.from(document.querySelectorAll('[data-tip-preset]'));

const errorEls = {
  subtotal: document.getElementById('subtotal-error'),
  tax: document.getElementById('tax-error'),
  tip: document.getElementById('tip-error'),
  people: document.getElementById('people-error'),
};

const inputWrappers = {
  subtotal: subtotalInput.closest('.input-group'),
  tax: taxInput.closest('.input-group'),
  tip: tipInput.closest('.input-group'),
  people: peopleInput,
};

const resultsValid = document.getElementById('results-valid');
const resultsInvalid = document.getElementById('results-invalid');
const splitHeadline = document.getElementById('split-headline');
const sharesList = document.getElementById('shares-list');
const resultsCustomWarning = document.getElementById('results-custom-warning');
const summarySubtotal = document.getElementById('summary-subtotal');
const summaryTaxLabel = document.getElementById('summary-tax-label');
const summaryTax = document.getElementById('summary-tax');
const summaryTipLabel = document.getElementById('summary-tip-label');
const summaryTip = document.getElementById('summary-tip');
const summaryTotal = document.getElementById('summary-total');
const roundingNote = document.getElementById('rounding-note');

const copyBtn = document.getElementById('copy-btn');
const resetBtn = document.getElementById('reset-btn');
const copyStatus = document.getElementById('copy-status');
const copyFallback = document.getElementById('copy-fallback');
const copyFallbackText = document.getElementById('copy-fallback-text');
const closeFallbackBtn = document.getElementById('close-fallback-btn');

const DOLLAR_NUMBER_PATTERN = /^\d+(\.\d+)?$|^\.\d+$/;

function normalizeDollarInputOnBlur(inputEl, onNormalized) {
  const trimmed = inputEl.value.trim();
  if (trimmed === '' || !DOLLAR_NUMBER_PATTERN.test(trimmed)) {
    return;
  }
  const numeric = Number(trimmed);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return;
  }
  const formatted = (Math.round(numeric * 100) / 100).toFixed(2);
  if (inputEl.value !== formatted) {
    inputEl.value = formatted;
    if (onNormalized) {
      onNormalized(formatted);
    }
    render();
  }
}

function setFieldError(field, message) {
  const errorEl = errorEls[field];
  const wrapper = inputWrappers[field];
  const input = document.getElementById(field);

  if (message) {
    errorEl.textContent = message;
    errorEl.hidden = false;
    wrapper.classList.add('has-error');
    input.setAttribute('aria-invalid', 'true');
  } else {
    errorEl.textContent = '';
    errorEl.hidden = true;
    wrapper.classList.remove('has-error');
    input.removeAttribute('aria-invalid');
  }
}

function createCustomShareRow(index) {
  const row = document.createElement('div');
  row.className = 'custom-share-row';
  row.dataset.personIndex = String(index);

  const label = document.createElement('label');
  label.className = 'custom-share-label';
  label.htmlFor = `custom-share-${index}`;
  label.textContent = `Person ${index + 1}`;

  const fieldWrap = document.createElement('div');
  fieldWrap.className = 'custom-share-field';

  const inputGroup = document.createElement('div');
  inputGroup.className = 'input-group';

  const prefix = document.createElement('span');
  prefix.className = 'input-prefix';
  prefix.setAttribute('aria-hidden', 'true');
  prefix.textContent = '$';

  const input = document.createElement('input');
  input.id = `custom-share-${index}`;
  input.name = `customShare${index + 1}`;
  input.type = 'text';
  input.inputMode = 'decimal';
  input.placeholder = '0.00';
  input.autocomplete = 'off';
  input.setAttribute('aria-describedby', `custom-share-error-${index}`);
  input.value = state.customShares[index] ?? '';
  input.addEventListener('input', () => {
    state.customShares[index] = input.value;
    render();
  });
  input.addEventListener('blur', () => {
    normalizeDollarInputOnBlur(input, (formatted) => {
      state.customShares[index] = formatted;
    });
  });

  inputGroup.append(prefix, input);

  const errorText = document.createElement('p');
  errorText.id = `custom-share-error-${index}`;
  errorText.className = 'error-text';
  errorText.setAttribute('role', 'alert');
  errorText.hidden = true;

  fieldWrap.append(inputGroup, errorText);
  row.append(label, fieldWrap);
  return row;
}

function syncCustomShareInputs(targetCount) {
  while (state.customShares.length < targetCount) {
    state.customShares.push('');
  }

  while (customSharesContainer.children.length < targetCount) {
    const nextIdx = customSharesContainer.children.length;
    customSharesContainer.appendChild(createCustomShareRow(nextIdx));
  }

  while (customSharesContainer.children.length > targetCount) {
    customSharesContainer.removeChild(customSharesContainer.lastElementChild);
  }

  for (let i = 0; i < targetCount; i += 1) {
    const input = document.getElementById(`custom-share-${i}`);
    const expected = state.customShares[i] ?? '';
    if (input && input !== document.activeElement && input.value !== expected) {
      input.value = expected;
    }
  }
}

function setCustomShareError(index, message) {
  const input = document.getElementById(`custom-share-${index}`);
  const errorEl = document.getElementById(`custom-share-error-${index}`);
  if (!input || !errorEl) return;

  const wrapper = input.closest('.input-group');
  if (message) {
    errorEl.textContent = message;
    errorEl.hidden = false;
    wrapper.classList.add('has-error');
    input.setAttribute('aria-invalid', 'true');
  } else {
    errorEl.textContent = '';
    errorEl.hidden = true;
    wrapper.classList.remove('has-error');
    input.removeAttribute('aria-invalid');
  }
}

function syncToggleControls() {
  for (const btn of taxModeButtons) {
    const active = btn.dataset.taxMode === state.taxMode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  const taxIsDollar = state.taxMode === 'dollar';
  taxPrefix.hidden = !taxIsDollar;
  taxSuffix.hidden = taxIsDollar;
  taxInput.placeholder = taxIsDollar ? '0.00' : '0';

  for (const btn of tipModeButtons) {
    const active = btn.dataset.tipMode === state.tipMode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  const tipIsDollar = state.tipMode === 'dollar';
  tipPrefix.hidden = !tipIsDollar;
  tipSuffix.hidden = tipIsDollar;
  tipInput.placeholder = tipIsDollar ? '0.00' : '0';

  tipBaseField.classList.toggle('is-disabled', tipIsDollar);
  for (const btn of tipBaseButtons) {
    const active = btn.dataset.tipBase === state.tipBase;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
    btn.disabled = tipIsDollar;
  }

  const tipValue = tipInput.value.trim();
  const numericTip =
    tipValue !== '' && !Number.isNaN(Number(tipValue)) ? Number(tipValue) : null;
  for (const btn of presetButtons) {
    const presetVal = Number(btn.dataset.tipPreset);
    const active = state.tipMode === 'percent' && numericTip === presetVal;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }

  const isCustom = state.splitMode === 'custom';
  customSplitToggle.checked = isCustom;
  customSplitPanel.hidden = !isCustom;
}

function renderSharesList(sharesCents) {
  sharesList.textContent = '';
  const fragment = document.createDocumentFragment();
  sharesCents.forEach((cents, idx) => {
    const li = document.createElement('li');
    li.className = 'shares-list-item';

    const nameSpan = document.createElement('span');
    nameSpan.textContent = `Person ${idx + 1}`;

    const amountEl = document.createElement('strong');
    amountEl.textContent = formatCents(cents);

    li.append(nameSpan, amountEl);
    fragment.appendChild(li);
  });
  sharesList.appendChild(fragment);
}

function render() {
  syncToggleControls();

  // Check people count first so custom share inputs track valid group sizes smoothly
  const peopleCheck = validateInputs({
    subtotal: '0',
    tax: '0',
    tip: '0',
    people: peopleInput.value,
  });
  if (peopleCheck.valid && peopleCheck.parsed) {
    state.lastValidPeople = peopleCheck.parsed.people;
  }

  const activePeopleCount = state.lastValidPeople;
  syncCustomShareInputs(activePeopleCount);

  const validation = validateInputs({
    subtotal: subtotalInput.value,
    tax: taxInput.value,
    tip: tipInput.value,
    people: peopleInput.value,
    taxMode: state.taxMode,
    tipMode: state.tipMode,
    tipBase: state.tipBase,
    splitMode: state.splitMode,
    customShares:
      state.splitMode === 'custom'
        ? state.customShares.slice(0, activePeopleCount)
        : null,
  });

  for (const field of ['subtotal', 'tax', 'tip', 'people']) {
    setFieldError(field, validation.errors[field] || '');
  }

  for (let i = 0; i < activePeopleCount; i += 1) {
    const shareErr =
      state.splitMode === 'custom' ? validation.customShareErrors[i] || '' : '';
    setCustomShareError(i, shareErr);
  }

  if (!validation.valid) {
    resultsValid.hidden = true;
    resultsInvalid.hidden = false;
    roundingNote.hidden = true;
    roundingNote.textContent = '';
    customSplitWarning.hidden = true;
    customSplitWarning.textContent = '';
    resultsCustomWarning.hidden = true;
    resultsCustomWarning.textContent = '';
    customAllocatedStatus.textContent = 'Fix highlighted fields above';
    customAllocatedStatus.classList.remove('is-matched', 'is-mismatch');
    copyBtn.disabled = true;
    lastSummaryText = '';
    return;
  }

  const result = calculateSplit(validation.parsed);
  const { taxLabel, tipLabel } = formatLineLabels(validation.parsed);

  splitHeadline.textContent = formatSplitText(result);
  renderSharesList(result.sharesCents);

  summarySubtotal.textContent = formatCents(result.subtotalCents);
  summaryTaxLabel.textContent = taxLabel;
  summaryTax.textContent = formatCents(result.taxCents);
  summaryTipLabel.textContent = tipLabel;
  summaryTip.textContent = formatCents(result.tipCents);
  summaryTotal.textContent = formatCents(result.totalCents);

  const mismatchWarning = formatCustomMismatchWarning(result);
  if (state.splitMode === 'custom') {
    customAllocatedStatus.textContent = `Assigned: ${formatCents(result.customTotalCents)} of ${formatCents(result.totalCents)}`;
    customAllocatedStatus.classList.toggle('is-matched', result.customMatchesTotal);
    customAllocatedStatus.classList.toggle('is-mismatch', !result.customMatchesTotal);

    if (mismatchWarning) {
      customSplitWarning.textContent = mismatchWarning;
      customSplitWarning.hidden = false;
      resultsCustomWarning.textContent = mismatchWarning;
      resultsCustomWarning.hidden = false;
    } else {
      customSplitWarning.textContent = '';
      customSplitWarning.hidden = true;
      resultsCustomWarning.textContent = '';
      resultsCustomWarning.hidden = true;
    }
  } else {
    customSplitWarning.textContent = '';
    customSplitWarning.hidden = true;
    resultsCustomWarning.textContent = '';
    resultsCustomWarning.hidden = true;
  }

  const note = formatRoundingNote(result);
  if (note) {
    roundingNote.textContent = note;
    roundingNote.hidden = false;
  } else {
    roundingNote.textContent = '';
    roundingNote.hidden = true;
  }

  lastSummaryText = formatSummaryText(result, validation.parsed);
  if (!copyFallback.hidden) {
    copyFallbackText.value = lastSummaryText;
  }

  resultsValid.hidden = false;
  resultsInvalid.hidden = true;
  copyBtn.disabled = false;
}

function fillCustomSharesEvenly() {
  const evenValidation = validateInputs({
    subtotal: subtotalInput.value,
    tax: taxInput.value,
    tip: tipInput.value,
    people: peopleInput.value,
    taxMode: state.taxMode,
    tipMode: state.tipMode,
    tipBase: state.tipBase,
    splitMode: 'even',
  });

  if (!evenValidation.valid) {
    render();
    return;
  }

  const evenResult = calculateSplit(evenValidation.parsed);
  evenResult.sharesCents.forEach((cents, idx) => {
    state.customShares[idx] = (cents / 100).toFixed(2);
    const input = document.getElementById(`custom-share-${idx}`);
    if (input) {
      input.value = state.customShares[idx];
    }
  });
  render();
}

function tryLegacyExecCommandCopy(text) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '0';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);

  try {
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    return document.execCommand('copy') === true;
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

function showCopyConfirmation(message, isFallback = false) {
  if (copyResetTimer) {
    clearTimeout(copyResetTimer);
    copyResetTimer = null;
  }

  copyStatus.textContent = message;
  copyStatus.classList.toggle('is-fallback', isFallback);
  copyStatus.hidden = false;

  if (!isFallback) {
    copyBtn.textContent = 'Copied!';
    copyBtn.classList.add('is-copied');
    copyFallback.hidden = true;

    copyResetTimer = setTimeout(() => {
      copyBtn.textContent = 'Copy summary';
      copyBtn.classList.remove('is-copied');
      copyStatus.hidden = true;
      copyStatus.textContent = '';
    }, 2200);
  } else {
    copyBtn.textContent = 'Copy summary';
    copyBtn.classList.remove('is-copied');
  }
}

async function copySummary() {
  if (!lastSummaryText) return;

  let copied = false;

  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(lastSummaryText);
      copied = true;
    } catch {
      copied = false;
    }
  }

  if (!copied) {
    copied = tryLegacyExecCommandCopy(lastSummaryText);
  }

  if (copied) {
    showCopyConfirmation('Summary copied to clipboard!');
    return;
  }

  // Graceful manual fallback when all programmatic clipboard access is blocked
  copyFallbackText.value = lastSummaryText;
  copyFallback.hidden = false;
  copyFallbackText.focus();
  copyFallbackText.select();
  copyFallbackText.setSelectionRange(0, copyFallbackText.value.length);
  showCopyConfirmation(
    'Clipboard access is blocked — summary selected below for manual copy.',
    true
  );
}

function resetAll() {
  subtotalInput.value = '';
  taxInput.value = '';
  tipInput.value = '';
  peopleInput.value = '2';

  state.taxMode = DEFAULT_STATE.taxMode;
  state.tipMode = DEFAULT_STATE.tipMode;
  state.tipBase = DEFAULT_STATE.tipBase;
  state.splitMode = DEFAULT_STATE.splitMode;
  state.lastValidPeople = 2;
  state.customShares = ['', ''];
  customSharesContainer.textContent = '';

  if (copyResetTimer) {
    clearTimeout(copyResetTimer);
    copyResetTimer = null;
  }
  copyBtn.textContent = 'Copy summary';
  copyBtn.classList.remove('is-copied');
  copyStatus.hidden = true;
  copyStatus.textContent = '';
  copyStatus.classList.remove('is-fallback');
  copyFallback.hidden = true;
  copyFallbackText.value = '';

  render();
}

billForm.addEventListener('submit', (event) => {
  event.preventDefault();
});

for (const input of [subtotalInput, taxInput, tipInput, peopleInput]) {
  input.addEventListener('input', render);
}

subtotalInput.addEventListener('blur', () => {
  normalizeDollarInputOnBlur(subtotalInput);
});

taxInput.addEventListener('blur', () => {
  if (state.taxMode === 'dollar') {
    normalizeDollarInputOnBlur(taxInput);
  }
});

tipInput.addEventListener('blur', () => {
  if (state.tipMode === 'dollar') {
    normalizeDollarInputOnBlur(tipInput);
  }
});

for (const btn of taxModeButtons) {
  btn.addEventListener('click', () => {
    state.taxMode = btn.dataset.taxMode;
    render();
  });
}

for (const btn of tipModeButtons) {
  btn.addEventListener('click', () => {
    state.tipMode = btn.dataset.tipMode;
    render();
  });
}

for (const btn of tipBaseButtons) {
  btn.addEventListener('click', () => {
    if (state.tipMode === 'dollar') return;
    state.tipBase = btn.dataset.tipBase;
    render();
  });
}

for (const btn of presetButtons) {
  btn.addEventListener('click', () => {
    state.tipMode = 'percent';
    tipInput.value = btn.dataset.tipPreset;
    render();
  });
}

customSplitToggle.addEventListener('change', () => {
  state.splitMode = customSplitToggle.checked ? 'custom' : 'even';
  render();
});

fillEvenBtn.addEventListener('click', fillCustomSharesEvenly);

closeFallbackBtn.addEventListener('click', () => {
  copyFallback.hidden = true;
  copyStatus.hidden = true;
  copyStatus.textContent = '';
  copyStatus.classList.remove('is-fallback');
});

copyBtn.addEventListener('click', copySummary);
resetBtn.addEventListener('click', resetAll);

render();
