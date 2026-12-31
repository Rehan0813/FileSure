import { COMPANY_TYPE_CODES, STATE_CODES } from './codes.js';

/**
 * Safe DOM renderer for the CIN and LLPIN checker.
 * Never passes user-supplied data into innerHTML; all dynamic text uses textContent.
 */

const PREVIEW_CHAR_LIMIT = 96;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

/**
 * Append a string to targetEl while wrapping wrong characters in <span class="bad-char">.
 * @param {HTMLElement} targetEl
 * @param {string} text
 * @param {(ch: string, index: number) => boolean} isBadChar
 */
function appendHighlightedChars(targetEl, text, isBadChar) {
  let normalBuf = '';
  const flushNormal = () => {
    if (normalBuf) {
      targetEl.appendChild(document.createTextNode(normalBuf));
      normalBuf = '';
    }
  };

  const chars = Array.from(text);
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (isBadChar(ch, i)) {
      flushNormal();
      targetEl.appendChild(el('span', 'bad-char', ch));
    } else {
      normalBuf += ch;
    }
  }
  flushNormal();
}

/**
 * Render the plain-English code reference tables into the footer-triggered section.
 * @param {HTMLElement} container
 */
export function renderGuideTables(container) {
  container.replaceChildren();

  const stateGroup = el('div', 'guide-group');
  stateGroup.appendChild(
    el('h3', '', `Accepted state and Registrar codes (${Object.keys(STATE_CODES).length}) — Chhattisgarh uses CT, not CG`)
  );
  const stateGrid = el('div', 'guide-grid');
  for (const entry of Object.values(STATE_CODES)) {
    const item = el('div', 'guide-item');
    item.appendChild(el('span', 'guide-code', entry.code));
    item.appendChild(el('span', '', entry.label));
    stateGrid.appendChild(item);
  }
  stateGroup.appendChild(stateGrid);

  const typeGroup = el('div', 'guide-group');
  typeGroup.appendChild(
    el('h3', '', `Accepted company type codes (${Object.keys(COMPANY_TYPE_CODES).length})`)
  );
  const typeGrid = el('div', 'guide-grid');
  for (const entry of Object.values(COMPANY_TYPE_CODES)) {
    const item = el('div', 'guide-item');
    item.appendChild(el('span', 'guide-code', entry.code));
    item.appendChild(el('span', '', entry.label));
    typeGrid.appendChild(item);
  }
  typeGroup.appendChild(typeGrid);

  container.appendChild(stateGroup);
  container.appendChild(typeGroup);
}

/**
 * Update the single summary/filter line.
 * Warnings and duplicates appear only when their count is above zero.
 * @param {object} summary
 * @param {string} activeFilter
 * @param {(mode: string) => void} onFilterSelect
 */
export function renderSummaryLine(summary, activeFilter, onFilterSelect) {
  const container = document.getElementById('summary-line');
  container.replaceChildren();

  const makeFilterBtn = (mode, text, extraClass) => {
    const btn = el(
      'button',
      `summary-filter ${extraClass || ''}${activeFilter === mode ? ' is-active' : ''}`.trim(),
      text
    );
    btn.type = 'button';
    btn.setAttribute('aria-pressed', activeFilter === mode ? 'true' : 'false');
    btn.addEventListener('click', () => onFilterSelect(mode));
    return btn;
  };

  container.appendChild(makeFilterBtn('all', `${summary.total.toLocaleString()} checked`));
  container.appendChild(el('span', 'summary-sep', '·'));
  container.appendChild(makeFilterBtn('valid', `${summary.valid.toLocaleString()} valid`, 'filter-valid'));
  container.appendChild(el('span', 'summary-sep', '·'));
  container.appendChild(makeFilterBtn('invalid', `${summary.invalid.toLocaleString()} invalid`, 'filter-invalid'));

  if (summary.warnings > 0) {
    container.appendChild(el('span', 'summary-sep', '·'));
    container.appendChild(
      el(
        'span',
        'summary-extra extra-warn',
        `${summary.warnings.toLocaleString()} warning${summary.warnings === 1 ? '' : 's'}`
      )
    );
  }

  if (summary.duplicates > 0) {
    container.appendChild(el('span', 'summary-sep', '·'));
    container.appendChild(
      el(
        'span',
        'summary-extra',
        `${summary.duplicates.toLocaleString()} duplicate${summary.duplicates === 1 ? '' : 's'}`
      )
    );
  }
}

/**
 * Determine plain-English part label, meaning, and wrong-character highlighter for CIN / LLPIN parts.
 * @param {object} item
 * @param {object} part
 * @param {number} index
 */
function describePartForDisplay(item, part, index) {
  const isBad = part.meaning.startsWith('Invalid') || part.meaning.startsWith('Unknown') || part.meaning.startsWith('Expected');

  if (item.identifierType === 'CIN') {
    const labels = ['Listing', 'Industry', 'State', 'Year', 'Company type', 'Registration number'];
    const label = labels[index] || part.label;

    let meaning = part.meaning;
    if (index === 1 && !isBad) {
      meaning = `Business activity code ${part.value}`;
    } else if (index === 3 && !isBad) {
      meaning = part.value;
    } else if (index === 5 && !isBad) {
      meaning = 'Registrar serial number';
    } else if (isBad) {
      if (index === 0) meaning = 'Expected L or U';
      if (index === 1) meaning = `Expected 5 digits`;
      if (index === 2) meaning = part.value === 'CG' ? 'Use CT for Chhattisgarh' : 'Unknown state code';
      if (index === 3) meaning = 'Invalid year';
      if (index === 4) meaning = 'Unknown company type';
      if (index === 5) meaning = part.value === '000000' ? 'Cannot be 000000' : 'Expected 6 digits';
    }

    const hasNonDigits = /\D/.test(part.value);
    const badCharPredicate = () => false;
    let highlighter = badCharPredicate;
    if (isBad) {
      if ((index === 1 || index === 3 || index === 5) && hasNonDigits) {
        highlighter = (ch) => /\D/.test(ch);
      } else {
        highlighter = () => true;
      }
    }

    return { label, meaning, isBad, highlighter };
  }

  // LLPIN parts
  const llpLabels = ['Prefix', 'Hyphen', 'Number'];
  const label = llpLabels[index] || part.label;
  let meaning = part.meaning;
  let highlighter = () => false;

  if (index === 0) {
    meaning = isBad ? 'Expected 3 letters' : '3-letter series';
    if (isBad) highlighter = (ch) => !/[A-Z]/.test(ch);
  } else if (index === 1) {
    meaning = isBad ? 'Missing or wrong hyphen' : 'Separator';
    if (isBad) highlighter = () => true;
  } else if (index === 2) {
    if (!isBad) {
      meaning = '4-digit LLP number';
    } else if (part.value === '0000') {
      meaning = 'Cannot be 0000';
      highlighter = () => true;
    } else {
      meaning = 'Expected 4 digits';
      highlighter = /\D/.test(part.value) ? (ch) => /\D/.test(ch) : () => true;
    }
  }

  return { label, meaning, isBad, highlighter };
}

/**
 * Render the opened diagnostic view for a CIN, LLPIN, or arbitrary invalid input.
 * @param {object} item
 * @returns {HTMLElement}
 */
function createOpenedPanel(item) {
  const panel = el('div', 'opened-panel');
  panel.id = `detail-line-${item.lineNumber}`;

  if (item.parts && item.parts.length > 0) {
    const isCin = item.identifierType === 'CIN';
    const grid = el('div', isCin ? 'opened-cin-grid' : 'opened-llpin-grid');

    item.parts.forEach((part, idx) => {
      const info = describePartForDisplay(item, part, idx);
      const block = el('div', 'part-block');

      const codeEl = el('div', 'part-code');
      appendHighlightedChars(codeEl, part.value, info.highlighter);
      block.appendChild(codeEl);

      block.appendChild(el('div', 'part-label', info.label));
      block.appendChild(
        el('div', `part-meaning${info.isBad ? ' is-bad' : ''}`, info.meaning)
      );

      grid.appendChild(block);
    });

    panel.appendChild(grid);

    if (!isCin) {
      panel.appendChild(
        el(
          'p',
          'llpin-note',
          'An LLPIN does not encode listing status, state, or year of incorporation. Entity type: Limited Liability Partnership.'
        )
      );
    }
    return panel;
  }

  // Non-structured invalid input (e.g. wrong length, spaces, commas, symbols, very long line)
  const rawBox = el('div', 'opened-raw');
  const charCount = Array.from(item.normalized).length;
  rawBox.appendChild(
    el('span', 'opened-raw-label', `Full input (${charCount.toLocaleString()} character${charCount === 1 ? '' : 's'}) — wrong or unexpected characters highlighted:`)
  );

  const codeLine = el('div', 'part-code');
  const hasSpacesOrCommas = /[\s,]/.test(item.normalized);
  appendHighlightedChars(codeLine, item.normalized, (ch, idx) => {
    if (hasSpacesOrCommas && /[\s,]/.test(ch)) return true;
    if (!/[A-Z0-9-]/.test(ch)) return true;
    if (charCount > 21 && idx >= 21) return true;
    return false;
  });
  rawBox.appendChild(codeLine);
  panel.appendChild(rawBox);

  return panel;
}

/**
 * Format the plain-English metadata line shown below a valid (or partially parsed) row.
 * @param {object} item
 * @returns {string}
 */
function buildRowMetadataText(item) {
  if (item.identifierType === 'LLPIN') {
    return 'LLP · Limited Liability Partnership · Listing, state, and year not encoded';
  }
  return [item.entityKind, item.listingShort, item.state, item.year, item.companyType]
    .filter((v) => v && v !== '—')
    .join(' · ');
}

/**
 * Render the list of checked identifiers (up to visibleLimit).
 * @param {object} options
 */
export function renderResults({
  container,
  filteredResults,
  visibleLimit,
  expandedLines,
  filterMode,
  searchQuery,
}) {
  container.replaceChildren();

  if (filteredResults.length === 0) {
    container.appendChild(
      el(
        'div',
        'no-matches',
        `No results match "${filterMode}"${searchQuery ? ` and "${searchQuery}"` : ''}.`
      )
    );
    return;
  }

  const slice = filteredResults.slice(0, visibleLimit);

  for (const item of slice) {
    const card = el('article', 'result-item');

    // Top line: Line number, Identifier, Status, Open/Hide
    const top = el('div', 'result-top');
    top.appendChild(el('span', 'row-line', `#${item.lineNumber}`));

    const charCount = Array.from(item.normalized).length;
    const isLong = charCount > PREVIEW_CHAR_LIMIT;
    const previewText = isLong
      ? `${Array.from(item.normalized).slice(0, PREVIEW_CHAR_LIMIT).join('')}…`
      : item.normalized;

    const idWrap = el('div', 'row-id-wrap');
    idWrap.appendChild(el('span', 'row-id', previewText));
    if (isLong) {
      idWrap.appendChild(el('span', 'row-charlen', `(${charCount.toLocaleString()} characters)`));
    }
    top.appendChild(idWrap);

    top.appendChild(
      el(
        'span',
        `row-status ${item.valid ? 'is-valid' : 'is-invalid'}`,
        item.valid ? 'Valid' : 'Invalid'
      )
    );

    const isExpanded = expandedLines.has(item.lineNumber);
    const toggleBtn = el('button', 'row-toggle', isExpanded ? 'Hide' : 'Open');
    toggleBtn.type = 'button';
    toggleBtn.dataset.toggleLine = String(item.lineNumber);
    toggleBtn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
    toggleBtn.setAttribute('aria-controls', `detail-line-${item.lineNumber}`);
    top.appendChild(toggleBtn);

    card.appendChild(top);

    // Metadata line for valid results
    if (item.valid) {
      card.appendChild(el('div', 'row-summary-text', buildRowMetadataText(item)));
    }

    // Errors, suggestion button, warnings, duplicate flag, info notes
    const hasAnnotations =
      item.errors.length > 0 ||
      item.warnings.length > 0 ||
      item.notes.length > 0 ||
      item.duplicateOf !== null ||
      Boolean(item.suggestion);

    if (hasAnnotations) {
      const notesBox = el('div', 'row-annotations');

      if (item.errors.length > 0) {
        const ul = el('ul', 'row-errors');
        for (const err of item.errors) {
          ul.appendChild(el('li', '', err));
        }
        notesBox.appendChild(ul);
      }

      if (item.suggestion) {
        const fixBtn = el('button', 'try-fix-btn', `Try ${item.suggestion}`);
        fixBtn.type = 'button';
        fixBtn.dataset.applyFixLine = String(item.lineNumber);
        fixBtn.dataset.applyFixValue = item.suggestion;
        notesBox.appendChild(fixBtn);
      }

      for (const warn of item.warnings) {
        notesBox.appendChild(el('div', 'row-warning', `Warning: ${warn}`));
      }

      if (item.duplicateOf !== null) {
        notesBox.appendChild(
          el('div', 'row-duplicate', `Duplicate of line ${item.duplicateOf}`)
        );
      }

      for (const note of item.notes) {
        notesBox.appendChild(el('div', 'row-note', note));
      }

      card.appendChild(notesBox);
    }

    if (isExpanded) {
      card.appendChild(createOpenedPanel(item));
    }

    container.appendChild(card);
  }
}
