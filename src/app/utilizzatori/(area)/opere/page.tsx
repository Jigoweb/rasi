import type { Metadata } from 'next'
import { OpereElenco } from '@/features/area-utilizzatori/components/opere-view'
import { requireAreaUtilizzatori } from '@/features/area-utilizzatori/session'
import { filtriDaSearchParams } from '@/features/public-site/repertorio/repertorio-video'
import { getRepertorioVideo } from '@/features/public-site/repertorio/repertorio-video.server'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Opere | Area utilizzatori | RASI',
  robots: { index: false, follow: false },
}

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function OperePage({ searchParams }: PageProps) {
  await requireAreaUtilizzatori()
  const filtri = filtriDaSearchParams(await searchParams)

  try {
    const risultato = await getRepertorioVideo(filtri)
    return <OpereElenco filtri={filtri} risultato={risultato} errore={false} />
  } catch (error) {
    console.error('Area utilizzatori, elenco opere non disponibile:', error)
    return <OpereElenco filtri={filtri} risultato={null} errore />
  }
}
