import type { Metadata } from 'next'
import Link from 'next/link'
import {
  REPERTORIO_PAGE_SIZE,
  REPERTORIO_TIPI,
  etichettaTipo,
  filtriDaSearchParams,
  hrefRepertorio,
  type RepertorioPagina,
} from '@/features/public-site/repertorio/repertorio-video'
import { getRepertorioVideo } from '@/features/public-site/repertorio/repertorio-video.server'

export const dynamic = 'force-dynamic'

const BASE = '/utilizzatori/elenco-opere-video-interpretate'

export const metadata: Metadata = {
  title: 'Elenco opere video interpretate da artisti RASI | R.A.S.I.',
  description:
    'Repertorio delle opere audiovisive interpretate dagli artisti rappresentati da R.A.S.I., con le relative partecipazioni.',
}

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function ElencoOpereVideoPage({ searchParams }: PageProps) {
  const filtri = filtriDaSearchParams(await searchParams)

  let risultato: RepertorioPagina | null = null
  try {
    risultato = await getRepertorioVideo(filtri)
  } catch (error) {
    console.error('Repertorio video non disponibile:', error)
  }

  const totale = risultato?.totale ?? 0
  const pagine = Math.max(1, Math.ceil(totale / REPERTORIO_PAGE_SIZE))
  const exportHref = hrefRepertorio(`${BASE}/export`, { ricerca: filtri.ricerca, tipo: filtri.tipo })

  return (
    <section className="max-w-6xl mx-auto py-16 px-4 md:px-6">
      <p className="font-poppins text-xs tracking-[0.3em] uppercase text-anthropic-mid-gray mb-3">Utilizzatori video</p>
      <h1 className="font-poppins text-3xl md:text-5xl font-bold text-anthropic-dark mb-6">
        Elenco opere video interpretate da artisti RASI
      </h1>
      <div className="font-lora text-anthropic-dark/80 space-y-3 max-w-4xl mb-10 text-sm md:text-base">
        <p>
          Elenco delle opere interpretate da artisti rappresentati da R.A.S.I. per conto degli artisti mandanti.
          R.A.S.I. gestisce i diritti di cui agli artt. 71 septies, 71 octies, 73, 73 bis, 80, 84, 84 bis, 107 e
          110 quinquies della legge 22 aprile 1941, n. 633. Territori: Italia ed estero.
        </p>
        <p className="text-anthropic-mid-gray">
          Per ogni opera sono indicati gli artisti RASI che vi hanno partecipato e il loro ruolo. L&apos;elenco
          comprende film, serie TV e animazione, anche se la scheda è ancora in verifica.
        </p>
      </div>

      <form method="get" action={BASE} className="flex flex-col gap-3 md:flex-row md:items-end mb-6">
        <label className="flex-1">
          <span className="block font-poppins text-xs font-semibold text-anthropic-dark mb-1">Cerca</span>
          <input
            type="search"
            name="q"
            defaultValue={filtri.ricerca}
            placeholder="Titolo, titolo originale o regia"
            className="w-full rounded-lg border border-anthropic-light-gray bg-white px-3 py-2 text-sm"
          />
        </label>
        <label>
          <span className="block font-poppins text-xs font-semibold text-anthropic-dark mb-1">Tipo</span>
          <select
            name="tipo"
            defaultValue={filtri.tipo ?? ''}
            className="w-full md:w-48 rounded-lg border border-anthropic-light-gray bg-white px-3 py-2 text-sm"
          >
            <option value="">Tutti</option>
            {REPERTORIO_TIPI.map(t => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </label>
        <div className="flex gap-2">
          <button type="submit" className="rounded-lg bg-anthropic-orange px-4 py-2 text-sm font-semibold text-white">
            Cerca
          </button>
          {(filtri.ricerca || filtri.tipo) && (
            <Link href={BASE} className="rounded-lg border border-anthropic-light-gray px-4 py-2 text-sm">
              Azzera
            </Link>
          )}
          <a href={exportHref} className="rounded-lg border border-anthropic-light-gray px-4 py-2 text-sm">
            Scarica Excel
          </a>
        </div>
      </form>

      {risultato === null ? (
        <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          L&apos;elenco non è disponibile in questo momento. Riprova più tardi.
        </p>
      ) : (
        <>
          <p className="text-sm text-anthropic-mid-gray mb-3">
            {totale.toLocaleString('it-IT')} {totale === 1 ? 'opera' : 'opere'}
            {filtri.ricerca ? ` per «${filtri.ricerca}»` : ''}
          </p>

          {risultato.opere.length === 0 ? (
            <p className="rounded-lg border border-anthropic-light-gray p-6 text-sm text-anthropic-mid-gray">
              Nessuna opera trovata.
            </p>
          ) : (
            <ul className="divide-y divide-anthropic-light-gray rounded-xl border border-anthropic-light-gray bg-white">
              {risultato.opere.map(opera => (
                <li key={opera.id} className="relative p-4 md:p-5 hover:bg-[#faf8f3]">
                  <div className="flex flex-col gap-1 md:flex-row md:items-baseline md:justify-between">
                    <h2 className="font-poppins font-semibold text-anthropic-dark">
                      <Link
                        href={`${BASE}/${opera.id}`}
                        className="after:absolute after:inset-0 hover:text-anthropic-orange focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-anthropic-orange"
                      >
                        {opera.titolo}
                      </Link>
                    </h2>
                    <span className="text-xs text-anthropic-mid-gray">
                      {[etichettaTipo(opera.tipo), opera.anno].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  {(opera.titolo_originale || opera.regia) && (
                    <p className="text-sm text-anthropic-mid-gray mt-0.5">
                      {[
                        opera.titolo_originale && opera.titolo_originale !== opera.titolo
                          ? `Titolo originale: ${opera.titolo_originale}`
                          : null,
                        opera.regia ? `Regia: ${opera.regia}` : null,
                      ].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {opera.artisti.map(artista => (
                      <li
                        key={`${artista.nome}-${artista.ruolo}`}
                        className="rounded-full bg-[#f4f2eb] px-3 py-1 text-xs text-anthropic-dark"
                      >
                        <span className="font-semibold">{artista.nome}</span> · {artista.ruolo}
                        {artista.personaggio ? ` · ${artista.personaggio}` : ''}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}

          {pagine > 1 && (
            <nav className="mt-6 flex items-center justify-between text-sm" aria-label="Paginazione">
              {filtri.pagina > 1 ? (
                <Link href={hrefRepertorio(BASE, { ...filtri, pagina: filtri.pagina - 1 })} className="text-anthropic-orange">
                  ← Precedenti
                </Link>
              ) : <span />}
              <span className="text-anthropic-mid-gray">Pagina {filtri.pagina} di {pagine}</span>
              {filtri.pagina < pagine ? (
                <Link href={hrefRepertorio(BASE, { ...filtri, pagina: filtri.pagina + 1 })} className="text-anthropic-orange">
                  Successive →
                </Link>
              ) : <span />}
            </nav>
          )}
        </>
      )}
    </section>
  )
}
