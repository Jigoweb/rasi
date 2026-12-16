import Link from 'next/link'
import { AREA_UTILIZZATORI_OPERE } from '@/features/area-utilizzatori/access'

export default function OperaNonTrovata() {
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-semibold">Opera non trovata</h1>
      <p className="text-sm text-muted-foreground">
        Questa scheda non è nel repertorio video degli artisti RASI attivi.
      </p>
      <Link href={AREA_UTILIZZATORI_OPERE} className="text-sm text-blue-700 hover:underline">
        Torna alle opere
      </Link>
    </div>
  )
}
