import { readFileSync } from 'fs'
import { join } from 'path'
import {
  filtriArtistiDaSearchParams,
  hrefArtisti,
  idArtistaValido,
  nomeCompleto,
  normalizzaArtistaDettaglio,
  normalizzaArtistiPagina,
} from './artisti'

const MIGRATION = 'supabase/migrations/20261216154617_artisti_area_utilizzatori.sql'

describe('artisti area utilizzatori', () => {
  it('legge solo ricerca e pagina', () => {
    expect(filtriArtistiDaSearchParams({ q: '  rossi ', pagina: '2', tipo: 'film' })).toEqual({
      ricerca: 'rossi',
      pagina: 2,
    })
    expect(hrefArtisti('/utilizzatori/artisti', { ricerca: 'rossi', pagina: 2 })).toBe(
      '/utilizzatori/artisti?q=rossi&pagina=2',
    )
  })

  it('accetta solo UUID', () => {
    expect(idArtistaValido('11111111-1111-4111-8111-111111111111')).toBe(true)
    expect(idArtistaValido('note')).toBe(false)
  })

  it('normalizza l’elenco e scarta i campi fuori allowlist', () => {
    const pagina = normalizzaArtistiPagina({
      totale: 1,
      artisti: [{
        id: '11111111-1111-4111-8111-111111111111',
        nome: 'Mario',
        cognome: 'Rossi',
        nome_arte: '  ',
        codice_fiscale: 'RSSMRA80A01H501U',
        iban: 'IT60X0542811101000000123456',
        email: 'mario@example.com',
        telefono: '3330000000',
        contatti: { email: 'mario@example.com' },
        data_nascita: '1980-01-01',
        luogo_nascita: 'Roma',
        indirizzo: 'Via Roma 1',
        note: 'nota interna',
        stato: 'attivo',
        codice_ipn: 'IPN-1',
      }],
    })

    expect(pagina).toEqual({
      totale: 1,
      artisti: [{
        id: '11111111-1111-4111-8111-111111111111',
        nome: 'Mario',
        cognome: 'Rossi',
        nome_arte: null,
      }],
    })
    const serializzato = JSON.stringify(pagina)
    expect(serializzato).not.toContain('RSSMRA')
    expect(serializzato).not.toContain('IT60')
    expect(serializzato).not.toContain('mario@example.com')
    expect(serializzato).not.toContain('3330000000')
    expect(serializzato).not.toContain('nota interna')
    expect(serializzato).not.toContain('IPN-1')
    expect(normalizzaArtistiPagina(null)).toEqual({ totale: 0, artisti: [] })
  })

  it('normalizza la scheda e tiene solo le opere video collegabili', () => {
    const dettaglio = normalizzaArtistaDettaglio({
      id: '11111111-1111-4111-8111-111111111111',
      nome: 'Mario',
      cognome: 'Rossi',
      nome_arte: 'Il Rosso',
      codice_fiscale: 'RSSMRA80A01H501U',
      iban: 'IT60X0542811101000000123456',
      data_inizio_mandato: '2020-01-01',
      opere: [
        {
          id: '22222222-2222-4222-8222-222222222222',
          titolo: 'Film di prova',
          tipo: 'film',
          anno: 2019,
          ruolo: 'Primario',
          personaggio: 'Jack',
          note: 'non mostrare',
          stato_validazione: 'da_validare',
        },
        {
          id: '33333333-3333-4333-8333-333333333333',
          titolo: 'Brano',
          tipo: 'musicale',
          anno: 2021,
          ruolo: 'Primario',
          personaggio: null,
        },
      ],
    })

    expect(dettaglio).toEqual({
      id: '11111111-1111-4111-8111-111111111111',
      nome: 'Mario',
      cognome: 'Rossi',
      nome_arte: 'Il Rosso',
      opere: [{
        id: '22222222-2222-4222-8222-222222222222',
        titolo: 'Film di prova',
        tipo: 'film',
        anno: 2019,
        ruolo: 'Primario',
        personaggio: 'Jack',
      }],
    })
    expect(JSON.stringify(dettaglio)).not.toContain('RSSMRA')
    expect(JSON.stringify(dettaglio)).not.toContain('non mostrare')
    expect(JSON.stringify(dettaglio)).not.toContain('Brano')
    expect(nomeCompleto(dettaglio!)).toBe('Rossi Mario (Il Rosso)')
    expect(normalizzaArtistaDettaglio(null)).toBeNull()
    expect(normalizzaArtistaDettaglio({ id: 'nope', nome: 'A', cognome: 'B' })).toBeNull()
  })

  it('la migrazione è solo service_role e non allarga le tabelle', () => {
    const sql = readFileSync(join(process.cwd(), MIGRATION), 'utf8')
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.artisti_area_utilizzatori(text, integer, integer) FROM PUBLIC, anon, authenticated')
    expect(sql).toContain('GRANT EXECUTE ON FUNCTION public.artisti_area_utilizzatori(text, integer, integer) TO service_role')
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.artisti_area_utilizzatori_dettaglio(uuid) FROM PUBLIC, anon, authenticated')
    expect(sql).toContain('GRANT EXECUTE ON FUNCTION public.artisti_area_utilizzatori_dettaglio(uuid) TO service_role')
    expect(sql).toContain("a.stato = 'attivo'")
    expect(sql).toContain('a.is_rasi = true')
    expect(sql).toContain("r.nome <> 'Direzione doppiaggio'")
    expect(sql).toContain("'film', 'serie_tv', 'animazione'")
    expect(sql).not.toMatch(/SELECT\s+\*/i)
    expect(sql).not.toMatch(/CREATE\s+POLICY/i)
    expect(sql).not.toMatch(/ALTER\s+TYPE/i)
    expect(sql).not.toMatch(/GRANT\s+(SELECT|INSERT|UPDATE|DELETE|ALL)/i)
    for (const vietato of [
      'codice_fiscale',
      'data_nascita',
      'luogo_nascita',
      'indirizzo',
      'contatti',
      'iban',
      'partita_iva',
      'data_inizio_mandato',
      'data_fine_mandato',
      'codice_ipn',
      'stato_validazione',
      'artisti_dati_riservati',
      'artisti_note',
      'cast_esterno',
    ]) {
      expect(sql.toLowerCase()).not.toContain(vietato)
    }
  })
})
