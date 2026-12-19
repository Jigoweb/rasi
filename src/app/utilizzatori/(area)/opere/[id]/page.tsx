import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { OperaDettaglio } from '@/features/area-utilizzatori/components/opere-view'
import { requireAreaUtilizzatori } from '@/features/area-utilizzatori/session'
import { etichettaAnno, etichettaTipo, idOperaValido } from '@/features/public-site/repertorio/repertorio-video'
import { getRepertorioVideoDettaglio } from '@/features/public-site/repertorio/repertorio-video.server'

export const dynamic = 'force-dynamic'

type PageProps = {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  if (!idOperaValido(id)) return { title: 'Opera non trovata | RASI', robots: { index: false, follow: false } }
  await requireAreaUtilizzatori()
  try {
    const dettaglio = await getRepertorioVideoDettaglio(id)
    if (!dettaglio) return { title: 'Opera non trovata | RASI', robots: { index: false, follow: false } }
    const anno = etichettaAnno(dettaglio.anno, dettaglio.anno_fine)
    const sottotitolo = [etichettaTipo(dettaglio.tipo), anno].filter(Boolean).join(', ')
    return {
      title: `${dettaglio.titolo} | Opere | RASI`,
      description: sottotitolo ? `${dettaglio.titolo} (${sottotitolo})` : dettaglio.titolo,
      robots: { index: false, follow: false },
    }
  } catch {
    return { title: 'Opera non disponibile | RASI', robots: { index: false, follow: false } }
  }
}

export default async function OperaPage({ params }: PageProps) {
  await requireAreaUtilizzatori()
  const { id } = await params
  if (!idOperaValido(id)) notFound()

  let dettaglio = null
  try {
    dettaglio = await getRepertorioVideoDettaglio(id)
  } catch (error) {
    console.error('Area utilizzatori, scheda opera non disponibile:', error)
    return (
      <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        La scheda non è disponibile in questo momento. Riprova più tardi.
      </p>
    )
  }

  if (!dettaglio) notFound()
  return <OperaDettaglio dettaglio={dettaglio} />
}
