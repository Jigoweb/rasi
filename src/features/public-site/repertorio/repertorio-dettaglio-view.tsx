import Link from 'next/link'
import { episodeTitleLabel } from '@/features/opere/lib/episodio-titoli'
import {
  etichettaAnno,
  etichettaPaesi,
  etichettaTipo,
  stagioniDaEpisodi,
  type RepertorioDettaglio,
} from './repertorio-video'

const ELENCO = '/utilizzatori/elenco-opere-video-interpretate'

function Campo({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="font-poppins text-xs font-semibold uppercase tracking-wide text-anthropic-mid-gray">{label}</dt>
      <dd className="mt-1 text-sm md:text-base text-anthropic-dark">{value}</dd>
    </div>
  )
}

/** Scheda pubblica in sola lettura. Mostra solo il modello già filtrato. */
export function RepertorioDettaglioView({ dettaglio }: { dettaglio: RepertorioDettaglio }) {
  const anno = etichettaAnno(dettaglio.anno, dettaglio.anno_fine)
  const paesi = dettaglio.paesi.length > 0 ? etichettaPaesi(dettaglio.paesi) : null
  const stagioni = stagioniDaEpisodi(dettaglio.episodi)
  const mostraEpisodi = dettaglio.tipo === 'serie_tv' || dettaglio.episodi.length > 0
  const stagioniAperte = dettaglio.episodi.length <= 40

  const campi = [
    dettaglio.titolo_originale && dettaglio.titolo_originale !== dettaglio.titolo
      ? { label: 'Titolo originale', value: dettaglio.titolo_originale }
      : null,
    { label: 'Tipo', value: etichettaTipo(dettaglio.tipo) },
    anno ? { label: 'Anno', value: anno } : null,
    dettaglio.regia ? { label: 'Regia', value: dettaglio.regia } : null,
    paesi ? { label: 'Paese di produzione', value: paesi } : null,
    dettaglio.altri_titoli.length > 0
      ? { label: 'Altri titoli', value: dettaglio.altri_titoli.join(' · ') }
      : null,
  ].filter((campo): campo is { label: string; value: string } => campo !== null)

  return (
    <article className="max-w-6xl mx-auto py-16 px-4 md:px-6">
      <p className="font-poppins text-xs tracking-[0.3em] uppercase text-anthropic-mid-gray mb-3">Utilizzatori video</p>
      <h1 className="font-poppins text-3xl md:text-5xl font-bold text-anthropic-dark mb-3">{dettaglio.titolo}</h1>
      <p className="text-sm text-anthropic-mid-gray mb-8">
        {[etichettaTipo(dettaglio.tipo), anno].filter(Boolean).join(' · ')}
      </p>

      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 rounded-xl border border-anthropic-light-gray bg-white p-5 md:p-6 mb-10">
        {campi.map(campo => (
          <Campo key={campo.label} label={campo.label} value={campo.value} />
        ))}
      </dl>

      {dettaglio.artisti.length > 0 && (
        <section className="mb-10">
          <h2 className="font-poppins text-lg font-semibold text-anthropic-dark mb-3">Artisti RASI</h2>
          <ul className="flex flex-wrap gap-2">
            {dettaglio.artisti.map(artista => (
              <li
                key={`${artista.nome}-${artista.ruolo}`}
                className="rounded-full bg-[#f4f2eb] px-3 py-1 text-xs text-anthropic-dark"
              >
                <span className="font-semibold">{artista.nome}</span> · {artista.ruolo}
                {artista.personaggio ? ` · ${artista.personaggio}` : ''}
              </li>
            ))}
          </ul>
        </section>
      )}

      {mostraEpisodi && (
        <section className="mb-10">
          <h2 className="font-poppins text-lg font-semibold text-anthropic-dark mb-1">Stagioni ed episodi</h2>
          {stagioni.length === 0 ? (
            <p className="text-sm text-anthropic-mid-gray">Nessuna stagione o episodio catalogato.</p>
          ) : (
            <>
              <p className="text-sm text-anthropic-mid-gray mb-3">
                {stagioni.length === 1 ? '1 stagione' : `${stagioni.length} stagioni`}
                {' · '}
                {dettaglio.episodi.length === 1 ? '1 episodio' : `${dettaglio.episodi.length} episodi`}
              </p>
              <div className="rounded-xl border border-anthropic-light-gray bg-white divide-y divide-anthropic-light-gray">
                {stagioni.map(stagione => (
                  <details key={stagione.numero} open={stagioniAperte} className="px-4 md:px-5">
                    <summary className="cursor-pointer py-3 font-poppins text-sm font-semibold text-anthropic-dark">
                      Stagione {stagione.numero}
                      <span className="font-normal text-anthropic-mid-gray">
                        {' · '}
                        {stagione.episodi.length === 1 ? '1 episodio' : `${stagione.episodi.length} episodi`}
                      </span>
                    </summary>
                    <ol className="pb-4 space-y-4">
                      {stagione.episodi.map(episodio => {
                        const titolo = episodeTitleLabel({
                          titolo_episodio: episodio.titolo,
                          titolo_episodio_originale: episodio.titolo_originale,
                        })
                        return (
                          <li key={`${episodio.numero_stagione}-${episodio.numero_episodio}`}>
                            <p className="text-sm text-anthropic-dark">
                              <span className="font-semibold">{episodio.numero_episodio}.</span>
                              {titolo ? ` ${titolo}` : ' Episodio'}
                              {episodio.durata_minuti ? (
                                <span className="text-anthropic-mid-gray"> · {episodio.durata_minuti} min</span>
                              ) : null}
                            </p>
                            {episodio.descrizione ? (
                              <p className="mt-1 text-sm text-anthropic-dark/80 whitespace-pre-wrap">{episodio.descrizione}</p>
                            ) : null}
                          </li>
                        )
                      })}
                    </ol>
                  </details>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      <Link href={ELENCO} className="text-sm text-anthropic-orange">
        ← Torna all&apos;elenco
      </Link>
    </article>
  )
}
