import { formatUploadJobError } from './upload-error'

describe('formatUploadJobError', () => {
  it('traduce l\'errore Postgres sulle date non valide', () => {
    expect(formatUploadJobError('insert chunk 1: invalid input syntax for type date: "SALES_START_PERIOD"'))
      .toContain('SALES_START_PERIOD')
    expect(formatUploadJobError('insert chunk 1: invalid input syntax for type date: "SALES_START_PERIOD"'))
      .toMatch(/data non valida/i)
  })

  it('lascia visibile un messaggio già in italiano con riga e valore', () => {
    const raw = 'Caricamento non riuscito: 1 data non valida. riga 491, campo data_inizio: valore non valido «SALES_START_PERIOD». Usa il formato GG/MM/AAAA oppure AAAA-MM-GG.'
    expect(formatUploadJobError(raw)).toBe(raw)
  })

  it('usa un messaggio di fallback se il job non ha dettaglio', () => {
    expect(formatUploadJobError(null)).toMatch(/Caricamento non riuscito/)
  })
})
