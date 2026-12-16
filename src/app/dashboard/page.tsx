'use client';

import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { fetcher } from '@/lib/fetcher';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle,
  ShieldAlert,
  X,
  ArrowRight,
  Loader2,
  Clock,
  CheckSquare,
  FileCheck2,
  GitPullRequest,
} from 'lucide-react';
import { toDateInputString } from '@/lib/date-range';
import GuiaFlujoModal from '@/components/GuiaFlujoModal';
import AgendarReunionModal from '@/components/AgendarReunionModal';
import AppShell from '@/components/AppShell';
import ModalCrearProyecto from '@/components/ModalCrearProyecto';
import ClickUpWorkspace from '@/components/workspace/ClickUpWorkspace';
import { useActiveProject } from '@/components/ProjectContext';

interface UserData {
  userId: string;
  nombreCompleto: string;
  email: string;
  rol: string;
  organizacionNombre: string;
  rubro: string;
  isSupervising?: boolean;
  originalOrgNombre?: string;
  cargo?: string | null;
}

interface BloqueoActivo {
  id: string;
  detalle_bloqueo: string;
  created_at: string;
  proyecto: { codigo: string; nombre: string };
  usuario: { nombre_completo: string };
}

interface UsuarioItem {
  id: string;
  nombre_completo: string;
  email: string;
  rol: string;
  cargo?: string | null;
}

function DashboardContent({ user }: { user: UserData | null }) {
  const {
    proyectos,
    selectedProyectoId,
    setSelectedProyectoId,
    refreshProyectos,
    isLoading: loadingProyectos,
  } = useActiveProject();

  const [alertaRestringido, setAlertaRestringido] = useState(false);
  const [moduloRestringido, setModuloRestringido] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('error_acceso') === 'restringido') {
        setAlertaRestringido(true);
        setModuloRestringido(params.get('modulo') || 'solicitado');
      }
    }
  }, []);

  const [totalEcs, setTotalEcs] = useState<number>(0);
  const [versionesPendientes, setVersionesPendientes] = useState<number>(0);
  const [lineasVigentes, setLineasVigentes] = useState<number>(0);
  const [rfcPendientes, setRfcPendientes] = useState<number>(0);
  const [entregablesUrgentes, setEntregablesUrgentes] = useState<{ vencidos: number; porVencer: number }>({
    vencidos: 0,
    porVencer: 0,
  });
  const [asignacionesPendientes, setAsignacionesPendientes] = useState<number>(0);
  const [bloqueosActivos, setBloqueosActivos] = useState<BloqueoActivo[]>([]);

  const [usuarios, setUsuarios] = useState<UsuarioItem[]>([]);
  const [agendarModalOpen, setAgendarModalOpen] = useState(false);
  const [crearProyectoModalOpen, setCrearProyectoModalOpen] = useState(false);
  const [guiaModalOpen, setGuiaModalOpen] = useState(false);

  const ecsUrl = selectedProyectoId ? `/api/ecs?proyectoId=${selectedProyectoId}` : '/api/ecs';
  const cambiosUrl = selectedProyectoId ? `/api/cambios?proyectoId=${selectedProyectoId}` : '/api/cambios';

  const { data: dataEcs } = useSWR(ecsUrl, fetcher, { revalidateOnFocus: false });
  const { data: dataLb } = useSWR('/api/lineas-base', fetcher, { revalidateOnFocus: false });
  const { data: dataRfc } = useSWR(cambiosUrl, fetcher, { revalidateOnFocus: false });
  const { data: dataBloqueos } = useSWR('/api/bitacora/bloqueos-activos', fetcher, { revalidateOnFocus: false });
  const { data: dataAux, mutate: mutateAux } = useSWR('/api/auxiliares', fetcher, { revalidateOnFocus: false });

  const isInitialLoading = !user || !dataEcs || !dataAux || (loadingProyectos && proyectos.length === 0);

  useEffect(() => {
    if (dataEcs?.success && Array.isArray(dataEcs.data)) {
      setTotalEcs(dataEcs.data.length);
      let pendientes = 0;
      let vencidos = 0;
      let porVencer = 0;
      let porAceptar = 0;

      const hoy = toDateInputString(new Date());
      const en3Dias = toDateInputString(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000));

      dataEcs.data.forEach((ecs: any) => {
        const ultimaVersion = Array.isArray(ecs.versiones) ? ecs.versiones[0] : null;
        if (Array.isArray(ecs.versiones)) {
          ecs.versiones.forEach((v: any) => {
            if (v.estado === 'PENDIENTE') pendientes++;
          });
        }
        if (ecs.fecha_limite && ultimaVersion?.estado !== 'APROBADA') {
          const fl = toDateInputString(ecs.fecha_limite);
          if (fl && fl < hoy) vencidos++;
          else if (fl && fl <= en3Dias) porVencer++;
        }
        if (Array.isArray(ecs.actividades_cronograma)) {
          const tienePendiente = ecs.actividades_cronograma.some(
            (a: any) => a.estado_asignacion === 'PENDIENTE_ACEPTACION'
          );
          if (tienePendiente) porAceptar++;
        }
      });

      setVersionesPendientes(pendientes);
      setEntregablesUrgentes({ vencidos, porVencer });
      setAsignacionesPendientes(porAceptar);
    }
  }, [dataEcs]);

  useEffect(() => {
    if (dataLb?.success && Array.isArray(dataLb.data)) {
      const vigentes = dataLb.data.filter((lb: any) => lb.estado === 'VIGENTE').length;
      setLineasVigentes(vigentes);
    }
  }, [dataLb]);

  useEffect(() => {
    if (dataRfc?.success && Array.isArray(dataRfc.data)) {
      const pendientes = dataRfc.data.filter(
        (r: any) => r.estado === 'PENDIENTE_EVALUACION' || r.estado === 'EN_EVALUACION'
      ).length;
      setRfcPendientes(pendientes);
    }
  }, [dataRfc]);

  useEffect(() => {
    if (dataBloqueos?.success && Array.isArray(dataBloqueos.data)) {
      setBloqueosActivos(dataBloqueos.data);
    }
  }, [dataBloqueos]);

  useEffect(() => {
    if (dataAux?.success && Array.isArray(dataAux.data.usuarios)) {
      setUsuarios(dataAux.data.usuarios);
    }
  }, [dataAux]);

  return (
    <>
      <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-4 space-y-3">
        {/* Banner de Alerta de Acceso Restringido */}
        {alertaRestringido && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
              <span>
                <strong>Acceso restringido:</strong> El módulo <span className="font-mono">{moduloRestringido}</span> requiere permisos de Jefatura o Aprobador.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setAlertaRestringido(false)}
              className="p-1 rounded-md hover:bg-white/10 text-slate-400"
              aria-label="Cerrar alerta"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Banner compacto de Bloqueos Activos en Campo */}
        {bloqueosActivos.length > 0 && (
          <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 text-xs">
              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>
                <strong className="text-rose-500">{bloqueosActivos.length} bloqueo(s) operativo(s) activo(s):</strong>{' '}
                <span className="text-slate-400">
                  {bloqueosActivos[0]?.proyecto?.codigo} — {bloqueosActivos[0]?.detalle_bloqueo}
                </span>
              </span>
            </div>
            <Link
              href="/bitacora"
              className="inline-flex items-center gap-1 text-xs font-bold text-rose-500 hover:underline shrink-0"
            >
              Revisar en Bitácora <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* Tarjetas de Alertas Accionables por Rol */}
        {(() => {
          const esRevisor = ['SUPERADMIN', 'ADMINISTRADOR', 'APROBADOR'].includes(user?.rol || '');
          const totalUrgentes = entregablesUrgentes.vencidos + entregablesUrgentes.porVencer;
          const hayAlertas =
            asignacionesPendientes > 0 ||
            totalUrgentes > 0 ||
            (esRevisor && (versionesPendientes > 0 || rfcPendientes > 0));

          if (isInitialLoading || !hayAlertas) return null;

          return (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {asignacionesPendientes > 0 && (
                <Link
                  href="/cronograma"
                  className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/25 hover:border-sky-400/50 transition flex items-center justify-between gap-2 group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CheckSquare className="w-4 h-4 text-sky-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {asignacionesPendientes} asignación(es) por aceptar
                      </p>
                      <p className="text-[11px] text-sky-300/80 truncate">Ir a Cronograma / Bandeja</p>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-sky-400 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              )}

              {totalUrgentes > 0 && (
                <Link
                  href="/ecs"
                  className={`p-3 rounded-xl border transition flex items-center justify-between gap-2 group ${
                    entregablesUrgentes.vencidos > 0
                      ? 'bg-rose-500/10 border-rose-500/30 hover:border-rose-400/60'
                      : 'bg-amber-500/10 border-amber-500/25 hover:border-amber-400/50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Clock
                      className={`w-4 h-4 shrink-0 ${
                        entregablesUrgentes.vencidos > 0 ? 'text-rose-400' : 'text-amber-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {entregablesUrgentes.vencidos > 0
                          ? `${entregablesUrgentes.vencidos} entregable(s) vencido(s)`
                          : `${entregablesUrgentes.porVencer} por vencer (≤3 días)`}
                      </p>
                      <p className="text-[11px] text-slate-300/80 truncate">Revisar fechas en ECS</p>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-300 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              )}

              {esRevisor && versionesPendientes > 0 && (
                <Link
                  href="/aprobaciones"
                  className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 hover:border-amber-400/50 transition flex items-center justify-between gap-2 group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileCheck2 className="w-4 h-4 text-amber-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {versionesPendientes} versión(es) por aprobar
                      </p>
                      <p className="text-[11px] text-amber-300/80 truncate">Ir a Aprobaciones</p>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-amber-400 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              )}

              {esRevisor && rfcPendientes > 0 && (
                <Link
                  href="/cambios"
                  className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/25 hover:border-indigo-400/50 transition flex items-center justify-between gap-2 group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <GitPullRequest className="w-4 h-4 text-indigo-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {rfcPendientes} RFC(s) por dictaminar
                      </p>
                      <p className="text-[11px] text-indigo-300/80 truncate">Ir a Cambios (RFC)</p>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-indigo-400 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              )}
            </div>
          );
        })()}

        {/* Router Visual por Metodología (RUP / SCRUM) */}
        {isInitialLoading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
            <span>Cargando espacio de trabajo SGCS...</span>
          </div>
        ) : (
          <ClickUpWorkspace
            user={user}
            proyectos={proyectos}
            selectedProyectoId={selectedProyectoId}
            stats={{
              totalEcs,
              versionesPendientes,
              lineasVigentes,
              rfcPendientes,
              bloqueosActivos: bloqueosActivos.length,
            }}
            onOpenCrearProyecto={() => setCrearProyectoModalOpen(true)}
            onOpenAgendarReunion={() => setAgendarModalOpen(true)}
          />
        )}
      </div>

      {/* Modal Guía Rápida */}
      <GuiaFlujoModal isOpen={guiaModalOpen} onClose={() => setGuiaModalOpen(false)} rubro={user?.rubro} />

      {/* Modal Agendar Reunión Directa */}
      <AgendarReunionModal
        isOpen={agendarModalOpen}
        onClose={() => setAgendarModalOpen(false)}
        onSuccess={() => {
          mutateAux();
        }}
        initialProyectoId={selectedProyectoId}
        initialFecha={toDateInputString(new Date())}
        proyectos={proyectos}
        usuarios={usuarios}
        currentUserId={user?.userId}
      />

      {/* Modal Registrar Nuevo Proyecto / Metodología */}
      <ModalCrearProyecto
        isOpen={crearProyectoModalOpen}
        onClose={() => setCrearProyectoModalOpen(false)}
        rubro={user?.rubro}
        onProyectoCreado={async (nuevo) => {
          await refreshProyectos();
          setSelectedProyectoId(nuevo.id);
          mutateAux();
        }}
      />
    </>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserData | null>(null);

  const { data: dataMe, error: errorMe } = useSWR('/api/auth/me', fetcher, { revalidateOnFocus: false });

  useEffect(() => {
    if (dataMe) {
      if (dataMe.success) {
        setUser(dataMe.data.user);
      } else {
        router.push('/login');
      }
    }
    if (errorMe) {
      router.push('/login');
    }
  }, [dataMe, errorMe, router]);

  const handleLogout = async () => {
    try {
      localStorage.removeItem('sgcs_session_user');
    } catch {}
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      window.location.href = '/login';
    }
  };

  return (
    <AppShell user={user} onLogout={handleLogout}>
      <DashboardContent user={user} />
    </AppShell>
  );
}
