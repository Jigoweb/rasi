import Link from 'next/link'
import { Button } from '@/shared/components/ui/button'
import { hrefRepertorio, type RepertorioFiltri } from '@/features/public-site/repertorio/repertorio-video'
import type { ArtistiFiltri } from '../artisti'

type Filtri = Partial<RepertorioFiltri> | Partial<ArtistiFiltri>

export function Paginazione({
  base,
  filtri,
  pagina,
  pagine,
  totale,
  etichetta,
}: {
  base: string
  filtri: Filtri
  pagina: number
  pagine: number
  totale: number
  etichetta: string
}) {
  const precedente = hrefRepertorio(base, { ...filtri, pagina: pagina - 1 })
  const successiva = hrefRepertorio(base, { ...filtri, pagina: pagina + 1 })

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">
        {totale.toLocaleString('it-IT')} {etichetta}
        {' · '}
        Pagina {pagina} di {pagine}
      </p>
      <div className="flex gap-2">
        {pagina > 1 ? (
          <Button variant="outline" size="sm" asChild>
            <Link href={precedente}>Precedente</Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>Precedente</Button>
        )}
        {pagina < pagine ? (
          <Button variant="outline" size="sm" asChild>
            <Link href={successiva}>Successiva</Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>Successiva</Button>
        )}
      </div>
    </div>
  )
}
