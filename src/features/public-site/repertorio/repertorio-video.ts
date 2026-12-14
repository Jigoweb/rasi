/**
 * Repertorio video pubblico per gli utilizzatori: film, serie TV e animazione,
 * anche non ancora validate, con le partecipazioni degli artisti RASI attivi
 * (niente cast esterno). I dati arrivano dalle funzioni SQL
 * repertorio_video_pubblico e repertorio_video_pubblico_dettaglio, eseguibili
 * solo dal server con la chiave di servizio.
 */
import paesiJson from '../../../../public/codici-paesi-iso3166-alpha3.json'

const NOMI_PAESE = new Map(
  (Array.isArray(paesiJson?.paesi) ? paesiJson.paesi : []).map(paese => [paese.codice, paese.nome])
)

const UUID_OPERA = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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

export type RepertorioEpisodio = {
  numero_stagione: number
  numero_episodio: number
  titolo: string | null
  titolo_originale: string | null
  descrizione: string | null
  durata_minuti: number | null
}

/** Scheda pubblica: solo i campi descrittivi ammessi, senza id interni. */
export type RepertorioDettaglio = {
  titolo: string
  titolo_originale: string | null
  altri_titoli: string[]
  tipo: RepertorioTipo
  anno: number | null
  anno_fine: number | null
  regia: string | null
  paesi: string[]
  artisti: RepertorioArtista[]
  episodi: RepertorioEpisodio[]
}

export type RepertorioStagione = {
  numero: number
  episodi: RepertorioEpisodio[]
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

/** L'id in URL è un UUID. Qualsiasi altro valore è una scheda inesistente. */
export function idOperaValido(id: string): boolean {
  return UUID_OPERA.test(id)
}

function testo(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function intero(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function testi(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.flatMap(item => {
    const label = testo(item)
    return label ? [label] : []
  })
}

function artistiDa(value: unknown): RepertorioArtista[] {
  if (!Array.isArray(value)) return []
  return value.map(item => {
    const artista = (item ?? {}) as Record<string, unknown>
    return {
      nome: String(artista.nome ?? ''),
      ruolo: String(artista.ruolo ?? ''),
      personaggio: testo(artista.personaggio),
    }
  })
}

function episodiDa(value: unknown): RepertorioEpisodio[] {
  if (!Array.isArray(value)) return []
  return value.flatMap(item => {
    const episodio = (item ?? {}) as Record<string, unknown>
    const numeroStagione = intero(episodio.numero_stagione)
    const numeroEpisodio = intero(episodio.numero_episodio)
    if (numeroStagione == null || numeroEpisodio == null || numeroStagione <= 0 || numeroEpisodio <= 0) {
      return []
    }
    const durata = intero(episodio.durata_minuti)
    return [{
      numero_stagione: numeroStagione,
      numero_episodio: numeroEpisodio,
      titolo: testo(episodio.titolo),
      titolo_originale: testo(episodio.titolo_originale),
      descrizione: testo(episodio.descrizione),
      durata_minuti: durata != null && durata > 0 ? durata : null,
    }]
  })
}

/**
 * Tiene solo i campi della scheda pubblica. Chiavi extra (id, note, stato,
 * dati anagrafici) non entrano nel modello e quindi non si possono disegnare.
 */
export function normalizzaDettaglio(payload: unknown): RepertorioDettaglio | null {
  if (!payload || typeof payload !== 'object') return null
  const opera = payload as Record<string, unknown>
  const titolo = testo(opera.titolo)
  const tipo = testo(opera.tipo)
  if (!titolo || !tipo || !REPERTORIO_TIPI.some(item => item.value === tipo)) return null
  return {
    titolo,
    titolo_originale: testo(opera.titolo_originale),
    altri_titoli: testi(opera.altri_titoli),
    tipo: tipo as RepertorioTipo,
    anno: intero(opera.anno),
    anno_fine: intero(opera.anno_fine),
    regia: testo(opera.regia),
    paesi: testi(opera.paesi),
    artisti: artistiDa(opera.artisti),
    episodi: episodiDa(opera.episodi),
  }
}

export function etichettaAnno(anno: number | null, annoFine: number | null): string | null {
  if (anno == null && annoFine == null) return null
  if (anno != null && annoFine != null && annoFine !== anno) return `${anno}–${annoFine}`
  if (anno != null) return String(anno)
  return String(annoFine)
}

/** Nome italiano del paese quando il codice è nel catalogo ISO, altrimenti il codice. */
export function etichettaPaesi(codici: string[]): string {
  return codici.map(codice => NOMI_PAESE.get(codice) ?? codice).join(', ')
}

export function stagioniDaEpisodi(episodi: RepertorioEpisodio[]): RepertorioStagione[] {
  const perStagione = new Map<number, RepertorioEpisodio[]>()
  for (const episodio of episodi) {
    const lista = perStagione.get(episodio.numero_stagione) ?? []
    lista.push(episodio)
    perStagione.set(episodio.numero_stagione, lista)
  }
  return [...perStagione.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([numero, dellaStagione]) => ({
      numero,
      episodi: [...dellaStagione].sort((a, b) => a.numero_episodio - b.numero_episodio),
    }))
}
