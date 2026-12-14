import { cache } from 'react'
import { supabaseServer } from '@/shared/lib/supabase-server'
import {
  REPERTORIO_PAGE_SIZE,
  idOperaValido,
  normalizzaDettaglio,
  normalizzaPagina,
  type RepertorioDettaglio,
  type RepertorioFiltri,
  type RepertorioOpera,
  type RepertorioPagina,
} from './repertorio-video'

type RpcClient = {
  rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message?: string } | null }>
}

async function chiamaRepertorio(args: {
  ricerca: string
  tipo: string | null
  limit: number
  offset: number
}): Promise<RepertorioPagina> {
  const client = supabaseServer as unknown as RpcClient
  const { data, error } = await client.rpc('repertorio_video_pubblico', {
    p_ricerca: args.ricerca || null,
    p_tipo: args.tipo,
    p_limit: args.limit,
    p_offset: args.offset,
  })
  if (error) throw new Error(error.message || 'Repertorio non disponibile')
  return normalizzaPagina(data)
}

export async function getRepertorioVideo(filtri: RepertorioFiltri): Promise<RepertorioPagina> {
  return chiamaRepertorio({
    ricerca: filtri.ricerca,
    tipo: filtri.tipo,
    limit: REPERTORIO_PAGE_SIZE,
    offset: (filtri.pagina - 1) * REPERTORIO_PAGE_SIZE,
  })
}

/**
 * Scheda pubblica di una sola opera. Null se l'id non è un UUID o se l'opera
 * non è nel repertorio (assente, non video, senza artisti RASI attivi).
 * cache(): generateMetadata e la pagina condividono la stessa chiamata.
 */
export const getRepertorioVideoDettaglio = cache(async (id: string): Promise<RepertorioDettaglio | null> => {
  if (!idOperaValido(id)) return null
  const client = supabaseServer as unknown as RpcClient
  const { data, error } = await client.rpc('repertorio_video_pubblico_dettaglio', { p_id: id })
  if (error) throw new Error(error.message || 'Scheda opera non disponibile')
  return normalizzaDettaglio(data)
})

/** Tutte le opere che rispondono ai filtri, a blocchi da 1000, per l'export. */
export async function getRepertorioVideoCompleto(filtri: Pick<RepertorioFiltri, 'ricerca' | 'tipo'>): Promise<RepertorioOpera[]> {
  const opere: RepertorioOpera[] = []
  for (let offset = 0; offset < 50_000; offset += 1000) {
    const pagina = await chiamaRepertorio({ ricerca: filtri.ricerca, tipo: filtri.tipo, limit: 1000, offset })
    opere.push(...pagina.opere)
    if (pagina.opere.length < 1000 || opere.length >= pagina.totale) break
  }
  return opere
}
