'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ChevronLeft, ChevronRight, ExternalLink, Loader2, Search, X } from 'lucide-react'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent } from '@/shared/components/ui/card'
import { Checkbox } from '@/shared/components/ui/checkbox'
import { Input } from '@/shared/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/components/ui/table'
import { RUOLO_MUSICA_LABELS } from '@/features/musica/lib/musica-import'
import {
  BRANI_PAGE_SIZE,
  formatDurata,
  listBrani,
  type BranoElenco,
  type LottoMusica,
} from '@/features/musica/services/musica.service'
import { formatArtistaIndividuazione } from '@/features/individuazioni/utils/artista-display'

interface MusicaBraniTableProps {
  lotti: LottoMusica[]
  refreshKey: number
  /** Repertorio di un artista già filtrato (link «Vedi repertorio» dalla scheda artista). */
  artistaIniziale?: ArtistaFiltro | null
}

const TUTTI = '__tutti__'

type ArtistaFiltro = { id: string; nome: string }

function AlbumCell({ album, altri }: { album: string; altri: string[] }) {
  const title = [album, ...altri].join('\n')
  return (
    <div className="flex min-w-0 items-center">
      <span className="min-w-0 truncate" title={title}>{album}</span>
      {altri.length > 0 && (
        <Badge variant="outline" className="ml-1 shrink-0 text-[10px]" title={title}>
          +{altri.length}
        </Badge>
      )}
    </div>
  )
}

export function MusicaBraniTable({ lotti, refreshKey, artistaIniziale = null }: MusicaBraniTableProps) {
  const [ricerca, setRicerca] = useState('')
  const [ricercaDebounced, setRicercaDebounced] = useState('')
  const [lottoId, setLottoId] = useState<string>(TUTTI)
  const [artista, setArtista] = useState<ArtistaFiltro | null>(artistaIniziale)
  const [soloNonAbbinati, setSoloNonAbbinati] = useState(false)
  const [soloDaVerificare, setSoloDaVerificare] = useState(false)
  const [page, setPage] = useState(0)
  const [brani, setBrani] = useState<BranoElenco[]>([])
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setRicercaDebounced(ricerca)
      setPage(0)
    }, 300)
    return () => clearTimeout(timer)
  }, [ricerca])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setErrore(null)
    void listBrani({
      ricerca: ricercaDebounced,
      lottoId: lottoId === TUTTI ? undefined : lottoId,
      artistaId: artista?.id,
      soloNonAbbinati,
      soloDaVerificare,
      page,
    }).then(({ data, count: total, error }) => {
      if (cancelled) return
      if (error) setErrore('Impossibile caricare i brani.')
      setBrani(data)
      setCount(total)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [ricercaDebounced, lottoId, artista, soloNonAbbinati, soloDaVerificare, page, refreshKey])

  const pagine = Math.max(1, Math.ceil(count / BRANI_PAGE_SIZE))

  return (
    <Card className="py-4">
      <CardContent className="space-y-4 px-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-10"
              placeholder="Cerca per brano, album, artista principale, ISRC o avente diritto (nome anagrafico o d'arte)…"
              value={ricerca}
              onChange={event => setRicerca(event.target.value)}
            />
          </div>
          {lotti.length > 1 && (
            <Select value={lottoId} onValueChange={value => { setLottoId(value); setPage(0) }}>
              <SelectTrigger className="w-full lg:w-[240px]">
                <SelectValue placeholder="Lotto" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TUTTI}>Tutti i lotti</SelectItem>
                {lotti.map(lotto => (
                  <SelectItem key={lotto.id} value={lotto.id}>{lotto.nome_file}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <label className="flex cursor-pointer items-center gap-2 text-sm whitespace-nowrap">
            <Checkbox
              checked={soloDaVerificare}
              onCheckedChange={value => { setSoloDaVerificare(value === true); setPage(0) }}
              aria-label="Solo da verificare"
            />
            Solo da verificare
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm whitespace-nowrap">
            <Checkbox
              checked={soloNonAbbinati}
              onCheckedChange={value => { setSoloNonAbbinati(value === true); setPage(0) }}
              aria-label="Solo aventi diritto non abbinati"
            />
            Solo non abbinati
          </label>
        </div>

        {artista && (
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Repertorio di</span>
            <Badge variant="secondary" className="gap-1">
              {artista.nome}
              <button
                type="button"
                aria-label="Togli il filtro artista"
                className="ml-1 rounded-full hover:bg-secondary/80"
                onClick={() => { setArtista(null); setPage(0) }}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
            <Link href={`/dashboard/artisti/${artista.id}`} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:underline">
              Scheda artista <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        )}

        {errore && <p className="text-sm text-red-600">{errore}</p>}

        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Brano</TableHead>
                <TableHead>Album</TableHead>
                <TableHead>Artista principale</TableHead>
                <TableHead>ISRC</TableHead>
                <TableHead>Anno</TableHead>
                <TableHead>Durata</TableHead>
                <TableHead>Aventi diritto RASI</TableHead>
                <TableHead>Stato</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                  </TableCell>
                </TableRow>
              ) : brani.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                    Nessun brano trovato.
                  </TableCell>
                </TableRow>
              ) : (
                brani.map(brano => (
                  <TableRow key={brano.id}>
                    <TableCell className="max-w-[260px] overflow-hidden font-medium">
                      <span className="block truncate" title={brano.titolo}>{brano.titolo}</span>
                    </TableCell>
                    <TableCell className="max-w-[220px] overflow-hidden">
                      {brano.album ? (
                        <AlbumCell album={brano.album} altri={brano.album_altri} />
                      ) : '—'}
                    </TableCell>
                    <TableCell className="max-w-[200px] overflow-hidden">
                      <span className="block truncate" title={brano.artista_principale || undefined}>
                        {brano.artista_principale || '—'}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{brano.isrc || '—'}</TableCell>
                    <TableCell>{brano.anno_pubblicazione ?? '—'}</TableCell>
                    <TableCell>{formatDurata(brano.durata_secondi)}</TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        {brano.brani_partecipazioni.map(p => (
                          <div key={p.id} className="flex flex-wrap items-center gap-1.5 text-sm">
                            {p.artisti ? (
                              <button
                                type="button"
                                className="text-left hover:underline"
                                title="Mostra il repertorio di questo artista"
                                onClick={() => {
                                  setArtista({ id: p.artisti!.id, nome: formatArtistaIndividuazione(p.artisti) })
                                  setPage(0)
                                }}
                              >
                                {formatArtistaIndividuazione(p.artisti)}
                              </button>
                            ) : (
                              <span className="text-amber-800" title="Non trovato in anagrafica">
                                {[p.cognome_file, p.nome_file].filter(Boolean).join(' ')} (non abbinato)
                              </span>
                            )}
                            <Badge variant="outline" className="text-[10px]">{RUOLO_MUSICA_LABELS[p.ruolo]}</Badge>
                            {p.da_verificare && (
                              <Badge
                                className="gap-1 border-amber-300 bg-amber-50 text-[10px] text-amber-900"
                                title={`${p.nota_verifica ?? ''}${p.riga_file ? ` (riga ${p.riga_file + 1} del file)` : ''}`}
                              >
                                <AlertTriangle className="h-3 w-3" /> Da verificare
                              </Badge>
                            )}
                          </div>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      {brano.pubblicato ? (
                        <Badge className="bg-green-100 text-green-800 border-green-200">Pubblicato</Badge>
                      ) : (
                        <Badge className="bg-amber-100 text-amber-800 border-amber-200">In revisione</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{count.toLocaleString('it-IT')} brani</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0 || loading}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span>Pagina {page + 1} di {pagine}</span>
            <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)} disabled={page + 1 >= pagine || loading}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
