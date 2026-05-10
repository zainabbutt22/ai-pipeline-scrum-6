'use strict';

const fs   = require('fs');
const vm   = require('vm');
const path = require('path');

// Load the pure calculation functions out of the inline <script> in index.html
// using Node's vm module so the DOM-wiring code (guarded by typeof document)
// is never executed during tests.
let calculateTip, calculateTotal, calculatePerPerson;

beforeAll(() => {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const matches = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
  if (!matches.length) throw new Error('No <script> tag found in index.html');

  // Use the last <script> block (the app logic one)
  const scriptContent = matches[matches.length - 1][1];

  const moduleObj = { exports: {} };
  const context = vm.createContext({
    module:     moduleObj,
    Math,
    parseFloat,
    parseInt,
    // document is intentionally absent so the DOM guard is false
  });

  vm.runInContext(scriptContent, context);
  ({ calculateTip, calculateTotal, calculatePerPerson } = context.module.exports);
});

// ─── calculateTip ─────────────────────────────────────────────────────────────

describe('calculateTip', () => {
  test('returns 18.00 for $100 bill at 18%', () => {
    expect(calculateTip(100, 18)).toBe(18);
  });

  test('returns 10.00 for $100 bill at 10%', () => {
    expect(calculateTip(100, 10)).toBe(10);
  });

  test('returns 15.00 for $100 bill at 15%', () => {
    expect(calculateTip(100, 15)).toBe(15);
  });

  test('returns 20.00 for $100 bill at 20%', () => {
    expect(calculateTip(100, 20)).toBe(20);
  });

  test('handles decimal bill amounts', () => {
    expect(calculateTip(45.50, 20)).toBe(9.10);
  });

  test('handles a custom (non-preset) tip percentage', () => {
    expect(calculateTip(100, 25)).toBe(25);
  });

  test('rounds result to 2 decimal places', () => {
    // 33.33 * 18% = 5.9994 → rounds to 6.00
    expect(calculateTip(33.33, 18)).toBe(6);
  });

  test('returns 0 when bill is 0', () => {
    expect(calculateTip(0, 18)).toBe(0);
  });

  test('returns 0 when bill is negative', () => {
    expect(calculateTip(-50, 18)).toBe(0);
  });

  test('returns 0 when tip percent is 0', () => {
    expect(calculateTip(100, 0)).toBe(0);
  });
});

// ─── calculateTotal ───────────────────────────────────────────────────────────

describe('calculateTotal', () => {
  test('sums bill and tip correctly', () => {
    expect(calculateTotal(100, 18)).toBe(118);
  });

  test('handles decimal values', () => {
    expect(calculateTotal(45.50, 9.10)).toBe(54.60);
  });

  test('returns bill + tip for small values', () => {
    expect(calculateTotal(10, 1.50)).toBe(11.50);
  });

  test('returns 0 when bill is 0', () => {
    expect(calculateTotal(0, 0)).toBe(0);
  });

  test('returns 0 when bill is negative', () => {
    expect(calculateTotal(-100, 18)).toBe(0);
  });

  test('works when tip is 0', () => {
    expect(calculateTotal(50, 0)).toBe(50);
  });
});

// ─── calculatePerPerson ───────────────────────────────────────────────────────

describe('calculatePerPerson', () => {
  test('returns full amount for 1 person', () => {
    expect(calculatePerPerson(118, 1)).toBe(118);
  });

  test('splits evenly between 2 people', () => {
    expect(calculatePerPerson(118, 2)).toBe(59);
  });

  test('rounds to 2 decimal places for uneven splits', () => {
    // 100 / 3 = 33.333... → 33.33
    expect(calculatePerPerson(100, 3)).toBe(33.33);
  });

  test('returns 0 when amount is 0', () => {
    expect(calculatePerPerson(0, 2)).toBe(0);
  });

  test('returns 0 when people is 0 (guard against division by zero)', () => {
    expect(calculatePerPerson(118, 0)).toBe(0);
  });

  test('returns 0 when people is negative', () => {
    expect(calculatePerPerson(118, -1)).toBe(0);
  });
});

// ─── Acceptance criteria ──────────────────────────────────────────────────────

describe('Acceptance criteria', () => {
  test('bill $100 + 18% tip → tip display shows 18.00', () => {
    const tip = calculateTip(100, 18);
    expect(tip.toFixed(2)).toBe('18.00');
  });

  test('changing number of people updates per-person amount correctly', () => {
    const bill  = 100;
    const tip   = calculateTip(bill, 18);       // 18.00
    const total = calculateTotal(bill, tip);    // 118.00

    expect(calculatePerPerson(total, 1).toFixed(2)).toBe('118.00');
    expect(calculatePerPerson(total, 2).toFixed(2)).toBe('59.00');
    expect(calculatePerPerson(total, 4).toFixed(2)).toBe('29.50');
  });

  test('custom tip percentage is used in calculation', () => {
    expect(calculateTip(100, 22).toFixed(2)).toBe('22.00');
    expect(calculateTip(200, 7).toFixed(2)).toBe('14.00');
  });

  test('reset state: all values are 0.00', () => {
    // When inputs are cleared the functions receive 0 / 1
    expect(calculateTip(0, 0).toFixed(2)).toBe('0.00');
    expect(calculateTotal(0, 0).toFixed(2)).toBe('0.00');
    expect(calculatePerPerson(0, 1).toFixed(2)).toBe('0.00');
  });

  test('tip + total compose correctly end-to-end', () => {
    const bill      = 85.40;
    const tipPct    = 15;
    const tip       = calculateTip(bill, tipPct);
    const total     = calculateTotal(bill, tip);
    const perPerson = calculatePerPerson(total, 2);

    expect(tip).toBe(12.81);
    expect(total).toBe(98.21);
    expect(perPerson).toBe(49.11);
  });
});
