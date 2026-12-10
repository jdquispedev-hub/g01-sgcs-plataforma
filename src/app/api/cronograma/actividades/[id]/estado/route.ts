import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { EstadoAsignacion } from '@prisma/client';

export const dynamic = 'force-dynamic';

const actualizarEstadoSchema = z.object({
  estado_asignacion: z
    .enum(['PENDIENTE_ACEPTACION', 'ACEPTADA', 'EN_PROGRESO', 'COMPLETADA'])
    .optional(),
  etapa_id: z.string().uuid().nullable().optional(),
});

/**
 * PATCH: Actualiza el estado de avance en el tablero o mueve la tarea entre Backlog y Sprints.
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
    const validation = actualizarEstadoSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: 'Datos inválidos', errors: validation.error.format() },
        { status: 400 }
      );
    }

    const { estado_asignacion, etapa_id } = validation.data;
    if (estado_asignacion === undefined && etapa_id === undefined) {
      return NextResponse.json(
        { success: false, message: 'Debe indicar estado_asignacion o etapa_id' },
        { status: 400 }
      );
    }

    const actividad = await prisma.actividadCronograma.findFirst({
      where: {
        id: params.id,
        proyecto: { organizacion_id: session.organizacionId },
      },
    });

    if (!actividad) {
      return NextResponse.json({ success: false, message: 'Actividad no encontrada' }, { status: 404 });
    }

    const esAdmin = ['SUPERADMIN', 'ADMINISTRADOR'].includes(session.rol);
    const esAsignado = actividad.responsable_id === session.userId;

    if (etapa_id !== undefined && !esAdmin) {
      return NextResponse.json(
        { success: false, message: 'Solo el Administrador puede mover tareas entre Backlog y Sprints' },
        { status: 403 }
      );
    }

    if (estado_asignacion !== undefined && !esAdmin && !esAsignado) {
      return NextResponse.json(
        { success: false, message: 'No tienes permiso para cambiar el estado de esta tarea' },
        { status: 403 }
      );
    }

    if (etapa_id) {
      const etapaDestino = await prisma.etapaProyecto.findFirst({
        where: { id: etapa_id, proyecto_id: actividad.proyecto_id },
        select: { id: true },
      });
      if (!etapaDestino) {
        return NextResponse.json(
          { success: false, message: 'El Sprint o etapa destino no pertenece al proyecto' },
          { status: 400 }
        );
      }
    }

    const actualizada = await prisma.actividadCronograma.update({
      where: { id: params.id },
      data: {
        ...(estado_asignacion !== undefined
          ? { estado_asignacion: estado_asignacion as EstadoAsignacion }
          : {}),
        ...(etapa_id !== undefined ? { etapa_id } : {}),
      },
    });

    await prisma.auditoriaLog.create({
      data: {
        usuario_id: session.userId,
        accion: 'ACTUALIZAR_TAREA_SCRUM',
        entidad: 'ACTIVIDAD_CRONOGRAMA',
        entidad_id: actualizada.id,
        datos_anteriores: {
          estado_asignacion: actividad.estado_asignacion,
          etapa_id: actividad.etapa_id,
        },
        datos_nuevos: {
          estado_asignacion: actualizada.estado_asignacion,
          etapa_id: actualizada.etapa_id,
        },
      },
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
