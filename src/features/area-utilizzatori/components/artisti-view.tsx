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
import { etichettaTipo } from '@/features/public-site/repertorio/repertorio-video'
import { AREA_UTILIZZATORI_ARTISTI, AREA_UTILIZZATORI_OPERE } from '../access'
import {
  ARTISTI_PAGE_SIZE,
  nomeCompleto,
  type ArtistaDettaglio,
  type ArtistiFiltri,
  type ArtistiPagina,
} from '../artisti'
import { Paginazione } from './paginazione'

export function ArtistiElenco({
  filtri,
  risultato,
  errore,
}: {
  filtri: ArtistiFiltri
  risultato: ArtistiPagina | null
  errore: boolean
}) {
  const totale = risultato?.totale ?? 0
  const pagine = Math.max(1, Math.ceil(totale / ARTISTI_PAGE_SIZE))

  return (
    <div className="space-y-4">
      <Card className="gap-4 py-4">
        <CardHeader>
          <CardTitle>Artisti</CardTitle>
          <CardDescription>
            Artisti RASI attivi. Sola lettura: solo nome, cognome e nome d&apos;arte.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-6 space-y-4">
          <form method="get" action={AREA_UTILIZZATORI_ARTISTI} className="flex flex-col gap-3 md:flex-row md:items-end">
            <label className="flex-1 space-y-1">
              <span className="text-sm font-medium">Cerca</span>
              <Input
                type="search"
                name="q"
                defaultValue={filtri.ricerca}
                placeholder="Nome, cognome o nome d'arte"
              />
            </label>
            <div className="flex gap-2">
              <Button type="submit">Cerca</Button>
              {filtri.ricerca && (
                <Button variant="outline" asChild>
                  <Link href={AREA_UTILIZZATORI_ARTISTI}>Azzera</Link>
                </Button>
              )}
            </div>
          </form>
          {errore ? (
            <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              L&apos;elenco non è disponibile in questo momento. Riprova più tardi.
            </p>
          ) : (
            <Paginazione
              base={AREA_UTILIZZATORI_ARTISTI}
              filtri={filtri}
              pagina={filtri.pagina}
              pagine={pagine}
              totale={totale}
              etichetta={totale === 1 ? 'artista' : 'artisti'}
            />
          )}
        </CardContent>
      </Card>

      <Card className="gap-4 py-4">
        <CardContent className="px-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cognome</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Nome d&apos;arte</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {errore || !risultato || risultato.artisti.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-center py-8 text-gray-500">
                    {errore ? 'Elenco non disponibile' : 'Nessun artista trovato'}
                  </TableCell>
                </TableRow>
              ) : (
                risultato.artisti.map(artista => (
                  <TableRow key={artista.id} className="relative hover:bg-gray-50">
                    <TableCell className="font-medium">
                      <Link
                        href={`${AREA_UTILIZZATORI_ARTISTI}/${artista.id}`}
                        className="after:absolute after:inset-0 hover:underline"
                      >
                        {artista.cognome}
                      </Link>
                    </TableCell>
                    <TableCell>{artista.nome}</TableCell>
                    <TableCell>{artista.nome_arte ?? '—'}</TableCell>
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

export function ArtistaDettaglioView({ artista }: { artista: ArtistaDettaglio }) {
  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" asChild className="-ml-2">
        <Link href={AREA_UTILIZZATORI_ARTISTI}>← Artisti</Link>
      </Button>
      <Card>
        <CardHeader>
          <CardTitle>{nomeCompleto(artista)}</CardTitle>
          <CardDescription>Scheda in sola lettura</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Cognome</p>
            <p className="mt-1 text-sm">{artista.cognome}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Nome</p>
            <p className="mt-1 text-sm">{artista.nome}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Nome d&apos;arte</p>
            <p className="mt-1 text-sm">{artista.nome_arte ?? '—'}</p>
          </div>
        </CardContent>
      </Card>

      <Card className="gap-4 py-4">
        <CardHeader>
          <CardTitle>Opere interpretate</CardTitle>
          <CardDescription>Titolo, tipo, anno, ruolo e personaggio. Il titolo apre la scheda opera.</CardDescription>
        </CardHeader>
        <CardContent className="px-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Titolo</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Anno</TableHead>
                <TableHead>Ruolo</TableHead>
                <TableHead>Personaggio</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {artista.opere.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-gray-500">
                    Nessuna opera video catalogata
                  </TableCell>
                </TableRow>
              ) : (
                artista.opere.map(opera => (
                  <TableRow key={`${opera.id}-${opera.ruolo}`} className="relative hover:bg-gray-50">
                    <TableCell className="font-medium">
                      <Link
                        href={`${AREA_UTILIZZATORI_OPERE}/${opera.id}`}
                        className="after:absolute after:inset-0 hover:underline"
                      >
                        {opera.titolo}
                      </Link>
                    </TableCell>
                    <TableCell>{etichettaTipo(opera.tipo)}</TableCell>
                    <TableCell>{opera.anno ?? '—'}</TableCell>
                    <TableCell>{opera.ruolo}</TableCell>
                    <TableCell>{opera.personaggio ?? '—'}</TableCell>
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
