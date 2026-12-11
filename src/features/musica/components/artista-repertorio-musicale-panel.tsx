'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, Download, ExternalLink, FileUp, Loader2, Music } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/components/ui/card'
import { Input } from '@/shared/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'
import { decodificaCsv, leggiCsvTesto } from '@/features/musica/lib/leggi-csv'
import { blocchiBrani, type MusicaImportRisultato } from '@/features/musica/lib/musica-import'
import {
  elaboraRepertorioArtista,
  templateRepertorioCsv,
  verificaIntestazioniRepertorio,
  type ArtistaRepertorio,
} from '@/features/musica/lib/musica-repertorio-artista'
import {
  IMPORT_BLOCCO,
  creaLottoMusica,
  importaBloccoBrani,
  listBrani,
} from '@/features/musica/services/musica.service'
import { notifyError, notifySuccess } from '@/shared/lib/toast'

interface Props {
  artista: ArtistaRepertorio
  canImport: boolean
}

function nomeArtista(a: ArtistaRepertorio) {
  return [a.cognome, a.nome].filter(Boolean).join(' ') || a.nome_arte || 'artista'
}

function slug(text: string) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '')
}

/**
 * Riquadro «Repertorio musicale» della scheda artista: quanti brani ha in banca dati,
 * template CSV da far compilare e import del file compilato (in un lotto di prova).
 */
export function ArtistaRepertorioMusicalePanel({ artista, canImport }: Props) {
  const [totale, setTotale] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const [nomeFile, setNomeFile] = useState('')
  const [risultato, setRisultato] = useState<MusicaImportRisultato | null>(null)
  const [errore, setErrore] = useState<string | null>(null)
  const [caricamento, setCaricamento] = useState(false)

  const conta = useCallback(async () => {
    const { count } = await listBrani({ artistaId: artista.id })
    setTotale(count)
  }, [artista.id])

  useEffect(() => {
    void conta()
  }, [conta])

  function scaricaTemplate() {
    const blob = new Blob([templateRepertorioCsv(artista)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `repertorio_${slug(nomeArtista(artista))}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  function chiudi() {
    if (caricamento) return
    setOpen(false)
    setNomeFile('')
    setRisultato(null)
    setErrore(null)
  }

  async function analizza(file: File) {
    setErrore(null)
    setRisultato(null)
    setNomeFile(file.name)
    try {
      const { headers, rows, errore: erroreCsv } = leggiCsvTesto(decodificaCsv(await file.arrayBuffer()))
      if (erroreCsv) throw new Error(erroreCsv)
      const erroreIntestazioni = verificaIntestazioniRepertorio(headers)
      if (erroreIntestazioni) throw new Error(erroreIntestazioni)
      setRisultato(elaboraRepertorioArtista(rows, artista))
    } catch (error) {
      setErrore(error instanceof Error ? error.message : 'File non leggibile')
    }
  }

  async function carica() {
    if (!risultato || risultato.brani.length === 0) return
    setCaricamento(true)
    setErrore(null)
    try {
      const { data: lotto, error } = await creaLottoMusica(`Repertorio ${nomeArtista(artista)} – ${nomeFile}`, risultato)
      if (error || !lotto) throw error ?? new Error('Creazione lotto non riuscita')
      let fatti = 0
      for (const blocco of blocchiBrani(risultato.brani, IMPORT_BLOCCO)) {
        const { error: erroreBlocco } = await importaBloccoBrani(lotto.id, blocco)
        if (erroreBlocco) {
          throw new Error(`Caricamento interrotto dopo ${fatti} brani: il lotto resta in revisione e si può scartare dalla pagina Musica.`)
        }
        fatti += blocco.length
      }
      notifySuccess('Repertorio caricato', `${fatti} brani in revisione: pubblica il lotto dalla pagina Musica.`)
      chiudi()
      await conta()
    } catch (error) {
      setErrore(error instanceof Error ? error.message : 'Caricamento non riuscito')
      notifyError('Caricamento repertorio non riuscito', error)
    } finally {
      setCaricamento(false)
    }
  }

  const r = risultato?.riepilogo
  const repertorioHref = `/dashboard/musica?artista=${artista.id}&nome=${encodeURIComponent(nomeArtista(artista))}`

  return (
    <Card className="gap-3 py-4">
      <CardHeader>
        <CardTitle className="flex items-center">
          <Music className="mr-2 h-5 w-5" />
          Repertorio musicale
        </CardTitle>
        <CardDescription>
          {totale === null
            ? 'Caricamento…'
            : totale === 0
              ? 'Nessun brano in banca dati per questo artista.'
              : `${totale.toLocaleString('it-IT')} brani in banca dati (comprese le copie di prova).`}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2 px-4">
        {totale !== null && totale > 0 && (
          <Button variant="outline" size="sm" asChild>
            <Link href={repertorioHref}>
              <ExternalLink className="mr-2 h-4 w-4" />
              Vedi repertorio
            </Link>
          </Button>
        )}
        <Button variant="outline" size="sm" onClick={scaricaTemplate}>
          <Download className="mr-2 h-4 w-4" />
          Scarica template
        </Button>
        {canImport && (
          <Button size="sm" onClick={() => setOpen(true)}>
            <FileUp className="mr-2 h-4 w-4" />
            Importa repertorio
          </Button>
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={value => { if (!value) chiudi() }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Importa repertorio di {nomeArtista(artista)}</DialogTitle>
            <DialogDescription>
              Carica il template compilato: ogni riga è un brano in cui l&apos;artista è Primario, Comprimario o
              Produttore. I brani entrano come copia di prova e vanno pubblicati dalla pagina Musica.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-sm">
            <Input
              type="file"
              accept=".csv,text/csv"
              disabled={caricamento}
              onChange={event => {
                const file = event.target.files?.[0]
                if (file) void analizza(file)
              }}
            />
            {r && (
              <div className="space-y-1 rounded-md border p-3">
                <div>
                  Brani: <strong>{r.brani}</strong> ({r.brani_con_isrc} con ISRC) · Ruoli: primario {r.per_ruolo.aie_primario},
                  comprimario {r.per_ruolo.aie_comprimario}, produttore {r.per_ruolo.produttore}
                  {r.per_ruolo.aie_non_indicato > 0 ? `, non indicato ${r.per_ruolo.aie_non_indicato}` : ''}
                </div>
                <div className="text-muted-foreground">
                  Righe nel file {r.righe_file} · scartate {r.righe_scartate} · duplicate {r.righe_duplicate}
                </div>
                {risultato && risultato.scartate.length > 0 && (
                  <ul className="list-disc pl-5 text-amber-800">
                    {risultato.scartate.slice(0, 5).map(s => (
                      <li key={s.riga}>Riga {s.riga}: {s.motivo}</li>
                    ))}
                    {risultato.scartate.length > 5 && <li>… e altre {risultato.scartate.length - 5}</li>}
                  </ul>
                )}
              </div>
            )}
            {errore && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-red-700" role="alert">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errore}</span>
              </div>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={chiudi} disabled={caricamento}>
              Annulla
            </Button>
            <Button onClick={() => void carica()} disabled={caricamento || !r || r.brani === 0}>
              {caricamento && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Carica come copia di prova
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
