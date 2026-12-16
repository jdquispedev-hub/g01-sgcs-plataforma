'use client';

import { useState, useEffect } from 'react';
import useSWR from 'swr';
import { fetcher } from '@/lib/fetcher';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Compass,
  CalendarDays,
  Layers,
  Lock,
  AlertTriangle,
  Activity,
  Sparkles,
  Network,
  HelpCircle,
  LogOut,
  Menu,
  X,
  Eye,
  ArrowLeft,
  User,
  ChevronDown,
  Users,
  Building2,
  FolderGit2,
  FileCheck2,
  Search,
  Sun,
  Moon,
} from 'lucide-react';
import GuiaFlujoModal from '@/components/GuiaFlujoModal';
import CommandPalette from '@/components/CommandPalette';
import { useSgcsTheme } from '@/components/ThemeProvider';
import { useActiveProject } from '@/components/ProjectContext';
import { ToastBanner, ToastState } from '@/components/UiFeedback';

export interface NavbarUser {
  userId?: string;
  nombreCompleto?: string;
  email?: string;
  rol?: string;
  organizacionNombre?: string;
  rubro?: string;
  isSupervising?: boolean;
}

interface NavbarPrincipalProps {
  user?: NavbarUser | null;
  onLogout?: () => Promise<void> | void;
  hideNavTabs?: boolean;
}

function getCoreNavItems(_rubro?: string) {
  return [
    {
      href: '/dashboard',
      label: 'Inicio',
      icon: Compass,
      color: 'text-sky-600',
    },
    {
      href: '/reuniones',
      label: 'Comités',
      fullLabel: 'Comités y Minutas',
      icon: CalendarDays,
      color: 'text-amber-600',
    },
    {
      href: '/ecs',
      label: 'Entregables (ECS)',
      fullLabel: 'Entregables (ECS)',
      icon: Layers,
      color: 'text-teal-600',
    },
    {
      href: '/aprobaciones',
      label: 'Aprobaciones',
      fullLabel: 'Aprobaciones y Dictamen',
      icon: ShieldCheck,
      color: 'text-emerald-600',
    },
    {
      href: '/lineas-base',
      label: 'Líneas Base',
      fullLabel: 'Líneas Base Oficiales',
      icon: Lock,
      color: 'text-purple-600',
    },
    {
      href: '/cambios',
      label: 'Cambios (RFC)',
      fullLabel: 'Solicitudes de Cambio (RFC)',
      icon: AlertTriangle,
      color: 'text-orange-600',
    },
    {
      href: '/bitacora',
      label: 'Bitácora',
      fullLabel: 'Bitácora Técnica',
      icon: Activity,
      color: 'text-rose-600',
    },
  ];
}

function getSecondaryNavItems(_rubro?: string) {
  return [
    {
      href: '/cronograma',
      label: 'Cronograma',
      fullLabel: 'Cronograma y Fases',
      icon: Sparkles,
      color: 'text-sky-600',
    },
    {
      href: '/trazabilidad',
      label: 'Trazabilidad',
      fullLabel: 'Matriz de Trazabilidad',
      icon: Network,
      color: 'text-blue-600',
    },
  ];
}

export default function NavbarPrincipal({ user: userProp, onLogout, hideNavTabs = true }: NavbarPrincipalProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [guiaModalOpen, setGuiaModalOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const { theme, toggleTheme } = useSgcsTheme();
  const {
    proyectos,
    selectedProyectoId,
    setSelectedProyectoId,
    isLoading: proyectosLoading,
  } = useActiveProject();
  const [dropdownHerramientas, setDropdownHerramientas] = useState(false);

  // Cache de sesión desde localStorage hidratado tras montar para evitar hydration mismatch SSR/Cliente
  const [cachedUser, setCachedUser] = useState<NavbarUser | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('sgcs_session_user');
      if (saved) setCachedUser(JSON.parse(saved));
    } catch {
      // Ignorar errores de almacenamiento local
    }
  }, []);

  // SWR: Lectura de sesión en caché en memoria (Stale-While-Revalidate)
  const { data: sessionData } = useSWR('/api/auth/me', fetcher, {
    revalidateOnFocus: false,
  });

  const sessionUser = sessionData?.success && sessionData.data?.user ? (sessionData.data.user as NavbarUser) : null;
  const user = userProp || sessionUser || cachedUser;

  // Persistir en cache de inicio rápido para futuras visitas
  useEffect(() => {
    const active = userProp || sessionUser;
    if (active && typeof window !== 'undefined') {
      try {
        localStorage.setItem('sgcs_session_user', JSON.stringify(active));
        setCachedUser(active);
      } catch {}
    }
  }, [userProp, sessionUser]);

  const coreNavItems = getCoreNavItems(user?.rubro);
  const secondaryNavItems = getSecondaryNavItems(user?.rubro);
  const isAdmin = user?.rol === 'ADMINISTRADOR' || user?.rol === 'SUPERADMIN';

  const handleDefaultLogout = async () => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('sgcs_session_user');
      } catch {}
    }
    if (onLogout) {
      await onLogout();
      return;
    }
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      window.location.href = '/login';
    } catch {
      window.location.href = '/login';
    }
  };

  const [toast, setToast] = useState<ToastState | null>(null);

  const handleRevertSuperadmin = async () => {
    try {
      const res = await fetch('/api/superadmin/impersonate/revert', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        router.push(data.redirectUrl || '/superadmin');
        router.refresh();
      } else {
        setToast({ type: 'error', message: data.message || 'No se pudo volver al panel SuperAdmin' });
      }
    } catch {
      setToast({ type: 'error', message: 'Error al volver al panel SuperAdmin' });
    }
  };

  const displayName = user?.nombreCompleto?.split('(')[0]?.trim() || user?.nombreCompleto || '';
  const displayRole = user?.nombreCompleto?.includes('(')
    ? user.nombreCompleto.split('(')[1]?.replace(')', '')?.trim()
    : user?.rol === 'SOLICITANTE'
    ? 'Técnico / Responsable'
    : user?.rol === 'APROBADOR'
    ? 'Aprobador / Calidad'
    : user?.rol === 'ADMINISTRADOR'
    ? 'Administrador'
    : user?.rol || '';

  const userInitials = displayName
    ? displayName
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => n[0].toUpperCase())
        .join('')
    : '';

  return (
    <>
      {/* Banner de Modo Supervisión SuperAdmin */}
      {user?.isSupervising && (
        <div className="bg-amber-500 text-slate-950 px-4 py-2 font-semibold text-xs flex flex-col sm:flex-row items-center justify-between gap-2 border-b border-amber-600 z-50">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-slate-950 animate-pulse shrink-0" />
            <span>
              <strong>Modo Supervisión Global:</strong> Auditando a{' '}
              <strong className="underline underline-offset-2">{user.organizacionNombre}</strong> como SuperAdministrador.
            </span>
          </div>
          <button
            onClick={handleRevertSuperadmin}
            className="px-3 py-1 rounded-lg bg-slate-950 text-amber-300 font-bold text-xs hover:bg-slate-900 transition shadow-xs flex items-center gap-1.5 shrink-0 active:scale-95"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Volver al Panel SuperAdmin
          </button>
        </div>
      )}

      {/* Header en Dos Niveles Adaptativo (Estilo Industrial / GitHub / Linear) */}
      <header className="sticky top-0 z-40 shadow-xs">
        {/* NIVEL 1: Identidad Corporativa, Proyecto Activo y Sesión */}
        <div className="bg-[#13151A] text-slate-100 border-b border-white/10">
          <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-13 sm:h-14 flex items-center justify-between gap-3">
            
            {/* Lado Izquierdo: Brand e Identidad */}
            <div className="flex items-center gap-3 min-w-0">
              <Link href="/dashboard" className="flex items-center gap-2.5 group shrink-0">
                <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-amber-400 shadow-xs group-hover:border-amber-400/40 transition">
                  <ShieldCheck className="w-4.5 h-4.5" />
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-white tracking-tight leading-tight truncate max-w-[150px] sm:max-w-[220px]">
                      {user?.organizacionNombre || 'SGCS Plataforma'}
                    </span>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-white/5 text-amber-300 border border-amber-400/20 uppercase tracking-wider shrink-0 hidden sm:inline-block">
                      {user?.rubro || 'SISTEMA'}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 hidden sm:block">
                    Gestión de Configuración y Control Contractual
                  </span>
                </div>
              </Link>
            </div>

            {/* Lado Derecho: Acciones de Sesión y Perfil */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {/* Buscador Global Ctrl+K */}
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white text-xs font-medium transition flex items-center gap-2 border border-white/10 active:scale-95"
                title="Buscar o ejecutar comando (Ctrl + K)"
              >
                <Search className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden md:inline text-slate-400">Buscar...</span>
                <kbd className="hidden lg:inline-block px-1.5 py-0.5 text-[10px] font-mono rounded bg-black/20 border border-white/10 text-slate-400">
                  Ctrl K
                </kbd>
              </button>

              {/* Toggle Tema Dual (Claro Jira / Oscuro Linear) */}
              <button
                type="button"
                onClick={toggleTheme}
                className="p-1.5 sm:p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition border border-white/10 active:scale-95"
                title={theme === 'dark' ? 'Cambiar a Tema Claro (estilo Jira)' : 'Cambiar a Tema Oscuro (Linear)'}
                aria-label="Cambiar tema"
              >
                {theme === 'dark' ? (
                  <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />
                ) : (
                  <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-600" />
                )}
              </button>

              {/* Botón Guía Rápida */}
              <button
                onClick={() => setGuiaModalOpen(true)}
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white text-xs font-medium transition flex items-center gap-1.5 border border-white/10 active:scale-95"
                title="Guía del Flujo Contractual"
              >
                <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Guía de Flujo</span>
              </button>

              {/* Ficha de Usuario Compacta (Ancho fijo reservado para cero parpadeo) */}
              <div className="flex items-center gap-2 pl-2 sm:pl-3 border-l border-white/10 min-w-[140px]">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white/10 text-amber-400 border border-white/10 flex items-center justify-center font-bold text-xs shrink-0">
                  {userInitials || <User className="w-3.5 h-3.5 text-slate-400" />}
                </div>
                <div className="hidden md:block text-left min-w-0">
                  {displayName ? (
                    <>
                      <p className="font-semibold text-white text-xs leading-tight truncate max-w-[130px] xl:max-w-[170px]">
                        {displayName}
                      </p>
                      <span className="text-[10px] text-amber-300/80 block truncate max-w-[130px] xl:max-w-[170px]">
                        {displayRole}
                      </span>
                    </>
                  ) : (
                    <div className="space-y-1 py-0.5">
                      <div className="w-20 h-2.5 bg-white/10 rounded animate-pulse" />
                      <div className="w-14 h-2 bg-white/10 rounded animate-pulse" />
                    </div>
                  )}
                </div>
              </div>

              {/* Logout */}
              <button
                onClick={handleDefaultLogout}
                className="p-1.5 sm:p-2 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition border border-white/10 shrink-0"
                title="Cerrar sesión"
              >
                <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>

              {/* Menú Móvil Botón (< lg) */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden p-1.5 rounded-lg bg-white/5 text-white border border-white/10 transition active:scale-95"
                aria-label="Abrir menú"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* NIVEL 2: Pestañas de Navegación Fluidas (Opcional, desactivado por defecto para dar protagonismo al Sidebar Global) */}
        {!hideNavTabs && (
          <div className="bg-[#181B22] border-b border-white/10 shadow-sm backdrop-blur-md">
            <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-11 flex items-center justify-between">
              
              {/* Navegación de Pestañas con Scroll Horizontal Táctil Automático */}
              <nav className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] py-1 w-full">
                {coreNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`px-3 py-1.5 rounded-lg text-xs transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-gradient-to-r from-upt-gold to-amber-400 text-slate-950 font-bold shadow-xs'
                          : 'text-slate-300 hover:text-white hover:bg-white/10 border border-transparent font-medium'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-slate-950 stroke-[2.5]' : 'text-slate-400'}`} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}

                {/* Acceso para Administrador: Personal */}
                {isAdmin && (
                  <Link
                    href="/usuarios"
                    className={`px-3 py-1.5 rounded-lg text-xs transition flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      pathname.startsWith('/usuarios')
                        ? 'bg-gradient-to-r from-upt-gold to-amber-400 text-slate-950 font-bold shadow-xs'
                        : 'text-slate-300 hover:text-white hover:bg-white/10 border border-transparent font-medium'
                    }`}
                  >
                    <Users className={`w-3.5 h-3.5 shrink-0 ${pathname.startsWith('/usuarios') ? 'text-slate-950 stroke-[2.5]' : 'text-amber-400'}`} />
                    <span>Personal</span>
                  </Link>
                )}

                {/* Menú de Más Herramientas Técnicas */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setDropdownHerramientas(!dropdownHerramientas)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1 whitespace-nowrap ${
                      secondaryNavItems.some((s) => pathname.startsWith(s.href))
                        ? 'bg-gradient-to-r from-upt-gold to-amber-400 text-slate-950 font-bold shadow-xs'
                        : 'text-slate-300 hover:text-white hover:bg-white/10 border border-transparent'
                    }`}
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${secondaryNavItems.some((s) => pathname.startsWith(s.href)) ? 'text-slate-950' : 'text-amber-400'}`} />
                    <span>Herramientas</span>
                    <ChevronDown className="w-3 h-3 text-slate-400" />
                  </button>

                  {dropdownHerramientas && (
                    <>
                      <div className="fixed inset-0 z-30" onClick={() => setDropdownHerramientas(false)} />
                      <div className="absolute left-0 mt-1.5 w-52 bg-[#1A1D25] border border-white/15 rounded-xl shadow-2xl py-1.5 z-40 text-xs animate-in fade-in zoom-in-95 duration-100">
                        {secondaryNavItems.map((item) => {
                          const Icon = item.icon;
                          const isActive = pathname.startsWith(item.href);
                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              onClick={() => setDropdownHerramientas(false)}
                              className={`flex items-center gap-2.5 px-3 py-2 transition ${
                                isActive
                                  ? 'bg-white/15 text-upt-gold font-bold'
                                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5 text-amber-400" />
                              <span>{item.fullLabel || item.label}</span>
                            </Link>
                          );
                        })}

                        {(isAdmin || user?.rol === 'APROBADOR') && (
                          <>
                            <div className="my-1 border-t border-white/10" />
                            {isAdmin && (
                              <Link
                                href="/auditoria"
                                onClick={() => setDropdownHerramientas(false)}
                                className={`flex items-center gap-2.5 px-3 py-2 transition ${
                                  pathname.startsWith('/auditoria')
                                    ? 'bg-white/15 text-upt-gold font-bold'
                                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                                }`}
                              >
                                <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                                <span>Auditoría de Logs (RNF-10)</span>
                              </Link>
                            )}
                            <Link
                              href="/reportes"
                              onClick={() => setDropdownHerramientas(false)}
                              className={`flex items-center gap-2.5 px-3 py-2 transition ${
                                pathname.startsWith('/reportes')
                                  ? 'bg-white/15 text-upt-gold font-bold'
                                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
                              }`}
                            >
                              <FileCheck2 className="w-3.5 h-3.5 text-amber-400" />
                              <span>Reportes Oficiales</span>
                            </Link>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </nav>
            </div>
          </div>
        )}
      </header>

      {/* Drawer Lateral Móvil */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />

          <div className="fixed top-0 right-0 bottom-0 w-72 max-w-[85vw] bg-[#181B22] border-l border-white/10 text-slate-100 shadow-2xl flex flex-col z-50 animate-in slide-in-from-right duration-150">
            {/* Header del Drawer Móvil */}
            <div className="p-4 border-b border-white/10 flex items-center justify-between bg-[#13151A] text-white">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-amber-400">
                  <ShieldCheck className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="font-bold text-xs text-white leading-tight">Menú de Trabajo</h3>
                  <span className="text-[10px] text-amber-300 uppercase">{user?.rubro || 'SISTEMA'}</span>
                </div>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Ficha de Usuario en Móvil */}
            <div className="p-4 bg-white/5 border-b border-white/10 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-white/10 text-amber-400 border border-white/10 flex items-center justify-center font-bold text-xs shrink-0">
                {userInitials || <User className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <p className="font-bold text-xs text-white truncate">{displayName || 'Usuario SGCS'}</p>
                <span className="text-[10px] text-amber-300/80 block truncate">{displayRole}</span>
              </div>
            </div>

            {/* Selector de Proyecto Activo en Móvil */}
            <div className="px-4 py-3 border-b border-white/10 bg-[#14161E] space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <FolderGit2 className="w-3.5 h-3.5 text-amber-400" />
                <span>Proyecto Activo</span>
              </label>
              <select
                disabled={proyectosLoading}
                value={selectedProyectoId}
                onChange={(e) => {
                  setSelectedProyectoId(e.target.value);
                  setMobileMenuOpen(false);
                }}
                className="w-full px-3 py-2 rounded-xl bg-[#1A1D25] border border-white/10 text-xs font-semibold text-white focus:outline-none focus:border-amber-400/50 transition cursor-pointer disabled:opacity-60"
              >
                <option value="" className="bg-[#1A1D25] text-white">
                  Todos los proyectos
                </option>
                {proyectos.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#1A1D25] text-white">
                    {p.codigo} — {p.nombre} ({p.metodologia})
                  </option>
                ))}
              </select>
            </div>

            {/* Lista de Enlaces en Móvil */}
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Módulos Principales
              </div>

              {coreNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl text-xs font-medium transition ${
                      isActive
                        ? 'bg-gradient-to-r from-upt-gold to-amber-400 text-slate-950 font-bold shadow-xs'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? 'text-slate-950 stroke-[2.5]' : 'text-slate-400'}`} />
                    <span className="truncate">{item.fullLabel || item.label}</span>
                  </Link>
                );
              })}

              <div className="px-2 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Herramientas Técnicas
              </div>

              {secondaryNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl text-xs font-medium transition ${
                      isActive
                        ? 'bg-gradient-to-r from-upt-gold to-amber-400 text-slate-950 font-bold shadow-xs'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? 'text-slate-950 stroke-[2.5]' : 'text-amber-400'}`} />
                    <span className="truncate">{item.fullLabel || item.label}</span>
                  </Link>
                );
              })}

              {isAdmin && (
                <>
                  <div className="px-2 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Administración
                  </div>
                  <Link
                    href="/usuarios"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl text-xs font-medium transition ${
                      pathname.startsWith('/usuarios')
                        ? 'bg-gradient-to-r from-upt-gold to-amber-400 text-slate-950 font-bold shadow-xs'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Users className={`w-4 h-4 ${pathname.startsWith('/usuarios') ? 'text-slate-950 stroke-[2.5]' : 'text-amber-400'}`} />
                    <span>Personal y Roles</span>
                  </Link>
                </>
              )}
            </div>

            {/* Footer del Drawer */}
            <div className="p-3 border-t border-white/10 bg-[#13151A] space-y-2">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setGuiaModalOpen(true);
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 font-semibold text-xs flex items-center justify-center gap-2 border border-white/10 transition"
              >
                <HelpCircle className="w-4 h-4 text-amber-400" />
                <span>¿Cómo funciona el sistema?</span>
              </button>

              <button
                onClick={handleDefaultLogout}
                className="w-full py-2.5 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 font-semibold text-xs flex items-center justify-center gap-2 border border-rose-500/20 transition"
              >
                <LogOut className="w-4 h-4" />
                <span>Cerrar Sesión</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Guiado de 5 Pasos */}
      <GuiaFlujoModal isOpen={guiaModalOpen} onClose={() => setGuiaModalOpen(false)} rubro={user?.rubro} />

      {/* Paleta de Comandos Global (Ctrl + K) */}
      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} user={user} />

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </>
  );
}
