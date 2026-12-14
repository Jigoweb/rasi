import { readFileSync } from 'fs'
import { join } from 'path'
import {
  etichettaAnno,
  etichettaPaesi,
  filtriDaSearchParams,
  hrefRepertorio,
  idOperaValido,
  normalizzaDettaglio,
  normalizzaPagina,
  righeExport,
  stagioniDaEpisodi,
} from './repertorio-video'

describe('repertorio video pubblico', () => {
  it('ripulisce i filtri dall’URL', () => {
    expect(filtriDaSearchParams({ q: '  amore ', tipo: 'film', pagina: '3' })).toEqual({ ricerca: 'amore', tipo: 'film', pagina: 3 })
    expect(filtriDaSearchParams({ tipo: 'musicale', pagina: '-2' })).toEqual({ ricerca: '', tipo: null, pagina: 1 })
    expect(filtriDaSearchParams({ q: ['a', 'b'] }).ricerca).toBe('a')
  })

  it('costruisce i link mantenendo solo i filtri valorizzati', () => {
    expect(hrefRepertorio('/x', { ricerca: 'la vita', tipo: null, pagina: 1 })).toBe('/x?q=la+vita')
    expect(hrefRepertorio('/x', { tipo: 'serie_tv', pagina: 2 })).toBe('/x?tipo=serie_tv&pagina=2')
    expect(hrefRepertorio('/x', {})).toBe('/x')
  })

  it('normalizza la risposta e prepara l’export per artista', () => {
    const pagina = normalizzaPagina({
      totale: 1,
      opere: [{
        id: 'o1', titolo: '13 HOURS', titolo_originale: '13 HOURS', tipo: 'film', anno: 2016, regia: 'MICHAEL BAY',
        artisti: [
          { nome: 'THERMES STEFANO', ruolo: 'Doppiatore primario', personaggio: null },
          { nome: 'ROSSI MARIO', ruolo: 'Primario', personaggio: 'Jack' },
        ],
      }],
    })
    expect(pagina.totale).toBe(1)
    expect(righeExport(pagina.opere)).toEqual([
      { Titolo: '13 HOURS', 'Titolo originale': '13 HOURS', Tipo: 'Film', Anno: 2016, Regia: 'MICHAEL BAY', 'Artista RASI': 'THERMES STEFANO', Ruolo: 'Doppiatore primario', Personaggio: '' },
      { Titolo: '13 HOURS', 'Titolo originale': '13 HOURS', Tipo: 'Film', Anno: 2016, Regia: 'MICHAEL BAY', 'Artista RASI': 'ROSSI MARIO', Ruolo: 'Primario', Personaggio: 'Jack' },
    ])
    expect(normalizzaPagina(null)).toEqual({ totale: 0, opere: [] })
  })

  it('accetta solo UUID come id di scheda', () => {
    expect(idOperaValido('11111111-1111-4111-8111-111111111111')).toBe(true)
    expect(idOperaValido('export')).toBe(false)
    expect(idOperaValido('11111111-1111-4111-8111-111111111111/../note')).toBe(false)
  })

  it('normalizza la scheda e scarta i campi non pubblici', () => {
    const dettaglio = normalizzaDettaglio({
      titolo: ' 13 HOURS ',
      titolo_originale: '13 Hours',
      altri_titoli: ['Tredici ore', ''],
      tipo: 'film',
      anno: 2016,
      anno_fine: null,
      regia: 'MICHAEL BAY',
      paesi: ['ITA', 'USA'],
      id: '11111111-1111-4111-8111-111111111111',
      codice_opera: 'INT-1',
      stato_validazione: 'da_validare',
      note: 'nota interna',
      note_interne: 'non mostrare',
      codice_fiscale: 'RSSMRA80A01H501U',
      metadati: { migrato_da_staging: true },
      artisti: [
        { nome: 'ROSSI MARIO', ruolo: 'Primario', personaggio: 'Jack', codice_fiscale: 'RSSMRA80A01H501U', iban: 'IT00' },
      ],
      episodi: [
        { numero_stagione: 1, numero_episodio: 2, titolo: 'Due', titolo_originale: 'Two', descrizione: 'Trama', durata_minuti: 45, id: 'segreto' },
        { numero_stagione: 0, numero_episodio: 1, titolo: 'scartato' },
      ],
    })

    expect(dettaglio).toEqual({
      titolo: '13 HOURS',
      titolo_originale: '13 Hours',
      altri_titoli: ['Tredici ore'],
      tipo: 'film',
      anno: 2016,
      anno_fine: null,
      regia: 'MICHAEL BAY',
      paesi: ['ITA', 'USA'],
      artisti: [{ nome: 'ROSSI MARIO', ruolo: 'Primario', personaggio: 'Jack' }],
      episodi: [{
        numero_stagione: 1,
        numero_episodio: 2,
        titolo: 'Due',
        titolo_originale: 'Two',
        descrizione: 'Trama',
        durata_minuti: 45,
      }],
    })
    const serializzato = JSON.stringify(dettaglio)
    expect(serializzato).not.toContain('da_validare')
    expect(serializzato).not.toContain('nota interna')
    expect(serializzato).not.toContain('RSSMRA')
    expect(serializzato).not.toContain('segreto')
    expect(serializzato).not.toContain('INT-1')
    expect(normalizzaDettaglio(null)).toBeNull()
    expect(normalizzaDettaglio({ titolo: 'X', tipo: 'musicale' })).toBeNull()
  })

  it('formatta anno, paesi e stagioni', () => {
    expect(etichettaAnno(2016, null)).toBe('2016')
    expect(etichettaAnno(2016, 2020)).toBe('2016–2020')
    expect(etichettaAnno(null, null)).toBeNull()
    expect(etichettaPaesi(['ITA', 'XXX'])).toBe('Italia, XXX')
    expect(stagioniDaEpisodi([
      { numero_stagione: 2, numero_episodio: 1, titolo: null, titolo_originale: null, descrizione: null, durata_minuti: null },
      { numero_stagione: 1, numero_episodio: 3, titolo: null, titolo_originale: null, descrizione: null, durata_minuti: null },
      { numero_stagione: 1, numero_episodio: 1, titolo: null, titolo_originale: null, descrizione: null, durata_minuti: null },
    ]).map(stagione => [stagione.numero, stagione.episodi.map(episodio => episodio.numero_episodio)])).toEqual([
      [1, [1, 3]],
      [2, [1]],
    ])
  })

  it('la migrazione pubblica solo service_role e non filtra più le validate', () => {
    const sql = readFileSync(
      join(process.cwd(), 'supabase/migrations/20261214162354_repertorio_video_pubblico_tutte_e_dettaglio.sql'),
      'utf8',
    )
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.repertorio_video_pubblico_dettaglio(uuid) FROM PUBLIC, anon, authenticated')
    expect(sql).toContain('GRANT EXECUTE ON FUNCTION public.repertorio_video_pubblico_dettaglio(uuid) TO service_role')
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.repertorio_video_pubblico(text, text, integer, integer) FROM PUBLIC, anon, authenticated')
    expect(sql).not.toMatch(/SELECT\s+\*/i)
    expect(sql).not.toMatch(/stato_validazione\s*=/)
  })
})
