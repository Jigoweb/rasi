import Link from 'next/link'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/components/ui/card'
import { Input } from '@/shared/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui/table'
import {
  REPERTORIO_PAGE_SIZE,
  REPERTORIO_TIPI,
  etichettaAnno,
  etichettaPaesi,
  etichettaTipo,
  stagioniDaEpisodi,
  type RepertorioDettaglio,
  type RepertorioFiltri,
  type RepertorioPagina,
} from '@/features/public-site/repertorio/repertorio-video'
import { AREA_UTILIZZATORI_OPERE } from '../access'
import { Paginazione } from './paginazione'

function Messaggio({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{children}</p>
  )
}

export function OpereElenco({
  filtri,
  risultato,
  errore,
}: {
  filtri: RepertorioFiltri
  risultato: RepertorioPagina | null
  errore: boolean
}) {
  const totale = risultato?.totale ?? 0
  const pagine = Math.max(1, Math.ceil(totale / REPERTORIO_PAGE_SIZE))

  return (
    <div className="space-y-4">
      <Card className="gap-4 py-4">
        <CardHeader>
          <CardTitle>Opere</CardTitle>
          <CardDescription>
            Opere video interpretate da artisti RASI attivi. Sola lettura: sono escluse la direzione doppiaggio, le note interne e lo stato di validazione.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-6 space-y-4">
          <form method="get" action={AREA_UTILIZZATORI_OPERE} className="flex flex-col gap-3 md:flex-row md:items-end">
            <label className="flex-1 space-y-1">
              <span className="text-sm font-medium">Cerca</span>
              <Input
                type="search"
                name="q"
                defaultValue={filtri.ricerca}
                placeholder="Titolo, titolo originale o regia"
              />
            </label>
            <label className="space-y-1">
              <span className="text-sm font-medium">Tipo</span>
              <select
                name="tipo"
                defaultValue={filtri.tipo ?? ''}
                className="flex h-9 w-full md:w-48 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs"
              >
                <option value="">Tutti</option>
                {REPERTORIO_TIPI.map(tipo => (
                  <option key={tipo.value} value={tipo.value}>{tipo.label}</option>
                ))}
              </select>
            </label>
            <div className="flex gap-2">
              <Button type="submit">Cerca</Button>
              {(filtri.ricerca || filtri.tipo) && (
                <Button variant="outline" asChild>
                  <Link href={AREA_UTILIZZATORI_OPERE}>Azzera</Link>
                </Button>
              )}
            </div>
          </form>
          {errore ? (
            <Messaggio>L&apos;elenco non è disponibile in questo momento. Riprova più tardi.</Messaggio>
          ) : (
            <Paginazione
              base={AREA_UTILIZZATORI_OPERE}
              filtri={filtri}
              pagina={filtri.pagina}
              pagine={pagine}
              totale={totale}
              etichetta={totale === 1 ? 'opera' : 'opere'}
            />
          )}
        </CardContent>
      </Card>

      <Card className="gap-4 py-4">
        <CardContent className="px-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Titolo</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Anno</TableHead>
                <TableHead>Regia</TableHead>
                <TableHead>Artisti RASI</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {errore || !risultato || risultato.opere.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-gray-500">
                    {errore ? 'Elenco non disponibile' : 'Nessuna opera trovata'}
                  </TableCell>
                </TableRow>
              ) : (
                risultato.opere.map(opera => (
                  <TableRow key={opera.id} className="relative hover:bg-gray-50">
                    <TableCell className="font-medium max-w-[280px]">
                      <Link
                        href={`${AREA_UTILIZZATORI_OPERE}/${opera.id}`}
                        className="after:absolute after:inset-0 hover:underline"
                      >
                        {opera.titolo}
                      </Link>
                      {opera.titolo_originale && opera.titolo_originale !== opera.titolo && (
                        <p className="text-xs text-muted-foreground font-normal truncate">{opera.titolo_originale}</p>
                      )}
                    </TableCell>
                    <TableCell>{etichettaTipo(opera.tipo)}</TableCell>
                    <TableCell>{opera.anno ?? '—'}</TableCell>
                    <TableCell className="max-w-[180px] truncate">{opera.regia ?? '—'}</TableCell>
                    <TableCell className="max-w-[320px]">
                      <span className="line-clamp-2 text-sm">
                        {opera.artisti.length === 0
                          ? '—'
                          : opera.artisti.map(artista => artista.nome).join(', ')}
                      </span>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

export function OperaDettaglio({ dettaglio }: { dettaglio: RepertorioDettaglio }) {
  const anno = etichettaAnno(dettaglio.anno, dettaglio.anno_fine)
  const paesi = dettaglio.paesi.length > 0 ? etichettaPaesi(dettaglio.paesi) : null
  const stagioni = stagioniDaEpisodi(dettaglio.episodi)
  const mostraEpisodi = dettaglio.tipo === 'serie_tv' || dettaglio.episodi.length > 0
  const campi = [
    dettaglio.titolo_originale && dettaglio.titolo_originale !== dettaglio.titolo
      ? ['Titolo originale', dettaglio.titolo_originale]
      : null,
    ['Tipo', etichettaTipo(dettaglio.tipo)],
    anno ? ['Anno', anno] : null,
    dettaglio.regia ? ['Regia', dettaglio.regia] : null,
    paesi ? ['Paese di produzione', paesi] : null,
    dettaglio.altri_titoli.length > 0 ? ['Altri titoli', dettaglio.altri_titoli.join(' · ')] : null,
  ].filter((campo): campo is [string, string] => campo !== null)

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" asChild className="-ml-2">
        <Link href={AREA_UTILIZZATORI_OPERE}>← Opere</Link>
      </Button>
      <Card>
        <CardHeader>
          <CardTitle>{dettaglio.titolo}</CardTitle>
          <CardDescription>
            {[etichettaTipo(dettaglio.tipo), anno].filter(Boolean).join(' · ') || 'Scheda opera'}
            {' · sola lettura'}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {campi.map(([etichetta, valore]) => (
            <div key={etichetta}>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{etichetta}</p>
              <p className="mt-1 text-sm">{valore}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="gap-4 py-4">
        <CardHeader>
          <CardTitle>Artisti RASI</CardTitle>
          <CardDescription>Nome, ruolo e personaggio. Senza dati anagrafici.</CardDescription>
        </CardHeader>
        <CardContent className="px-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Ruolo</TableHead>
                <TableHead>Personaggio</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {dettaglio.artisti.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-center py-8 text-gray-500">Nessun artista</TableCell>
                </TableRow>
              ) : (
                dettaglio.artisti.map(artista => (
                  <TableRow key={`${artista.nome}-${artista.ruolo}`}>
                    <TableCell className="font-medium">{artista.nome}</TableCell>
                    <TableCell>{artista.ruolo}</TableCell>
                    <TableCell>{artista.personaggio ?? '—'}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {mostraEpisodi && (
        <Card className="gap-4 py-4">
          <CardHeader>
            <CardTitle>Stagioni ed episodi</CardTitle>
          </CardHeader>
          <CardContent className="px-4 space-y-4">
            {stagioni.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nessuna stagione o episodio catalogato.</p>
            ) : (
              stagioni.map(stagione => (
                <div key={stagione.numero}>
                  <h3 className="text-sm font-semibold mb-2">Stagione {stagione.numero}</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Ep.</TableHead>
                        <TableHead>Titolo</TableHead>
                        <TableHead>Durata</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {stagione.episodi.map(episodio => (
                        <TableRow key={`${stagione.numero}-${episodio.numero_episodio}`}>
                          <TableCell>{episodio.numero_episodio}</TableCell>
                          <TableCell>
                            {episodio.titolo || episodio.titolo_originale || '—'}
                            {episodio.descrizione && (
                              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{episodio.descrizione}</p>
                            )}
                          </TableCell>
                          <TableCell>{episodio.durata_minuti ? `${episodio.durata_minuti} min` : '—'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
