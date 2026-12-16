import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { AREA_UTILIZZATORI_OPERE } from '@/features/area-utilizzatori/access'
import { requireAreaUtilizzatori } from '@/features/area-utilizzatori/session'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Area utilizzatori | RASI',
  robots: { index: false, follow: false },
}

export default async function AreaUtilizzatoriPage() {
  await requireAreaUtilizzatori()
  redirect(AREA_UTILIZZATORI_OPERE)
}
