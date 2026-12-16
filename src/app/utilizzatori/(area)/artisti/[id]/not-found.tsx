import Link from 'next/link'
import { AREA_UTILIZZATORI_ARTISTI } from '@/features/area-utilizzatori/access'

export default function ArtistaNonTrovato() {
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-semibold">Artista non trovato</h1>
      <p className="text-sm text-muted-foreground">
        La scheda non è tra gli artisti RASI attivi.
      </p>
      <Link href={AREA_UTILIZZATORI_ARTISTI} className="text-sm text-blue-700 hover:underline">
        Torna agli artisti
      </Link>
    </div>
  )
}
