import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { EstadoAsignacion } from '@prisma/client';
import { validateWithinProjectRange } from '@/lib/date-range';

export const dynamic = 'force-dynamic';

const actualizarTareaSchema = z.object({
  estado_asignacion: z
    .enum(['PENDIENTE_ACEPTACION', 'ACEPTADA', 'EN_PROGRESO', 'COMPLETADA', 'RECHAZADA'])
    .optional(),
  etapa_id: z.string().uuid().nullable().optional(),
  titulo: z.string().min(3, 'El título debe tener al menos 3 caracteres').max(200).optional(),
  descripcion: z.string().nullable().optional(),
  responsable_id: z.string().uuid().nullable().optional(),
  fecha_inicio: z.string().optional(),
  fecha_fin: z.string().optional(),
});

/**
 * PATCH: Actualiza estado, Sprint/Backlog o detalles editables de una tarea/actividad.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ success: false, message: 'No autenticado' }, { status: 401 });
    }

    const body = await request.json();
    const validation = actualizarTareaSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: 'Datos inválidos', errors: validation.error.format() },
        { status: 400 }
      );
    }

    const {
      estado_asignacion,
      etapa_id,
      titulo,
      descripcion,
      responsable_id,
      fecha_inicio,
      fecha_fin,
    } = validation.data;

    if (
      estado_asignacion === undefined &&
      etapa_id === undefined &&
      titulo === undefined &&
      descripcion === undefined &&
      responsable_id === undefined &&
      fecha_inicio === undefined &&
      fecha_fin === undefined
    ) {
      return NextResponse.json(
        { success: false, message: 'Debe indicar al menos un campo para actualizar' },
        { status: 400 }
      );
    }

    const actividad = await prisma.actividadCronograma.findFirst({
      where: {
        id: params.id,
        proyecto: { organizacion_id: session.organizacionId },
      },
      include: {
        proyecto: {
          select: { fecha_inicio: true, fecha_estimada_fin: true },
        },
      },
    });

    if (!actividad) {
      return NextResponse.json({ success: false, message: 'Actividad no encontrada' }, { status: 404 });
    }

    const esManager = ['SUPERADMIN', 'ADMINISTRADOR', 'APROBADOR'].includes(session.rol);
    const esAsignado = actividad.responsable_id === session.userId;

    const tocaCamposGestion =
      etapa_id !== undefined ||
      responsable_id !== undefined ||
      titulo !== undefined ||
      fecha_inicio !== undefined ||
      fecha_fin !== undefined;

    if (tocaCamposGestion && !esManager) {
      return NextResponse.json(
        { success: false, message: 'Solo un Administrador o Aprobador puede editar asignación, Sprint o fechas' },
        { status: 403 }
      );
    }

    if ((estado_asignacion !== undefined || descripcion !== undefined) && !esManager && !esAsignado) {
      return NextResponse.json(
        { success: false, message: 'No tienes permiso para actualizar esta tarea' },
        { status: 403 }
      );
    }

    if (etapa_id) {
      const etapaDestino = await prisma.etapaProyecto.findFirst({
        where: { id: etapa_id, proyecto_id: actividad.proyecto_id },
        select: { id: true, descripcion: true },
      });
      if (!etapaDestino) {
        return NextResponse.json(
          { success: false, message: 'El Sprint o etapa destino no pertenece al proyecto' },
          { status: 400 }
        );
      }
      if ((etapaDestino.descripcion || '').trim().startsWith('[CERRADO]')) {
        return NextResponse.json(
          { success: false, message: 'No se pueden asignar tareas a un Sprint cerrado' },
          { status: 400 }
        );
      }
    }

    const nextInicio = fecha_inicio ? new Date(fecha_inicio) : actividad.fecha_inicio;
    const nextFin = fecha_fin ? new Date(fecha_fin) : actividad.fecha_fin;

    if (fecha_inicio !== undefined || fecha_fin !== undefined) {
      const rangoError = validateWithinProjectRange({
        start: nextInicio,
        end: nextFin,
        projectStart: actividad.proyecto.fecha_inicio,
        projectEnd: actividad.proyecto.fecha_estimada_fin,
        entityLabel: 'la tarea',
      });
      if (rangoError) {
        return NextResponse.json({ success: false, message: rangoError }, { status: 400 });
      }
    }

    const actualizada = await prisma.$transaction(async (tx) => {
      const updated = await tx.actividadCronograma.update({
        where: { id: params.id },
        data: {
          ...(estado_asignacion !== undefined
            ? { estado_asignacion: estado_asignacion as EstadoAsignacion }
            : {}),
          ...(etapa_id !== undefined ? { etapa_id } : {}),
          ...(titulo !== undefined ? { titulo: titulo.trim() } : {}),
          ...(descripcion !== undefined ? { descripcion: descripcion?.trim() || null } : {}),
          ...(responsable_id !== undefined ? { responsable_id } : {}),
          ...(fecha_inicio !== undefined ? { fecha_inicio: nextInicio } : {}),
          ...(fecha_fin !== undefined ? { fecha_fin: nextFin } : {}),
        },
      });

      await tx.auditoriaLog.create({
        data: {
          usuario_id: session.userId,
          accion: 'ACTUALIZAR_TAREA_SCRUM',
          entidad: 'ACTIVIDAD_CRONOGRAMA',
          entidad_id: updated.id,
          datos_anteriores: {
            estado_asignacion: actividad.estado_asignacion,
            etapa_id: actividad.etapa_id,
            titulo: actividad.titulo,
            responsable_id: actividad.responsable_id,
            fecha_inicio: actividad.fecha_inicio,
            fecha_fin: actividad.fecha_fin,
          },
          datos_nuevos: {
            estado_asignacion: updated.estado_asignacion,
            etapa_id: updated.etapa_id,
            titulo: updated.titulo,
            responsable_id: updated.responsable_id,
            fecha_inicio: updated.fecha_inicio,
            fecha_fin: updated.fecha_fin,
          },
        },
      });

      return updated;
    });

    return NextResponse.json({
      success: true,
      message: 'Tarea actualizada correctamente',
      data: actualizada,
    });
  } catch (error) {
    console.error('Error al actualizar tarea SCRUM:', error);
    return NextResponse.json({ success: false, message: 'Error interno del servidor' }, { status: 500 });
  }
}
