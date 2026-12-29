import test from 'node:test';
import assert from 'node:assert/strict';

import { STATE_CODES, COMPANY_TYPE_CODES } from '../js/codes.js';
import { validateIdentifier, validateBatch } from '../js/validator.js';
import { sanitizeCsvCell, resultsToCsv } from '../js/csv.js';

const FIXED_YEAR = 2026;

test('validates Reliance Industries CIN L17110MH1973PLC019786', () => {
  const res = validateIdentifier('L17110MH1973PLC019786', 1, FIXED_YEAR);
  assert.equal(res.valid, true);
  assert.equal(res.entityKind, 'Company');
  assert.equal(res.listingShort, 'Listed');
  assert.equal(res.state, 'Maharashtra');
  assert.equal(res.year, '1973');
  assert.equal(res.companyType, 'Public limited company');
  assert.equal(res.visibility, 'public');
  assert.equal(res.errors.length, 0);
  assert.equal(res.warnings.length, 0);
  assert.equal(res.parts.length, 6);
});

test('validates standard LLPIN AAA-1234', () => {
  const res = validateIdentifier('AAA-1234', 1, FIXED_YEAR);
  assert.equal(res.valid, true);
  assert.equal(res.entityKind, 'LLP');
  assert.equal(res.listing, 'Not encoded in an LLPIN');
  assert.equal(res.state, 'Not encoded in an LLPIN');
  assert.equal(res.year, 'Not encoded in an LLPIN');
  assert.equal(res.companyType, 'Limited Liability Partnership');
  assert.equal(res.errors.length, 0);
  assert.equal(res.parts.length, 3);
});

test('accepts lowercase and padded versions of CIN and LLPIN', () => {
  const cin = validateIdentifier('  l17110mh1973plc019786  ', 3, FIXED_YEAR);
  assert.equal(cin.valid, true);
  assert.equal(cin.normalized, 'L17110MH1973PLC019786');
  assert.equal(cin.lineNumber, 3);

  const llpin = validateIdentifier('\t aaa-1234 \t', 4, FIXED_YEAR);
  assert.equal(llpin.valid, true);
  assert.equal(llpin.normalized, 'AAA-1234');
  assert.equal(llpin.lineNumber, 4);
});

test('rejects 20 and 22 character inputs with clear length error', () => {
  const short20 = validateIdentifier('L17110MH1973PLC01978', 1, FIXED_YEAR);
  assert.equal(short20.valid, false);
  assert.match(short20.errors.join(' '), /Expected 21 characters.*found 20/);

  const long22 = validateIdentifier('L17110MH1973PLC0197861', 1, FIXED_YEAR);
  assert.equal(long22.valid, false);
  assert.match(long22.errors.join(' '), /Expected 21 characters.*found 22/);
});

test('rejects bad first letter', () => {
  const res = validateIdentifier('X17110MH1973PLC019786', 1, FIXED_YEAR);
  assert.equal(res.valid, false);
  assert.match(res.errors[0], /Character 1/);
  assert.match(res.errors[0], /"X"/);
});

test('rejects unknown state code', () => {
  const res = validateIdentifier('L17110ZZ1973PLC019786', 1, FIXED_YEAR);
  assert.equal(res.valid, false);
  assert.match(res.errors[0], /Characters 7-8/);
  assert.match(res.errors[0], /"ZZ"/);
});

test('rejects CG and explains Chhattisgarh appears as CT in CINs', () => {
  const res = validateIdentifier('U12345CG2020PTC012345', 1, FIXED_YEAR);
  assert.equal(res.valid, false);
  assert.match(res.errors[0], /Chhattisgarh appears as CT in CINs/);
  assert.equal(res.suggestion, 'U12345CT2020PTC012345');
});

test('accepts CT and all old/new state pairs, DD/DN legacy, PN/TZ, and 2026 RoC codes without pre-2026 warnings', () => {
  const stateSamples = [
    'AN', 'AP', 'AR', 'AS', 'BR', 'CH', 'CT', 'DD', 'DL', 'DN',
    'GA', 'GJ', 'HP', 'HR', 'JH', 'JK', 'KA', 'KL', 'LD', 'LH',
    'MH', 'ML', 'MN', 'MP', 'MZ', 'NL', 'OD', 'OR', 'PB', 'PY',
    'RJ', 'SK', 'TG', 'TS', 'TN', 'TR', 'UP', 'UR', 'UT', 'WB',
    'PN', 'TZ', 'DC', 'MR', 'ME', 'UW', 'WR',
  ];
  assert.equal(Object.keys(STATE_CODES).length, stateSamples.length);

  for (const code of stateSamples) {
    const res = validateIdentifier(`U12345${code}2020PTC012345`, 1, FIXED_YEAR);
    assert.equal(res.valid, true, `Expected ${code} to be valid`);
    assert.equal(res.warnings.length, 0, `Did not expect warning for ${code} with year 2020`);
  }

  for (const roc of ['DC', 'MR', 'ME', 'UW', 'WR']) {
    const res = validateIdentifier(`U62011${roc}2026PTC000123`, 1, FIXED_YEAR);
    assert.equal(res.valid, true);
    assert.ok(res.notes.includes('New Registrar code introduced in 2026'));
  }

  for (const legacy of ['DD', 'DN']) {
    const res = validateIdentifier(`U12345${legacy}2010PTC012345`, 1, FIXED_YEAR);
    assert.equal(res.valid, true);
    assert.match(res.state, /legacy code/);
    assert.match(res.notes.join(' '), /merged in 2020/);
  }
});

test('validates all 13 company type codes and respects public/private rules', () => {
  const types = Object.keys(COMPANY_TYPE_CODES);
  assert.equal(types.length, 13);

  for (const typeCode of types) {
    const res = validateIdentifier(`U12345MH2020${typeCode}012345`, 1, FIXED_YEAR);
    assert.equal(res.valid, true, `Expected ${typeCode} to be valid`);
  }

  const flc = validateIdentifier('U65910WB1993FLC060810', 1, FIXED_YEAR);
  assert.equal(flc.companyType, 'Public company (FLC)');
  assert.match(flc.notes.join(' '), /Sources disagree on FLC/);

  for (const neutral of ['GOI', 'SGC', 'NPL', 'OPC']) {
    const res = validateIdentifier(`U12345MH2020${neutral}012345`, 1, FIXED_YEAR);
    assert.equal(res.visibility, null, `Should not guess public/private for ${neutral}`);
  }
});

test('validates incorporation year boundaries (1850 to current year)', () => {
  assert.equal(validateIdentifier('U12345MH1850PTC012345', 1, FIXED_YEAR).valid, true);
  assert.equal(validateIdentifier('U12345MH2026PTC012345', 1, FIXED_YEAR).valid, true);

  const pre1850 = validateIdentifier('U12345MH1849PTC012345', 1, FIXED_YEAR);
  assert.equal(pre1850.valid, false);
  assert.match(pre1850.errors[0], /1850/);

  const future = validateIdentifier('U12345MH2027PTC012345', 1, FIXED_YEAR);
  assert.equal(future.valid, false);
  assert.match(future.errors[0], /Characters 9-12.*future/);
});

test('rejects unknown company type and 000000 registration number', () => {
  const badType = validateIdentifier('U12345MH2020XYZ012345', 1, FIXED_YEAR);
  assert.equal(badType.valid, false);
  assert.match(badType.errors[0], /Characters 13-15/);

  const zeroReg = validateIdentifier('U12345MH2020PTC000000', 1, FIXED_YEAR);
  assert.equal(zeroReg.valid, false);
  assert.match(zeroReg.errors[0], /000000/);
});

test('detects letter O in year and lists EVERY problem in multi-error CIN', () => {
  const yearO = validateIdentifier('U12345MH19O3PTC012345', 1, FIXED_YEAR);
  assert.equal(yearO.valid, false);
  assert.equal(
    yearO.errors[0],
    'Characters 9-12 should be a year, found 19O3. Did you type the letter O instead of zero?'
  );
  assert.equal(yearO.suggestion, 'U12345MH1903PTC012345');

  const multi = validateIdentifier('X12O45ZZ2099XYZ000000', 1, FIXED_YEAR);
  assert.equal(multi.valid, false);
  assert.equal(multi.errors.length, 6);

  const sym21 = validateIdentifier('U12345MH2020PTC01234$', 1, FIXED_YEAR);
  assert.equal(sym21.valid, false);
  assert.match(sym21.errors[0], /Characters 16-21/);
});

test('rejects missing hyphen in LLPIN AAA1234 and rejects AAA-0000', () => {
  const missingHyphen = validateIdentifier('AAA1234', 1, FIXED_YEAR);
  assert.equal(missingHyphen.valid, false);
  assert.match(missingHyphen.errors[0], /Missing hyphen/);
  assert.equal(missingHyphen.suggestion, 'AAA-1234');

  const zeros = validateIdentifier('AAA-0000', 1, FIXED_YEAR);
  assert.equal(zeros.valid, false);
  assert.match(zeros.errors[0], /0000/);

  const zeroNoHyphen = validateIdentifier('AAA0000', 1, FIXED_YEAR);
  assert.equal(zeroNoHyphen.valid, false);
  assert.equal(zeroNoHyphen.errors.length, 2);
  assert.equal(zeroNoHyphen.suggestion, null);

  const llpO = validateIdentifier('AAA-12O4', 1, FIXED_YEAR);
  assert.equal(llpO.valid, false);
  assert.match(llpO.errors[0], /letter O instead of zero/);
  assert.equal(llpO.suggestion, 'AAA-1204');
});

test('does not silently fix inner spaces or commas', () => {
  const spaced = validateIdentifier('U74120 TN2012 PLN 086751', 1, FIXED_YEAR);
  assert.equal(spaced.valid, false);
  assert.match(spaced.errors[0], /spaces/);
  assert.equal(spaced.suggestion, 'U74120TN2012PLN086751');

  const comma = validateIdentifier('L17110MH1973PLC019786,', 1, FIXED_YEAR);
  assert.equal(comma.valid, false);
  assert.match(comma.errors[0], /comma/);
  assert.equal(comma.suggestion, 'L17110MH1973PLC019786');
});

test('warns on unusual combinations such as listed OPC, NPL, PLN, PTC', () => {
  const listedOpc = validateIdentifier('L74999DL2020OPC123456', 1, FIXED_YEAR);
  assert.equal(listedOpc.valid, true);
  assert.equal(listedOpc.warnings.length, 1);
  assert.match(listedOpc.warnings[0], /One Person Company/);

  const listedNpl = validateIdentifier('L74999DL2020NPL123456', 1, FIXED_YEAR);
  assert.equal(listedNpl.valid, true);
  assert.equal(listedNpl.warnings.length, 1);

  const listedPln = validateIdentifier('L65990MH2020PLN123456', 1, FIXED_YEAR);
  assert.equal(listedPln.valid, true);
  assert.equal(listedPln.warnings.length, 1);
});

test('rejects emoji, formula strings, and HTML injection payloads safely', () => {
  const emoji = validateIdentifier('🚀', 1, FIXED_YEAR);
  assert.equal(emoji.valid, false);
  assert.match(emoji.errors.join(' '), /found 1 character/);

  const formula = validateIdentifier('=HYPERLINK(1)', 2, FIXED_YEAR);
  assert.equal(formula.valid, false);
  assert.match(formula.errors.join(' '), /invalid character/);

  const xss = validateIdentifier('<img src=x onerror=alert(1)>', 3, FIXED_YEAR);
  assert.equal(xss.valid, false);
  assert.match(xss.errors.join(' '), /spaces/);
});

test('batch preserves original line numbers, ignores blanks, and flags duplicates', () => {
  const input = [
    '',
    '  l17110mh1973plc019786  ',
    '',
    'AAA-1234',
    'L17110MH1973PLC019786',
    'aaa-1234',
  ].join('\n');

  const { results, summary } = validateBatch(input, FIXED_YEAR);
  assert.equal(summary.total, 4);
  assert.equal(summary.valid, 4);
  assert.equal(summary.duplicates, 2);

  assert.equal(results[0].lineNumber, 2);
  assert.equal(results[0].duplicateOf, null);
  assert.equal(results[1].lineNumber, 4);
  assert.equal(results[2].lineNumber, 5);
  assert.equal(results[2].duplicateOf, 2);
  assert.equal(results[3].lineNumber, 6);
  assert.equal(results[3].duplicateOf, 4);
});

test('CSV export neutralizes formula injection payloads', () => {
  assert.equal(sanitizeCsvCell('=HYPERLINK(1)'), "'=HYPERLINK(1)");
  assert.equal(sanitizeCsvCell(' +1+2'), "' +1+2");
  assert.equal(sanitizeCsvCell('-CMD'), "'-CMD");
  assert.equal(sanitizeCsvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(sanitizeCsvCell('\t=1'), '"\'\t=1"');

  const { results } = validateBatch('=HYPERLINK(1)\n<img src=x onerror=alert(1)>', FIXED_YEAR);
  const csv = resultsToCsv(results);
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 3);
  assert.match(lines[1], /^1,'=HYPERLINK\(1\),Invalid/);
  assert.match(lines[2], /^2,<IMG SRC=X ONERROR=ALERT\(1\)>,Invalid/);
});

test('handles 5,000 lines quickly in pure JS', () => {
  const rows = [];
  for (let i = 1; i <= 5000; i += 1) {
    const seq = String(i).padStart(6, '0');
    rows.push(`U72900MH2020PTC${seq}`);
  }
  const start = performance.now();
  const { summary } = validateBatch(rows.join('\n'), FIXED_YEAR);
  const elapsed = performance.now() - start;

  assert.equal(summary.total, 5000);
  assert.equal(summary.valid, 5000);
  assert.ok(elapsed < 1500, `Expected < 1500ms, got ${elapsed.toFixed(1)}ms`);
});
