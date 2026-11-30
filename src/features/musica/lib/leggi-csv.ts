import Papa from 'papaparse'
import { detectCsvDelimiter } from '@/shared/lib/tabular-file'

/** UTF-8 se valido, altrimenti Windows-1252 (CSV salvati da Excel italiano). */
export function decodificaCsv(bytes: ArrayBuffer | Uint8Array): string {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(data)
  } catch {
    text = new TextDecoder('windows-1252').decode(data)
  }
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
}

export function leggiCsvTesto(text: string): { headers: string[]; rows: Record<string, string>[]; errore: string | null } {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    delimiter: detectCsvDelimiter(text),
    transformHeader: header => header.trim(),
  })
  const fatali = parsed.errors.filter(error => error.code !== 'UndetectableDelimiter' && error.type !== 'FieldMismatch')
  if (fatali.length > 0) {
    return { headers: [], rows: [], errore: `CSV non leggibile (riga ${fatali[0].row ?? '?'}: ${fatali[0].message})` }
  }
  return { headers: parsed.meta.fields ?? [], rows: parsed.data, errore: null }
}
