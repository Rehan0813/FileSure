/**
 * RFC-4180 CSV exporter with spreadsheet formula-injection protection.
 * Any cell whose text begins (even after leading whitespace) with =, +, -, @, tab, or CR
 * is prefixed with a single quote (') before quoting so Excel/Sheets/Calc will not evaluate it.
 */

const FORMULA_TRIGGER_REGEX = /^[\s]*[=+\-@\t\r]/;

/**
 * Neutralize spreadsheet formula triggers and RFC-4180 quote a single CSV field.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (str.length > 0 && FORMULA_TRIGGER_REGEX.test(str)) {
    str = `'${str}`;
  }
  if (/[",\t\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

const CSV_HEADERS = [
  'Line',
  'Input (Normalized)',
  'Status',
  'Entity',
  'Listing',
  'State / RoC',
  'Year',
  'Company Type',
  'Duplicate Of Line',
  'Problems',
  'Suggested Fix',
  'Warnings & Notes',
];

/**
 * Build a CSV string from an array of validation result objects.
 * @param {object[]} results
 * @returns {string}
 */
export function resultsToCsv(results) {
  const rows = [CSV_HEADERS.map(sanitizeCsvCell).join(',')];

  for (const row of results) {
    const statusText = row.valid ? 'Valid' : 'Invalid';
    const notesAndWarnings = [...(row.warnings || []), ...(row.notes || [])].join(' | ');
    const problems = (row.errors || []).join(' | ');

    const cells = [
      row.lineNumber,
      row.normalized,
      statusText,
      row.entityKind,
      row.listing,
      row.state,
      row.year,
      row.companyType,
      row.duplicateOf ? `Line ${row.duplicateOf}` : '',
      problems,
      row.suggestion || '',
      notesAndWarnings,
    ];

    rows.push(cells.map(sanitizeCsvCell).join(','));
  }

  return rows.join('\r\n');
}
