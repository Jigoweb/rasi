import {
  filtriDaSearchParams,
  hrefRepertorio,
  normalizzaPagina,
  righeExport,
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
})
