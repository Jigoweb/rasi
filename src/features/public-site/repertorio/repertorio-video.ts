/**
 * Repertorio video pubblico per gli utilizzatori: opere validate con le
 * partecipazioni degli artisti RASI attivi (niente cast esterno).
 * I dati arrivano dalla funzione SQL repertorio_video_pubblico, eseguibile
 * solo dal server con la chiave di servizio.
 */

export const REPERTORIO_PAGE_SIZE = 50

export type RepertorioTipo = 'film' | 'serie_tv' | 'animazione'

export const REPERTORIO_TIPI: { value: RepertorioTipo; label: string }[] = [
  { value: 'film', label: 'Film' },
  { value: 'serie_tv', label: 'Serie TV' },
  { value: 'animazione', label: 'Animazione' },
]

export type RepertorioArtista = {
  nome: string
  ruolo: string
  personaggio: string | null
}

export type RepertorioOpera = {
  id: string
  titolo: string
  titolo_originale: string | null
  tipo: RepertorioTipo
  anno: number | null
  regia: string | null
  artisti: RepertorioArtista[]
}

export type RepertorioPagina = {
  totale: number
  opere: RepertorioOpera[]
}

export type RepertorioFiltri = {
  ricerca: string
  tipo: RepertorioTipo | null
  pagina: number
}

function primo(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? ''
}

/** Filtri dai parametri dell'URL, ripuliti (pagina da 1, tipo solo tra quelli ammessi). */
export function filtriDaSearchParams(params: Record<string, string | string[] | undefined>): RepertorioFiltri {
  const ricerca = primo(params.q).trim().slice(0, 100)
  const tipoRaw = primo(params.tipo)
  const tipo = REPERTORIO_TIPI.some(t => t.value === tipoRaw) ? (tipoRaw as RepertorioTipo) : null
  const paginaNum = Number.parseInt(primo(params.pagina), 10)
  const pagina = Number.isFinite(paginaNum) && paginaNum > 0 ? Math.min(paginaNum, 10000) : 1
  return { ricerca, tipo, pagina }
}

export function hrefRepertorio(base: string, filtri: Partial<RepertorioFiltri>): string {
  const params = new URLSearchParams()
  if (filtri.ricerca) params.set('q', filtri.ricerca)
  if (filtri.tipo) params.set('tipo', filtri.tipo)
  if (filtri.pagina && filtri.pagina > 1) params.set('pagina', String(filtri.pagina))
  const query = params.toString()
  return query ? `${base}?${query}` : base
}

export function etichettaTipo(tipo: string): string {
  return REPERTORIO_TIPI.find(t => t.value === tipo)?.label ?? tipo
}

export function normalizzaPagina(payload: unknown): RepertorioPagina {
  const root = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {}
  const opere = Array.isArray(root.opere) ? root.opere : []
  return {
    totale: typeof root.totale === 'number' ? root.totale : Number(root.totale) || 0,
    opere: opere.map(item => {
      const o = (item ?? {}) as Record<string, unknown>
      const artisti = Array.isArray(o.artisti) ? o.artisti : []
      return {
        id: String(o.id ?? ''),
        titolo: String(o.titolo ?? ''),
        titolo_originale: o.titolo_originale ? String(o.titolo_originale) : null,
        tipo: String(o.tipo ?? '') as RepertorioTipo,
        anno: typeof o.anno === 'number' ? o.anno : null,
        regia: o.regia ? String(o.regia) : null,
        artisti: artisti.map(a => {
          const x = (a ?? {}) as Record<string, unknown>
          return {
            nome: String(x.nome ?? ''),
            ruolo: String(x.ruolo ?? ''),
            personaggio: x.personaggio ? String(x.personaggio) : null,
          }
        }),
      }
    }),
  }
}

/** Una riga per opera × artista, per l'export Excel. */
export function righeExport(opere: RepertorioOpera[]): Record<string, string | number>[] {
  return opere.flatMap(opera =>
    opera.artisti.map(artista => ({
      Titolo: opera.titolo,
      'Titolo originale': opera.titolo_originale ?? '',
      Tipo: etichettaTipo(opera.tipo),
      Anno: opera.anno ?? '',
      Regia: opera.regia ?? '',
      'Artista RASI': artista.nome,
      Ruolo: artista.ruolo,
      Personaggio: artista.personaggio ?? '',
    }))
  )
}
