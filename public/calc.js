const NUMBER_PATTERN = /^\d+(\.\d+)?$|^\.\d+$/;
const INTEGER_PATTERN = /^\d+$/;

function personWord(count) {
  return count === 1 ? 'person' : 'people';
}

function payVerb(count) {
  return count === 1 ? 'pays' : 'pay';
}

function formatRate(value) {
  return String(value ?? 0);
}

function parseNonNegativeField(value, label) {
  if (value === null || value === undefined) {
    return { value: 0, error: '' };
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return { value: null, error: `Enter a valid number for ${label.toLowerCase()}.` };
    }
    if (value < 0 || Object.is(value, -0)) {
      return { value: null, error: `${label} cannot be negative.` };
    }
    return { value, error: '' };
  }

  if (typeof value !== 'string') {
    return { value: null, error: `Enter a valid number for ${label.toLowerCase()}.` };
  }

  const text = value.trim();
  if (text === '') {
    return { value: 0, error: '' };
  }
  if (text.startsWith('-')) {
    return { value: null, error: `${label} cannot be negative.` };
  }
  if (!NUMBER_PATTERN.test(text)) {
    return { value: null, error: `Enter a valid number for ${label.toLowerCase()}.` };
  }

  const parsed = Number(text);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { value: null, error: `${label} must be 0 or greater.` };
  }
  return { value: parsed, error: '' };
}

function parsePeopleField(value) {
  if (value === null || value === undefined) {
    return { value: null, error: 'Enter a whole number between 1 and 100.' };
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return { value: null, error: 'People must be a whole number between 1 and 100.' };
    }
    if (value < 0 || Object.is(value, -0)) {
      return { value: null, error: 'People cannot be negative.' };
    }
    if (!Number.isInteger(value)) {
      return { value: null, error: 'People must be a whole number between 1 and 100.' };
    }
    if (value < 1 || value > 100) {
      return { value: null, error: 'People must be between 1 and 100.' };
    }
    return { value, error: '' };
  }

  if (typeof value !== 'string') {
    return { value: null, error: 'People must be a whole number between 1 and 100.' };
  }

  const text = value.trim();
  if (text === '') {
    return { value: null, error: 'Enter a whole number between 1 and 100.' };
  }
  if (text.startsWith('-')) {
    return { value: null, error: 'People cannot be negative.' };
  }
  if (!INTEGER_PATTERN.test(text)) {
    return { value: null, error: 'People must be a whole number between 1 and 100.' };
  }

  const parsed = Number(text);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
    return { value: null, error: 'People must be between 1 and 100.' };
  }
  return { value: parsed, error: '' };
}

/**
 * Format integer cents as USD string ($X.XX) with a leading "$" and two decimal places.
 */
export function formatCents(cents) {
  if (typeof cents !== 'number' || !Number.isFinite(cents)) {
    throw new RangeError('cents must be a finite number.');
  }
  const safeCents = Math.round(cents);
  if (safeCents === 0) {
    return '$0.00';
  }
  const sign = safeCents < 0 ? '-' : '';
  const abs = Math.abs(safeCents);
  const dollars = Math.floor(abs / 100);
  const remainder = String(abs % 100).padStart(2, '0');
  return `${sign}$${dollars}.${remainder}`;
}

/**
 * Parse and validate raw form input strings/values.
 * Empty subtotal, tax, tip, and custom share inputs are treated as 0 without error.
 */
export function validateInputs(raw = {}) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      valid: false,
      errors: { form: 'Invalid input payload.' },
      customShareErrors: [],
      parsed: null,
    };
  }

  const errors = {};
  const taxMode = raw.taxMode === 'dollar' ? 'dollar' : 'percent';
  const tipMode = raw.tipMode === 'dollar' ? 'dollar' : 'percent';
  const tipBase = raw.tipBase === 'post-tax' ? 'post-tax' : 'pre-tax';
  const splitMode =
    raw.splitMode === 'custom' || raw.customSplit === true ? 'custom' : 'even';

  const subtotalResult = parseNonNegativeField(raw.subtotal, 'Subtotal');
  if (subtotalResult.error) errors.subtotal = subtotalResult.error;

  const taxResult = parseNonNegativeField(raw.tax, 'Tax');
  if (taxResult.error) errors.tax = taxResult.error;

  const tipResult = parseNonNegativeField(raw.tip, 'Tip');
  if (tipResult.error) errors.tip = tipResult.error;

  const peopleResult = parsePeopleField(raw.people);
  if (peopleResult.error) errors.people = peopleResult.error;

  const people = peopleResult.value;
  let customShares = null;
  const customShareErrors = [];

  if (splitMode === 'custom') {
    if (raw.customShares === undefined || raw.customShares === null) {
      if (people !== null) {
        customShares = Array(people).fill(0);
        for (let i = 0; i < people; i += 1) {
          customShareErrors.push('');
        }
      }
    } else if (!Array.isArray(raw.customShares)) {
      errors.customShares = 'Custom shares must be provided as a list.';
    } else {
      if (people !== null && raw.customShares.length !== people) {
        const shareNoun = people === 1 ? 'share' : 'shares';
        errors.customShares = `Expected ${people} custom ${shareNoun}, got ${raw.customShares.length}.`;
      }
      customShares = [];
      for (let i = 0; i < raw.customShares.length; i += 1) {
        const shareResult = parseNonNegativeField(
          raw.customShares[i],
          `Person ${i + 1} share`
        );
        customShareErrors.push(shareResult.error);
        if (shareResult.error) {
          if (!errors.customShares) {
            errors.customShares = shareResult.error;
          }
        } else {
          customShares.push(shareResult.value);
        }
      }
    }
  }

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    errors,
    customShareErrors,
    parsed: valid
      ? {
          subtotal: subtotalResult.value,
          tax: taxResult.value,
          tip: tipResult.value,
          taxMode,
          tipMode,
          tipBase,
          people,
          splitMode,
          customShares,
        }
      : null,
  };
}

function assertNonNegativeFinite(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || Object.is(value, -0)) {
    throw new RangeError(`${name} must be a finite number greater than or equal to 0.`);
  }
}

/**
 * Perform bill-splitting math strictly in integer cents.
 */
export function calculateSplit({
  subtotal = 0,
  tax = 0,
  tip = 0,
  taxMode = 'percent',
  tipMode = 'percent',
  tipBase = 'pre-tax',
  people = 2,
  splitMode = 'even',
  customSplit = false,
  customShares = null,
} = {}) {
  assertNonNegativeFinite(subtotal, 'subtotal');
  assertNonNegativeFinite(tax, 'tax');
  assertNonNegativeFinite(tip, 'tip');

  if (taxMode !== 'percent' && taxMode !== 'dollar') {
    throw new RangeError('taxMode must be "percent" or "dollar".');
  }
  if (tipMode !== 'percent' && tipMode !== 'dollar') {
    throw new RangeError('tipMode must be "percent" or "dollar".');
  }
  if (tipBase !== 'pre-tax' && tipBase !== 'post-tax') {
    throw new RangeError('tipBase must be "pre-tax" or "post-tax".');
  }
  if (
    typeof people !== 'number' ||
    !Number.isInteger(people) ||
    people < 1 ||
    people > 100
  ) {
    throw new RangeError('people must be an integer between 1 and 100.');
  }

  const mode =
    splitMode === 'custom' || customSplit === true || Array.isArray(customShares)
      ? 'custom'
      : 'even';

  const subtotalCents = Math.round(subtotal * 100);

  const taxCents =
    taxMode === 'percent'
      ? Math.round(subtotalCents * (tax / 100))
      : Math.round(tax * 100);

  let tipCents;
  if (tipMode === 'dollar') {
    tipCents = Math.round(tip * 100);
  } else if (tipBase === 'post-tax') {
    tipCents = Math.round((subtotalCents + taxCents) * (tip / 100));
  } else {
    tipCents = Math.round(subtotalCents * (tip / 100));
  }

  const totalCents = subtotalCents + taxCents + tipCents;
  const baseShareCents = Math.floor(totalCents / people);
  const remainderCents = totalCents % people;
  const lowerCount = people - remainderCents;
  const higherCount = remainderCents;

  let sharesCents;
  let customTotalCents;
  let differenceCents;
  let customMatchesTotal;
  let customMismatch;

  if (mode === 'custom') {
    const rawShares = customShares === null ? Array(people).fill(0) : customShares;
    if (!Array.isArray(rawShares) || rawShares.length !== people) {
      throw new RangeError(`customShares must be an array of length ${people}.`);
    }
    sharesCents = rawShares.map((amount, index) => {
      assertNonNegativeFinite(amount, `customShares[${index}]`);
      return Math.round(amount * 100);
    });
    customTotalCents = sharesCents.reduce((sum, cents) => sum + cents, 0);
    differenceCents = totalCents - customTotalCents;
    customMatchesTotal = customTotalCents === totalCents;
    customMismatch = !customMatchesTotal;
  } else {
    sharesCents = Array.from({ length: people }, (_, index) =>
      index < higherCount ? baseShareCents + 1 : baseShareCents
    );
    customTotalCents = totalCents;
    differenceCents = 0;
    customMatchesTotal = true;
    customMismatch = false;
  }

  return {
    subtotalCents,
    taxCents,
    tipCents,
    totalCents,
    people,
    splitMode: mode,
    baseShareCents,
    remainderCents,
    lowerCount,
    higherCount,
    sharesCents,
    customTotalCents,
    differenceCents,
    customMatchesTotal,
    customMismatch,
  };
}

/**
 * Return an inline warning message when custom shares do not add up to the grand total,
 * or null when in even mode or when custom shares match the grand total.
 */
export function formatCustomMismatchWarning(result) {
  if (!result || result.splitMode !== 'custom' || result.customMatchesTotal) {
    return null;
  }

  const { totalCents, customTotalCents } = result;
  if (customTotalCents < totalCents) {
    const shortCents = totalCents - customTotalCents;
    return `Custom shares add up to ${formatCents(customTotalCents)}, which is ${formatCents(shortCents)} short of the ${formatCents(totalCents)} grand total.`;
  }

  const overCents = customTotalCents - totalCents;
  return `Custom shares add up to ${formatCents(customTotalCents)}, which exceeds the ${formatCents(totalCents)} grand total by ${formatCents(overCents)}.`;
}

/**
 * Format the prominent on-screen per-person split text.
 */
export function formatSplitText(result) {
  const {
    totalCents,
    people,
    splitMode,
    baseShareCents,
    remainderCents,
    lowerCount,
    higherCount,
    sharesCents,
    customTotalCents,
    customMatchesTotal,
  } = result;

  if (splitMode === 'custom') {
    if (people === 1 && customMatchesTotal) {
      return `1 person pays ${formatCents(sharesCents[0])}`;
    }
    if (customMatchesTotal) {
      return `Custom split (${people} ${personWord(people)})`;
    }
    return `Custom split (${formatCents(customTotalCents)} of ${formatCents(totalCents)})`;
  }

  if (people === 1) {
    return `1 person pays ${formatCents(totalCents)}`;
  }

  if (remainderCents === 0) {
    return `${formatCents(baseShareCents)} per person`;
  }

  const lowerPart = `${lowerCount} ${personWord(lowerCount)} ${payVerb(lowerCount)} ${formatCents(baseShareCents)}`;
  const higherPart = `${higherCount} ${personWord(higherCount)} ${payVerb(higherCount)} ${formatCents(baseShareCents + 1)}`;
  return `${lowerPart}, ${higherPart}`;
}

/**
 * Return a short footer note explaining how leftover rounding cents were assigned,
 * or null when the split divides evenly or uses custom shares.
 */
export function formatRoundingNote(result) {
  const { totalCents, splitMode, remainderCents, higherCount } = result;

  if (splitMode === 'custom' || remainderCents === 0) {
    return null;
  }

  const centWord = remainderCents === 1 ? 'cent' : 'cents';
  const eachSuffix = higherCount === 1 ? '' : ' each';
  return `Includes ${remainderCents} leftover ${centWord} assigned to ${higherCount} ${personWord(higherCount)} ($0.01 extra${eachSuffix}) so the shares sum to ${formatCents(totalCents)}.`;
}

/**
 * Return display labels for Tax and Tip breakdown rows.
 */
export function formatLineLabels({
  tax = 0,
  tip = 0,
  taxMode = 'percent',
  tipMode = 'percent',
  tipBase = 'pre-tax',
} = {}) {
  const taxLabel = taxMode === 'percent' ? `Tax (${formatRate(tax)}%)` : 'Tax';
  const tipLabel =
    tipMode === 'percent' ? `Tip (${formatRate(tip)}%, ${tipBase})` : 'Tip';
  return { taxLabel, tipLabel };
}

/**
 * Format the plain-text summary copied to the clipboard.
 * Includes subtotal, tax, tip, grand total, and each person's share.
 */
export function formatSummaryText(result, inputMeta = {}) {
  const { taxLabel, tipLabel } = formatLineLabels(inputMeta);
  const {
    subtotalCents,
    taxCents,
    tipCents,
    totalCents,
    people,
    splitMode,
    baseShareCents,
    remainderCents,
    lowerCount,
    higherCount,
    sharesCents,
  } = result;

  const lines = [
    'BillSplit Summary',
    `Subtotal: ${formatCents(subtotalCents)}`,
    `${taxLabel}: ${formatCents(taxCents)}`,
    `${tipLabel}: ${formatCents(tipCents)}`,
    `Grand Total: ${formatCents(totalCents)}`,
  ];

  if (splitMode === 'custom') {
    lines.push(`Custom Split (${people} ${personWord(people)}):`);
    sharesCents.forEach((cents, idx) => {
      lines.push(`  Person ${idx + 1}: ${formatCents(cents)}`);
    });
    const warning = formatCustomMismatchWarning(result);
    if (warning) {
      lines.push(`Warning: ${warning}`);
    }
  } else {
    if (people === 1) {
      lines.push(`Split (1 person): ${formatCents(totalCents)}`);
    } else if (remainderCents === 0) {
      lines.push(`Split (${people} people): ${formatCents(baseShareCents)} each`);
    } else {
      const lowerPart = `${lowerCount} ${personWord(lowerCount)} ${payVerb(lowerCount)} ${formatCents(baseShareCents)}`;
      const higherPart = `${higherCount} ${personWord(higherCount)} ${payVerb(higherCount)} ${formatCents(baseShareCents + 1)}`;
      lines.push(`Split (${people} people): ${lowerPart}, ${higherPart}`);
    }
    sharesCents.forEach((cents, idx) => {
      lines.push(`  Person ${idx + 1}: ${formatCents(cents)}`);
    });
  }

  return lines.join('\n');
}
