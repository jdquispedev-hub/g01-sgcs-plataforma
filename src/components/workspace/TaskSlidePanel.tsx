'use client';

import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Layers, Loader2, Tag, User, X } from 'lucide-react';
import { useSgcsTheme } from '@/components/ThemeProvider';
import { toDateInputString, validateWithinProjectRange } from '@/lib/date-range';
import { WorkspaceEtapa } from '@/components/workspace/EntregablesDataGrid';

export interface TaskPanelData {
  id: string;
  titulo: string;
  descripcion?: string | null;
  codigo_caso_uso?: string | null;
  fecha_inicio: string;
  fecha_fin: string;
  estado_asignacion: string;
  etapa_id?: string | null;
  responsable_id?: string | null;
  responsable?: { id: string; nombre_completo: string; email?: string } | null;
}

interface UsuarioOption {
  id: string;
  nombre_completo: string;
  cargo?: string | null;
}

interface TaskSlidePanelProps {
  task: TaskPanelData | null;
  onClose: () => void;
  isAdmin: boolean;
  currentUserId?: string;
  etapas: WorkspaceEtapa[];
  proyectoFechaInicio?: string | Date | null;
  proyectoFechaFin?: string | Date | null;
  onSaved: (message: string) => void;
}

export default function TaskSlidePanel({
  task,
  onClose,
  isAdmin,
  currentUserId,
  etapas,
  proyectoFechaInicio,
  proyectoFechaFin,
  onSaved,
}: TaskSlidePanelProps) {
  const { theme } = useSgcsTheme();
  const isLight = theme === 'light';

  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [estado, setEstado] = useState<string>('PENDIENTE_ACEPTACION');
  const [etapaId, setEtapaId] = useState<string>('');
  const [responsableId, setResponsableId] = useState<string>('');
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [usuarios, setUsuarios] = useState<UsuarioOption[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!task) return;
    setTitulo(task.titulo || '');
    setDescripcion(task.descripcion || '');
    setEstado(task.estado_asignacion || 'PENDIENTE_ACEPTACION');
    setEtapaId(task.etapa_id || '');
    setResponsableId(task.responsable_id || task.responsable?.id || '');
    setFechaInicio(toDateInputString(task.fecha_inicio));
    setFechaFin(toDateInputString(task.fecha_fin));
    setError(null);

    fetch('/api/auxiliares')
      .then((r) => r.json())
      .then((res) => {
        if (res.success && Array.isArray(res.data?.usuarios)) {
          setUsuarios(res.data.usuarios);
        }
      })
      .catch(() => {});
  }, [task]);

  if (!task) return null;

  const projMin = toDateInputString(proyectoFechaInicio);
  const projMax = toDateInputString(proyectoFechaFin);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isAdmin) {
      if (titulo.trim().length < 3) {
        setError('El título debe tener al menos 3 caracteres.');
        return;
      }
      const rangoError = validateWithinProjectRange({
        start: fechaInicio,
        end: fechaFin,
        projectStart: projMin,
        projectEnd: projMax,
        entityLabel: 'la tarea',
      });
      if (rangoError) {
        setError(rangoError);
        return;
      }
    }

    setSaving(true);
    try {
      const payload: Record<string, any> = {
        estado_asignacion: estado === 'RECHAZADA' ? 'ACEPTADA' : estado,
        descripcion: descripcion.trim() || null,
      };
      if (isAdmin) {
        payload.titulo = titulo.trim();
        payload.etapa_id = etapaId || null;
        payload.responsable_id = responsableId || null;
        payload.fecha_inicio = fechaInicio;
        payload.fecha_fin = fechaFin;
      }

      const res = await fetch(`/api/cronograma/actividades/${task.id}/estado`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || 'No se pudo actualizar la tarea.');
        return;
      }
      onSaved('Tarea actualizada correctamente.');
      onClose();
    } catch {
      setError('Error de conexión con el servidor.');
    } finally {
      setSaving(false);
    }
  };

  const inputClass = `w-full px-3 py-2 rounded-xl border text-xs outline-none transition ${
    isLight
      ? 'bg-slate-50 border-slate-200 text-slate-900 focus:border-blue-500'
      : 'bg-[#14161E] border-white/10 text-white focus:border-emerald-400/60'
  }`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg h-full border-l shadow-2xl flex flex-col animate-in slide-in-from-right duration-200 ${
          isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-[#181B22] border-white/10 text-slate-100'
        }`}
      >
        {/* Header */}
        <div
          className={`px-5 py-4 border-b flex items-center justify-between gap-3 ${
            isLight ? 'border-slate-200' : 'border-white/10'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-500 border border-emerald-500/25">
              ACT-{task.id.slice(0, 4).toUpperCase()}
            </span>
            {task.codigo_caso_uso && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-sky-500/15 text-sky-500 border border-sky-500/25">
                <Tag className="w-3 h-3" />
                {task.codigo_caso_uso}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Título de la tarea
            </label>
            <input
              type="text"
              required
              disabled={!isAdmin}
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              className={`${inputClass} font-semibold text-sm disabled:opacity-70`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                Estado
              </label>
              <select
                disabled={!isAdmin && !(currentUserId && (task.responsable_id === currentUserId || task.responsable?.id === currentUserId))}
                value={estado}
                onChange={(e) => setEstado(e.target.value)}
                className={`${inputClass} disabled:opacity-70`}
              >
                <option value="PENDIENTE_ACEPTACION">Por Iniciar</option>
                <option value="ACEPTADA">Aceptada (En Progreso)</option>
                <option value="EN_PROGRESO">En Progreso</option>
                <option value="COMPLETADA">Completada</option>
                <option value="RECHAZADA">Rechazada</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1">
                <Layers className="w-3 h-3 text-amber-400" />
                Sprint / Backlog
              </label>
              <select
                disabled={!isAdmin}
                value={etapaId}
                onChange={(e) => setEtapaId(e.target.value)}
                className={`${inputClass} disabled:opacity-70`}
              >
                <option value="">Backlog (Sin Sprint)</option>
                {etapas
                  .filter((et: any) => !et.descripcion?.startsWith('[CERRADO]') || et.id === etapaId)
                  .map((et: any) => (
                    <option key={et.id} value={et.id} disabled={Boolean(et.descripcion?.startsWith('[CERRADO]'))}>
                      {et.nombre}{et.descripcion?.startsWith('[CERRADO]') ? ' (Cerrado)' : ''}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1">
              <User className="w-3 h-3 text-sky-400" />
              Responsable
            </label>
            <select
              disabled={!isAdmin}
              value={responsableId}
              onChange={(e) => setResponsableId(e.target.value)}
              className={`${inputClass} disabled:opacity-70`}
            >
              <option value="">-- Sin asignar --</option>
              {usuarios.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre_completo} {u.cargo ? `(${u.cargo})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-slate-400" />
                Inicio
              </label>
              <input
                type="date"
                disabled={!isAdmin}
                min={projMin || undefined}
                max={projMax || undefined}
                value={fechaInicio}
                onChange={(e) => {
                  setFechaInicio(e.target.value);
                  if (fechaFin && e.target.value > fechaFin) setFechaFin(e.target.value);
                }}
                style={{ colorScheme: isLight ? 'light' : 'dark' }}
                className={`${inputClass} disabled:opacity-70`}
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-slate-400" />
                Fecha límite
              </label>
              <input
                type="date"
                disabled={!isAdmin}
                min={fechaInicio || projMin || undefined}
                max={projMax || undefined}
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
                style={{ colorScheme: isLight ? 'light' : 'dark' }}
                className={`${inputClass} disabled:opacity-70`}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Descripción / Notas técnicas
            </label>
            <textarea
              rows={5}
              disabled={!isAdmin && !(currentUserId && (task.responsable_id === currentUserId || task.responsable?.id === currentUserId))}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Detalla criterios de aceptación, alcance o notas de avance..."
              className={`${inputClass} disabled:opacity-70`}
            />
          </div>

          <div
            className={`pt-4 border-t flex items-center justify-end gap-2 ${
              isLight ? 'border-slate-200' : 'border-white/10'
            }`}
          >
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                isLight
                  ? 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  : 'border-white/10 text-slate-300 hover:bg-white/5'
              }`}
            >
              Cancelar
            </button>
            {(isAdmin || (currentUserId && (task.responsable_id === currentUserId || task.responsable?.id === currentUserId))) && (
              <button
                type="submit"
                disabled={saving}
                className={`px-5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-50 ${
                  isLight
                    ? 'bg-blue-600 hover:bg-blue-700 text-white'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                }`}
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Guardar Cambios</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
