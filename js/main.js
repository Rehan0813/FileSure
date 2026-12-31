import { validateBatch } from './validator.js';
import { resultsToCsv } from './csv.js';
import { renderGuideTables, renderResults, renderSummaryLine } from './render.js';

const EXAMPLE_INPUT = [
  'L17110MH1973PLC019786',
  '  u72900mh2016ptc281055  ',
  '',
  'U62011UW2026PTC000123',
  'U40100CT2008SGC020994',
  'U74120TN2012PLN086751',
  'L74999DL2020OPC123456',
  'aaa-1234',
  'U12345MH19O3PTC012345',
  'U12345CG2020PTC012345',
  'AAA1234',
  'L17110MH1973PLC019786',
].join('\n');

const INITIAL_PAGE_SIZE = 100;
const PAGE_INCREMENT = 200;

const textarea = document.getElementById('identifier-input');
const checkBtn = document.getElementById('check-btn');
const exampleBtn = document.getElementById('example-btn');
const clearBtn = document.getElementById('clear-btn');
const emptyPrompt = document.getElementById('empty-prompt');
const resultsSection = document.getElementById('results-section');
const copyBtn = document.getElementById('copy-btn');
const csvBtn = document.getElementById('csv-btn');
const searchInput = document.getElementById('search-input');
const resultsRegion = document.getElementById('results-region');
const paginationBar = document.getElementById('pagination-bar');
const paginationInfo = document.getElementById('pagination-info');
const showMoreBtn = document.getElementById('show-more-btn');
const showAllBtn = document.getElementById('show-all-btn');
const actionFeedback = document.getElementById('action-feedback');
const guideToggleBtn = document.getElementById('guide-toggle-btn');
const guideCloseBtn = document.getElementById('guide-close-btn');
const guidePanel = document.getElementById('format-guide-panel');
const guideTablesContainer = document.getElementById('guide-tables-container');

let state = {
  hasChecked: false,
  allResults: [],
  summary: { total: 0, valid: 0, invalid: 0, warnings: 0, duplicates: 0 },
  filterMode: 'all',
  searchQuery: '',
  visibleLimit: INITIAL_PAGE_SIZE,
  expandedLines: new Set(),
};

let debounceTimer = null;
let guideRendered = false;

function announce(message) {
  actionFeedback.textContent = '';
  window.setTimeout(() => {
    actionFeedback.textContent = message;
  }, 10);
}

function showEmptyPrompt(show) {
  if (show) {
    emptyPrompt.textContent = 'Paste at least one CIN or LLPIN, or try an example.';
    emptyPrompt.hidden = false;
  } else {
    emptyPrompt.textContent = '';
    emptyPrompt.hidden = true;
  }
}

function setGuideOpen(open) {
  if (open && !guideRendered) {
    renderGuideTables(guideTablesContainer);
    guideRendered = true;
  }
  guidePanel.hidden = !open;
  guideToggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open) {
    guidePanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function getFilteredResults() {
  const q = state.searchQuery.trim().toLowerCase();
  return state.allResults.filter((item) => {
    if (state.filterMode === 'valid' && !item.valid) return false;
    if (state.filterMode === 'invalid' && item.valid) return false;
    if (!q) return true;
    const haystack = [
      String(item.lineNumber),
      item.normalized,
      item.valid ? 'valid' : 'invalid',
      item.entityKind,
      item.listing,
      item.state,
      item.year,
      item.companyType,
      ...item.errors,
      ...item.warnings,
      ...item.notes,
      item.duplicateOf !== null ? `duplicate line ${item.duplicateOf}` : '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

function setFilterMode(mode) {
  state.filterMode = mode;
  state.visibleLimit = INITIAL_PAGE_SIZE;
  updateView();
}

function updateView() {
  if (!state.hasChecked || state.allResults.length === 0) {
    resultsSection.hidden = true;
    copyBtn.disabled = true;
    csvBtn.disabled = true;
    paginationBar.hidden = true;
    return;
  }

  resultsSection.hidden = false;
  const filtered = getFilteredResults();
  copyBtn.disabled = filtered.length === 0;
  csvBtn.disabled = filtered.length === 0;

  renderSummaryLine(state.summary, state.filterMode, setFilterMode);
  renderResults({
    container: resultsRegion,
    filteredResults: filtered,
    visibleLimit: state.visibleLimit,
    expandedLines: state.expandedLines,
    filterMode: state.filterMode,
    searchQuery: state.searchQuery,
  });

  if (filtered.length > state.visibleLimit) {
    const remaining = filtered.length - state.visibleLimit;
    paginationBar.hidden = false;
    paginationInfo.textContent = `Showing ${state.visibleLimit.toLocaleString()} of ${filtered.length.toLocaleString()} (${remaining.toLocaleString()} more)`;
    showMoreBtn.hidden = remaining <= PAGE_INCREMENT;
    showAllBtn.textContent = `Show all (${filtered.length.toLocaleString()})`;
  } else {
    paginationBar.hidden = true;
  }
}

function runValidation({ resetPage = true, explicitTrigger = false } = {}) {
  const { results, summary } = validateBatch(textarea.value);

  if (summary.total === 0) {
    state.hasChecked = false;
    state.allResults = [];
    state.summary = summary;
    if (explicitTrigger) {
      showEmptyPrompt(true);
    }
    updateView();
    return;
  }

  showEmptyPrompt(false);
  state.hasChecked = true;
  state.allResults = results;
  state.summary = summary;
  if (resetPage) {
    state.visibleLimit = INITIAL_PAGE_SIZE;
    state.expandedLines = new Set();
  }
  updateView();
}

function loadExample() {
  window.clearTimeout(debounceTimer);
  textarea.value = EXAMPLE_INPUT;
  runValidation({ resetPage: true, explicitTrigger: true });
  announce('Loaded example identifiers.');
}

function applySuggestedFix(lineNumber, replacement) {
  const lines = textarea.value.split(/\r?\n/);
  const idx = lineNumber - 1;
  if (idx < 0 || idx >= lines.length) return;
  lines[idx] = replacement;
  textarea.value = lines.join('\n');
  runValidation({ resetPage: false });
  announce(`Updated line ${lineNumber} to ${replacement}`);
}

guideToggleBtn.addEventListener('click', () => {
  setGuideOpen(guidePanel.hidden);
});

guideCloseBtn.addEventListener('click', () => {
  setGuideOpen(false);
  guideToggleBtn.focus();
});

textarea.addEventListener('input', () => {
  showEmptyPrompt(false);
  window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(() => runValidation({ resetPage: true }), 140);
});

textarea.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    window.clearTimeout(debounceTimer);
    runValidation({ resetPage: true, explicitTrigger: true });
  }
});

checkBtn.addEventListener('click', () => {
  window.clearTimeout(debounceTimer);
  runValidation({ resetPage: true, explicitTrigger: true });
  if (state.summary.total > 0) {
    announce(`Checked ${state.summary.total} numbers: ${state.summary.valid} valid, ${state.summary.invalid} invalid.`);
  }
});

exampleBtn.addEventListener('click', loadExample);

clearBtn.addEventListener('click', () => {
  window.clearTimeout(debounceTimer);
  textarea.value = '';
  searchInput.value = '';
  state.hasChecked = false;
  state.allResults = [];
  state.summary = { total: 0, valid: 0, invalid: 0, warnings: 0, duplicates: 0 };
  state.filterMode = 'all';
  state.searchQuery = '';
  state.visibleLimit = INITIAL_PAGE_SIZE;
  state.expandedLines = new Set();
  showEmptyPrompt(false);
  updateView();
  textarea.focus();
  announce('Cleared input and results.');
});

searchInput.addEventListener('input', () => {
  state.searchQuery = searchInput.value;
  state.visibleLimit = INITIAL_PAGE_SIZE;
  updateView();
});

resultsRegion.addEventListener('click', (event) => {
  const fixBtn = event.target.closest('button[data-apply-fix-line]');
  if (fixBtn) {
    const lineNum = Number(fixBtn.dataset.applyFixLine);
    const val = fixBtn.dataset.applyFixValue;
    applySuggestedFix(lineNum, val);
    return;
  }

  const toggleBtn = event.target.closest('button[data-toggle-line]');
  if (!toggleBtn) return;
  const lineNum = Number(toggleBtn.dataset.toggleLine);
  if (state.expandedLines.has(lineNum)) {
    state.expandedLines.delete(lineNum);
  } else {
    state.expandedLines.add(lineNum);
  }
  updateView();
  const replacementBtn = resultsRegion.querySelector(`button[data-toggle-line="${lineNum}"]`);
  if (replacementBtn) replacementBtn.focus();
});

showMoreBtn.addEventListener('click', () => {
  state.visibleLimit += PAGE_INCREMENT;
  updateView();
});

showAllBtn.addEventListener('click', () => {
  state.visibleLimit = state.allResults.length;
  updateView();
});

copyBtn.addEventListener('click', async () => {
  const filtered = getFilteredResults();
  if (filtered.length === 0) return;

  const lines = filtered.map((r) => {
    const status = r.valid ? 'Valid' : 'Invalid';
    const detail = r.valid
      ? `${r.entityKind} | ${r.listing} | ${r.state} | ${r.year} | ${r.companyType}`
      : r.errors.join('; ');
    return `Line ${r.lineNumber}\t${r.normalized}\t${status}\t${detail}`;
  });

  try {
    await navigator.clipboard.writeText(lines.join('\n'));
    const prev = copyBtn.textContent;
    copyBtn.textContent = 'Copied';
    announce(`Copied ${filtered.length} rows.`);
    window.setTimeout(() => {
      copyBtn.textContent = prev;
    }, 1500);
  } catch {
    announce('Clipboard permission denied. Use Download CSV instead.');
  }
});

csvBtn.addEventListener('click', () => {
  const filtered = getFilteredResults();
  if (filtered.length === 0) return;
  const csvContent = resultsToCsv(filtered);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'cin-llpin-check-results.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  announce(`Downloaded CSV with ${filtered.length} rows.`);
});

// Initialize clean first-screen state (no summary or results before checking)
updateView();
