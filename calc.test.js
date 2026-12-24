import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  calculateSplit,
  formatCents,
  formatCustomMismatchWarning,
  formatLineLabels,
  formatRoundingNote,
  formatSplitText,
  formatSummaryText,
  validateInputs,
} from './public/calc.js';

describe('Even split calculations and summary formatting', () => {
  it('splits an even total equally across all people', () => {
    const result = calculateSplit({
      subtotal: 80,
      tax: 10,
      tip: 15,
      taxMode: 'percent',
      tipMode: 'percent',
      tipBase: 'pre-tax',
      people: 4,
    });

    assert.equal(result.subtotalCents, 8000);
    assert.equal(result.taxCents, 800);
    assert.equal(result.tipCents, 1200);
    assert.equal(result.totalCents, 10000);
    assert.equal(result.baseShareCents, 2500);
    assert.equal(result.remainderCents, 0);
    assert.equal(result.lowerCount, 4);
    assert.equal(result.higherCount, 0);
    assert.deepEqual(result.sharesCents, [2500, 2500, 2500, 2500]);
    assert.equal(formatSplitText(result), '$25.00 per person');
    assert.equal(formatRoundingNote(result), null);
  });

  it('supports post-tax percentage tip and fixed dollar tax/tip modes', () => {
    const postTax = calculateSplit({
      subtotal: 100,
      tax: 10,
      tip: 20,
      taxMode: 'percent',
      tipMode: 'percent',
      tipBase: 'post-tax',
      people: 3,
    });
    assert.equal(postTax.taxCents, 1000);
    assert.equal(postTax.tipCents, 2200);
    assert.equal(postTax.totalCents, 13200);
    assert.deepEqual(postTax.sharesCents, [4400, 4400, 4400]);

    const dollarModes = calculateSplit({
      subtotal: 60,
      tax: 5.25,
      tip: 10.75,
      taxMode: 'dollar',
      tipMode: 'dollar',
      people: 4,
    });
    assert.equal(dollarModes.subtotalCents, 6000);
    assert.equal(dollarModes.taxCents, 525);
    assert.equal(dollarModes.tipCents, 1075);
    assert.equal(dollarModes.totalCents, 7600);
    assert.deepEqual(dollarModes.sharesCents, [1900, 1900, 1900, 1900]);
  });

  it('handles 1-person bills cleanly', () => {
    const result = calculateSplit({
      subtotal: 42.5,
      tax: 8,
      tip: 10,
      taxMode: 'percent',
      tipMode: 'dollar',
      people: 1,
    });

    assert.equal(result.totalCents, 5590);
    assert.deepEqual(result.sharesCents, [5590]);
    assert.equal(formatSplitText(result), '1 person pays $55.90');
    assert.equal(formatRoundingNote(result), null);
  });

  it('formats plain-text summary with subtotal, tax, tip, grand total, and each share', () => {
    const parsedInput = {
      subtotal: 80,
      tax: 10,
      tip: 15,
      taxMode: 'percent',
      tipMode: 'percent',
      tipBase: 'pre-tax',
      people: 2,
    };
    const result = calculateSplit(parsedInput);
    const summary = formatSummaryText(result, parsedInput);

    assert.match(summary, /Subtotal: \$80\.00/);
    assert.match(summary, /Tax \(10%\): \$8\.00/);
    assert.match(summary, /Tip \(15%, pre-tax\): \$12\.00/);
    assert.match(summary, /Grand Total: \$100\.00/);
    assert.match(summary, /Split \(2 people\): \$50\.00 each/);
    assert.match(summary, /Person 1: \$50\.00/);
    assert.match(summary, /Person 2: \$50\.00/);
  });
});

describe('Uneven cent rounding', () => {
  it('splits $10.00 across 3 people with exact cent conservation', () => {
    const result = calculateSplit({
      subtotal: 10,
      tax: 0,
      tip: 0,
      people: 3,
    });

    assert.equal(result.totalCents, 1000);
    assert.equal(result.baseShareCents, 333);
    assert.equal(result.remainderCents, 1);
    assert.equal(result.lowerCount, 2);
    assert.equal(result.higherCount, 1);
    assert.deepEqual(result.sharesCents, [334, 333, 333]);
    assert.equal(
      result.sharesCents.reduce((sum, c) => sum + c, 0),
      1000
    );
    assert.equal(formatSplitText(result), '2 people pay $3.33, 1 person pays $3.34');
    assert.match(formatRoundingNote(result), /1 leftover cent/);
  });

  it('splits $100.00 across 3 people with exact cent conservation', () => {
    const result = calculateSplit({
      subtotal: 100,
      tax: 0,
      tip: 0,
      people: 3,
    });

    assert.equal(result.totalCents, 10000);
    assert.equal(result.baseShareCents, 3333);
    assert.equal(result.remainderCents, 1);
    assert.equal(result.lowerCount, 2);
    assert.equal(result.higherCount, 1);
    assert.deepEqual(result.sharesCents, [3334, 3333, 3333]);
    assert.equal(
      result.sharesCents.reduce((sum, c) => sum + c, 0),
      10000
    );
    assert.equal(formatSplitText(result), '2 people pay $33.33, 1 person pays $33.34');

    const summary = formatSummaryText(result, {
      tax: 0,
      tip: 0,
      taxMode: 'percent',
      tipMode: 'percent',
      tipBase: 'pre-tax',
    });
    assert.match(summary, /Person 1: \$33\.34/);
    assert.match(summary, /Person 2: \$33\.33/);
    assert.match(summary, /Person 3: \$33\.33/);
  });

  it('distributes multiple leftover cents accurately (e.g. $20.00 / 3)', () => {
    const result = calculateSplit({
      subtotal: 20,
      tax: 0,
      tip: 0,
      people: 3,
    });

    assert.equal(result.totalCents, 2000);
    assert.equal(result.baseShareCents, 666);
    assert.equal(result.remainderCents, 2);
    assert.equal(result.lowerCount, 1);
    assert.equal(result.higherCount, 2);
    assert.deepEqual(result.sharesCents, [667, 667, 666]);
    assert.equal(
      result.sharesCents.reduce((sum, c) => sum + c, 0),
      2000
    );
    assert.equal(formatSplitText(result), '1 person pays $6.66, 2 people pay $6.67');
    assert.match(formatRoundingNote(result), /2 leftover cents/);
  });

  it('conserves exact integer cents across arbitrary totals and group sizes', () => {
    for (const subtotal of [0.01, 0.02, 10, 33.33, 99.99, 100, 247.83]) {
      for (const people of [1, 2, 3, 6, 7, 13, 29]) {
        const result = calculateSplit({
          subtotal,
          tax: 8.875,
          tip: 18,
          taxMode: 'percent',
          tipMode: 'percent',
          tipBase: 'post-tax',
          people,
        });
        const sumCents = result.sharesCents.reduce((sum, c) => sum + c, 0);
        assert.equal(sumCents, result.totalCents);
        assert.equal(result.sharesCents.length, people);
      }
    }
  });
});

describe('Zero tax and zero tip', () => {
  it('calculates exact shares when tax and tip are 0', () => {
    const result = calculateSplit({
      subtotal: 45,
      tax: 0,
      tip: 0,
      taxMode: 'percent',
      tipMode: 'percent',
      tipBase: 'post-tax',
      people: 3,
    });

    assert.equal(result.subtotalCents, 4500);
    assert.equal(result.taxCents, 0);
    assert.equal(result.tipCents, 0);
    assert.equal(result.totalCents, 4500);
    assert.deepEqual(result.sharesCents, [1500, 1500, 1500]);
  });

  it('treats empty tax, tip, and subtotal strings as 0 without validation errors', () => {
    const validation = validateInputs({
      subtotal: '',
      tax: '',
      tip: '',
      people: '2',
    });

    assert.equal(validation.valid, true);
    assert.deepEqual(validation.errors, {});
    assert.equal(validation.parsed.subtotal, 0);
    assert.equal(validation.parsed.tax, 0);
    assert.equal(validation.parsed.tip, 0);

    const result = calculateSplit(validation.parsed);
    assert.equal(result.totalCents, 0);
    assert.deepEqual(result.sharesCents, [0, 0]);
    assert.equal(formatSplitText(result), '$0.00 per person');
    assert.equal(formatCents(result.totalCents), '$0.00');
  });
});

describe('Custom split matching the total', () => {
  it('accepts custom dollar shares that sum exactly to the grand total', () => {
    const validation = validateInputs({
      subtotal: '80.00',
      tax: '10',
      tip: '15',
      taxMode: 'percent',
      tipMode: 'percent',
      tipBase: 'pre-tax',
      people: '3',
      splitMode: 'custom',
      customShares: ['45.50', '34.50', '20.00'],
    });

    assert.equal(validation.valid, true);
    assert.equal(validation.parsed.splitMode, 'custom');

    const result = calculateSplit(validation.parsed);
    assert.equal(result.totalCents, 10000);
    assert.deepEqual(result.sharesCents, [4550, 3450, 2000]);
    assert.equal(result.customTotalCents, 10000);
    assert.equal(result.differenceCents, 0);
    assert.equal(result.customMatchesTotal, true);
    assert.equal(result.customMismatch, false);
    assert.equal(formatCustomMismatchWarning(result), null);

    const summary = formatSummaryText(result, validation.parsed);
    assert.match(summary, /Grand Total: \$100\.00/);
    assert.match(summary, /Custom Split \(3 people\):/);
    assert.match(summary, /Person 1: \$45\.50/);
    assert.match(summary, /Person 2: \$34\.50/);
    assert.match(summary, /Person 3: \$20\.00/);
    assert.doesNotMatch(summary, /Warning:/);
  });

  it('allows $0.00 custom share for a participant when remaining shares cover the total', () => {
    const validation = validateInputs({
      subtotal: '60',
      tax: '0',
      tip: '0',
      people: '3',
      splitMode: 'custom',
      customShares: ['', '35.25', '24.75'],
    });

    assert.equal(validation.valid, true);
    const result = calculateSplit(validation.parsed);
    assert.deepEqual(result.sharesCents, [0, 3525, 2475]);
    assert.equal(result.customMatchesTotal, true);
    assert.equal(result.customMismatch, false);
    assert.equal(formatCustomMismatchWarning(result), null);
  });
});

describe('Custom split mismatch detection', () => {
  it('detects when custom shares sum to less than the grand total', () => {
    const result = calculateSplit({
      subtotal: 80,
      tax: 8,
      tip: 12,
      taxMode: 'dollar',
      tipMode: 'dollar',
      people: 3,
      splitMode: 'custom',
      customShares: [30, 25, 20],
    });

    assert.equal(result.totalCents, 10000);
    assert.equal(result.customTotalCents, 7500);
    assert.equal(result.differenceCents, 2500);
    assert.equal(result.customMatchesTotal, false);
    assert.equal(result.customMismatch, true);

    const warning = formatCustomMismatchWarning(result);
    assert.ok(warning);
    assert.match(warning, /\$75\.00/);
    assert.match(warning, /\$25\.00 short/);
    assert.match(warning, /\$100\.00 grand total/);

    const summary = formatSummaryText(result, {
      taxMode: 'dollar',
      tipMode: 'dollar',
    });
    assert.match(summary, /Warning: .*\$25\.00 short/);
  });

  it('detects when custom shares exceed the grand total (including by 1 cent)', () => {
    const result = calculateSplit({
      subtotal: 10,
      tax: 0,
      tip: 0,
      people: 3,
      splitMode: 'custom',
      customShares: [3.34, 3.34, 3.33],
    });

    assert.equal(result.totalCents, 1000);
    assert.equal(result.customTotalCents, 1001);
    assert.equal(result.differenceCents, -1);
    assert.equal(result.customMatchesTotal, false);
    assert.equal(result.customMismatch, true);

    const warning = formatCustomMismatchWarning(result);
    assert.ok(warning);
    assert.match(warning, /\$10\.01/);
    assert.match(warning, /exceeds the \$10\.00 grand total by \$0\.01/);
  });
});

describe('Invalid or negative input handling', () => {
  it('rejects negative values across subtotal, tax, tip, people, and custom shares in validateInputs', () => {
    const negSubtotal = validateInputs({ subtotal: '-12.50', people: '2' });
    assert.equal(negSubtotal.valid, false);
    assert.match(negSubtotal.errors.subtotal, /cannot be negative/i);
    assert.equal(negSubtotal.parsed, null);

    const negTax = validateInputs({ subtotal: '50', tax: -5, people: 2 });
    assert.equal(negTax.valid, false);
    assert.match(negTax.errors.tax, /cannot be negative/i);

    const negTip = validateInputs({ subtotal: '50', tip: '-3', people: '2' });
    assert.equal(negTip.valid, false);
    assert.match(negTip.errors.tip, /cannot be negative/i);

    const negPeople = validateInputs({ subtotal: '50', people: '-2' });
    assert.equal(negPeople.valid, false);
    assert.match(negPeople.errors.people, /cannot be negative/i);

    const negCustomShare = validateInputs({
      subtotal: '50',
      people: '2',
      splitMode: 'custom',
      customShares: ['60', '-10'],
    });
    assert.equal(negCustomShare.valid, false);
    assert.match(negCustomShare.errors.customShares, /cannot be negative/i);
    assert.equal(negCustomShare.customShareErrors[0], '');
    assert.match(negCustomShare.customShareErrors[1], /cannot be negative/i);

    const simultaneousInvalid = validateInputs({
      subtotal: '-1',
      people: '0',
      splitMode: 'custom',
      customShares: ['10', '-2'],
    });
    assert.equal(simultaneousInvalid.valid, false);
    assert.ok(simultaneousInvalid.errors.subtotal);
    assert.ok(simultaneousInvalid.errors.people);
    assert.ok(simultaneousInvalid.errors.customShares);
    assert.match(simultaneousInvalid.customShareErrors[1], /cannot be negative/i);
  });

  it('rejects malformed strings, NaN, Infinity, and out-of-range people counts', () => {
    for (const badAmount of ['abc', '$20', '10.2.3', NaN, Infinity, -Infinity, {}]) {
      const check = validateInputs({ subtotal: badAmount, people: '2' });
      assert.equal(check.valid, false, `Expected subtotal=${String(badAmount)} to fail`);
      assert.ok(check.errors.subtotal);
    }

    for (const badPeople of ['', '0', 0, '2.5', 2.5, '101', 101, 'three', NaN]) {
      const check = validateInputs({ subtotal: '20', people: badPeople });
      assert.equal(check.valid, false, `Expected people=${String(badPeople)} to fail`);
      assert.ok(check.errors.people);
    }

    const wrongShareCount = validateInputs({
      subtotal: '30',
      people: '3',
      splitMode: 'custom',
      customShares: ['15', '15'],
    });
    assert.equal(wrongShareCount.valid, false);
    assert.ok(wrongShareCount.errors.customShares);

    assert.equal(validateInputs(null).valid, false);
    assert.equal(validateInputs([]).valid, false);
  });

  it('throws RangeError when calculateSplit is called directly with negative or invalid values', () => {
    assert.throws(() => calculateSplit({ subtotal: -1, people: 2 }), RangeError);
    assert.throws(() => calculateSplit({ subtotal: 10, tax: -0.01, people: 2 }), RangeError);
    assert.throws(() => calculateSplit({ subtotal: 10, tip: -5, people: 2 }), RangeError);
    assert.throws(() => calculateSplit({ subtotal: NaN, people: 2 }), RangeError);
    assert.throws(() => calculateSplit({ subtotal: 10, people: 0 }), RangeError);
    assert.throws(() => calculateSplit({ subtotal: 10, people: -3 }), RangeError);
    assert.throws(() => calculateSplit({ subtotal: 10, people: 2.5 }), RangeError);
    assert.throws(() => calculateSplit({ subtotal: 10, people: 101 }), RangeError);
    assert.throws(
      () =>
        calculateSplit({
          subtotal: 20,
          people: 2,
          splitMode: 'custom',
          customShares: [25, -5],
        }),
      RangeError
    );
    assert.throws(
      () =>
        calculateSplit({
          subtotal: 20,
          people: 3,
          splitMode: 'custom',
          customShares: [10, 10],
        }),
      RangeError
    );
  });

  it('formats labels and currency outputs consistently as $X.XX', () => {
    const currencyPattern = /^\$\d+\.\d{2}$/;
    for (const cents of [0, -0, 1, 5, 99, 100, 3333, 3334, 10000, 123456]) {
      const formatted = formatCents(cents);
      assert.match(formatted, currencyPattern);
    }
    assert.equal(formatCents(0), '$0.00');
    assert.equal(formatCents(-0), '$0.00');
    assert.equal(formatCents(5), '$0.05');
    assert.equal(formatCents(10000), '$100.00');
    assert.equal(formatCents(-250), '-$2.50');
    assert.throws(() => formatCents(NaN), RangeError);
    assert.throws(() => formatCents(Infinity), RangeError);

    const uneven = calculateSplit({ subtotal: 100, tax: 0, tip: 0, people: 3 });
    const unevenTokens = [
      ...formatSplitText(uneven).matchAll(/\$\S+/g),
      ...formatRoundingNote(uneven).matchAll(/\$\S+/g),
      ...formatSummaryText(uneven).matchAll(/\$\S+/g),
    ].map((m) => m[0].replace(/[.,)]+$/, ''));
    assert.ok(unevenTokens.length > 0);
    for (const token of unevenTokens) {
      assert.match(token, currencyPattern, `Expected ${token} to match $X.XX`);
    }

    const mismatch = calculateSplit({
      subtotal: 50,
      tax: 0,
      tip: 0,
      people: 2,
      splitMode: 'custom',
      customShares: [20, 15.5],
    });
    const warningTokens = [...formatCustomMismatchWarning(mismatch).matchAll(/\$\S+/g)].map(
      (m) => m[0].replace(/[.,)]+$/, '')
    );
    assert.equal(warningTokens.length, 3);
    for (const token of warningTokens) {
      assert.match(token, currencyPattern, `Expected ${token} to match $X.XX`);
    }

    const labels = formatLineLabels({
      tax: 8.5,
      tip: 18,
      taxMode: 'percent',
      tipMode: 'percent',
      tipBase: 'post-tax',
    });
    assert.deepEqual(labels, {
      taxLabel: 'Tax (8.5%)',
      tipLabel: 'Tip (18%, post-tax)',
    });
  });
});
