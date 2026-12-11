import { leggiCsvTesto } from './leggi-csv'
import {
  REPERTORIO_COLONNE as C,
  elaboraRepertorioArtista,
  ruoloRepertorio,
  templateRepertorioCsv,
  verificaIntestazioniRepertorio,
} from './musica-repertorio-artista'

const artista = {
  id: 'art-1',
  nome: 'Gabriella',
  cognome: 'Ferri',
  nome_arte: null,
  codice_fiscale: 'FRRGRL42A41H501X',
  tipologia: 'AIE',
}

function riga(valori: Partial<Record<keyof typeof C, string>>): Record<string, string> {
  const row: Record<string, string> = {}
  for (const [k, v] of Object.entries(valori)) row[C[k as keyof typeof C]] = v ?? ''
  return row
}

describe('repertorio musicale da scheda artista', () => {
  it('il template si rilegge con le intestazioni giuste', () => {
    const csv = templateRepertorioCsv(artista)
    const { headers, rows, errore } = leggiCsvTesto(csv.replace(/^﻿/, ''))
    expect(errore).toBeNull()
    expect(verificaIntestazioniRepertorio(headers)).toBeNull()
    expect(rows).toHaveLength(1)
    expect(rows[0][C.artistaPrincipale]).toBe('Gabriella Ferri')
    const r = elaboraRepertorioArtista(rows, artista)
    expect(r.brani[0].durata_secondi).toBe(225)
    expect(r.brani[0].partecipazioni[0]).toMatchObject({ artista_id: 'art-1', metodo: 'manuale', ruolo: 'aie_primario' })
  })

  it('riconosce il ruolo e usa la tipologia quando manca', () => {
    expect(ruoloRepertorio('Primario', 'AIE')).toBe('aie_primario')
    expect(ruoloRepertorio('comprimario', 'AIE')).toBe('aie_comprimario')
    expect(ruoloRepertorio('PRODUTTORE', 'AIE')).toBe('produttore')
    expect(ruoloRepertorio('', 'PRODUTTORE')).toBe('produttore')
    expect(ruoloRepertorio('', 'AIE_PRODUTTORE')).toBe('aie_non_indicato')
    expect(ruoloRepertorio('Chitarra', 'AIE')).toBeNull()
  })

  it('scarta righe senza titolo, con ruolo o ISRC non validi e unisce i ruoli dello stesso brano', () => {
    const r = elaboraRepertorioArtista(
      [
        riga({ titolo: 'Roma nun fa la stupida stasera', isrc: 'IT-B00-73-00001', ruolo: 'Primario', album: 'Album A' }),
        riga({ titolo: 'Roma nun fa la stupida stasera', isrc: 'ITB007300001', ruolo: 'Produttore', album: 'Raccolta' }),
        riga({ titolo: 'Roma nun fa la stupida stasera', isrc: 'ITB007300001', ruolo: 'Primario' }),
        riga({ titolo: '', ruolo: 'Primario' }),
        riga({ titolo: 'Brano', ruolo: 'Batterista' }),
        riga({ titolo: 'Brano', isrc: '123' }),
      ],
      artista
    )
    expect(r.brani).toHaveLength(1)
    expect(r.brani[0].album_altri).toEqual(['Raccolta'])
    expect(r.brani[0].partecipazioni.map(p => p.ruolo)).toEqual(['aie_primario', 'produttore'])
    expect(r.riepilogo).toMatchObject({ righe_scartate: 3, righe_duplicate: 1, partecipazioni: 2 })
    expect(r.scartate.map(s => s.riga)).toEqual([4, 5, 6])
  })

  it('segnala un file senza colonna titolo', () => {
    expect(verificaIntestazioniRepertorio(['ISRC', 'Album'])).toMatch(/Titolo brano/)
    expect(verificaIntestazioniRepertorio(['titolo BRANO'])).toBeNull()
  })
})
