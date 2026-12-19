'use client'

import { useAuth, AVAILABLE_ROLES } from '@/shared/contexts/auth-context'
import { IndividuazioneProcessProvider } from '@/shared/contexts/individuazione-process-context'
import { ExportProcessProvider } from '@/shared/contexts/export-process-context'
import { FloatingProgressIndicator, IndividuazioneProgressDialog, FloatingInterruptedIndicator } from '@/shared/components/individuazione-progress-indicator'
import { FloatingExportIndicator, ExportProgressDialog } from '@/shared/components/export-progress-indicator'
import { Toaster } from '@/shared/components/ui/sonner'
import { Button } from '@/shared/components/ui/button'
import { Separator } from '@/shared/components/ui/separator'
import { Badge } from '@/shared/components/ui/badge'
import { 
  Users, 
  FileText, 
  Calendar, 
  Search, 
  LogOut,
  Music,
  BarChart3,
  Database,
  Menu,
  X,
  Sparkles,
  Shield,
  Globe,
  History,
  ClipboardCheck,
  ListMusic
} from 'lucide-react'
import { contaOpereDaApprovare } from '@/features/approvazioni/services/approvazioni.service'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'



export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, loading, signOut, userRole, isAdmin, isArtista, isTirocinante, isStaff, canManageUsers } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  // Opere con modifiche di Operatori base e Tirocinanti da rivedere (fase 2b).
  const [daApprovare, setDaApprovare] = useState(0)

  useEffect(() => {
    if (!loading && userRole === 'utilizzatore') {
      router.replace('/utilizzatori')
    }
  }, [loading, userRole, router])

  useEffect(() => {
    if (!isStaff) return
    let cancelled = false
    void contaOpereDaApprovare().then(({ data }) => {
      if (!cancelled) setDaApprovare(data)
    })
    return () => {
      cancelled = true
    }
  }, [isStaff, pathname])

  // Menu items di base disponibili a tutti
  const baseMenuItems = [
    { name: 'Dashboard', href: '/dashboard', icon: BarChart3 },
    { name: 'Artisti', href: '/dashboard/artisti', icon: Users },
    { name: 'Opere', href: '/dashboard/opere', icon: FileText },
    { name: 'Programmazioni', href: '/dashboard/programmazioni', icon: Calendar },
    { name: 'Individuazioni', href: '/dashboard/individuazioni', icon: Sparkles },
    { name: 'Ripartizioni', href: '/dashboard/ripartizioni', icon: Search },
    { name: 'Query', href: '/dashboard/query', icon: Database },
  ]

  // Menu item per operatori e admin (chi può gestire utenti)
  const operatorMenuItems = [
    { name: 'Da approvare', href: '/dashboard/approvazioni', icon: ClipboardCheck, badge: daApprovare },
    { name: 'Musica', href: '/dashboard/musica', icon: ListMusic },
    { name: 'Utenti', href: '/dashboard/utenti', icon: Shield },
  ]

  // Menu item SOLO per admin
  const adminOnlyMenuItems = [
    { name: 'Registro attività', href: '/dashboard/registro-attivita', icon: History },
    { name: 'Sito Pubblico', href: '/dashboard/cms/pages', icon: Globe },
  ]

  // Combina i menu in base ai permessi. Il tirocinante lavora solo nella
  // sezione Opere (il middleware blocca anche le altre pagine).
  let menuItems = isTirocinante
    ? baseMenuItems.filter((item) => item.href === '/dashboard/opere')
    : [...baseMenuItems]
  
  if (canManageUsers) {
    menuItems = [...menuItems, ...operatorMenuItems]
  }
  
  if (isAdmin) {
    menuItems = [...menuItems, ...adminOnlyMenuItems]
  }

  const isMenuItemActive = (href: string) => {
    if (href === '/dashboard') return pathname === href
    return pathname === href || pathname.startsWith(`${href}/`)
  }

  // Helper per ottenere l'etichetta del ruolo
  const getRoleLabel = () => {
    return AVAILABLE_ROLES.find(r => r.value === userRole)?.label || 'Artista'
  }
  
  // Helper per ottenere il colore del ruolo
  const getRoleColor = () => {
    const role = AVAILABLE_ROLES.find(r => r.value === userRole)
    switch (role?.color) {
      case 'blue': return 'bg-blue-100 text-blue-800'
      case 'purple': return 'bg-purple-100 text-purple-800'
      case 'green': return 'bg-green-100 text-green-800'
      case 'orange': return 'bg-orange-100 text-orange-800'
      case 'indigo': return 'bg-indigo-100 text-indigo-800'
      case 'teal': return 'bg-teal-100 text-teal-800'
      case 'sky': return 'bg-sky-100 text-sky-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  if (loading || userRole === 'utilizzatore') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    )
  }

  // MOCK DEV: Bypass utente nullo
  // if (!user) {
  //  return null
  // }

  // Walled garden layout per artisti
  if (isArtista) {
    return (
      <div className="min-h-screen bg-gray-50">
        <header className="bg-white border-b shadow-sm">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-blue-600 p-2 rounded-lg">
                <Music className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold">RASI</h1>
                <p className="text-xs text-gray-500">Area Artista</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right hidden sm:block">
                <p className="text-sm text-gray-700 truncate max-w-[200px]">{user?.email}</p>
                <Badge className="text-xs bg-orange-100 text-orange-800">Artista</Badge>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                onClick={signOut}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </header>
        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
          {children}
        </main>
      </div>
    )
  }

  return (
    <IndividuazioneProcessProvider>
      <ExportProcessProvider>
    <div className="min-h-screen bg-gray-50">
      {/* Mobile menu overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black bg-opacity-50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={`fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-lg transform transition-transform duration-300 ease-in-out lg:translate-x-0 ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center justify-between p-6 border-b">
            <div className="flex items-center gap-3">
              <div className="bg-blue-600 p-2 rounded-lg">
                <Music className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold">RASI</h1>
                <p className="text-sm text-gray-500">Collecting Society</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden"
              aria-label="Chiudi menu"
              onClick={() => setSidebarOpen(false)}
            >
              <X className="h-5 w-5" />
            </Button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-1">
            {menuItems.map((item) => {
              const isActive = isMenuItemActive(item.href)
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <item.icon className="h-5 w-5" />
                  {item.name}
                  {'badge' in item && typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800"
                      aria-label={`${item.badge} opere da approvare`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              )
            })}
          </nav>

          {/* User section */}
          <div className="p-4 border-t">
            <div className="flex items-center gap-3 mb-3">
              <div className={`rounded-full h-8 w-8 flex items-center justify-center ${getRoleColor()}`}>
                <span className="text-sm font-medium">
                  {user?.email?.charAt(0).toUpperCase() || 'A'}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {user?.email || 'admin@rasi.it'}
                </p>
                <Badge 
                  className={`text-xs mt-1 ${getRoleColor()}`}
                >
                  {getRoleLabel()}
                </Badge>
              </div>
            </div>
            
            <Separator className="my-3" />
            
            <div className="space-y-1">
              <Button
                variant="ghost"
                className="w-full justify-start text-sm text-red-600 hover:text-red-700 hover:bg-red-50"
                size="sm"
                onClick={signOut}
              >
                <LogOut className="h-4 w-4 mr-2" />
                Esci
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Mobile header */}
        <div className="lg:hidden bg-white border-b px-4 py-3 flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            aria-label="Apri menu"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 p-1.5 rounded-lg">
              <Music className="h-4 w-4 text-white" />
            </div>
            <span className="font-bold text-lg">RASI</span>
          </div>
          <div className="w-8" /> {/* Spacer for centering */}
        </div>
        
        <main className="p-4 lg:p-6">
          {children}
        </main>
      </div>

      {/* Global Individuazione Process Components */}
      <FloatingProgressIndicator />
      <FloatingInterruptedIndicator />
      <IndividuazioneProgressDialog />
      
      {/* Global Export Process Components */}
      <FloatingExportIndicator />
      <ExportProgressDialog />
      <Toaster richColors position="top-right" />
    </div>
      </ExportProcessProvider>
    </IndividuazioneProcessProvider>
  )
}
