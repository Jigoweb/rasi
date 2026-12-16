import type { Metadata } from 'next'
import { ArtistiElenco } from '@/features/area-utilizzatori/components/artisti-view'
import { filtriArtistiDaSearchParams } from '@/features/area-utilizzatori/artisti'
import { getArtistiArea } from '@/features/area-utilizzatori/artisti.server'
import { requireAreaUtilizzatori } from '@/features/area-utilizzatori/session'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Artisti | Area utilizzatori | RASI',
  robots: { index: false, follow: false },
}

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function ArtistiPage({ searchParams }: PageProps) {
  await requireAreaUtilizzatori()
  const filtri = filtriArtistiDaSearchParams(await searchParams)

  try {
    const risultato = await getArtistiArea(filtri)
    return <ArtistiElenco filtri={filtri} risultato={risultato} errore={false} />
  } catch (error) {
    console.error('Area utilizzatori, elenco artisti non disponibile:', error)
    return <ArtistiElenco filtri={filtri} risultato={null} errore />
  }
}
