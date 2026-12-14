import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Opera non trovata | R.A.S.I.',
}

export default function OperaVideoNonTrovata() {
  return (
    <section className="max-w-3xl mx-auto py-16 px-4 md:px-6">
      <p className="font-poppins text-xs tracking-[0.3em] uppercase text-anthropic-mid-gray mb-3">Utilizzatori video</p>
      <h1 className="font-poppins text-3xl md:text-5xl font-bold text-anthropic-dark mb-4">Opera non trovata</h1>
      <p className="font-lora text-anthropic-dark/80 mb-8">
        Questa scheda non è nel repertorio pubblico delle opere video interpretate da artisti RASI.
      </p>
      <Link href="/utilizzatori/elenco-opere-video-interpretate" className="text-sm text-anthropic-orange">
        ← Torna all&apos;elenco
      </Link>
    </section>
  )
}
