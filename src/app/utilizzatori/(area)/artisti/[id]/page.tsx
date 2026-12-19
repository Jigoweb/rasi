import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ArtistaDettaglioView } from '@/features/area-utilizzatori/components/artisti-view'
import { idArtistaValido, nomeCompleto } from '@/features/area-utilizzatori/artisti'
import { getArtistaAreaDettaglio } from '@/features/area-utilizzatori/artisti.server'
import { requireAreaUtilizzatori } from '@/features/area-utilizzatori/session'

export const dynamic = 'force-dynamic'

type PageProps = {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  const base = { robots: { index: false, follow: false } }
  if (!idArtistaValido(id)) return { title: 'Artista non trovato | RASI', ...base }
  await requireAreaUtilizzatori()
  try {
    const artista = await getArtistaAreaDettaglio(id)
    if (!artista) return { title: 'Artista non trovato | RASI', ...base }
    return {
      title: `${nomeCompleto(artista)} | Artisti | RASI`,
      description: 'Scheda artista in sola lettura',
      ...base,
    }
  } catch {
    return { title: 'Artista non disponibile | RASI', ...base }
  }
}

export default async function ArtistaPage({ params }: PageProps) {
  await requireAreaUtilizzatori()
  const { id } = await params
  if (!idArtistaValido(id)) notFound()

  let artista = null
  try {
    artista = await getArtistaAreaDettaglio(id)
  } catch (error) {
    console.error('Area utilizzatori, scheda artista non disponibile:', error)
    return (
      <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        La scheda non è disponibile in questo momento. Riprova più tardi.
      </p>
    )
  }

  if (!artista) notFound()
  return <ArtistaDettaglioView artista={artista} />
}
