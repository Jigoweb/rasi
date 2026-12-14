import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { RepertorioDettaglioView } from '@/features/public-site/repertorio/repertorio-dettaglio-view'
import { etichettaAnno, etichettaTipo, idOperaValido } from '@/features/public-site/repertorio/repertorio-video'
import { getRepertorioVideoDettaglio } from '@/features/public-site/repertorio/repertorio-video.server'

export const dynamic = 'force-dynamic'

type PageProps = {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  if (!idOperaValido(id)) return { title: 'Opera non trovata | R.A.S.I.' }

  try {
    const dettaglio = await getRepertorioVideoDettaglio(id)
    if (!dettaglio) return { title: 'Opera non trovata | R.A.S.I.' }
    const anno = etichettaAnno(dettaglio.anno, dettaglio.anno_fine)
    const sottotitolo = [etichettaTipo(dettaglio.tipo), anno].filter(Boolean).join(', ')
    return {
      title: `${dettaglio.titolo} | Opere video RASI | R.A.S.I.`,
      description: sottotitolo
        ? `${dettaglio.titolo} (${sottotitolo}), nel repertorio delle opere interpretate dagli artisti RASI.`
        : `${dettaglio.titolo}, nel repertorio delle opere interpretate dagli artisti RASI.`,
    }
  } catch {
    return { title: 'Repertorio non disponibile | R.A.S.I.' }
  }
}

export default async function OperaVideoDettaglioPage({ params }: PageProps) {
  const { id } = await params
  if (!idOperaValido(id)) notFound()

  let dettaglio = null
  try {
    dettaglio = await getRepertorioVideoDettaglio(id)
  } catch (error) {
    console.error('Scheda repertorio video non disponibile:', error)
    return (
      <section className="max-w-6xl mx-auto py-16 px-4 md:px-6">
        <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          La scheda non è disponibile in questo momento. Riprova più tardi.
        </p>
      </section>
    )
  }

  if (!dettaglio) notFound()

  return <RepertorioDettaglioView dettaglio={dettaglio} />
}
