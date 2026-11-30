import { fetchAllPages } from '@/shared/lib/postgrest-page'
import { supabase } from '@/shared/lib/supabase-client'
import type {
  ArtistaCatalogo,
  BranoMusica,
  MusicaImportRisultato,
  RuoloMusica,
} from '@/features/musica/lib/musica-import'

// Le tabelle musica non sono ancora nei tipi generati (src/shared/lib/supabase.ts).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

export type StatoLotto = 'in_revisione' | 'pubblicato' | 'scartato'

export type LottoMusica = {
  id: string
  nome_file: string
  stato: StatoLotto
  riepilogo: Partial<MusicaImportRisultato['riepilogo']>
  non_trovati: MusicaImportRisultato['non_trovati']
  scartate: MusicaImportRisultato['scartate']
  created_at: string
  pubblicato_at: string | null
}

export type BranoElenco = {
  id: string
  isrc: string | null
  titolo: string
  album: string | null
  album_altri: string[]
  artista_principale: string | null
  etichetta: string | null
  anno_pubblicazione: number | null
  paese_pubblicazione: string | null
  durata_secondi: number | null
  pubblicato: boolean
  lotto_id: string
  brani_partecipazioni: Array<{
    id: string
    ruolo: RuoloMusica
    artista_id: string | null
    metodo_abbinamento: string
    cognome_file: string | null
    nome_file: string | null
    artisti: { id: string; nome: string | null; cognome: string | null; nome_arte: string | null } | null
  }>
}

export const BRANI_PAGE_SIZE = 50
/** Brani per chiamata RPC: ~1800 brani ≈ 1,3 MB di JSON. */
export const IMPORT_BLOCCO = 500

export async function getArtistiPerAbbinamento(): Promise<{ data: ArtistaCatalogo[]; error: unknown }> {
  return fetchAllPages<ArtistaCatalogo>((from, to) =>
    db.from('artisti').select('id, nome, cognome, nome_arte, codice_fiscale').order('id').range(from, to)
  )
}

export async function listLottiMusica(): Promise<{ data: LottoMusica[]; error: unknown }> {
  const { data, error } = await db
    .from('musica_lotti')
    .select('id, nome_file, stato, riepilogo, non_trovati, scartate, created_at, pubblicato_at')
    .neq('stato', 'scartato')
    .order('created_at', { ascending: false })
  return { data: (data ?? []) as LottoMusica[], error }
}

export async function creaLottoMusica(
  nomeFile: string,
  risultato: MusicaImportRisultato
): Promise<{ data: { id: string } | null; error: unknown }> {
  const { data, error } = await db
    .from('musica_lotti')
    .insert({
      nome_file: nomeFile,
      riepilogo: risultato.riepilogo,
      non_trovati: risultato.non_trovati,
      scartate: risultato.scartate,
    })
    .select('id')
    .single()
  return { data, error }
}

export async function importaBloccoBrani(
  lottoId: string,
  brani: BranoMusica[]
): Promise<{ data: { brani_nuovi: number; partecipazioni: number } | null; error: unknown }> {
  const { data, error } = await db.rpc('musica_importa_brani', { p_lotto_id: lottoId, p_brani: brani })
  return { data, error }
}

export async function pubblicaLottoMusica(lottoId: string) {
  const { data, error } = await db.rpc('musica_pubblica_lotto', { p_lotto_id: lottoId })
  return { data: data as { brani: number; partecipazioni: number } | null, error }
}

export async function scartaLottoMusica(lottoId: string) {
  const { data, error } = await db.rpc('musica_scarta_lotto', { p_lotto_id: lottoId })
  return { data: data as { brani: number; partecipazioni: number } | null, error }
}

export type BraniFiltri = {
  ricerca?: string
  lottoId?: string
  soloNonAbbinati?: boolean
  page?: number
}

export async function listBrani(filtri: BraniFiltri): Promise<{ data: BranoElenco[]; count: number; error: unknown }> {
  const page = filtri.page ?? 0
  const from = page * BRANI_PAGE_SIZE
  const embed = filtri.soloNonAbbinati
    ? 'brani_partecipazioni!inner(id, ruolo, artista_id, metodo_abbinamento, cognome_file, nome_file, artisti(id, nome, cognome, nome_arte))'
    : 'brani_partecipazioni(id, ruolo, artista_id, metodo_abbinamento, cognome_file, nome_file, artisti(id, nome, cognome, nome_arte))'

  let query = db
    .from('brani')
    .select(
      `id, isrc, titolo, album, album_altri, artista_principale, etichetta, anno_pubblicazione, paese_pubblicazione, durata_secondi, pubblicato, lotto_id, ${embed}`,
      { count: 'exact' }
    )
    .order('titolo')
    .range(from, from + BRANI_PAGE_SIZE - 1)

  if (filtri.lottoId) query = query.eq('lotto_id', filtri.lottoId)
  if (filtri.soloNonAbbinati) query = query.is('brani_partecipazioni.artista_id', null)
  const ricerca = filtri.ricerca?.trim()
  if (ricerca) {
    const safe = ricerca.replace(/[%,()]/g, ' ')
    query = query.or(`titolo.ilike.%${safe}%,artista_principale.ilike.%${safe}%,album.ilike.%${safe}%,isrc.ilike.%${safe}%`)
  }

  const { data, error, count } = await query
  return { data: (data ?? []) as BranoElenco[], count: count ?? 0, error }
}

export function formatDurata(secondi: number | null | undefined): string {
  if (!secondi) return '—'
  const m = Math.floor(secondi / 60)
  const s = secondi % 60
  return `${m}:${String(s).padStart(2, '0')}`
}
