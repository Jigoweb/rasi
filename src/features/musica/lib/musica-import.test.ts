import {
  MUSICA_COLONNE as C,
  abbinaArtista,
  annoPubblicazione,
  chiaveBrano,
  durataInSecondi,
  elaboraFileMusica,
  indicizzaArtisti,
  normalizzaIsrc,
  pulisci,
  ruoloDaRiga,
  verificaIntestazioni,
  type ArtistaCatalogo,
} from './musica-import'

function riga(overrides: Record<string, string>): Record<string, string> {
  return {
    [C.album]: 'Energy',
    [C.titolo]: 'Green Light',
    [C.artistaPrincipale]: 'Fire Tiger',
    [C.isrc]: 'n.p.',
    [C.durata]: '',
    [C.etichetta]: 'Fire Tiger',
    [C.anno]: '2014',
    [C.paese]: '',
    [C.nomePrimario]: 'Patrick Abbate',
    [C.nomeComprimario]: '',
    [C.nomeProduttore]: '',
    [C.idMandante]: '1290',
    [C.tipologia]: 'AIE',
    [C.cognome]: 'ABBATE',
    [C.nome]: 'PATRICK',
    [C.pseudonimo]: '',
    [C.codiceFiscale]: 'BBTPRC79S25G113D',
    ...overrides,
  }
}

const artisti: ArtistaCatalogo[] = [
  { id: 'a-abbate', nome: 'Patrick', cognome: 'Abbate', nome_arte: null, codice_fiscale: 'BBTPRC79S25G113D' },
  { id: 'a-chambers', nome: 'Willie', cognome: 'Chambers', nome_arte: null, codice_fiscale: null },
  { id: 'a-peterson', nome: 'Judge Kenneth', cognome: 'Peterson', nome_arte: 'Arcano', codice_fiscale: null },
  { id: 'a-rossi-1', nome: 'Mario', cognome: 'Rossi', nome_arte: null, codice_fiscale: null },
  { id: 'a-rossi-2', nome: 'Mario', cognome: 'Rossi', nome_arte: null, codice_fiscale: null },
]

describe('normalizzazioni', () => {
  it('segnaposto e spazi', () => {
    expect(pulisci('n.p.')).toBeNull()
    expect(pulisci('N.D.')).toBeNull()
    expect(pulisci('Fire Tiger ')).toBe('Fire Tiger')
  })

  it('ISRC', () => {
    expect(normalizzaIsrc('FR-Z01-87-00890')).toBe('FRZ018700890')
    expect(normalizzaIsrc('n.p.')).toBeNull()
    expect(normalizzaIsrc('ABC')).toBeNull()
  })

  it('durata e anno', () => {
    expect(durataInSecondi('03.30')).toBe(210)
    expect(durataInSecondi("4'05")).toBe(245)
    expect(durataInSecondi('n.p.')).toBeNull()
    expect(annoPubblicazione('/1974 /1979 /2010')).toBe(1974)
    expect(annoPubblicazione('Silver N’Roses')).toBeNull()
  })

  it('chiave brano: ISRC o titolo + artista + album', () => {
    expect(chiaveBrano({ isrc: 'FRZ018700890', titolo: 'x', artista_principale: null, album: null })).toBe('isrc:FRZ018700890')
    expect(chiaveBrano({ isrc: null, titolo: 'Green Light!', artista_principale: 'Fire Tiger', album: 'Energy' }))
      .toBe('t:green light|a:fire tiger|al:energy')
  })

  it('intestazioni obbligatorie', () => {
    expect(verificaIntestazioni(Object.keys(riga({})))).toBeNull()
    expect(verificaIntestazioni(['Titolo'])).toMatch(/Colonne mancanti/)
  })
})

describe('ruolo', () => {
  it('dalla colonna valorizzata e dalla tipologia', () => {
    expect(ruoloDaRiga(riga({})).ruolo).toBe('aie_primario')
    expect(ruoloDaRiga(riga({ [C.nomePrimario]: '', [C.nomeComprimario]: 'Patrick Abbate' })).ruolo).toBe('aie_comprimario')
    expect(ruoloDaRiga(riga({ [C.tipologia]: 'PRODUTTORE', [C.nomePrimario]: '', [C.nomeProduttore]: 'Jeb' })).ruolo).toBe('produttore')
    expect(ruoloDaRiga(riga({ [C.nomePrimario]: '' })).ruolo).toBe('aie_non_indicato')
  })

  it('con entrambe le colonne vale quella che nomina l’artista', () => {
    const r = riga({ [C.nomePrimario]: 'Altro Artista', [C.nomeComprimario]: 'Patrick Abbate' })
    expect(ruoloDaRiga(r).ruolo).toBe('aie_comprimario')
  })
})

describe('abbinamento artista', () => {
  const indice = indicizzaArtisti(artisti)

  it('codice fiscale, nome, pseudonimo', () => {
    expect(abbinaArtista(indice, { cognome: 'X', nome: 'Y', pseudonimo: null, codice_fiscale: 'BBTPRC79S25G113D' }))
      .toEqual({ artista_id: 'a-abbate', metodo: 'codice_fiscale' })
    expect(abbinaArtista(indice, { cognome: 'CHAMBERS', nome: 'WILLIE', pseudonimo: null, codice_fiscale: null }))
      .toEqual({ artista_id: 'a-chambers', metodo: 'nome' })
    expect(abbinaArtista(indice, { cognome: 'P', nome: 'K', pseudonimo: 'ARCANO', codice_fiscale: null }))
      .toEqual({ artista_id: 'a-peterson', metodo: 'pseudonimo' })
  })

  it('omonimi senza CF non vengono abbinati', () => {
    expect(abbinaArtista(indice, { cognome: 'Rossi', nome: 'Mario', pseudonimo: null, codice_fiscale: null }))
      .toEqual({ artista_id: null, metodo: 'non_trovato' })
  })
})

describe('elaboraFileMusica', () => {
  it('raggruppa per brano, unisce gli album e salta i duplicati', () => {
    const rows = [
      riga({ [C.isrc]: 'FRZ018700890', [C.album]: 'Album A' }),
      riga({ [C.isrc]: 'FRZ018700890', [C.album]: 'Album B' }),
      riga({ [C.isrc]: 'FRZ018700890', [C.album]: 'Album C', [C.cognome]: 'CHAMBERS', [C.nome]: 'WILLIE', [C.codiceFiscale]: 'n.d.', [C.nomePrimario]: '', [C.nomeComprimario]: 'Willie Chambers' }),
      riga({ [C.titolo]: '' }),
      riga({ [C.nomePrimario]: 'Nome Sconosciuto', [C.cognome]: 'SCONOSCIUTO', [C.nome]: 'NOME', [C.codiceFiscale]: 'n.d.' }),
    ]
    const risultato = elaboraFileMusica(rows, artisti)

    expect(risultato.brani).toHaveLength(2)
    const brano = risultato.brani.find(b => b.isrc === 'FRZ018700890')!
    expect(brano.album).toBe('Album A')
    expect(brano.album_altri).toEqual(['Album B', 'Album C'])
    expect(brano.partecipazioni.map(p => [p.artista_id, p.ruolo])).toEqual([
      ['a-abbate', 'aie_primario'],
      ['a-chambers', 'aie_comprimario'],
    ])
    expect(risultato.riepilogo.righe_duplicate).toBe(1)
    expect(risultato.scartate).toEqual([{ riga: 4, motivo: 'Titolo del brano assente' }])
    expect(risultato.non_trovati).toEqual([
      expect.objectContaining({ cognome: 'SCONOSCIUTO', nome: 'NOME', righe: 1 }),
    ])
    expect(risultato.riepilogo.partecipazioni_abbinate).toBe(2)
  })
})

describe('nome nel ruolo diverso dall’anagrafica della riga', () => {
  const catalogo: ArtistaCatalogo[] = [
    { id: 'a-marino', nome: 'Carmela', cognome: 'Marino', nome_arte: 'Lina Marino', codice_fiscale: 'MRNCML59M60F839Z' },
    { id: 'a-mauro', nome: 'Giovanni', cognome: 'Mauro', nome_arte: 'Gianni Mauro', codice_fiscale: null },
    { id: 'a-buonomo', nome: 'Antonio', cognome: 'Buonomo', nome_arte: null, codice_fiscale: null },
    { id: 'a-verbeni-aie', nome: 'Maurizio', cognome: 'Verbeni', nome_arte: 'Jazz Voice', codice_fiscale: null, tipologia: 'AIE' },
    { id: 'a-verbeni-prod', nome: 'Maurizio', cognome: 'Verbeni', nome_arte: 'Jazz Voice', codice_fiscale: null, tipologia: 'PRODUTTORE' },
  ]

  it('attribuisce il brano a chi è nominato nel ruolo e lo segnala', () => {
    const r = elaboraFileMusica([
      riga({
        [C.nomePrimario]: 'Gianni Mauro/Giovanni Mauro',
        [C.cognome]: 'MARINO', [C.nome]: 'CARMELA', [C.pseudonimo]: 'LINA MARINO', [C.codiceFiscale]: 'MRNCML59M60F839Z',
      }),
    ], catalogo)
    const p = r.brani[0].partecipazioni[0]
    expect(p.artista_id).toBe('a-mauro')
    expect(p.metodo).toBe('nome_dichiarato')
    expect(p.da_verificare).toBe(true)
    expect(p.nota_verifica).toMatch(/anagrafica della riga: MARINO CARMELA/)
    expect(r.riepilogo.da_verificare).toBe(1)
  })

  it('tollera i refusi nel nome del ruolo', () => {
    const r = elaboraFileMusica([
      riga({ [C.nomePrimario]: 'Antonio Buonuomo', [C.cognome]: 'BUONOMO', [C.nome]: 'ANTONIO', [C.codiceFiscale]: 'n.d.' }),
    ], catalogo)
    expect(r.brani[0].partecipazioni[0]).toMatchObject({ artista_id: 'a-buonomo', da_verificare: false })
  })

  it('segnala un nome nel ruolo che non esiste in anagrafica, tenendo l’anagrafica', () => {
    const r = elaboraFileMusica([
      riga({ [C.nomePrimario]: 'Enzo Barone', [C.cognome]: 'MARINO', [C.nome]: 'CARMELA', [C.codiceFiscale]: 'MRNCML59M60F839Z' }),
    ], catalogo)
    expect(r.brani[0].partecipazioni[0]).toMatchObject({ artista_id: 'a-marino', da_verificare: true })
  })

  it('distingue i doppi record AIE / PRODUTTORE con la tipologia della riga', () => {
    const r = elaboraFileMusica([
      riga({ [C.nomePrimario]: '', [C.tipologia]: 'PRODUTTORE', [C.nomeProduttore]: 'Maurizio Verbeni', [C.cognome]: 'VERBENI ', [C.nome]: 'MAURIZIO', [C.codiceFiscale]: 'VRBMRZ59E02H501Y' }),
      riga({ [C.titolo]: 'Altro', [C.nomePrimario]: 'Maurizio Verbeni', [C.cognome]: 'VERBENI', [C.nome]: 'MAURIZIO', [C.codiceFiscale]: 'VRBMRZ59E02H501Y' }),
    ], catalogo)
    expect(r.brani.map(b => b.partecipazioni[0].artista_id)).toEqual(['a-verbeni-prod', 'a-verbeni-aie'])
    expect(r.non_trovati).toEqual([])
  })
})
