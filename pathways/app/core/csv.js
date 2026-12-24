export function parseCSV(source) {
  const input = String(source ?? '').replace(/^\uFEFF/, '');
  const rows = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"') { if (input[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += ch;
    } else if (ch === '"' && field === '') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && input[i + 1] === '\n') i++;
      row.push(field); field = ''; if (row.some(v => v.trim() !== '')) rows.push(row); row = [];
    } else field += ch;
  }
  if (quoted) throw new Error('This CSV has an opening quote with no closing quote, so it may be cut short.');
  row.push(field); if (row.some(v => v.trim() !== '')) rows.push(row);
  return rows;
}

/** Spreadsheet programs run cells that start with = + - @ as formulas. Text from an uploaded file must not be able to. */
export function safeCell(value) {
  const text = String(value ?? '');
  return /^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text) ? `'${text}` : text;
}

export function toCSV(rows) {
  return '\uFEFF' + rows.map(r => r.map(v => `"${safeCell(v).replace(/"/g, '""')}"`).join(',')).join('\r\n') + '\r\n';
}
