import {
  COMPANY_TYPE_CODES,
  LISTING_CODES,
  MIN_INCORPORATION_YEAR,
  STATE_CODES,
} from './codes.js';

const PRIVATE_COMPANY_TYPES = new Set(['PTC', 'FTC', 'GAT', 'ULT']);

/**
 * Return the current calendar year, overridable in tests for deterministic checks.
 * @param {number} [currentYear]
 * @returns {number}
 */
function resolveCurrentYear(currentYear) {
  return Number.isInteger(currentYear) ? currentYear : new Date().getFullYear();
}

/**
 * Replace letter 'O' with digit '0' and return fixed string if it turns into pure digits.
 * @param {string} value
 * @returns {string|null}
 */
function tryReplaceOForZero(value) {
  if (!value.includes('O')) return null;
  const candidate = value.replaceAll('O', '0');
  return /^\d+$/.test(candidate) ? candidate : null;
}

/**
 * Describe unexpected characters in a human-readable way without echoing huge blobs.
 * @param {string} value
 * @param {RegExp} allowedCharRegex
 * @returns {string[]}
 */
function collectDisallowedChars(value, allowedCharRegex) {
  const seen = new Set();
  for (const ch of value) {
    if (!allowedCharRegex.test(ch)) {
      seen.add(ch);
      if (seen.size >= 6) break;
    }
  }
  return Array.from(seen);
}

/**
 * Validate a 21-character candidate CIN and collect every segment error.
 * @param {string} upper
 * @param {number} currentYear
 * @returns {object}
 */
function validateCin21(upper, currentYear) {
  const errors = [];
  const warnings = [];
  const notes = [];
  const fixChars = upper.split('');
  let canSuggestFix = false;

  // Pos 1: Listing status
  const listingChar = upper[0];
  const listingLabel = LISTING_CODES[listingChar] || null;
  if (!listingLabel) {
    errors.push(
      `Character 1 (Listing status) must be L (Listed) or U (Unlisted), found "${listingChar}".`
    );
  }

  // Pos 2-6: Industry code (5 digits)
  const industry = upper.slice(1, 6);
  if (!/^\d{5}$/.test(industry)) {
    const fixedIndustry = tryReplaceOForZero(industry);
    if (fixedIndustry) {
      errors.push(
        `Characters 2-6 (Industry code) should be 5 digits, found ${industry}. Did you type the letter O instead of zero?`
      );
      fixChars.splice(1, 5, ...fixedIndustry);
      canSuggestFix = true;
    } else {
      errors.push(
        `Characters 2-6 (Industry code) should be 5 digits (0-9), found "${industry}".`
      );
    }
  }

  // Pos 7-8: State / RoC code
  const stateCode = upper.slice(6, 8);
  const stateEntry = STATE_CODES[stateCode] || null;
  if (!stateEntry) {
    if (stateCode === 'CG') {
      errors.push(
        'Characters 7-8 (CG) are not used in CINs: Chhattisgarh appears as CT in CINs.'
      );
      fixChars.splice(6, 2, 'C', 'T');
      canSuggestFix = true;
    } else {
      errors.push(
        `Characters 7-8 (State/RoC code) "${stateCode}" is not a recognised CIN state or RoC code.`
      );
    }
  } else if (stateEntry.note) {
    notes.push(stateEntry.note);
  }

  // Pos 9-12: Year of incorporation
  const yearStr = upper.slice(8, 12);
  let validYear = null;
  if (!/^\d{4}$/.test(yearStr)) {
    const fixedYear = tryReplaceOForZero(yearStr);
    if (fixedYear) {
      errors.push(
        `Characters 9-12 should be a year, found ${yearStr}. Did you type the letter O instead of zero?`
      );
      const fixedYearNum = Number(fixedYear);
      if (fixedYearNum >= MIN_INCORPORATION_YEAR && fixedYearNum <= currentYear) {
        fixChars.splice(8, 4, ...fixedYear);
        canSuggestFix = true;
      } else {
        errors.push(
          `Characters 9-12 (Year of incorporation) must be between ${MIN_INCORPORATION_YEAR} and ${currentYear}, found ${fixedYear} even after replacing O with 0.`
        );
      }
    } else {
      errors.push(
        `Characters 9-12 (Year of incorporation) should be a 4-digit year, found "${yearStr}".`
      );
    }
  } else {
    const yearNum = Number(yearStr);
    if (yearNum > currentYear) {
      errors.push(
        `Characters 9-12 (Year of incorporation) cannot be in the future (after ${currentYear}), found ${yearStr}.`
      );
    } else if (yearNum < MIN_INCORPORATION_YEAR) {
      errors.push(
        `Characters 9-12 (Year of incorporation) must be ${MIN_INCORPORATION_YEAR} or later, found ${yearStr}.`
      );
    } else {
      validYear = yearStr;
    }
  }

  // Pos 13-15: Company type
  const typeCode = upper.slice(12, 15);
  const typeEntry = COMPANY_TYPE_CODES[typeCode] || null;
  if (!typeEntry) {
    errors.push(
      `Characters 13-15 (Company type) "${typeCode}" is not a recognised CIN company type code.`
    );
  } else if (typeEntry.note) {
    notes.push(typeEntry.note);
  }

  // Pos 16-21: Registration number (6 digits, not 000000)
  const regNo = upper.slice(15, 21);
  if (!/^\d{6}$/.test(regNo)) {
    const fixedReg = tryReplaceOForZero(regNo);
    if (fixedReg) {
      errors.push(
        `Characters 16-21 (Registration number) should be 6 digits, found ${regNo}. Did you type the letter O instead of zero?`
      );
      if (fixedReg !== '000000') {
        fixChars.splice(15, 6, ...fixedReg);
        canSuggestFix = true;
      } else {
        errors.push('Characters 16-21 (Registration number) cannot be 000000.');
      }
    } else {
      errors.push(
        `Characters 16-21 (Registration number) should be 6 digits (0-9), found "${regNo}".`
      );
    }
  } else if (regNo === '000000') {
    errors.push('Characters 16-21 (Registration number) cannot be 000000.');
  }

  // Unusual combination warnings (only meaningful when valid, or on recognised parts)
  if (errors.length === 0 && listingChar === 'L') {
    if (typeCode === 'OPC') {
      warnings.push(
        'Unusual combination: an One Person Company (OPC) is marked Listed (L). OPCs cannot be listed under the Companies Act, 2013.'
      );
    } else if (typeCode === 'NPL') {
      warnings.push(
        'Unusual combination: a Section 8 not-for-profit company (NPL) is marked Listed (L).'
      );
    } else if (typeCode === 'PLN') {
      warnings.push(
        'Unusual combination: a Public Nidhi company (PLN) is marked Listed (L). Nidhi companies are incorporated as unlisted public companies.'
      );
    } else if (PRIVATE_COMPANY_TYPES.has(typeCode)) {
      warnings.push(
        `Unusual combination: a private company type (${typeCode}) is marked Listed (L). Equity shares of private companies are not listed (though debt listing is possible).`
      );
    }
  }

  let suggestion = null;
  if (errors.length > 0 && canSuggestFix) {
    const candidate = fixChars.join('');
    if (candidate !== upper && isCleanValidCin(candidate, currentYear)) {
      suggestion = candidate;
    }
  }

  const isValid = errors.length === 0;

  return {
    valid: isValid,
    entityKind: 'Company',
    identifierType: 'CIN',
    listing: listingLabel ? `${listingLabel} (${listingChar})` : '—',
    listingShort: listingLabel || '—',
    state: stateEntry ? stateEntry.label : '—',
    stateCode: stateEntry ? stateEntry.code : stateCode,
    year: validYear || '—',
    companyType: typeEntry ? typeEntry.label : '—',
    companyTypeCode: typeEntry ? typeEntry.code : typeCode,
    visibility: typeEntry ? typeEntry.visibility : null,
    errors,
    warnings,
    notes,
    suggestion,
    parts: [
      {
        label: 'Listing status (pos 1)',
        value: listingChar,
        meaning: listingLabel || 'Invalid (expected L or U)',
      },
      {
        label: 'Industry code (pos 2-6)',
        value: industry,
        meaning: /^\d{5}$/.test(industry) ? '5-digit NIC activity code' : 'Invalid (expected 5 digits)',
      },
      {
        label: 'State / RoC code (pos 7-8)',
        value: stateCode,
        meaning: stateEntry ? stateEntry.label : stateCode === 'CG' ? 'Invalid (use CT for Chhattisgarh)' : 'Unknown state/RoC code',
      },
      {
        label: 'Year of incorporation (pos 9-12)',
        value: yearStr,
        meaning: validYear ? `Incorporated in ${validYear}` : 'Invalid year',
      },
      {
        label: 'Company type (pos 13-15)',
        value: typeCode,
        meaning: typeEntry ? typeEntry.label : 'Unknown company type code',
      },
      {
        label: 'Registration number (pos 16-21)',
        value: regNo,
        meaning: /^\d{6}$/.test(regNo) && regNo !== '000000' ? 'RoC serial number' : 'Invalid registration number',
      },
    ],
  };
}

/**
 * Fast helper to confirm whether a candidate 21-char string is a valid CIN.
 * @param {string} candidate
 * @param {number} currentYear
 * @returns {boolean}
 */
function isCleanValidCin(candidate, currentYear) {
  if (candidate.length !== 21) return false;
  if (!LISTING_CODES[candidate[0]]) return false;
  if (!/^\d{5}$/.test(candidate.slice(1, 6))) return false;
  if (!STATE_CODES[candidate.slice(6, 8)]) return false;
  const yrStr = candidate.slice(8, 12);
  if (!/^\d{4}$/.test(yrStr)) return false;
  const yr = Number(yrStr);
  if (yr < MIN_INCORPORATION_YEAR || yr > currentYear) return false;
  if (!COMPANY_TYPE_CODES[candidate.slice(12, 15)]) return false;
  const reg = candidate.slice(15, 21);
  if (!/^\d{6}$/.test(reg) || reg === '000000') return false;
  return true;
}

/**
 * Validate an LLPIN or near-LLPIN candidate (AAA-1234, AAA1234, AAA_1234, etc.).
 * @param {string} upper
 * @returns {object}
 */
function validateLlpinCandidate(upper) {
  const errors = [];
  let prefix = '';
  let separator = '';
  let digits = '';
  let suggestedDigits = null;

  if (upper.length === 7 && /^[A-Z0-9]{7}$/.test(upper)) {
    prefix = upper.slice(0, 3);
    separator = '(missing)';
    digits = upper.slice(3, 7);
    errors.push(
      'Missing hyphen at position 4. An LLPIN must be 3 letters, a hyphen, and 4 digits (for example, AAA-1234).'
    );
  } else {
    prefix = upper.slice(0, 3);
    separator = upper[3] || '';
    digits = upper.slice(4);
    if (separator !== '-') {
      errors.push(
        `Character 4 should be a hyphen (-), found "${separator}".`
      );
    }
  }

  if (!/^[A-Z]{3}$/.test(prefix)) {
    errors.push(
      `Characters 1-3 (LLPIN prefix) should be 3 letters (A-Z), found "${prefix}".`
    );
  }

  if (!/^\d{4}$/.test(digits)) {
    const fixedDigits = tryReplaceOForZero(digits);
    if (fixedDigits) {
      errors.push(
        `Last 4 characters (LLPIN number) should be 4 digits, found ${digits}. Did you type the letter O instead of zero?`
      );
      if (fixedDigits !== '0000') {
        suggestedDigits = fixedDigits;
      } else {
        errors.push('Last 4 characters (LLPIN number) cannot be 0000.');
      }
    } else {
      errors.push(
        `Last 4 characters (LLPIN number) should be 4 digits (0-9), found "${digits}".`
      );
    }
  } else if (digits === '0000') {
    errors.push('Last 4 characters (LLPIN number) cannot be 0000.');
  } else {
    suggestedDigits = digits;
  }

  let suggestion = null;
  if (errors.length > 0 && /^[A-Z]{3}$/.test(prefix) && suggestedDigits && /^\d{4}$/.test(suggestedDigits)) {
    suggestion = `${prefix}-${suggestedDigits}`;
  }

  const isValid = errors.length === 0;

  return {
    valid: isValid,
    entityKind: 'LLP',
    identifierType: 'LLPIN',
    listing: 'Not encoded in an LLPIN',
    listingShort: 'Not encoded in an LLPIN',
    state: 'Not encoded in an LLPIN',
    stateCode: null,
    year: 'Not encoded in an LLPIN',
    companyType: 'Limited Liability Partnership',
    companyTypeCode: 'LLP',
    visibility: null,
    errors,
    warnings: [],
    notes: [],
    suggestion,
    parts: [
      {
        label: 'Prefix (pos 1-3)',
        value: prefix,
        meaning: /^[A-Z]{3}$/.test(prefix) ? '3-letter MCA series' : 'Invalid (expected 3 letters)',
      },
      {
        label: 'Separator (pos 4)',
        value: separator,
        meaning: separator === '-' ? 'Hyphen separator' : 'Expected hyphen (-)',
      },
      {
        label: 'Serial number (pos 5-8)',
        value: digits,
        meaning: /^\d{4}$/.test(digits) && digits !== '0000' ? '4-digit LLP sequence' : 'Invalid (expected 4 digits, not 0000)',
      },
    ],
  };
}

/**
 * Determine whether an arbitrary input looks like an LLPIN attempt (for helpful error reporting).
 * @param {string} upper
 * @returns {boolean}
 */
function looksLikeLlpin(upper) {
  if (/^[A-Z0-9]{3}[-–—_][A-Z0-9]{4}$/.test(upper)) return true;
  if (/^[A-Z]{3}[0-9O]{4}$/.test(upper)) return true;
  if (/^[A-Z0-9]{3}-[A-Z0-9]{1,6}$/.test(upper) && upper.length <= 10) return true;
  return false;
}

/**
 * Validate a single trimmed, uppercased identifier line.
 * @param {string} rawLine
 * @param {number} lineNumber
 * @param {number} [currentYear]
 * @returns {object}
 */
export function validateIdentifier(rawLine, lineNumber = 1, currentYear) {
  const yearNow = resolveCurrentYear(currentYear);
  const trimmed = String(rawLine ?? '').trim();
  const upper = trimmed.toUpperCase();

  // Handle inner spaces or commas explicitly without silently fixing
  if (/[\s,]/.test(upper)) {
    const errors = [];
    const hasSpaces = /\s/.test(upper);
    const hasCommas = /,/.test(upper);
    if (hasSpaces && hasCommas) {
      errors.push('Contains spaces and commas inside the identifier.');
    } else if (hasSpaces) {
      errors.push('Contains spaces inside the identifier (identifiers cannot have internal spaces).');
    } else {
      errors.push('Contains a comma inside or at the end of the identifier.');
    }

    const compact = upper.replace(/[\s,]+/g, '');
    let suggestion = null;
    if (compact.length > 0) {
      if (compact.length === 21 && /^[A-Z0-9]{21}$/.test(compact)) {
        const inner = validateCin21(compact, yearNow);
        errors.push(...inner.errors);
        suggestion = inner.valid ? compact : inner.suggestion;
      } else if (looksLikeLlpin(compact)) {
        const inner = validateLlpinCandidate(compact);
        errors.push(...inner.errors);
        suggestion = inner.valid ? compact : inner.suggestion;
      }
    }

    return {
      lineNumber,
      raw: trimmed,
      normalized: upper,
      valid: false,
      entityKind: 'Unknown',
      identifierType: 'Invalid',
      listing: '—',
      listingShort: '—',
      state: '—',
      stateCode: null,
      year: '—',
      companyType: '—',
      companyTypeCode: null,
      visibility: null,
      errors,
      warnings: [],
      notes: [],
      suggestion,
      parts: null,
      duplicateOf: null,
    };
  }

  // Exact 21-char CIN path (when 21 code points and purely ASCII printable without spaces/commas)
  if (Array.from(upper).length === 21 && !/[^\x21-\x7E]/.test(upper)) {
    const res = validateCin21(upper, yearNow);
    return { lineNumber, raw: trimmed, normalized: upper, duplicateOf: null, ...res };
  }

  // LLPIN or near-LLPIN path
  if (looksLikeLlpin(upper)) {
    const res = validateLlpinCandidate(upper);
    return { lineNumber, raw: trimmed, normalized: upper, duplicateOf: null, ...res };
  }

  // General length / character diagnosis
  const errors = [];
  const badChars = collectDisallowedChars(upper, /^[A-Z0-9-]$/);
  if (badChars.length > 0) {
    errors.push(
      `Contains invalid character(s): ${badChars.join(' ')}. Only letters A-Z and digits 0-9 are allowed in a CIN (plus a single hyphen in an LLPIN).`
    );
  }

  if (upper.length !== 21) {
    errors.push(
      `Expected 21 characters for a CIN or 8 characters (AAA-1234) for an LLPIN, found ${Array.from(upper).length} character(s).`
    );
  } else if (badChars.length === 0) {
    // 21 chars containing a hyphen somewhere
    errors.push('CINs cannot contain hyphens (-). Expected 21 alphanumeric characters.');
  }

  return {
    lineNumber,
    raw: trimmed,
    normalized: upper,
    valid: false,
    entityKind: 'Unknown',
    identifierType: 'Invalid',
    listing: '—',
    listingShort: '—',
    state: '—',
    stateCode: null,
    year: '—',
    companyType: '—',
    companyTypeCode: null,
    visibility: null,
    errors,
    warnings: [],
    notes: [],
    suggestion: null,
    parts: null,
    duplicateOf: null,
  };
}

/**
 * Parse multiline text, validate every non-blank line while preserving original line numbers,
 * and flag duplicate normalized identifiers.
 * @param {string} text
 * @param {number} [currentYear]
 * @returns {{ results: object[], summary: object }}
 */
export function validateBatch(text, currentYear) {
  const yearNow = resolveCurrentYear(currentYear);
  const lines = String(text ?? '').split(/\r?\n/);
  const results = [];
  const firstSeenLine = new Map();

  let validCount = 0;
  let invalidCount = 0;
  let warningCount = 0;
  let duplicateCount = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (trimmed === '') continue;

    const lineNumber = i + 1;
    const result = validateIdentifier(trimmed, lineNumber, yearNow);

    const prevLine = firstSeenLine.get(result.normalized);
    if (prevLine !== undefined) {
      result.duplicateOf = prevLine;
      duplicateCount += 1;
    } else {
      firstSeenLine.set(result.normalized, lineNumber);
    }

    if (result.valid) {
      validCount += 1;
      if (result.warnings.length > 0) warningCount += 1;
    } else {
      invalidCount += 1;
    }

    results.push(result);
  }

  return {
    results,
    summary: {
      total: results.length,
      valid: validCount,
      invalid: invalidCount,
      warnings: warningCount,
      duplicates: duplicateCount,
    },
  };
}
