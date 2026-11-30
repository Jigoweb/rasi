'use client'

import { useState } from 'react'
import { CheckCircle2, Download, Loader2, Trash2 } from 'lucide-react'
import { Badge } from '@/shared/components/ui/badge'
import { Button } from '@/shared/components/ui/button'
import { Card, CardContent } from '@/shared/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'
import {
  pubblicaLottoMusica,
  scartaLottoMusica,
  type LottoMusica,
} from '@/features/musica/services/musica.service'
import { notifyError, notifySuccess } from '@/shared/lib/toast'

interface MusicaLottiPanelProps {
  lotti: LottoMusica[]
  isAdmin: boolean
  onChanged: () => void
}

type Azione = { tipo: 'pubblica' | 'scarta'; lotto: LottoMusica }

function fmt(n: number | undefined) {
  return (n ?? 0).toLocaleString('it-IT')
}

function csvCell(value: unknown) {
  const text = String(value ?? '')
  return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function scaricaNonTrovati(lotto: LottoMusica) {
  const righe = [
    ['Cognome', 'Nome', 'Pseudonimo', 'Codice fiscale', 'ID Mandante (file)', 'Brani'],
    ...lotto.non_trovati.map(n => [n.cognome, n.nome, n.pseudonimo, n.codice_fiscale, n.id_mandante, n.righe]),
  ]
  const csv = '﻿' + righe.map(r => r.map(csvCell).join(';')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `musica_aventi_diritto_non_trovati_${lotto.created_at.slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export function MusicaLottiPanel({ lotti, isAdmin, onChanged }: MusicaLottiPanelProps) {
  const [azione, setAzione] = useState<Azione | null>(null)
  const [busy, setBusy] = useState(false)

  if (lotti.length === 0) return null

  async function conferma() {
    if (!azione) return
    setBusy(true)
    try {
      const fn = azione.tipo === 'pubblica' ? pubblicaLottoMusica : scartaLottoMusica
      const { data, error } = await fn(azione.lotto.id)
      if (error) throw error
      notifySuccess(
        azione.tipo === 'pubblica' ? 'Lotto pubblicato' : 'Lotto scartato',
        data ? `${fmt(data.brani)} brani, ${fmt(data.partecipazioni)} aventi diritto` : undefined
      )
      setAzione(null)
      onChanged()
    } catch (error) {
      notifyError(azione.tipo === 'pubblica' ? 'Pubblicazione non riuscita' : 'Scarto non riuscito', error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      {lotti.map(lotto => {
        const r = lotto.riepilogo
        return (
          <Card key={lotto.id} className="py-4">
            <CardContent className="flex flex-col gap-3 px-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium truncate">{lotto.nome_file}</span>
                  {lotto.stato === 'in_revisione' ? (
                    <Badge className="bg-amber-100 text-amber-800 border-amber-200">Copia di prova · in revisione</Badge>
                  ) : (
                    <Badge className="bg-green-100 text-green-800 border-green-200">Pubblicato</Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  Caricato il {new Date(lotto.created_at).toLocaleString('it-IT')} · {fmt(r.brani)} brani ·{' '}
                  {fmt(r.partecipazioni)} aventi diritto ({fmt(r.partecipazioni_abbinate)} abbinati a {fmt(r.artisti_abbinati)} artisti)
                  {lotto.non_trovati.length > 0 ? ` · ${lotto.non_trovati.length} aventi diritto non trovati` : ''}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {lotto.non_trovati.length > 0 && (
                  <Button variant="outline" size="sm" onClick={() => scaricaNonTrovati(lotto)}>
                    <Download className="mr-2 h-4 w-4" /> Non trovati (CSV)
                  </Button>
                )}
                {lotto.stato === 'in_revisione' && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-red-200 text-red-700 hover:bg-red-50"
                      onClick={() => setAzione({ tipo: 'scarta', lotto })}
                    >
                      <Trash2 className="mr-2 h-4 w-4" /> Scarta
                    </Button>
                    {isAdmin && (
                      <Button size="sm" onClick={() => setAzione({ tipo: 'pubblica', lotto })}>
                        <CheckCircle2 className="mr-2 h-4 w-4" /> Pubblica
                      </Button>
                    )}
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        )
      })}

      <Dialog open={azione !== null} onOpenChange={open => { if (!open && !busy) setAzione(null) }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{azione?.tipo === 'pubblica' ? 'Pubblica il lotto' : 'Scarta il lotto'}</DialogTitle>
            <DialogDescription>
              {azione?.tipo === 'pubblica'
                ? 'Brani e aventi diritto del lotto diventano definitivi e visibili agli artisti nella loro area riservata.'
                : 'Brani e aventi diritto caricati da questo lotto vengono eliminati. I lotti già pubblicati non cambiano.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAzione(null)} disabled={busy}>Annulla</Button>
            <Button
              variant={azione?.tipo === 'scarta' ? 'destructive' : 'default'}
              onClick={() => void conferma()}
              disabled={busy}
            >
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {azione?.tipo === 'pubblica' ? 'Pubblica' : 'Scarta'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
