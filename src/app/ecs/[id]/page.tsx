'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { getTerminologia } from '@/lib/terminologia';
import { toDateInputString, validateWithinProjectRange } from '@/lib/date-range';
import { ConfirmDialog, ToastBanner, ToastState } from '@/components/UiFeedback';
import { 
  ShieldCheck, 
  ArrowLeft, 
  Layers, 
  FileText, 
  Plus, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  ExternalLink, 
  Edit3, 
  User, 
  UserCheck,
  Upload,
  Calendar, 
  AlertCircle,
  Loader2,
  Check,
  X,
  Lock,
  GitPullRequest
} from 'lucide-react';

interface VersionItem {
  id: string;
  numero_version: string;
  descripcion: string;
  archivo_url: string | null;
  estado: string;
  fecha_aprobacion: string | null;
  created_at: string;
  autor: { id: string; nombre_completo: string; email: string };
  aprobador: { id: string; nombre_completo: string; email: string } | null;
}

interface EcsDetail {
  id: string;
  codigo: string;
  nombre: string;
  tipo: string;
  descripcion: string | null;
  ubicacion: string;
  fecha_limite?: string | null;
  proyecto: {
    id: string;
    codigo: string;
    nombre: string;
    fecha_inicio?: string | null;
    fecha_estimada_fin?: string | null;
  };
  responsable: { id: string; nombre_completo: string; email: string };
  versiones: VersionItem[];
  control_configuracion?: {
    congelado: boolean;
    linea_base_vigente: { id: string; codigo: string; nombre: string } | null;
    rfc_aprobado: { id: string; codigo: string; descripcion: string } | null;
    bloqueado_para_cambios: boolean;
  };
}

export default function EcsDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [ecs, setEcs] = useState<EcsDetail | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [currentUserRole, setCurrentUserRole] = useState<string>('');
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [rubro, setRubro] = useState<string>('SOFTWARE');
  const [loading, setLoading] = useState(true);

  // Modal nueva versión
  const [modalVersionOpen, setModalVersionOpen] = useState(false);
  const [numeroVersion, setNumeroVersion] = useState('');
  const [descVersion, setDescVersion] = useState('');
  const [archivoUrl, setArchivoUrl] = useState('');
  const [savingVersion, setSavingVersion] = useState(false);
  const [versionError, setVersionError] = useState<string | null>(null);

  // Modal editar ECS
  const [modalEditOpen, setModalEditOpen] = useState(false);
  const [editNombre, setEditNombre] = useState('');
  const [editDescripcion, setEditDescripcion] = useState('');
  const [editUbicacion, setEditUbicacion] = useState('');
  const [editFechaLimite, setEditFechaLimite] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [toast, setToast] = useState<ToastState | null>(null);
  const [confirmDecision, setConfirmDecision] = useState<{
    versionId: string;
    decision: 'APROBAR' | 'RECHAZAR';
  } | null>(null);
  const [processingDecision, setProcessingDecision] = useState(false);

  const loadDetail = async () => {
    setLoading(true);
    try {
      const [resEcs, resMe] = await Promise.all([
        fetch(`/api/ecs/${params.id}`),
        fetch('/api/auth/me'),
      ]);

      const dataEcs = await resEcs.json();
      const dataMe = await resMe.json();

      if (dataEcs.success) {
        setEcs(dataEcs.data);
        setEditNombre(dataEcs.data.nombre);
        setEditDescripcion(dataEcs.data.descripcion || '');
        setEditUbicacion(dataEcs.data.ubicacion);
        setEditFechaLimite(toDateInputString(dataEcs.data.fecha_limite));
      }
      if (dataMe.success) {
        const u = dataMe.data?.user || dataMe.user;
        setCurrentUser(u);
        setCurrentUserRole(u?.rol || '');
        setCurrentUserId(u?.userId || u?.id || '');
        if (u?.rubro) {
          setRubro(u.rubro);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [params.id]);

  const handleCreateVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    setVersionError(null);
    setSavingVersion(true);

    try {
      const res = await fetch(`/api/ecs/${params.id}/versiones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          numero_version: numeroVersion,
          descripcion: descVersion,
          archivo_url: archivoUrl,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        const errorDetail =
          data.message ||
          data.errors?.archivo_url?._errors?.[0] ||
          data.errors?.descripcion?._errors?.[0] ||
          data.errors?.numero_version?._errors?.[0] ||
          'Error al registrar la versión';
        setVersionError(errorDetail);
        setSavingVersion(false);
        return;
      }

      setModalVersionOpen(false);
      setNumeroVersion('');
      setDescVersion('');
      setArchivoUrl('');
      loadDetail();
    } catch {
      setVersionError('Error al conectar con el servidor');
    } finally {
      setSavingVersion(false);
    }
  };

  const handleDictaminarVersion = (versionId: string, decision: 'APROBAR' | 'RECHAZAR') => {
    setConfirmDecision({ versionId, decision });
  };

  const executeDictaminarVersion = async () => {
    if (!confirmDecision) return;
    setProcessingDecision(true);

    try {
      const res = await fetch(`/api/ecs/${params.id}/versiones/${confirmDecision.versionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: confirmDecision.decision }),
      });

      const data = await res.json();
      if (data.success) {
        setToast({
          type: 'success',
          message: `Versión ${confirmDecision.decision === 'APROBAR' ? 'aprobada' : 'rechazada'} formalmente.`,
        });
        setConfirmDecision(null);
        loadDetail();
      } else {
        setToast({ type: 'error', message: data.message || 'No se pudo dictaminar la versión' });
      }
    } catch {
      setToast({ type: 'error', message: 'Error al dictaminar versión' });
    } finally {
      setProcessingDecision(false);
    }
  };

  const handleUpdateEcs = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError(null);

    if (editFechaLimite && ecs?.proyecto) {
      const rangoError = validateWithinProjectRange({
        end: editFechaLimite,
        projectStart: ecs.proyecto.fecha_inicio,
        projectEnd: ecs.proyecto.fecha_estimada_fin,
        entityLabel: 'el entregable',
      });
      if (rangoError) {
        setEditError(rangoError);
        return;
      }
    }

    setSavingEdit(true);

    try {
      const res = await fetch(`/api/ecs/${params.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: editNombre,
          descripcion: editDescripcion,
          ubicacion: editUbicacion,
          fecha_limite: editFechaLimite || null,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setModalEditOpen(false);
        setToast({ type: 'success', message: 'Datos del entregable actualizados.' });
        loadDetail();
      } else {
        setEditError(data.message || 'No se pudo actualizar el entregable');
      }
    } catch {
      setEditError('Error al conectar con el servidor');
    } finally {
      setSavingEdit(false);
    }
  };

  const canApprove = ['SUPERADMIN', 'ADMINISTRADOR', 'APROBADOR'].includes(currentUserRole);
  const canEditOrUpload = Boolean(ecs && (canApprove || ecs.responsable?.id === currentUserId));
  const terminologia = getTerminologia(rubro);
  const controlConfig = ecs?.control_configuracion;
  const isFrozenBlocked = Boolean(controlConfig?.bloqueado_para_cambios);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#13151A]">
        <div className="text-center space-y-2">
          <Loader2 className="w-8 h-8 animate-spin text-amber-400 mx-auto" />
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Cargando expediente técnico del entregable...
          </p>
        </div>
      </div>
    );
  }

  if (!ecs) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#13151A] p-4 text-center">
        <div className="p-8 rounded-2xl bg-[#1A1D25] border border-white/10 max-w-md w-full space-y-4">
          <AlertCircle className="w-10 h-10 text-rose-400 mx-auto" />
          <h2 className="text-base font-bold text-white">Elemento de Configuración no encontrado</h2>
          <p className="text-xs text-slate-400">El entregable solicitado no existe o no tiene permisos para visualizarlo.</p>
          <Link
            href="/ecs"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-upt-gold to-amber-400 text-slate-950 font-bold text-xs shadow-md transition"
          >
            <ArrowLeft className="w-4 h-4" /> Volver al catálogo
          </Link>
        </div>
      </div>
    );
  }

  return (
    <AppShell user={currentUser}>
      {/* Sub-Header Nivel 3 y Acciones del Entregable */}
      <div className="bg-[#16181D] border-b border-white/10 sticky top-14 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/ecs"
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-amber-400 transition border border-white/10 shrink-0"
              title="Volver al Catálogo ECS"
            >
              <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-bold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 shrink-0">
                  {ecs.codigo}
                </span>
                <span className="font-bold text-sm sm:text-base tracking-tight truncate text-white">
                  {ecs.nombre}
                </span>
              </div>
              <span className="text-[11px] text-slate-400 block truncate">
                Expediente de versiones y dictamen técnico oficial
              </span>
            </div>
          </div>

          {canEditOrUpload && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                disabled={isFrozenBlocked}
                onClick={() => {
                  if (isFrozenBlocked) return;
                  setEditError(null);
                  setEditFechaLimite(toDateInputString(ecs.fecha_limite));
                  setModalEditOpen(true);
                }}
                title={
                  isFrozenBlocked
                    ? `Congelado en Línea Base ${controlConfig?.linea_base_vigente?.codigo}. Requiere un RFC aprobado.`
                    : 'Editar datos del entregable'
                }
                className={`px-3 py-1.5 rounded-xl font-semibold text-xs transition flex items-center gap-1.5 border ${
                  isFrozenBlocked
                    ? 'bg-white/5 text-slate-500 border-white/5 cursor-not-allowed opacity-60'
                    : 'bg-white/5 hover:bg-white/10 text-slate-200 border-white/10'
                }`}
              >
                {isFrozenBlocked ? (
                  <Lock className="w-3.5 h-3.5 text-slate-500" />
                ) : (
                  <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                )}
                <span>Editar Datos</span>
              </button>
              <button
                disabled={isFrozenBlocked}
                onClick={() => {
                  if (!isFrozenBlocked) setModalVersionOpen(true);
                }}
                title={
                  isFrozenBlocked
                    ? `Congelado en Línea Base ${controlConfig?.linea_base_vigente?.codigo}. Requiere un RFC aprobado.`
                    : 'Registrar nueva versión'
                }
                className={`px-4 py-1.5 rounded-xl font-bold text-xs shadow-md transition flex items-center gap-1.5 ${
                  isFrozenBlocked
                    ? 'bg-white/10 text-slate-400 border border-white/10 cursor-not-allowed'
                    : 'bg-gradient-to-r from-upt-gold to-amber-400 hover:brightness-110 text-slate-950 active:scale-95'
                }`}
              >
                {isFrozenBlocked ? (
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <Plus className="w-4 h-4 text-slate-950 stroke-[3]" />
                )}
                <span>{isFrozenBlocked ? 'Congelado (RFC requerido)' : 'Nueva Versión'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex-1 w-full space-y-6">
        {controlConfig?.congelado && isFrozenBlocked && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/30">
                <Lock className="w-4 h-4" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs sm:text-sm font-black text-amber-200">
                  Entregable Congelado en Línea Base ({controlConfig.linea_base_vigente?.codigo})
                </p>
                <p className="text-[11px] sm:text-xs text-slate-300">
                  Forma parte de la línea base vigente <strong>{controlConfig.linea_base_vigente?.nombre}</strong>. Para editar datos o subir una nueva versión, primero debe emitirse y aprobarse una Solicitud de Cambio (RFC).
                </p>
              </div>
            </div>
            <Link
              href="/cambios/nueva"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition shrink-0"
            >
              <GitPullRequest className="w-3.5 h-3.5" />
              <span>Solicitar Cambio (RFC)</span>
            </Link>
          </div>
        )}

        {controlConfig?.congelado && !isFrozenBlocked && controlConfig.rfc_aprobado && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 sm:p-5 flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/30">
              <GitPullRequest className="w-4 h-4" />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs sm:text-sm font-black text-emerald-200">
                Cambio Autorizado por {controlConfig.rfc_aprobado.codigo}
              </p>
              <p className="text-[11px] sm:text-xs text-slate-300">
                Aunque este entregable pertenece a la Línea Base <strong>{controlConfig.linea_base_vigente?.codigo}</strong>, cuenta con un RFC aprobado pendiente de implementación. Ya puedes registrar la nueva versión autorizada.
              </p>
            </div>
          </div>
        )}

        {/* Ficha Resumen del ECS */}
        <div className="bg-[#1A1D25] rounded-2xl p-6 border border-white/10 shadow-md">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tipo de Elemento</p>
              <p className="text-sm font-bold text-white mt-1">{ecs.tipo}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Proyecto Asociado</p>
              <p className="text-sm font-bold text-white mt-1">{ecs.proyecto.nombre}</p>
              <span className="font-mono text-[10px] text-amber-300/80">{ecs.proyecto.codigo}</span>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Responsable Técnico</p>
              <p className="text-sm font-bold text-white mt-1">{ecs.responsable.nombre_completo}</p>
              <span className="text-[11px] text-slate-400">{ecs.responsable.email}</span>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Fecha Límite</p>
              {ecs.fecha_limite ? (() => {
                const fl = toDateInputString(ecs.fecha_limite);
                const hoy = toDateInputString(new Date());
                const vencida = fl && fl < hoy;
                return (
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg border mt-1.5 ${
                      vencida
                        ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                        : 'bg-amber-500/10 text-amber-300 border-amber-500/20'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>{fl}</span>
                  </span>
                );
              })() : (
                <p className="text-xs text-slate-500 italic mt-1.5">Sin límite definido</p>
              )}
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Ubicación / Repo</p>
              <a
                href={ecs.ubicacion.startsWith('http') ? ecs.ubicacion : '#'}
                target={ecs.ubicacion.startsWith('http') ? '_blank' : '_self'}
                rel="noopener noreferrer"
                className="text-xs font-semibold text-amber-400 hover:underline mt-1 flex items-center gap-1 truncate"
              >
                <span className="truncate">{ecs.ubicacion}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
          </div>

          {ecs.descripcion && (
            <div className="mt-4 pt-4 border-t border-white/10">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Descripción del Artefacto</p>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">{ecs.descripcion}</p>
            </div>
          )}
        </div>

        {/* Banner Guiado para el Responsable Asignado */}
        {ecs.responsable?.id === currentUserId && (
          <div className="bg-[#16181D] rounded-2xl p-5 border border-amber-500/30 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0 shadow-sm">
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-white flex items-center gap-2">
                  <span>Eres el Responsable Técnico de este entregable</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    A tu cargo
                  </span>
                </p>
                <p className="text-xs text-slate-300 mt-0.5">
                  {ecs.versiones.length === 0
                    ? 'Aún no has registrado tu primera versión. Haz clic en "Registrar Versión 1.0.0" para entregar tus planos o documentos iniciales.'
                    : 'Tus entregas están registradas en el historial. Puedes proponer nuevas revisiones cuando realices modificaciones.'}
                </p>
              </div>
            </div>
            {ecs.versiones.length === 0 && (
              <button
                onClick={() => setModalVersionOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-upt-gold to-amber-400 hover:brightness-110 text-slate-950 font-bold text-xs shadow-sm transition active:scale-95 shrink-0 flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5 text-slate-950" />
                <span>Registrar Versión 1.0.0</span>
              </button>
            )}
          </div>
        )}

        {/* Historial de Versiones (RF-07, RF-08) */}
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-lg font-bold text-white">Historial y Dictamen de Versiones</h2>
              <p className="text-xs text-slate-400">
                Solo las versiones aprobadas pueden formar parte de una Línea Base formal (RF-09).
              </p>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-xl bg-white/5 border border-white/10 text-slate-300">
              Total: {ecs.versiones.length} versiones
            </span>
          </div>

          {ecs.versiones.length === 0 ? (
            <div className="bg-[#1A1D25] rounded-2xl border border-dashed border-white/20 p-10 text-center">
              <p className="text-sm font-bold text-white">Este ECS no cuenta con versiones registradas</p>
              <p className="text-xs text-slate-400 mt-1">Registra la versión inicial (ej. 1.0.0) para empezar.</p>
              <button
                onClick={() => setModalVersionOpen(true)}
                className="mt-4 px-4 py-2 rounded-xl bg-gradient-to-r from-upt-gold to-amber-400 hover:brightness-110 text-slate-950 font-bold text-xs transition"
              >
                Registrar Versión 1.0.0
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {ecs.versiones.map((v, idx) => {
                const versionLabel = /^v/i.test(v.numero_version)
                  ? v.numero_version
                  : `v${v.numero_version}`;
                const esUrlExterna = Boolean(v.archivo_url && /^https?:\/\//i.test(v.archivo_url));

                return (
                  <div
                    key={v.id}
                    className={`bg-[#1A1D25] rounded-2xl p-5 sm:p-6 border shadow-md transition space-y-4 ${
                      idx === 0
                        ? 'border-amber-500/30 hover:border-amber-500/50'
                        : 'border-white/10 hover:border-white/20'
                    }`}
                  >
                    {/* Cabecera de la versión */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono text-sm font-black text-amber-300 bg-amber-500/15 px-3 py-1 rounded-xl border border-amber-500/30">
                          {versionLabel}
                        </span>
                        {idx === 0 && (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/10 text-slate-300 border border-white/10">
                            Última versión
                          </span>
                        )}
                        {v.estado === 'APROBADA' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Aprobada Formalmente
                          </span>
                        )}
                        {v.estado === 'RECHAZADA' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30">
                            <XCircle className="w-3.5 h-3.5 text-rose-400" /> Rechazada
                          </span>
                        )}
                        {v.estado === 'PENDIENTE' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            <Clock className="w-3.5 h-3.5 text-amber-400" /> Pendiente de Aprobación
                          </span>
                        )}
                      </div>

                      {/* Acciones a la derecha */}
                      <div className="flex items-center gap-2 flex-wrap">
                        {v.archivo_url && (
                          esUrlExterna ? (
                            <a
                              href={v.archivo_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-bold text-xs border border-amber-500/30 transition inline-flex items-center gap-1.5"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Abrir Entregable</span>
                              <ExternalLink className="w-3 h-3 opacity-80" />
                            </a>
                          ) : (
                            <span
                              title={v.archivo_url}
                              className="px-3 py-1.5 rounded-xl bg-white/5 text-slate-300 font-mono text-[11px] border border-white/10 inline-flex items-center gap-1.5 max-w-[240px] truncate"
                            >
                              <FileText className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              <span className="truncate">{v.archivo_url}</span>
                            </span>
                          )
                        )}

                        {canApprove && v.estado === 'PENDIENTE' && (
                          <>
                            <button
                              onClick={() => handleDictaminarVersion(v.id, 'APROBAR')}
                              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition flex items-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5" /> Aprobar
                            </button>
                            <button
                              onClick={() => handleDictaminarVersion(v.id, 'RECHAZAR')}
                              className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-bold text-xs border border-rose-500/40 transition flex items-center gap-1"
                            >
                              <X className="w-3.5 h-3.5" /> Rechazar
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Descripción del cambio */}
                    <div className="bg-[#14161E] rounded-xl px-4 py-3 border border-white/5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Detalle de la Entrega / Cambio
                      </p>
                      <p className="text-xs sm:text-sm text-slate-100 leading-relaxed font-medium">
                        {v.descripcion}
                      </p>
                    </div>

                    {/* Metadatos en pie de tarjeta */}
                    <div className="pt-2 border-t border-white/5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
                      <div className="flex flex-wrap items-center gap-4">
                        <span className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-500" />
                          <span>Autor: <strong className="text-slate-200 font-semibold">{v.autor.nombre_completo}</strong></span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-500" />
                          <span>{new Date(v.created_at).toLocaleDateString('es-PE')}</span>
                        </span>
                      </div>
                      {v.aprobador && (
                        <span className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Dictaminado por: {v.aprobador.nombre_completo}</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Modal Nueva Versión (RF-07) en Carbon Matte */}
      {modalVersionOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1A1D25] rounded-2xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-white/10 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-white">Registrar Nueva Versión</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Cada versión debe tener un número correlativo único para este ECS.
                </p>
              </div>
              <button
                onClick={() => setModalVersionOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {versionError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{versionError}</span>
              </div>
            )}

            <form onSubmit={handleCreateVersion} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Número de Versión <span className="text-amber-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={numeroVersion}
                  onChange={(e) => setNumeroVersion(e.target.value)}
                  placeholder="Ej. 1.0.0 o Rev-B"
                  className="w-full px-3.5 py-2 font-mono bg-[#14161E] border border-white/10 rounded-xl text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/50"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Descripción del Cambio / Motivo <span className="text-amber-400">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={descVersion}
                  onChange={(e) => setDescVersion(e.target.value)}
                  placeholder={terminologia.versionEjemploMotivo}
                  className="w-full px-3.5 py-2 bg-[#14161E] border border-white/10 rounded-xl text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/50"
                ></textarea>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Enlace Digital o Ubicación del Archivo <span className="text-slate-500 font-normal">(Opcional)</span>
                </label>
                <input
                  type="text"
                  value={archivoUrl}
                  onChange={(e) => setArchivoUrl(e.target.value)}
                  placeholder="Ej. https://drive.google.com/..., enlace web o ruta local (opcional)"
                  className="w-full px-3.5 py-2 bg-[#14161E] border border-white/10 rounded-xl text-xs sm:text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/50"
                />
              </div>

              <div className="pt-2 flex gap-3 justify-end border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setModalVersionOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-xs border border-white/10 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingVersion}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-upt-gold to-amber-400 hover:brightness-110 text-slate-950 font-bold text-xs shadow-md transition disabled:opacity-60 flex items-center gap-1.5"
                >
                  {savingVersion && <Loader2 className="w-4 h-4 animate-spin text-slate-950" />}
                  <span>Guardar Versión</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Editar ECS (RF-06) en Carbon Matte */}
      {modalEditOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1A1D25] rounded-2xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-white/10 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-white">Actualizar Información ({terminologia.ecsLabel})</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  El código identificador permanece invariable por trazabilidad (RF-06).
                </p>
              </div>
              <button
                onClick={() => setModalEditOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateEcs} className="space-y-4">
              {editError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{editError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Nombre</label>
                <input
                  type="text"
                  required
                  value={editNombre}
                  onChange={(e) => setEditNombre(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#14161E] border border-white/10 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400/50"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Fecha límite de entrega <span className="text-slate-500 font-normal">(Opcional)</span>
                </label>
                <input
                  type="date"
                  min={toDateInputString(ecs.proyecto.fecha_inicio) || undefined}
                  max={toDateInputString(ecs.proyecto.fecha_estimada_fin) || undefined}
                  value={editFechaLimite}
                  onChange={(e) => setEditFechaLimite(e.target.value)}
                  style={{ colorScheme: 'dark' }}
                  className="w-full px-3.5 py-2 bg-[#14161E] border border-white/10 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400/50"
                />
                {(ecs.proyecto.fecha_inicio || ecs.proyecto.fecha_estimada_fin) && (
                  <p className="text-[11px] text-slate-400 mt-1">
                    Rango del proyecto: {toDateInputString(ecs.proyecto.fecha_inicio) || '...'} al{' '}
                    {toDateInputString(ecs.proyecto.fecha_estimada_fin) || 'Sin límite'}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">{terminologia.ecsUbicacionLabel}</label>
                <input
                  type="text"
                  required
                  value={editUbicacion}
                  onChange={(e) => setEditUbicacion(e.target.value)}
                  placeholder={terminologia.ecsUbicacionPlaceholder}
                  className="w-full px-3.5 py-2 bg-[#14161E] border border-white/10 rounded-xl text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/50"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Descripción</label>
                <textarea
                  rows={3}
                  value={editDescripcion}
                  onChange={(e) => setEditDescripcion(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#14161E] border border-white/10 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400/50"
                ></textarea>
              </div>

              <div className="pt-2 flex gap-3 justify-end border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setModalEditOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-xs border border-white/10 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-upt-gold to-amber-400 hover:brightness-110 text-slate-950 font-bold text-xs shadow-md transition disabled:opacity-60 flex items-center gap-1.5"
                >
                  {savingEdit && <Loader2 className="w-4 h-4 animate-spin text-slate-950" />}
                  <span>Actualizar</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmDecision)}
        title={
          confirmDecision?.decision === 'APROBAR'
            ? 'Aprobar versión formalmente'
            : 'Rechazar versión formalmente'
        }
        description={`¿Está seguro de ${
          confirmDecision?.decision === 'APROBAR' ? 'aprobar' : 'rechazar'
        } esta versión formalmente?`}
        confirmLabel={confirmDecision?.decision === 'APROBAR' ? 'Sí, aprobar' : 'Sí, rechazar'}
        variant={confirmDecision?.decision === 'RECHAZAR' ? 'danger' : 'primary'}
        loading={processingDecision}
        onCancel={() => setConfirmDecision(null)}
        onConfirm={executeDictaminarVersion}
      />

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
}
