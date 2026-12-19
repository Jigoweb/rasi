/**
 * Modello dell'area artisti. Il normalizzatore tiene solo l'allowlist:
 * qualsiasi altro campo restituito per errore non arriva alla UI.
 */
import { filtriDaSearchParams, hrefRepertorio, type RepertorioTipo } from '@/features/public-site/repertorio/repertorio-video'

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const TIPI = new Set<RepertorioTipo>(['film', 'serie_tv', 'animazione'])

export const ARTISTI_PAGE_SIZE = 50

export type ArtistaElenco = {
  id: string
  nome: string
  cognome: string
  nome_arte: string | null
}

export type ArtistaOpera = {
  id: string
  titolo: string
  tipo: RepertorioTipo
  anno: number | null
  ruolo: string
  personaggio: string | null
}

export type ArtistaDettaglio = ArtistaElenco & {
  opere: ArtistaOpera[]
}

export type ArtistiPagina = {
  totale: number
  artisti: ArtistaElenco[]
}

export type ArtistiFiltri = {
  ricerca: string
  pagina: number
}

export function idArtistaValido(id: string): boolean {
  return UUID.test(id)
}

export function filtriArtistiDaSearchParams(
  params: Record<string, string | string[] | undefined>,
): ArtistiFiltri {
  const { ricerca, pagina } = filtriDaSearchParams(params)
  return { ricerca, pagina }
}

export function hrefArtisti(base: string, filtri: Partial<ArtistiFiltri>): string {
  return hrefRepertorio(base, filtri)
}

function comeOggetto(payload: unknown): unknown {
  if (typeof payload !== 'string') return payload
  try {
    return JSON.parse(payload) as unknown
  } catch {
    return null
  }
}

function testo(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function intero(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function artistaElencoDa(value: unknown): ArtistaElenco | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const id = testo(row.id)
  const nome = testo(row.nome)
  const cognome = testo(row.cognome)
  if (!id || !idArtistaValido(id) || !nome || !cognome) return null
  return {
    id,
    nome,
    cognome,
    nome_arte: testo(row.nome_arte),
  }
}

function operaDa(value: unknown): ArtistaOpera | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const id = testo(row.id)
  const titolo = testo(row.titolo)
  const tipo = testo(row.tipo)
  const ruolo = testo(row.ruolo)
  if (!id || !idArtistaValido(id) || !titolo || !ruolo) return null
  if (!tipo || !TIPI.has(tipo as RepertorioTipo)) return null
  return {
    id,
    titolo,
    tipo: tipo as RepertorioTipo,
    anno: intero(row.anno),
    ruolo,
    personaggio: testo(row.personaggio),
  }
}

export function normalizzaArtistiPagina(payload: unknown): ArtistiPagina {
  const rootValue = comeOggetto(payload)
  const root = rootValue && typeof rootValue === 'object'
    ? (rootValue as Record<string, unknown>)
    : {}
  const righe = Array.isArray(root.artisti) ? root.artisti : []
  return {
    totale: typeof root.totale === 'number' ? root.totale : Number(root.totale) || 0,
    artisti: righe.flatMap(riga => {
      const artista = artistaElencoDa(riga)
      return artista ? [artista] : []
    }),
  }
}

export function normalizzaArtistaDettaglio(payload: unknown): ArtistaDettaglio | null {
  const root = comeOggetto(payload)
  const artista = artistaElencoDa(root)
  if (!artista || !root || typeof root !== 'object') return null
  const opere = Array.isArray((root as Record<string, unknown>).opere)
    ? (root as Record<string, unknown>).opere as unknown[]
    : []
  return {
    ...artista,
    opere: opere.flatMap(opera => {
      const normalizzata = operaDa(opera)
      return normalizzata ? [normalizzata] : []
    }),
  }
}

export function nomeCompleto(artista: Pick<ArtistaElenco, 'nome' | 'cognome' | 'nome_arte'>): string {
  const anagrafe = `${artista.cognome} ${artista.nome}`.trim()
  return artista.nome_arte ? `${anagrafe} (${artista.nome_arte})` : anagrafe
}
