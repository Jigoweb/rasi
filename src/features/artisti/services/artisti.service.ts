import { codicePaeseTokenOr, type StatoIscrizione } from '@/features/artisti/lib/artista-display'
import { fetchAllPages } from '@/shared/lib/postgrest-page'
import { supabase } from '@/shared/lib/supabase-client'
import {
  flattenPartecipazioneNote,
  PARTECIPAZIONE_NOTE_EMBED,
  type PartecipazioneNoteEmbed,
} from '@/features/opere/lib/partecipazione-note'

export type ArtistaFieldFilter =
  | { field: 'nome_arte' | 'codice_fiscale' | 'imdb_nconst' | 'data_nascita' | 'luogo_nascita' | 'contatti'; hasValue: boolean }
  | { field: 'territorio'; value: 'WW' | 'WW-' | 'ITA' | 'ITA+' }
  | { field: 'diritti'; value: string }
  | { field: 'codice_paese'; value: string }
  | { field: 'stato'; value: StatoIscrizione }
  | { field: 'tipologia'; value: 'AIE' | 'PRODUTTORE' | 'AIE_PRODUTTORE' }
  | { field: 'ambito'; value: 'musica' | 'cinema' | 'entrambi' }
  | { field: 'ambito'; hasValue: boolean }

/** Almeno un contatto: email, oppure telefono in `number` o `telefono`. */
export const ARTISTI_CONTATTI_PRESENTI_OR =
  'contatti->>email.neq.,contatti->>number.neq.,contatti->>telefono.neq.'

/** Nessun contatto: email, `number` e `telefono` tutti vuoti o assenti (report «artisti senza contatti»). */
export const ARTISTI_CONTATTI_MANCANTI_OR =
  'and(' +
  'or(contatti.is.null,contatti->>email.is.null,contatti->>email.eq.),' +
  'or(contatti.is.null,contatti->>number.is.null,contatti->>number.eq.),' +
  'or(contatti.is.null,contatti->>telefono.is.null,contatti->>telefono.eq.)' +
  ')'

/** Same OR used by dashboard Data Health incomplete artisti count */
export const ARTISTI_INCOMPLETE_OR =
  'codice_ipn.is.null,codice_ipn.eq.,nome.is.null,nome.eq.,cognome.is.null,cognome.eq.,stato.is.null,imdb_nconst.is.null,imdb_nconst.eq.,data_nascita.is.null,codice_fiscale.is.null,codice_fiscale.eq.'

/**
 * Ricerca artisti per il cast di un'opera tramite cerca_artisti_per_cast:
 * restituisce solo id, nomi, IPN e nconst. La usa il Tirocinante, che non
 * legge la tabella artisti. Ricerca vuota → nessun risultato.
 */
export const searchArtistiForCast = async (search: string, limit = 50) => {
  const term = search.trim()
  if (!term) return { data: [], error: null }
  const { data, error } = await supabase.rpc('cerca_artisti_per_cast', { p_search: term, p_limit: limit })
  return { data: data ?? [], error }
}

/**
 * Fetches a list of artists with optional filtering.
 * @param filters - Optional filters for search, is_rasi (tipologia), and field filters.
 * @returns An object with data and error properties.
 */
export const getArtisti = async (filters?: {
  search?: string
  is_rasi?: boolean | 'all'
  fieldFilters?: ArtistaFieldFilter[]
  /** When true, keep only artisti missing identity/anagrafica fields (Data Health). */
  incomplete?: boolean
}) => {
  let query = supabase
    .from('artisti')
    .select('*')
    .order('cognome', { ascending: true })

  // Apply is_rasi (tipologia RASI/Esterni) filter
  if (filters?.is_rasi !== undefined && filters.is_rasi !== 'all') {
    query = query.eq('is_rasi', filters.is_rasi === true)
  }

  // Apply field filters
  if (filters?.fieldFilters?.length) {
    for (const f of filters.fieldFilters) {
      if (f.field === 'stato' && 'value' in f) {
        query = query.eq('stato', f.value)
      } else if (f.field === 'tipologia' && 'value' in f) {
        // Chi è sia AIE sia Produttore compare in entrambi i filtri.
        query = f.value === 'AIE_PRODUTTORE'
          ? query.eq('tipologia', f.value)
          : query.in('tipologia', [f.value, 'AIE_PRODUTTORE'])
      } else if (f.field === 'ambito' && 'value' in f) {
        query = query.eq('ambito', f.value)
      } else if (f.field === 'ambito' && 'hasValue' in f) {
        if (f.hasValue) query = query.not('ambito', 'is', null)
        else query = query.is('ambito', null)
      } else if (f.field === 'territorio' && 'value' in f) {
        query = query.eq('territorio', f.value)
      } else if (f.field === 'diritti' && 'value' in f) {
        query = query.contains('diritti_attivi', [f.value])
      } else if (f.field === 'codice_paese' && 'value' in f) {
        query = query.or(codicePaeseTokenOr(f.value))
      } else if ('hasValue' in f) {
        const hasValue = f.hasValue
        switch (f.field) {
          case 'nome_arte':
            if (hasValue) query = query.not('nome_arte', 'is', null).neq('nome_arte', '')
            else query = query.or('nome_arte.is.null,nome_arte.eq.')
            break
          case 'codice_fiscale':
            if (hasValue) query = query.not('codice_fiscale', 'is', null).neq('codice_fiscale', '')
            else query = query.or('codice_fiscale.is.null,codice_fiscale.eq.')
            break
          case 'imdb_nconst':
            if (hasValue) query = query.not('imdb_nconst', 'is', null).neq('imdb_nconst', '')
            else query = query.or('imdb_nconst.is.null,imdb_nconst.eq.')
            break
          case 'data_nascita':
            if (hasValue) query = query.not('data_nascita', 'is', null)
            else query = query.is('data_nascita', null)
            break
          case 'luogo_nascita':
            if (hasValue) query = query.not('luogo_nascita', 'is', null).neq('luogo_nascita', '')
            else query = query.or('luogo_nascita.is.null,luogo_nascita.eq.')
            break
          case 'contatti':
            // Email o telefono. Il telefono sta in `number` (form staff) o in
            // `telefono` (profilo artista e import contatti): vale l'uno o l'altro.
            if (hasValue) query = query.or(ARTISTI_CONTATTI_PRESENTI_OR)
            else query = query.or(ARTISTI_CONTATTI_MANCANTI_OR)
            break
        }
      }
    }
  }

  // Apply search filter using pure ILIKE approach
  // This replaces the complex FTS (Vector) logic to provide more predictable results for names.
  // Logic: Split input into terms. Each term must appear in AT LEAST one of the fields (nome, cognome, codici).
  // This effectively creates: (nome ILIKE %t1% OR cognome ILIKE %t1%) AND (nome ILIKE %t2% OR cognome ILIKE %t2%)
  if (filters?.search) {
    const cleanSearch = filters.search.trim()
    
    // Split by spaces to handle multiple terms (e.g., "David Ma")
    const searchTerms = cleanSearch.split(/\s+/).filter(Boolean)

    searchTerms.forEach(term => {
      // For each term, add an OR group. 
      // Since PostgREST/Supabase chains filters with AND by default, 
      // calling .or() multiple times results in: (Group1) AND (Group2) AND ...
      query = query.or(`nome.ilike.%${term}%,cognome.ilike.%${term}%,nome_arte.ilike.%${term}%,codice_ipn.ilike.%${term}%,codice_fiscale.ilike.%${term}%`)
    })
  }

  if (filters?.incomplete) {
    query = query.or(ARTISTI_INCOMPLETE_OR)
  }

  const { data, error } = await query

  return { data, error }
}

/** Codici paese grezzi di tutti gli artisti, per il menu del filtro (senza gli altri filtri della lista). */
export const getCodiciPaeseArtisti = async () => {
  const { data, error } = await supabase
    .from('artisti')
    .select('codice_paese')

  return { data, error }
}

/**
 * Fetches a single artist by their ID.
 * @param id - The ID of the artist to fetch.
 * @returns An object with data and error properties.
 */
export const getArtistaById = async (id: string) => {
  const { data, error } = await supabase
    .from('artisti')
    .select('*')
    .eq('id', id)
    .single()

  return { data, error }
}

/**
 * Colonne del repertorio artista. Nessuna nota: il testo sta in
 * partecipazioni_note e questa select non lo chiede.
 */
export const PARTECIPAZIONI_ARTISTA_SELECT = `
      id,
      personaggio,
      created_at,
      artista_id,
      opera_id,
      episodio_id,
      ruolo_id,
      opere (
        id,
        codice_opera,
        titolo,
        titolo_originale,
        tipo,
        has_episodes,
        anno_produzione,
        stato_validazione
      ),
      ruoli_tipologie (
        id,
        nome,
        descrizione
      ),
      episodi (
        id,
        titolo_episodio,
        titolo_episodio_originale,
        numero_episodio,
        numero_stagione
      )
    `
/**
 * Partecipazioni di un artista, con opera, ruolo ed episodio.
 * Legge a blocchi da max_rows (ordine stabile con id in coda), così non si
 * ferma alle prime 1000 righe di PostgREST.
 * includeNote è solo per le schede staff: aggiunge l'embed RLS e lo
 * riporta sul campo note. L'area personale non passa il flag.
 */
export const getPartecipazioniByArtistaId = async (
  artistaId: string,
  options?: { includeNote?: boolean },
) => {
  const select = options?.includeNote
    ? `${PARTECIPAZIONI_ARTISTA_SELECT},
      ${PARTECIPAZIONE_NOTE_EMBED}`
    : PARTECIPAZIONI_ARTISTA_SELECT

  const result = await fetchAllPages((from, to) =>
    supabase
      .from('partecipazioni')
      .select(select)
      .eq('artista_id', artistaId)
      .order('created_at', { ascending: false, nullsFirst: false })
      .order('id', { ascending: true })
      .range(from, to),
  )
  if (result.error) return { data: null, error: result.error }
  if (!options?.includeNote) return { data: result.data, error: null }
  const rows = result.data as unknown as Array<{ partecipazioni_note?: PartecipazioneNoteEmbed }>
  return { data: rows.map((row) => flattenPartecipazioneNote(row)), error: null }
}

export const createArtista = async (
  payload: import('@/shared/lib/supabase').Database['public']['Tables']['artisti']['Insert']
) => {
  const { data, error } = await supabase
    .from('artisti')
    .insert<import('@/shared/lib/supabase').Database['public']['Tables']['artisti']['Insert']>(payload)
    .select('*')
    .single()

  return { data, error }
}

export const updateArtista = async (
  id: string,
  payload: import('@/shared/lib/supabase').Database['public']['Tables']['artisti']['Update']
) => {
  const { data, error } = await supabase
    .from('artisti')
    .update<import('@/shared/lib/supabase').Database['public']['Tables']['artisti']['Update']>(payload)
    .eq('id', id)
    .select('*')
    .single()

  return { data, error }
}

/**
 * Counts the number of participations for a given artist.
 * Used to check if an artist can be deleted.
 */
export const getPartecipazioniCountByArtistaId = async (artistaId: string) => {
  const { count, error } = await supabase
    .from('partecipazioni')
    .select('*', { count: 'exact', head: true })
    .eq('artista_id', artistaId)

  return { count: count ?? 0, error }
}

export type DeleteArtistaPartecipazioniMode = 'mantieni' | 'elimina'

export interface DeleteArtistaResult {
  success: boolean
  error?: string
  error_code?: 'FORBIDDEN' | 'NOT_FOUND' | 'HAS_INDIVIDUAZIONI' | string
  individuazioni_count?: number
  ripartizioni_count?: number
  partecipazioni_eliminate?: number
  cast_esterno_creati?: number
}

/**
 * Elimina un artista dalla banca dati (RPC delete_artista_safe, solo admin).
 * - 'mantieni': le partecipazioni diventano cast esterno delle opere
 * - 'elimina': le partecipazioni vengono eliminate
 * Restituisce sempre un errore leggibile (prima la DELETE diretta falliva in
 * silenzio per vincoli o permessi).
 */
export const deleteArtista = async (
  id: string,
  partecipazioni: DeleteArtistaPartecipazioniMode = 'elimina'
): Promise<{ data: DeleteArtistaResult | null; error: Error | null }> => {
  const { data, error } = await (supabase as any).rpc('delete_artista_safe', {
    p_artista_id: id,
    p_partecipazioni: partecipazioni,
  })
  if (error) {
    return { data: null, error: new Error(error.message || 'Eliminazione artista non riuscita') }
  }

  const result = data as DeleteArtistaResult | null
  if (!result?.success) {
    return { data: result, error: new Error(describeDeleteArtistaError(result)) }
  }
  return { data: result, error: null }
}

export function describeDeleteArtistaError(result: DeleteArtistaResult | null): string {
  if (result?.error_code === 'HAS_INDIVIDUAZIONI') {
    const parts = [
      result.individuazioni_count ? `${result.individuazioni_count} individuazioni` : null,
      result.ripartizioni_count ? `${result.ripartizioni_count} ripartizioni` : null,
    ].filter(Boolean)
    return `L'artista ha ${parts.join(' e ')} collegate: non può essere eliminato finché esistono.`
  }
  return result?.error || 'Eliminazione artista non riuscita'
}

// Re-export partecipazioni functions from opere service for convenience
export { 
  updatePartecipazione, 
  deletePartecipazione, 
  deletePartecipazioniMultiple,
  createPartecipazione,
  createPartecipazioniMultiple,
  checkPartecipazioniDuplicate
} from '@/features/opere/services/opere.service'

export interface PossibileDoppione {
  artista_id: string
  doppione_id: string
  cognome: string | null
  nome: string | null
  tipologia_artista: string | null
  tipologia_doppione: string | null
  motivo: string
}

/** Anagrafiche che sembrano la stessa persona (stesso CF, o stesso cognome e nome senza CF in conflitto). */
export async function getPossibiliDoppioni(artistaId: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc('artisti_possibili_doppioni', { p_artista_id: artistaId })
  return { data: (data ?? []) as PossibileDoppione[], error }
}

export interface EsitoUnioneArtisti {
  tipologia: string | null
  partecipazioni?: number
  individuazioni?: number
  ripartizioni?: number
  brani?: number
  account_portale?: number
}

/**
 * Unisce `secondarioId` in `principaleId`: partecipazioni, individuazioni, ripartizioni,
 * note, referenti, brani e account portale passano al principale; il secondario viene
 * eliminato. Se le tipologie differiscono il principale diventa «AIE e Produttore».
 */
export async function unisciArtisti(principaleId: string, secondarioId: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc('unisci_artisti', {
    p_principale: principaleId,
    p_secondario: secondarioId,
  })
  return { data: data as EsitoUnioneArtisti | null, error: error as { message: string } | null }
}
