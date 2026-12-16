import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { EstadoAsignacion } from '@prisma/client';

export const dynamic = 'force-dynamic';

const cerrarSprintSchema = z.object({
  target_etapa_id: z.string().uuid().nullable().optional(),
});

/**
 * POST: Cierra un Sprint y mueve las tareas no completadas al siguiente Sprint o al Backlog.
 */
export async function POST(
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
        { success: false, message: 'No tienes permiso para cerrar un Sprint' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const validation = cerrarSprintSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: 'Datos de cierre inválidos' },
        { status: 400 }
      );
    }

    const sprint = await prisma.etapaProyecto.findFirst({
      where: {
        id: params.id,
        proyecto: { organizacion_id: session.organizacionId },
      },
    });

    if (!sprint) {
      return NextResponse.json({ success: false, message: 'Sprint no encontrado' }, { status: 404 });
    }

    if ((sprint.descripcion || '').trim().startsWith('[CERRADO]')) {
      return NextResponse.json(
        { success: false, message: 'Este Sprint ya fue cerrado anteriormente' },
        { status: 409 }
      );
    }

    const targetEtapaId = validation.data.target_etapa_id ?? null;

    if (targetEtapaId) {
      if (targetEtapaId === sprint.id) {
        return NextResponse.json(
          { success: false, message: 'El Sprint destino debe ser diferente al Sprint que se cierra' },
          { status: 400 }
        );
      }
      const destino = await prisma.etapaProyecto.findFirst({
        where: { id: targetEtapaId, proyecto_id: sprint.proyecto_id },
      });
      if (!destino) {
        return NextResponse.json(
          { success: false, message: 'El Sprint destino no pertenece a este proyecto' },
          { status: 400 }
        );
      }
      if ((destino.descripcion || '').trim().startsWith('[CERRADO]')) {
        return NextResponse.json(
          { success: false, message: 'No puedes mover tareas pendientes a un Sprint que ya está cerrado' },
          { status: 400 }
        );
      }
    }

    const descActual = (sprint.descripcion || '').trim();
    const descCerrada = descActual.startsWith('[CERRADO]')
      ? descActual
      : descActual
        ? `[CERRADO] ${descActual}`
        : '[CERRADO]';

    const resultado = await prisma.$transaction(async (tx) => {
      await tx.etapaProyecto.update({
        where: { id: sprint.id },
        data: { descripcion: descCerrada },
      });

      const movidas = await tx.actividadCronograma.updateMany({
        where: {
          etapa_id: sprint.id,
          estado_asignacion: { not: EstadoAsignacion.COMPLETADA },
        },
        data: {
          etapa_id: targetEtapaId,
        },
      });

      await tx.auditoriaLog.create({
        data: {
          usuario_id: session.userId,
          accion: 'CERRAR_SPRINT',
          entidad: 'ETAPA_PROYECTO',
          entidad_id: sprint.id,
          datos_nuevos: {
            sprint: sprint.nombre,
            tareas_movidas: movidas.count,
            destino: targetEtapaId ? targetEtapaId : 'BACKLOG',
          },
        },
      });

      return movidas.count;
    });

    return NextResponse.json({
      success: true,
      message: `Sprint "${sprint.nombre}" cerrado. ${resultado} tarea(s) pendiente(s) movida(s) ${
        targetEtapaId ? 'al Sprint seleccionado' : 'al Backlog'
      }.`,
      data: { tareasMovidas: resultado },
    });
  } catch (error) {
    console.error('Error al cerrar Sprint:', error);
    return NextResponse.json({ success: false, message: 'Error interno del servidor' }, { status: 500 });
  }
}
