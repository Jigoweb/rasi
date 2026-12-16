import { supabaseServer } from '@/shared/lib/supabase-server'
import {
  ARTISTI_PAGE_SIZE,
  normalizzaArtistaDettaglio,
  normalizzaArtistiPagina,
  type ArtistaDettaglio,
  type ArtistiFiltri,
  type ArtistiPagina,
} from './artisti'

type RpcClient = {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { message?: string } | null }>
}

export async function getArtistiArea(filtri: ArtistiFiltri): Promise<ArtistiPagina> {
  const client = supabaseServer as unknown as RpcClient
  const { data, error } = await client.rpc('artisti_area_utilizzatori', {
    p_ricerca: filtri.ricerca || null,
    p_limit: ARTISTI_PAGE_SIZE,
    p_offset: (filtri.pagina - 1) * ARTISTI_PAGE_SIZE,
  })
  if (error) throw new Error(error.message || 'Elenco artisti non disponibile')
  return normalizzaArtistiPagina(data)
}

export async function getArtistaAreaDettaglio(id: string): Promise<ArtistaDettaglio | null> {
  const client = supabaseServer as unknown as RpcClient
  const { data, error } = await client.rpc('artisti_area_utilizzatori_dettaglio', { p_id: id })
  if (error) throw new Error(error.message || 'Scheda artista non disponibile')
  return normalizzaArtistaDettaglio(data)
}
