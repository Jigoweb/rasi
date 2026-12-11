'use client'

import { useCallback, useEffect, useState } from 'react'
import { FileUp } from 'lucide-react'
import { Button } from '@/shared/components/ui/button'
import { DashboardBreadcrumbs } from '@/shared/components/dashboard-breadcrumbs'
import { useAuth } from '@/shared/contexts/auth-context'
import { MusicaImportDialog } from '@/features/musica/components/musica-import-dialog'
import { MusicaLottiPanel } from '@/features/musica/components/musica-lotti-panel'
import { MusicaBraniTable } from '@/features/musica/components/musica-brani-table'
import { listLottiMusica, type LottoMusica } from '@/features/musica/services/musica.service'

export default function MusicaPage() {
  const { isStaff, isAdmin, loading } = useAuth()
  const [lotti, setLotti] = useState<LottoMusica[]>([])
  const [importOpen, setImportOpen] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [artistaIniziale, setArtistaIniziale] = useState<{ id: string; nome: string } | null>(null)

  useEffect(() => {
    // ?artista=<id>&nome=<nome>: arrivo da «Vedi repertorio» nella scheda artista.
    const params = new URLSearchParams(window.location.search)
    const id = params.get('artista')
    if (id) setArtistaIniziale({ id, nome: params.get('nome') || 'artista' })
  }, [])

  const caricaLotti = useCallback(async () => {
    const { data } = await listLottiMusica()
    setLotti(data)
  }, [])

  useEffect(() => {
    if (isStaff) void caricaLotti()
  }, [isStaff, caricaLotti, refreshKey])

  if (loading) return <p className="text-sm text-muted-foreground">Caricamento…</p>
  if (!isStaff) return <p>Solo amministratori e operatori gestiscono la banca dati musicale.</p>

  const aggiorna = () => setRefreshKey(key => key + 1)

  return (
    <div className="space-y-6">
      <DashboardBreadcrumbs items={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Musica' }]} />
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Banca dati musicale</h1>
          <p className="text-muted-foreground">
            Brani e aventi diritto RASI (AIE primari, comprimari e produttori). Ogni import è un lotto: resta una copia
            di prova finché non viene pubblicato.
          </p>
        </div>
        <Button onClick={() => setImportOpen(true)}>
          <FileUp className="mr-2 h-4 w-4" /> Importa file
        </Button>
      </div>

      <MusicaLottiPanel lotti={lotti} isAdmin={isAdmin} onChanged={aggiorna} />
      <MusicaBraniTable
        key={artistaIniziale?.id ?? 'tutti'}
        lotti={lotti}
        refreshKey={refreshKey}
        artistaIniziale={artistaIniziale}
      />

      <MusicaImportDialog open={importOpen} onOpenChange={setImportOpen} onImported={aggiorna} />
    </div>
  )
}
