'use client'

import { useState } from 'react'
import { AlertTriangle, CheckCircle2, FileUp, Loader2 } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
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
import {
  blocchiBrani,
  elaboraFileMusica,
  verificaIntestazioni,
  type MusicaImportRisultato,
} from '@/features/musica/lib/musica-import'
import {
  IMPORT_BLOCCO,
  creaLottoMusica,
  getArtistiPerAbbinamento,
  importaBloccoBrani,
} from '@/features/musica/services/musica.service'
import { notifyError, notifySuccess } from '@/shared/lib/toast'

interface MusicaImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImported: (lottoId: string) => void
}

type Fase = 'scelta' | 'analisi' | 'anteprima' | 'caricamento' | 'fatto'

function fmt(n: number | undefined) {
  return (n ?? 0).toLocaleString('it-IT')
}

export function MusicaImportDialog({ open, onOpenChange, onImported }: MusicaImportDialogProps) {
  const [fase, setFase] = useState<Fase>('scelta')
  const [nomeFile, setNomeFile] = useState('')
  const [risultato, setRisultato] = useState<MusicaImportRisultato | null>(null)
  const [errore, setErrore] = useState<string | null>(null)
  const [progresso, setProgresso] = useState({ fatti: 0, totale: 0 })

  function reset() {
    setFase('scelta')
    setNomeFile('')
    setRisultato(null)
    setErrore(null)
    setProgresso({ fatti: 0, totale: 0 })
  }

  async function analizza(file: File) {
    setErrore(null)
    setNomeFile(file.name)
    setFase('analisi')
    try {
      const testo = decodificaCsv(await file.arrayBuffer())
      const { headers, rows, errore: erroreCsv } = leggiCsvTesto(testo)
      if (erroreCsv) throw new Error(erroreCsv)
      const erroreIntestazioni = verificaIntestazioni(headers)
      if (erroreIntestazioni) throw new Error(erroreIntestazioni)
      const { data: artisti, error } = await getArtistiPerAbbinamento()
      if (error) throw new Error('Impossibile leggere l’anagrafica artisti')
      setRisultato(elaboraFileMusica(rows, artisti))
      setFase('anteprima')
    } catch (error) {
      setErrore(error instanceof Error ? error.message : 'File non leggibile')
      setFase('scelta')
    }
  }

  async function carica() {
    if (!risultato) return
    setFase('caricamento')
    setErrore(null)
    try {
      const { data: lotto, error } = await creaLottoMusica(nomeFile, risultato)
      if (error || !lotto) throw error ?? new Error('Creazione lotto non riuscita')
      const blocchi = blocchiBrani(risultato.brani, IMPORT_BLOCCO)
      setProgresso({ fatti: 0, totale: risultato.brani.length })
      let fatti = 0
      for (const blocco of blocchi) {
        const { error: erroreBlocco } = await importaBloccoBrani(lotto.id, blocco)
        if (erroreBlocco) {
          throw new Error(`Caricamento interrotto dopo ${fatti} brani: il lotto resta in revisione e si può scartare.`)
        }
        fatti += blocco.length
        setProgresso({ fatti, totale: risultato.brani.length })
      }
      setFase('fatto')
      notifySuccess('Copia di prova caricata', `${fmt(fatti)} brani in revisione`)
      onImported(lotto.id)
    } catch (error) {
      setErrore(error instanceof Error ? error.message : 'Caricamento non riuscito')
      notifyError('Caricamento banca dati musicale non riuscito', error)
      setFase('anteprima')
    }
  }

  const r = risultato?.riepilogo
  const percAbbinate = r && r.partecipazioni > 0 ? Math.round((r.partecipazioni_abbinate / r.partecipazioni) * 100) : 0

  return (
    <Dialog
      open={open}
      onOpenChange={value => {
        if (fase === 'caricamento') return
        if (!value) reset()
        onOpenChange(value)
      }}
    >
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Importa banca dati musicale</DialogTitle>
          <DialogDescription>
            Il file viene caricato come <strong>copia di prova</strong>: brani e aventi diritto restano visibili solo
            ad amministratori e operatori finché il lotto non viene pubblicato.
          </DialogDescription>
        </DialogHeader>

        {(fase === 'scelta' || fase === 'analisi') && (
          <div className="space-y-3 py-2">
            <Input
              type="file"
              accept=".csv,text/csv"
              disabled={fase === 'analisi'}
              onChange={event => {
                const file = event.target.files?.[0]
                if (file) void analizza(file)
              }}
            />
            <p className="text-xs text-muted-foreground">
              CSV con il tracciato del file RASI (titolo, ISRC, album, aventi diritto, codice fiscale…). Gli artisti
              vengono abbinati per codice fiscale, poi per cognome e nome, poi per pseudonimo.
            </p>
            {fase === 'analisi' && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Analisi del file e abbinamento artisti…
              </div>
            )}
          </div>
        )}

        {risultato && r && (fase === 'anteprima' || fase === 'caricamento' || fase === 'fatto') && (
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Righe nel file" value={fmt(r.righe_file)} />
              <Stat label="Brani" value={fmt(r.brani)} detail={`${fmt(r.brani_con_isrc)} con ISRC`} />
              <Stat label="Aventi diritto" value={fmt(r.partecipazioni)} detail={`${percAbbinate}% abbinati`} />
              <Stat label="Artisti abbinati" value={fmt(r.artisti_abbinati)} />
            </div>
            <div className="rounded-md border p-3 text-sm space-y-1">
              <div>Abbinati per codice fiscale: <strong>{fmt(r.per_metodo.codice_fiscale)}</strong></div>
              <div>Abbinati per cognome e nome: <strong>{fmt(r.per_metodo.nome)}</strong></div>
              <div>Abbinati per pseudonimo: <strong>{fmt(r.per_metodo.pseudonimo)}</strong></div>
              <div>Abbinati al nome scritto nel ruolo (diverso dall’anagrafica della riga): <strong>{fmt(r.per_metodo.nome_dichiarato)}</strong></div>
              {r.da_verificare > 0 && (
                <div className="text-amber-800">
                  Da verificare: <strong>{fmt(r.da_verificare)}</strong> aventi diritto (nel ruolo è scritta una persona
                  diversa dall’anagrafica della riga). Li trovi con il filtro «Solo da verificare».
                </div>
              )}
              <div>
                Ruoli: AIE primario {fmt(r.per_ruolo.aie_primario)} · AIE comprimario {fmt(r.per_ruolo.aie_comprimario)} ·
                Produttore {fmt(r.per_ruolo.produttore)}
                {r.per_ruolo.aie_non_indicato > 0 ? ` · non indicato ${fmt(r.per_ruolo.aie_non_indicato)}` : ''}
              </div>
              <div className="text-muted-foreground">
                Righe scartate (senza titolo o avente diritto): {fmt(r.righe_scartate)} · Righe duplicate saltate: {fmt(r.righe_duplicate)}
              </div>
            </div>

            {risultato.non_trovati.length > 0 && (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm">
                <div className="mb-2 flex items-center gap-2 font-medium text-amber-900">
                  <AlertTriangle className="h-4 w-4" />
                  {risultato.non_trovati.length} aventi diritto non trovati in anagrafica ({fmt(r.per_metodo.non_trovato)} righe)
                </div>
                <ul className="max-h-40 space-y-0.5 overflow-y-auto text-amber-900">
                  {risultato.non_trovati.map(nt => (
                    <li key={`${nt.codice_fiscale ?? ''}${nt.cognome}${nt.nome}`}>
                      {nt.cognome} {nt.nome}
                      {nt.codice_fiscale ? <span className="font-mono text-xs"> · {nt.codice_fiscale}</span> : null}
                      <span className="text-xs"> · {fmt(nt.righe)} brani</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-amber-800">
                  Restano nel lotto con i dati del file: si possono abbinare dopo aver creato l’artista.
                </p>
              </div>
            )}

            {fase === 'caricamento' && (
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Caricamento {fmt(progresso.fatti)} di {fmt(progresso.totale)} brani…
                </div>
                <div className="h-2 rounded bg-muted">
                  <div
                    className="h-2 rounded bg-primary transition-all"
                    style={{ width: `${progresso.totale ? (progresso.fatti / progresso.totale) * 100 : 0}%` }}
                  />
                </div>
              </div>
            )}
            {fase === 'fatto' && (
              <div className="flex items-center gap-2 text-sm text-green-700">
                <CheckCircle2 className="h-4 w-4" /> Copia di prova caricata: la trovi tra i lotti in revisione.
              </div>
            )}
          </div>
        )}

        {errore && (
          <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {errore}
          </div>
        )}

        <DialogFooter>
          {fase === 'fatto' ? (
            <Button onClick={() => { reset(); onOpenChange(false) }}>Chiudi</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => { reset(); onOpenChange(false) }} disabled={fase === 'caricamento'}>
                Annulla
              </Button>
              <Button onClick={() => void carica()} disabled={fase !== 'anteprima' || !risultato?.brani.length}>
                {fase === 'caricamento' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileUp className="mr-2 h-4 w-4" />}
                Carica come copia di prova
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="rounded-md border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-mono text-lg font-semibold">{value}</div>
      {detail && <div className="text-xs text-muted-foreground">{detail}</div>}
    </div>
  )
}
