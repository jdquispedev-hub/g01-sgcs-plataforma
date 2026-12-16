import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { validateWithinProjectRange } from '@/lib/date-range';

export const dynamic = 'force-dynamic';

const editarSprintSchema = z.object({
  nombre: z.string().min(2).max(100).optional(),
  descripcion: z.string().max(500).optional().nullable(),
  fecha_inicio: z.string().optional(),
  fecha_fin: z.string().optional(),
});

/**
 * PATCH: Edita nombre, meta (descripción) o fechas de un Sprint existente.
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

    if (!['SUPERADMIN', 'ADMINISTRADOR', 'APROBADOR'].includes(session.rol)) {
      return NextResponse.json(
        { success: false, message: 'No tienes permiso para editar Sprints' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validation = editarSprintSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: 'Datos inválidos', errors: validation.error.format() },
        { status: 400 }
      );
    }

    const sprint = await prisma.etapaProyecto.findFirst({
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

    if (!sprint) {
      return NextResponse.json({ success: false, message: 'Sprint no encontrado' }, { status: 404 });
    }

    if ((sprint.descripcion || '').trim().startsWith('[CERRADO]')) {
      return NextResponse.json(
        { success: false, message: 'No se puede editar un Sprint que ya está cerrado' },
        { status: 409 }
      );
    }

    const { nombre, descripcion, fecha_inicio, fecha_fin } = validation.data;
    const nextInicio = fecha_inicio ? new Date(fecha_inicio) : sprint.fecha_inicio;
    const nextFin = fecha_fin ? new Date(fecha_fin) : sprint.fecha_fin;

    if (fecha_inicio !== undefined || fecha_fin !== undefined) {
      const rangoError = validateWithinProjectRange({
        start: nextInicio,
        end: nextFin,
        projectStart: sprint.proyecto.fecha_inicio,
        projectEnd: sprint.proyecto.fecha_estimada_fin,
        entityLabel: 'el Sprint',
      });
      if (rangoError) {
        return NextResponse.json({ success: false, message: rangoError }, { status: 400 });
      }
    }

    const actualizado = await prisma.$transaction(async (tx) => {
      const updated = await tx.etapaProyecto.update({
        where: { id: params.id },
        data: {
          ...(nombre !== undefined ? { nombre: nombre.trim() } : {}),
          ...(descripcion !== undefined ? { descripcion: descripcion?.trim() || null } : {}),
          ...(fecha_inicio !== undefined ? { fecha_inicio: nextInicio } : {}),
          ...(fecha_fin !== undefined ? { fecha_fin: nextFin } : {}),
        },
      });

      await tx.auditoriaLog.create({
        data: {
          usuario_id: session.userId,
          accion: 'EDITAR_SPRINT',
          entidad: 'ETAPA_PROYECTO',
          entidad_id: updated.id,
          datos_anteriores: {
            nombre: sprint.nombre,
            descripcion: sprint.descripcion,
            fecha_inicio: sprint.fecha_inicio,
            fecha_fin: sprint.fecha_fin,
          },
          datos_nuevos: {
            nombre: updated.nombre,
            descripcion: updated.descripcion,
            fecha_inicio: updated.fecha_inicio,
            fecha_fin: updated.fecha_fin,
          },
        },
      });

      return updated;
    });

    return NextResponse.json({
      success: true,
      message: 'Sprint actualizado correctamente',
      data: actualizado,
    });
  } catch (error) {
    console.error('Error al editar Sprint:', error);
    return NextResponse.json({ success: false, message: 'Error interno del servidor' }, { status: 500 });
  }
}
