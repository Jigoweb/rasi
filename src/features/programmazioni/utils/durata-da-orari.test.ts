import { applyDurataDaOrari, durataDaOrari } from './durata-da-orari'

describe('durataDaOrari', () => {
  it('calcola fine meno inizio', () => {
    expect(durataDaOrari('21:15:00', '23:05:00')).toBe(110)
    expect(durataDaOrari('06:00', '06:29:40')).toBe(30)
  })

  it('gestisce il passaggio della mezzanotte', () => {
    expect(durataDaOrari('23:30:00', '01:10:00')).toBe(100)
  })

  it('restituisce null senza orari validi o con orari uguali', () => {
    expect(durataDaOrari(null, '10:00:00')).toBeNull()
    expect(durataDaOrari('25:00', '10:00')).toBeNull()
    expect(durataDaOrari('10:00:00', '10:00:00')).toBeNull()
  })
})

describe('applyDurataDaOrari', () => {
  it('non tocca una durata già presente', () => {
    const row = { durata_minuti: 95, ora_inizio: '21:00:00', ora_fine: '23:00:00' }
    expect(applyDurataDaOrari(row)).toEqual({ durata_minuti: 95, ora_inizio: '21:00:00', ora_fine: '23:00:00' })
  })

  it('calcola la durata mancante e la marca nei metadati', () => {
    const row: Record<string, unknown> = {
      ora_inizio: '21:00:00',
      ora_fine: '22:45:00',
      metadati_trasmissione: { episode_normalization: { confidence: 'high' } },
    }
    applyDurataDaOrari(row)
    expect(row.durata_minuti).toBe(105)
    expect(row.metadati_trasmissione).toEqual({
      episode_normalization: { confidence: 'high' },
      durata_da_orari: true,
    })
  })

  it('lascia la riga invariata senza orari', () => {
    const row: Record<string, unknown> = { ora_inizio: '21:00:00' }
    applyDurataDaOrari(row)
    expect(row).toEqual({ ora_inizio: '21:00:00' })
  })
})
