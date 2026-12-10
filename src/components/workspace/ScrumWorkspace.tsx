'use client';

import React, { useMemo, useState } from 'react';
import {
  Kanban,
  Inbox,
  Network,
  Plus,
  Handshake,
  Loader2,
  FolderGit2,
  Zap,
  ListTodo,
  Lock,
  Calendar,
  X,
  CheckCircle2,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';
import { useSgcsTheme } from '@/components/ThemeProvider';
import BandejaAsignacionesUsuario from '@/components/BandejaAsignacionesUsuario';
import {
  WorkspaceEcsItem,
  WorkspaceEtapa,
} from '@/components/workspace/EntregablesDataGrid';
import JiraBoardView from '@/components/workspace/JiraBoardView';
import ModalNuevaActividad from '@/components/workspace/ModalNuevaActividad';
import ReporteTrazabilidadCasoUso from '@/components/ReporteTrazabilidadCasoUso';
import { SlideOverItem } from '@/components/NotionSlideOver';
import { ToastBanner, ToastState } from '@/components/UiFeedback';
import { toDateInputString, validateWithinProjectRange } from '@/lib/date-range';

export type ScrumWorkspaceTab = 'TABLERO' | 'BACKLOG' | 'BANDEJA' | 'TRAZABILIDAD';
export type SprintFilter = string;

export interface ScrumProyectoDetalle {
  id: string;
  codigo: string;
  nombre: string;
  cliente_nombre?: string;
  estado?: string;
  metodologia: string;
  fecha_inicio?: string | Date | null;
  fecha_estimada_fin?: string | Date | null;
  etapas: WorkspaceEtapa[];
  actividades_cronograma?: any[];
  elementos_config: WorkspaceEcsItem[];
  lineas_base?: any[];
  reuniones?: any[];
}

export interface ScrumWorkspaceProps {
  user: {
    userId: string;
    nombreCompleto: string;
    rol: string;
    rubro: string;
  };
  proyectoDetalle: ScrumProyectoDetalle | null;
  loadingDetalle: boolean;
  stats: {
    totalEcs: number;
    versionesPendientes: number;
    lineasVigentes: number;
    rfcPendientes: number;
    bloqueosActivos: number;
  };
  onOpenCrearProyecto: () => void;
  onOpenAgendarReunion: () => void;
  onOpenDrawer: (item: SlideOverItem) => void;
  onRefreshProyecto: () => void;
}

function getShortSprintLabel(nombre: string, idx: number): string {
  const match = nombre.match(/sprint\s*\d+/i);
  if (match) return match[0].replace(/\s+/g, ' ');
  const colonIdx = nombre.indexOf(':');
  if (colonIdx > 0 && colonIdx <= 14) return nombre.slice(0, colonIdx).trim();
  return nombre.length > 14 ? `Sprint ${idx}` : nombre;
}

export default function ScrumWorkspace({
  user,
  proyectoDetalle,
  loadingDetalle,
  onOpenCrearProyecto,
  onOpenAgendarReunion,
  onOpenDrawer,
  onRefreshProyecto,
}: ScrumWorkspaceProps) {
  const { theme } = useSgcsTheme();
  const isLight = theme === 'light';
  const isAdmin = user.rol === 'ADMINISTRADOR' || user.rol === 'SUPERADMIN';

  const [activeTab, setActiveTab] = useState<ScrumWorkspaceTab>(
    user.rol === 'SOLICITANTE' ? 'BANDEJA' : 'TABLERO'
  );
  const [sprintFilter, setSprintFilter] = useState<SprintFilter>('TODOS');
  const [modalNuevaTareaOpen, setModalNuevaTareaOpen] = useState(false);
  const [nuevaTareaBacklog, setNuevaTareaBacklog] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Modal Nuevo Sprint
  const [modalSprintOpen, setModalSprintOpen] = useState(false);
  const [sprintNombre, setSprintNombre] = useState('');
  const [sprintInicio, setSprintInicio] = useState(() => toDateInputString(new Date()));
  const [sprintFin, setSprintFin] = useState(() =>
    toDateInputString(new Date(Date.now() + 14 * 24 * 60 * 60 * 1000))
  );
  const [sprintError, setSprintError] = useState<string | null>(null);
  const [savingSprint, setSavingSprint] = useState(false);

  // Modal Cerrar Sprint
  const [cerrarSprintTarget, setCerrarSprintTarget] = useState<WorkspaceEtapa | null>(null);
  const [destinoCierreId, setDestinoCierreId] = useState<string>('BACKLOG');
  const [closingSprint, setClosingSprint] = useState(false);

  const backlogItems = useMemo(() => {
    const acts = proyectoDetalle?.actividades_cronograma || [];
    return acts.filter((a: any) => !a.etapa_id);
  }, [proyectoDetalle?.actividades_cronograma]);

  const handleMoveActividadEstado = async (
    actividadId: string,
    nuevoEstado: 'PENDIENTE_ACEPTACION' | 'ACEPTADA' | 'EN_PROGRESO' | 'COMPLETADA'
  ) => {
    try {
      const res = await fetch(`/api/cronograma/actividades/${actividadId}/estado`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado_asignacion: nuevoEstado }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setToast({ type: 'error', message: data.message || 'No se pudo mover la tarjeta' });
        return;
      }
      setToast({ type: 'success', message: 'Estado actualizado en el tablero.' });
      onRefreshProyecto();
    } catch {
      setToast({ type: 'error', message: 'Error de conexión al mover la tarjeta' });
    }
  };

  const handleAssignSprint = async (actividadId: string, etapaId: string | null) => {
    try {
      const res = await fetch(`/api/cronograma/actividades/${actividadId}/estado`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ etapa_id: etapaId }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setToast({ type: 'error', message: data.message || 'No se pudo mover la tarea' });
        return;
      }
      setToast({
        type: 'success',
        message: etapaId ? 'Tarea asignada al Sprint.' : 'Tarea devuelta al Backlog.',
      });
      onRefreshProyecto();
    } catch {
      setToast({ type: 'error', message: 'Error de conexión al reasignar tarea' });
    }
  };

  const handleCrearSprint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proyectoDetalle?.id) return;
    setSprintError(null);

    const rangoError = validateWithinProjectRange({
      start: sprintInicio,
      end: sprintFin,
      projectStart: proyectoDetalle.fecha_inicio,
      projectEnd: proyectoDetalle.fecha_estimada_fin,
      entityLabel: 'el Sprint',
    });
    if (rangoError) {
      setSprintError(rangoError);
      return;
    }

    setSavingSprint(true);
    try {
      const res = await fetch('/api/scrum/sprints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proyecto_id: proyectoDetalle.id,
          nombre: sprintNombre.trim() || undefined,
          fecha_inicio: sprintInicio,
          fecha_fin: sprintFin,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setSprintError(data.message || 'No se pudo crear el Sprint');
        return;
      }
      setModalSprintOpen(false);
      setSprintNombre('');
      setToast({ type: 'success', message: data.message || 'Sprint creado.' });
      onRefreshProyecto();
    } catch {
      setSprintError('Error de conexión al crear el Sprint');
    } finally {
      setSavingSprint(false);
    }
  };

  const handleCerrarSprint = async () => {
    if (!cerrarSprintTarget) return;
    setClosingSprint(true);
    try {
      const res = await fetch(`/api/scrum/sprints/${cerrarSprintTarget.id}/cerrar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target_etapa_id: destinoCierreId === 'BACKLOG' ? null : destinoCierreId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setToast({ type: 'error', message: data.message || 'No se pudo cerrar el Sprint' });
        return;
      }
      setCerrarSprintTarget(null);
      setToast({ type: 'success', message: data.message || 'Sprint cerrado.' });
      onRefreshProyecto();
    } catch {
      setToast({ type: 'error', message: 'Error de conexión al cerrar el Sprint' });
    } finally {
      setClosingSprint(false);
    }
  };

  const metodologia = proyectoDetalle?.metodologia || 'SCRUM';

  const sprintFilters = useMemo(() => {
    const etapas = proyectoDetalle?.etapas || [];
    const base = [{ id: 'TODOS', label: 'Todos' }];
    etapas.forEach((etapa, idx) => {
      base.push({
        id: etapa.id,
        label: getShortSprintLabel(etapa.nombre, idx),
      });
    });
    return base;
  }, [proyectoDetalle?.etapas]);

  const effectiveSprintFilter = sprintFilters.some((s) => s.id === sprintFilter)
    ? sprintFilter
    : 'TODOS';

  const { filteredEtapas, filteredElementosConfig, defaultEtapaId } = useMemo(() => {
    const etapas = proyectoDetalle?.etapas || [];
    const ecsList = proyectoDetalle?.elementos_config || [];

    if (effectiveSprintFilter === 'TODOS') {
      return {
        filteredEtapas: etapas,
        filteredElementosConfig: ecsList,
        defaultEtapaId: etapas[0]?.id,
      };
    }

    const matchingEtapas = etapas.filter((etapa) => etapa.id === effectiveSprintFilter);

    const matchingEcsIds = new Set<string>();
    matchingEtapas.forEach((etapa) => {
      (etapa.actividades || []).forEach((act) => {
        if (act.ecs?.id) matchingEcsIds.add(act.ecs.id);
      });
    });

    const otherSprintEcsIds = new Set<string>();
    etapas.forEach((etapa) => {
      if (etapa.id === effectiveSprintFilter) return;
      (etapa.actividades || []).forEach((act) => {
        if (act.ecs?.id) otherSprintEcsIds.add(act.ecs.id);
      });
    });

    const matchingEcs = ecsList.filter((ecs) => {
      if (matchingEcsIds.has(ecs.id)) return true;
      if (otherSprintEcsIds.has(ecs.id)) return false;
      const selectedEtapa = matchingEtapas[0];
      if (!selectedEtapa || !ecs.etapa_sugerida) return false;
      return selectedEtapa.nombre.toUpperCase().includes(ecs.etapa_sugerida.toUpperCase());
    });

    return {
      filteredEtapas: matchingEtapas,
      filteredElementosConfig: matchingEcs,
      defaultEtapaId: matchingEtapas[0]?.id || etapas[0]?.id,
    };
  }, [proyectoDetalle, effectiveSprintFilter]);

  const tabs: {
    id: ScrumWorkspaceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'TABLERO', label: 'Tablero Sprint', icon: Kanban },
    { id: 'BACKLOG', label: `Backlog & Sprints (${backlogItems.length})`, icon: ListTodo },
    { id: 'BANDEJA', label: 'Mi Bandeja', icon: Inbox },
    { id: 'TRAZABILIDAD', label: 'Trazabilidad', icon: Network },
  ];

  return (
    <div className="space-y-3">
      {/* Barra Superior Compacta SCRUM */}
      <div
        className={`rounded-2xl border overflow-hidden transition-colors ${
          isLight ? 'bg-white border-slate-200 shadow-xs' : 'bg-[#181B22] border-white/10'
        }`}
      >
        <div className="px-3 sm:px-4 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {/* Proyecto + Badge SCRUM + Filtro rápido de Sprint */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div
              className={`w-7 h-7 rounded-lg flex items-center justify-center border shrink-0 ${
                isLight
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                  : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
              }`}
            >
              <FolderGit2 className="w-3.5 h-3.5" />
            </div>

            <span className="text-sm font-bold truncate max-w-[220px] sm:max-w-[320px]">
              {proyectoDetalle ? proyectoDetalle.nombre : 'Proyecto SCRUM'}
            </span>

            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider bg-emerald-500/15 text-emerald-500 border-emerald-500/30 shrink-0">
              <Zap className="w-2.5 h-2.5" />
              SCRUM
            </span>

            {/* Filtro rápido de Sprint */}
            <div
              className={`flex items-center gap-1 p-0.5 rounded-lg border overflow-x-auto [&::-webkit-scrollbar]:hidden ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#13151A] border-white/10'
              }`}
              role="group"
              aria-label="Filtro rápido de Sprint"
            >
              {sprintFilters.map((sprint) => {
                const active = effectiveSprintFilter === sprint.id;
                return (
                  <button
                    key={sprint.id}
                    type="button"
                    onClick={() => {
                      setSprintFilter(sprint.id);
                      if (activeTab !== 'TABLERO') setActiveTab('TABLERO');
                    }}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? isLight
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-emerald-500 text-slate-950 font-bold'
                        : isLight
                        ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    {sprint.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Acciones rápidas */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {isAdmin && (
              <button
                type="button"
                disabled={!proyectoDetalle?.id}
                onClick={() => {
                  setNuevaTareaBacklog(false);
                  setModalNuevaTareaOpen(true);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 disabled:opacity-40 ${
                  isLight
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nueva Tarea</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenAgendarReunion}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition flex items-center gap-1.5 ${
                isLight
                  ? 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  : 'bg-transparent border-white/10 text-slate-300 hover:bg-white/5'
              }`}
            >
              <Handshake className="w-3.5 h-3.5 text-slate-400" />
              <span>Minuta</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={onOpenCrearProyecto}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition flex items-center gap-1 ${
                  isLight
                    ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Proyecto</span>
              </button>
            )}
          </div>
        </div>

        {/* 3 Pestañas claras y sin ruido */}
        <div
          className={`px-3 sm:px-4 border-t flex items-center gap-1 overflow-x-auto [&::-webkit-scrollbar]:hidden ${
            isLight ? 'border-slate-200 bg-slate-50/60' : 'border-white/10 bg-[#13151A]/60'
          }`}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative px-3 py-2 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  isActive
                    ? isLight
                      ? 'text-blue-600'
                      : 'text-emerald-400'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {isActive && (
                  <span
                    className={`absolute bottom-0 left-2 right-2 h-0.5 rounded-full ${
                      isLight ? 'bg-blue-600' : 'bg-emerald-400'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Contenido de la pestaña activa */}
      {activeTab === 'TABLERO' &&
        (loadingDetalle ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
            <span>Cargando tablero SCRUM...</span>
          </div>
        ) : (
          <JiraBoardView
            metodologia={metodologia}
            etapas={filteredEtapas}
            elementosConfig={filteredElementosConfig}
            onSelectItem={onOpenDrawer}
            enableQuickMove
            onMoveActividadEstado={handleMoveActividadEstado}
            onMoveToBacklog={isAdmin ? (actId) => handleAssignSprint(actId, null) : undefined}
          />
        ))}

      {activeTab === 'BACKLOG' && (
        <div className="space-y-4">
          {/* Gestión de Sprints */}
          <div
            className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#181B22] border-white/10'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white">Sprints del Proyecto</h3>
                <p className="text-[11px] text-slate-400">
                  Crea nuevos ciclos iterativos o cierra un Sprint moviendo las tareas pendientes al siguiente Sprint o al Backlog.
                </p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setSprintError(null);
                    setModalSprintOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nuevo Sprint</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {(proyectoDetalle?.etapas || []).map((etapa) => {
                const cerrado = Boolean((etapa as any).descripcion?.startsWith('[CERRADO]'));
                const acts = etapa.actividades || [];
                const completadas = acts.filter((a: any) => a.estado_asignacion === 'COMPLETADA').length;
                const pendientes = acts.length - completadas;
                return (
                  <div
                    key={etapa.id}
                    className={`rounded-xl border p-3.5 space-y-2.5 ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#13151A] border-white/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{etapa.nombre}</p>
                        <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <Calendar className="w-3 h-3" />
                          <span>
                            {toDateInputString((etapa as any).fecha_inicio) || '...'} →{' '}
                            {toDateInputString((etapa as any).fecha_fin) || '...'}
                          </span>
                        </p>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                          cerrado
                            ? 'bg-slate-500/15 text-slate-400 border-slate-500/30'
                            : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                        }`}
                      >
                        {cerrado ? 'CERRADO' : 'ACTIVO'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-white/10">
                      <span>
                        <strong className="text-emerald-400">{completadas}</strong> completadas •{' '}
                        <strong className="text-amber-400">{pendientes}</strong> pendientes
                      </span>
                      {isAdmin && !cerrado && (
                        <button
                          type="button"
                          onClick={() => {
                            const otros = (proyectoDetalle?.etapas || []).filter(
                              (e) =>
                                e.id !== etapa.id &&
                                !(e as any).descripcion?.startsWith('[CERRADO]')
                            );
                            setDestinoCierreId(otros[0]?.id || 'BACKLOG');
                            setCerrarSprintTarget(etapa);
                          }}
                          className="text-[11px] font-bold text-amber-400 hover:underline flex items-center gap-1"
                        >
                          <Lock className="w-3 h-3" />
                          <span>Cerrar Sprint</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Product Backlog (Tareas sin Sprint) */}
          <div
            className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#181B22] border-white/10'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white">Product Backlog (Pendientes sin Sprint)</h3>
                <p className="text-[11px] text-slate-400">
                  Tareas planificadas que aún no entran a un Sprint. Asígnalas a un Sprint cuando toque ejecutarlas.
                </p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setNuevaTareaBacklog(true);
                    setModalNuevaTareaOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs border border-white/10 flex items-center gap-1.5 transition"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Agregar al Backlog</span>
                </button>
              )}
            </div>

            {backlogItems.length === 0 ? (
              <div className="p-8 text-center rounded-xl border border-dashed border-white/10 text-xs text-slate-400">
                No hay tareas sueltas en el Backlog. Todas están asignadas a un Sprint o aún no has creado ítems de Backlog.
              </div>
            ) : (
              <div className="space-y-2">
                {backlogItems.map((act: any) => (
                  <div
                    key={act.id}
                    className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#13151A] border-white/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{act.titulo}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {act.responsable?.nombre_completo || 'Sin responsable'} •{' '}
                        {toDateInputString(act.fecha_inicio)} → {toDateInputString(act.fecha_fin)}
                      </p>
                    </div>

                    {isAdmin && (
                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          defaultValue=""
                          onChange={(e) => {
                            if (e.target.value) handleAssignSprint(act.id, e.target.value);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#1A1D25] border border-white/10 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          <option value="" disabled>
                            Mover a Sprint...
                          </option>
                          {(proyectoDetalle?.etapas || [])
                            .filter((et: any) => !et.descripcion?.startsWith('[CERRADO]'))
                            .map((et) => (
                              <option key={et.id} value={et.id}>
                                {et.nombre}
                              </option>
                            ))}
                        </select>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'BANDEJA' && <BandejaAsignacionesUsuario />}

      {activeTab === 'TRAZABILIDAD' && (
        <ReporteTrazabilidadCasoUso
          proyectoId={proyectoDetalle?.id}
          rubro={user.rubro}
        />
      )}

      {/* Modal + Nueva Tarea */}
      {proyectoDetalle?.id && (
        <ModalNuevaActividad
          isOpen={modalNuevaTareaOpen}
          onClose={() => setModalNuevaTareaOpen(false)}
          proyectoId={proyectoDetalle.id}
          proyectoFechaInicio={proyectoDetalle.fecha_inicio}
          proyectoFechaFin={proyectoDetalle.fecha_estimada_fin}
          etapas={proyectoDetalle.etapas || []}
          elementosConfig={proyectoDetalle.elementos_config || []}
          defaultEtapaId={nuevaTareaBacklog ? '__BACKLOG__' : defaultEtapaId}
          allowBacklog
          onCreated={onRefreshProyecto}
        />
      )}

      {/* Modal Nuevo Sprint */}
      {modalSprintOpen && proyectoDetalle?.id && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#1A1D25] border border-white/10 rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-emerald-400" />
                <span>Crear Nuevo Sprint</span>
              </h3>
              <button
                type="button"
                onClick={() => setModalSprintOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {sprintError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{sprintError}</span>
              </div>
            )}

            <form onSubmit={handleCrearSprint} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-300 mb-1">
                  Nombre del Sprint <span className="text-slate-500 font-normal">(Opcional)</span>
                </label>
                <input
                  type="text"
                  value={sprintNombre}
                  onChange={(e) => setSprintNombre(e.target.value)}
                  placeholder={`Ej. Sprint ${(proyectoDetalle.etapas?.length || 0) + 1}: Módulo Pagos`}
                  className="w-full px-3 py-2 rounded-xl bg-[#14161E] border border-white/10 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Inicio *</label>
                  <input
                    type="date"
                    required
                    min={toDateInputString(proyectoDetalle.fecha_inicio) || undefined}
                    max={toDateInputString(proyectoDetalle.fecha_estimada_fin) || undefined}
                    value={sprintInicio}
                    onChange={(e) => {
                      setSprintInicio(e.target.value);
                      if (sprintFin && e.target.value > sprintFin) setSprintFin(e.target.value);
                    }}
                    style={{ colorScheme: 'dark' }}
                    className="w-full px-3 py-2 rounded-xl bg-[#14161E] border border-white/10 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Fin *</label>
                  <input
                    type="date"
                    required
                    min={sprintInicio || toDateInputString(proyectoDetalle.fecha_inicio) || undefined}
                    max={toDateInputString(proyectoDetalle.fecha_estimada_fin) || undefined}
                    value={sprintFin}
                    onChange={(e) => setSprintFin(e.target.value)}
                    style={{ colorScheme: 'dark' }}
                    className="w-full px-3 py-2 rounded-xl bg-[#14161E] border border-white/10 text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setModalSprintOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 text-slate-300 font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingSprint}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold flex items-center gap-1.5"
                >
                  {savingSprint && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Crear Sprint</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Cerrar Sprint */}
      {cerrarSprintTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#1A1D25] border border-white/10 rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-amber-400" />
                <span>Cerrar {cerrarSprintTarget.nombre}</span>
              </h3>
              <button
                type="button"
                onClick={() => setCerrarSprintTarget(null)}
                className="p-1 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Las tareas ya completadas quedarán en el historial de este Sprint. ¿A dónde quieres mover las tareas que quedaron pendientes?
            </p>

            <div className="text-xs">
              <label className="block font-bold text-slate-300 mb-1">Destino de tareas pendientes</label>
              <select
                value={destinoCierreId}
                onChange={(e) => setDestinoCierreId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#14161E] border border-white/10 text-white font-semibold"
              >
                <option value="BACKLOG">Devolver al Product Backlog</option>
                {(proyectoDetalle?.etapas || [])
                  .filter(
                    (e) =>
                      e.id !== cerrarSprintTarget.id &&
                      !(e as any).descripcion?.startsWith('[CERRADO]')
                  )
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      Mover a {e.nombre}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-white/10 text-xs">
              <button
                type="button"
                onClick={() => setCerrarSprintTarget(null)}
                className="px-4 py-2 rounded-xl bg-white/5 text-slate-300 font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={closingSprint}
                onClick={handleCerrarSprint}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold flex items-center gap-1.5"
              >
                {closingSprint && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirmar Cierre</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
