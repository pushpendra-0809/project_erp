const FORMULA_PREFIX_CHARS = new Set(['=', '+', '-', '@', '\t', '\r'])

function hasFormulaTriggerPrefix(text) {
  if (text.length === 0) return false
  if (FORMULA_PREFIX_CHARS.has(text[0])) return true

  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i)
    if (code <= 32) {
      if (FORMULA_PREFIX_CHARS.has(text[i])) return true
      continue
    }
    return FORMULA_PREFIX_CHARS.has(text[i])
  }

  return false
}

/**
 * Neutralizes spreadsheet formula-injection triggers (`=`, `+`, `-`, `@`, TAB, CR)
 * while preserving numbers, booleans, Dates, null/undefined, and normal text.
 */
export function sanitizeSpreadsheetCell(value) {
  if (value === null || value === undefined) {
    return value
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : ''
  }
  if (typeof value === 'boolean' || value instanceof Date) {
    return value
  }

  const text = typeof value === 'string' ? value : String(value)
  if (text.length === 0) {
    return text
  }

  if (hasFormulaTriggerPrefix(text)) {
    return `'${text}`
  }

  return text
}

export function isNeutralizedFormulaText(value) {
  return (
    typeof value === 'string' && value.startsWith("'") && hasFormulaTriggerPrefix(value.slice(1))
  )
}

export function sanitizeSpreadsheetRow(row) {
  if (Array.isArray(row)) {
    return row.map((cell) => sanitizeSpreadsheetCell(cell))
  }
  if (row && typeof row === 'object') {
    const sanitized = {}
    for (const [key, val] of Object.entries(row)) {
      sanitized[key] = sanitizeSpreadsheetCell(val)
    }
    return sanitized
  }
  return sanitizeSpreadsheetCell(row)
}

/**
 * Appends a row to an ExcelJS worksheet after sanitizing every cell value and
 * forcing text format (`@`) on cells whose formula-trigger prefix was neutralized.
 */
export function addSanitizedRow(worksheet, row) {
  const addedRow = worksheet.addRow(sanitizeSpreadsheetRow(row))
  addedRow.eachCell({ includeEmpty: false }, (cell) => {
    if (isNeutralizedFormulaText(cell.value)) {
      cell.numFmt = '@'
    }
  })
  return addedRow
}
