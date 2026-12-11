'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, GitMerge, Loader2 } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'
import {
  getPossibiliDoppioni,
  unisciArtisti,
  type PossibileDoppione,
} from '@/features/artisti/services/artisti.service'
import { tipologiaLabel } from '@/features/artisti/lib/artista-display'
import { notifyError, notifySuccess } from '@/shared/lib/toast'

interface ArtistaDoppioniPanelProps {
  artistaId: string
  canMerge: boolean
  onMerged?: () => void | Promise<void>
}

function nomeCompleto(d: PossibileDoppione) {
  return [d.cognome, d.nome].filter(Boolean).join(' ')
}

function plurale(n: number, singolare: string, plurale: string) {
  return `${n} ${n === 1 ? singolare : plurale}`
}

/**
 * Avvisa quando in anagrafica esiste un'altra scheda della stessa persona (tipicamente
 * la stessa persona caricata una volta come AIE e una come Produttore) e permette
 * all'amministratore di unirle in una sola.
 */
export function ArtistaDoppioniPanel({ artistaId, canMerge, onMerged }: ArtistaDoppioniPanelProps) {
  const [doppioni, setDoppioni] = useState<PossibileDoppione[]>([])
  const [selezionato, setSelezionato] = useState<PossibileDoppione | null>(null)
  const [isMerging, setIsMerging] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)

  const carica = useCallback(async () => {
    const { data } = await getPossibiliDoppioni(artistaId)
    setDoppioni(data)
  }, [artistaId])

  useEffect(() => {
    void carica()
  }, [carica])

  async function conferma() {
    if (!selezionato) return
    setIsMerging(true)
    setErrore(null)
    try {
      const { data, error } = await unisciArtisti(artistaId, selezionato.doppione_id)
      if (error) {
        setErrore(error.message)
        notifyError('Unione non riuscita', error)
        return
      }
      const spostati = [
        data?.partecipazioni ? plurale(data.partecipazioni, 'partecipazione', 'partecipazioni') : null,
        data?.individuazioni ? plurale(data.individuazioni, 'individuazione', 'individuazioni') : null,
        data?.brani ? plurale(data.brani, 'brano', 'brani') : null,
      ].filter(Boolean)
      notifySuccess(
        'Schede unite',
        `Tipologia: ${tipologiaLabel(data?.tipologia) || 'non specificata'}${spostati.length ? ` · spostati ${spostati.join(', ')}` : ''}`
      )
      setSelezionato(null)
      await carica()
      await onMerged?.()
    } finally {
      setIsMerging(false)
    }
  }

  if (doppioni.length === 0) return null

  return (
    <>
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm">
        <div className="flex items-center gap-2 font-medium text-amber-900">
          <AlertTriangle className="h-4 w-4" />
          {doppioni.length === 1 ? 'Possibile doppione in anagrafica' : `${doppioni.length} possibili doppioni in anagrafica`}
        </div>
        <ul className="mt-2 space-y-2">
          {doppioni.map((d) => (
            <li key={d.doppione_id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-amber-900">
                <Link href={`/dashboard/artisti/${d.doppione_id}`} className="font-medium underline">
                  {nomeCompleto(d)}
                </Link>{' '}
                · {tipologiaLabel(d.tipologia_doppione) || 'tipologia non indicata'} · {d.motivo}
              </span>
              {canMerge && (
                <Button size="sm" variant="outline" onClick={() => { setErrore(null); setSelezionato(d) }}>
                  <GitMerge className="mr-2 h-4 w-4" />
                  Unisci in questa scheda
                </Button>
              )}
            </li>
          ))}
        </ul>
      </div>

      <Dialog open={selezionato !== null} onOpenChange={(open) => { if (!open && !isMerging) setSelezionato(null) }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GitMerge className="h-5 w-5" />
              Unisci schede
            </DialogTitle>
            <DialogDescription>
              {selezionato && (
                <>
                  La scheda <strong>{nomeCompleto(selezionato)}</strong> ({tipologiaLabel(selezionato.tipologia_doppione) || 'senza tipologia'})
                  verrà unita a questa.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-sm">
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
              <li>Partecipazioni, individuazioni, ripartizioni, brani, note e referenti passano a questa scheda.</li>
              <li>I dati mancanti qui vengono completati con quelli dell&apos;altra scheda; diritti attivi e codici vengono sommati.</li>
              <li>Se una è AIE e l&apos;altra Produttore, la tipologia diventa «AIE e Produttore».</li>
              <li>L&apos;altra scheda viene eliminata (il suo ID mandante resta tracciato nei codici esterni).</li>
            </ul>
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-700">
              L&apos;operazione non si può annullare.
            </div>
            {errore && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-white p-3 text-red-700" role="alert">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errore}</span>
              </div>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setSelezionato(null)} disabled={isMerging}>
              Annulla
            </Button>
            <Button onClick={() => void conferma()} disabled={isMerging}>
              {isMerging ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <GitMerge className="mr-2 h-4 w-4" />}
              Unisci
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
