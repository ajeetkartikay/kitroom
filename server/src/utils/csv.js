// A spreadsheet can run text that starts like this as a formula, even after spaces.
const LOOKS_LIKE_FORMULA = /^(\s*[=+\-@]|[\t\r\n])/;

function toCell(value) {
  const text = String(value ?? '');
  const safe = typeof value === 'string' && LOOKS_LIKE_FORMULA.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** Turns rows of values into CSV. The first character tells Excel that the file is UTF-8. */
export const toCsv = (rows) => `\uFEFF${rows.map((row) => `${row.map(toCell).join(',')}\r\n`).join('')}`;
