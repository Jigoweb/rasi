import { etichettaPaeseProduzione, paeseProduzionePerSalvataggio } from './paese-produzione'

describe('paeseProduzionePerSalvataggio', () => {
  it('salva ISO alpha-3 e converte alpha-2 della lista ufficiale', () => {
    expect(paeseProduzionePerSalvataggio('ITA')).toBe('ITA')
    expect(paeseProduzionePerSalvataggio('usa')).toBe('USA')
    expect(paeseProduzionePerSalvataggio('it')).toBe('ITA')
    expect(paeseProduzionePerSalvataggio('US')).toBe('USA')
    expect(paeseProduzionePerSalvataggio(' fra ')).toBe('FRA')
    expect(paeseProduzionePerSalvataggio('GB')).toBe('GBR')
  })

  it('tratta il vuoto come assente', () => {
    expect(paeseProduzionePerSalvataggio(null)).toBeNull()
    expect(paeseProduzionePerSalvataggio(undefined)).toBeNull()
    expect(paeseProduzionePerSalvataggio('')).toBeNull()
    expect(paeseProduzionePerSalvataggio('   ')).toBeNull()
  })

  it('rifiuta un valore che non diventa un alpha-3', () => {
    expect(() => paeseProduzionePerSalvataggio('ITALIA')).toThrow('paese_produzione_non_valido')
    expect(() => paeseProduzionePerSalvataggio('ZZ')).toThrow('paese_produzione_non_valido')
  })
})

describe('etichettaPaeseProduzione', () => {
  it('restituisce stringa vuota se il paese non c’è', () => {
    expect(etichettaPaeseProduzione(null)).toBe('')
    expect(etichettaPaeseProduzione('')).toBe('')
  })

  it('mostra nome e codice alpha-3', () => {
    expect(etichettaPaeseProduzione('USA')).toBe("Stati Uniti d'America (USA)")
    expect(etichettaPaeseProduzione('IT')).toBe('Italia (ITA)')
    expect(etichettaPaeseProduzione('FRA')).toBe('Francia (FRA)')
  })
})
