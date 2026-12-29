import { COMPANY_TYPE_CODES, STATE_CODES } from './codes.js';

/**
 * Safe DOM renderer for validation results and reference tables.
 * Never assigns user-supplied data to innerHTML; all dynamic text uses textContent.
 */

const PREVIEW_CHAR_LIMIT = 96;

/**
 * Create an element with optional className and textContent.
 * @param {string} tag
 * @param {string} [className]
 * @param {string} [text]
 * @returns {HTMLElement}
 */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

/**
 * Render the state/RoC and company-type reference tables into the Format Guide drawer.
 * @param {HTMLElement} container
 */
export function renderGuideTables(container) {
  container.replaceChildren();

  const stateBox = el('div', 'guide-list-box');
  stateBox.appendChild(
    el('h3', '', `Accepted State / RoC Codes (${Object.keys(STATE_CODES).length}) — CG rejected (use CT)`)
  );
  const stateGrid = el('div', 'code-chip-grid');
  for (const entry of Object.values(STATE_CODES)) {
    const chip = el('span', 'code-chip');
    chip.appendChild(el('strong', '', entry.code));
    chip.appendChild(document.createTextNode(entry.label));
    stateGrid.appendChild(chip);
  }
  stateBox.appendChild(stateGrid);

  const typeBox = el('div', 'guide-list-box');
  typeBox.appendChild(
    el('h3', '', `Accepted Company Type Codes (${Object.keys(COMPANY_TYPE_CODES).length})`)
  );
  const typeGrid = el('div', 'code-chip-grid');
  for (const entry of Object.values(COMPANY_TYPE_CODES)) {
    const chip = el('span', 'code-chip');
    chip.appendChild(el('strong', '', entry.code));
    chip.appendChild(document.createTextNode(entry.label));
    typeGrid.appendChild(chip);
  }
  typeBox.appendChild(typeGrid);

  container.appendChild(stateBox);
  container.appendChild(typeBox);
}

/**
 * Render the expanded breakdown panel for a CIN, LLPIN, or long invalid input.
 * @param {object} item
 * @returns {HTMLTableRowElement}
 */
function createDetailRow(item) {
  const tr = document.createElement('tr');
  tr.className = 'detail-row';
  tr.id = `detail-line-${item.lineNumber}`;

  const td = document.createElement('td');
  td.colSpan = 9;

  if (item.parts && item.parts.length > 0) {
    const grid = el('div', 'parts-grid');
    for (const part of item.parts) {
      const card = el('div', 'part-card');
      card.appendChild(el('span', 'part-label', part.label));
      card.appendChild(el('span', 'part-value', part.value));
      card.appendChild(el('span', 'part-meaning', part.meaning));
      grid.appendChild(card);
    }
    td.appendChild(grid);
  }

  if (item.normalized.length > PREVIEW_CHAR_LIMIT || !item.parts) {
    const fullBox = el('div', 'detail-full-input');
    fullBox.appendChild(el('strong', '', `Full input (${Array.from(item.normalized).length} chars): `));
    fullBox.appendChild(document.createTextNode(item.normalized));
    td.appendChild(fullBox);
  }

  if (item.errors.length > 0) {
    const ul = el('ul', 'problem-list');
    ul.style.marginTop = '10px';
    for (const err of item.errors) {
      ul.appendChild(el('li', '', err));
    }
    td.appendChild(ul);
  }

  if (item.suggestion) {
    const fixBtn = el('button', 'btn-fix', `Apply fix: ${item.suggestion}`);
    fixBtn.type = 'button';
    fixBtn.dataset.applyFixLine = String(item.lineNumber);
    fixBtn.dataset.applyFixValue = item.suggestion;
    td.appendChild(fixBtn);
  }

  tr.appendChild(td);
  return tr;
}

/**
 * Update summary counters, filter counts, and all-valid/all-invalid batch banner.
 * @param {object} summary
 */
export function renderSummary(summary) {
  document.getElementById('stat-total').textContent = summary.total.toLocaleString();
  document.getElementById('stat-valid').textContent = summary.valid.toLocaleString();
  document.getElementById('stat-invalid').textContent = summary.invalid.toLocaleString();
  document.getElementById('stat-warnings').textContent = summary.warnings.toLocaleString();
  document.getElementById('stat-duplicates').textContent = summary.duplicates.toLocaleString();

  const countAll = document.querySelector('[data-count-for="all"]');
  const countValid = document.querySelector('[data-count-for="valid"]');
  const countInvalid = document.querySelector('[data-count-for="invalid"]');
  if (countAll) countAll.textContent = summary.total.toLocaleString();
  if (countValid) countValid.textContent = summary.valid.toLocaleString();
  if (countInvalid) countInvalid.textContent = summary.invalid.toLocaleString();

  const banner = document.getElementById('batch-banner');
  if (!banner) return;

  if (summary.total > 0 && summary.invalid === 0) {
    banner.hidden = false;
    banner.className = 'batch-banner banner-valid';
    banner.textContent = `All ${summary.total.toLocaleString()} identifier${summary.total === 1 ? '' : 's'} passed format validation. Valid means the format is correct — it does not confirm the entity exists.`;
  } else if (summary.total > 0 && summary.valid === 0) {
    banner.hidden = false;
    banner.className = 'batch-banner banner-invalid';
    banner.textContent = `All ${summary.total.toLocaleString()} identifier${summary.total === 1 ? '' : 's'} failed format checks. Review the position-specific errors or apply suggested fixes below.`;
  } else {
    banner.hidden = true;
    banner.textContent = '';
  }
}

/**
 * Render the results table/cards (up to visibleLimit rows) safely.
 * @param {object} options
 * @param {HTMLElement} options.container
 * @param {object[]} options.allResults
 * @param {object[]} options.filteredResults
 * @param {number} options.visibleLimit
 * @param {Set<number>} options.expandedLines
 * @param {string} options.filterMode
 * @param {string} options.searchQuery
 */
export function renderResults({
  container,
  allResults,
  filteredResults,
  visibleLimit,
  expandedLines,
  filterMode,
  searchQuery,
}) {
  container.replaceChildren();

  if (allResults.length === 0) {
    const empty = el('div', 'empty-state');
    empty.appendChild(
      el(
        'p',
        '',
        'No identifiers checked yet. Paste one or more CINs or LLPINs above to see a line-by-line breakdown.'
      )
    );
    const sampleBtn = el('button', 'btn btn-secondary btn-sm', 'Load sample batch');
    sampleBtn.type = 'button';
    sampleBtn.dataset.loadSample = 'true';
    empty.appendChild(sampleBtn);
    container.appendChild(empty);
    return;
  }

  if (filteredResults.length === 0) {
    const empty = el('div', 'empty-state');
    empty.appendChild(
      el(
        'p',
        '',
        `No rows match the current filter (${filterMode})${searchQuery ? ` and search "${searchQuery}"` : ''}.`
      )
    );
    container.appendChild(empty);
    return;
  }

  const wrap = el('div', 'table-wrap');
  const table = el('table', 'results-table');

  const colgroup = document.createElement('colgroup');
  const colClasses = [
    'col-line',
    'col-input',
    'col-status',
    'col-entity',
    'col-listing',
    'col-state',
    'col-year',
    'col-type',
    'col-parts',
  ];
  for (const cls of colClasses) {
    const col = document.createElement('col');
    col.className = cls;
    colgroup.appendChild(col);
  }
  table.appendChild(colgroup);

  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  const headers = [
    'Line',
    'Identifier & diagnostics',
    'Status',
    'Entity',
    'Listing',
    'State / RoC',
    'Year',
    'Company type',
    'Breakdown',
  ];
  for (const label of headers) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = label;
    headRow.appendChild(th);
  }
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  const slice = filteredResults.slice(0, visibleLimit);

  for (const item of slice) {
    const tr = document.createElement('tr');
    tr.className = 'result-row';

    // Line
    const tdLine = el('td', '', String(item.lineNumber));
    tdLine.dataset.label = 'Line';
    tr.appendChild(tdLine);

    // Input + inline problems/warnings/notes/suggestion
    const tdInput = document.createElement('td');
    tdInput.dataset.label = 'Identifier & diagnostics';

    const charCount = Array.from(item.normalized).length;
    const isLong = charCount > PREVIEW_CHAR_LIMIT;
    const previewText = isLong
      ? `${Array.from(item.normalized).slice(0, PREVIEW_CHAR_LIMIT).join('')}…`
      : item.normalized;

    const idHead = el('div', 'id-head');
    idHead.appendChild(el('span', 'mono-id', previewText));
    if (isLong) {
      idHead.appendChild(el('span', 'long-badge', `${charCount.toLocaleString()} chars`));
    }
    tdInput.appendChild(idHead);

    if (item.errors.length > 0 || item.warnings.length > 0 || item.notes.length > 0 || item.suggestion) {
      const notesBox = el('div', 'inline-notes');

      if (item.errors.length > 0) {
        const ul = el('ul', 'problem-list');
        for (const err of item.errors) {
          ul.appendChild(el('li', '', err));
        }
        notesBox.appendChild(ul);
      }

      if (item.suggestion) {
        const fixBtn = el('button', 'btn-fix', `Apply fix: ${item.suggestion}`);
        fixBtn.type = 'button';
        fixBtn.dataset.applyFixLine = String(item.lineNumber);
        fixBtn.dataset.applyFixValue = item.suggestion;
        notesBox.appendChild(fixBtn);
      }

      for (const warn of item.warnings) {
        notesBox.appendChild(el('div', 'warning-line', warn));
      }

      for (const note of item.notes) {
        notesBox.appendChild(el('div', 'note-line', note));
      }

      tdInput.appendChild(notesBox);
    }
    tr.appendChild(tdInput);

    // Status (text + badges, never colour alone)
    const tdStatus = document.createElement('td');
    tdStatus.dataset.label = 'Status';
    const badgeGroup = el('div', 'status-badges');
    const statusBadge = el(
      'span',
      item.valid ? 'badge badge-valid' : 'badge badge-invalid',
      item.valid ? 'Valid' : 'Invalid'
    );
    badgeGroup.appendChild(statusBadge);

    if (item.warnings.length > 0) {
      badgeGroup.appendChild(el('span', 'badge badge-warn', 'Warning'));
    }
    if (item.duplicateOf !== null) {
      badgeGroup.appendChild(el('span', 'badge badge-dup', `Duplicate (L${item.duplicateOf})`));
    }
    tdStatus.appendChild(badgeGroup);
    tr.appendChild(tdStatus);

    // Entity
    const tdEntity = el('td', '', item.entityKind);
    tdEntity.dataset.label = 'Entity';
    tr.appendChild(tdEntity);

    // Listing
    const tdListing = el('td', '', item.listingShort);
    tdListing.dataset.label = 'Listing';
    tr.appendChild(tdListing);

    // State
    const tdState = el('td', '', item.state);
    tdState.dataset.label = 'State / RoC';
    tr.appendChild(tdState);

    // Year
    const tdYear = el('td', '', item.year);
    tdYear.dataset.label = 'Year';
    tr.appendChild(tdYear);

    // Type
    const tdType = el('td', '', item.companyType);
    tdType.dataset.label = 'Company type';
    tr.appendChild(tdType);

    // Expandable parts button
    const tdParts = document.createElement('td');
    tdParts.dataset.label = 'Breakdown';
    const canExpand = Boolean(item.parts) || isLong || item.errors.length > 0;
    if (canExpand) {
      const isExpanded = expandedLines.has(item.lineNumber);
      const btn = el('button', 'btn btn-secondary btn-xs', isExpanded ? 'Hide' : 'Inspect');
      btn.type = 'button';
      btn.dataset.toggleLine = String(item.lineNumber);
      btn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
      btn.setAttribute('aria-controls', `detail-line-${item.lineNumber}`);
      tdParts.appendChild(btn);
    } else {
      tdParts.textContent = '—';
    }
    tr.appendChild(tdParts);

    tbody.appendChild(tr);

    if (canExpand && expandedLines.has(item.lineNumber)) {
      tbody.appendChild(createDetailRow(item));
    }
  }

  table.appendChild(tbody);
  wrap.appendChild(table);
  container.appendChild(wrap);
}
