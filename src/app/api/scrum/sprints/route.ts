import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { FaseMetodologia } from '@prisma/client';
import { validateWithinProjectRange } from '@/lib/date-range';

export const dynamic = 'force-dynamic';

const crearSprintSchema = z.object({
  proyecto_id: z.string().uuid(),
  nombre: z.string().max(100).optional(),
  fecha_inicio: z.string(),
  fecha_fin: z.string(),
  descripcion: z.string().optional(),
});

/**
 * POST: Crea un nuevo Sprint en un proyecto SCRUM dentro del rango del proyecto.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ success: false, message: 'No autenticado' }, { status: 401 });
    }

    if (!['SUPERADMIN', 'ADMINISTRADOR', 'APROBADOR'].includes(session.rol)) {
      return NextResponse.json(
        { success: false, message: 'No tienes permiso para crear nuevos Sprints' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validation = crearSprintSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: 'Datos de Sprint inválidos', errors: validation.error.format() },
        { status: 400 }
      );
    }

    const { proyecto_id, nombre, fecha_inicio, fecha_fin, descripcion } = validation.data;

    const proyecto = await prisma.proyectoCaso.findFirst({
      where: {
        id: proyecto_id,
        organizacion_id: session.organizacionId,
      },
      include: {
        etapas: {
          orderBy: { orden: 'desc' },
          take: 1,
        },
      },
    });

    if (!proyecto) {
      return NextResponse.json({ success: false, message: 'Proyecto no encontrado' }, { status: 404 });
    }

    if (proyecto.metodologia !== 'SCRUM') {
      return NextResponse.json(
        { success: false, message: 'Solo se pueden crear Sprints en proyectos con metodología SCRUM' },
        { status: 400 }
      );
    }

    const rangoError = validateWithinProjectRange({
      start: fecha_inicio,
      end: fecha_fin,
      projectStart: proyecto.fecha_inicio,
      projectEnd: proyecto.fecha_estimada_fin,
      entityLabel: 'el Sprint',
    });

    if (rangoError) {
      return NextResponse.json({ success: false, message: rangoError }, { status: 400 });
    }

    const siguienteOrden = (proyecto.etapas[0]?.orden ?? 0) + 1;
    const totalEtapas = await prisma.etapaProyecto.count({ where: { proyecto_id } });
    const nombreFinal = nombre?.trim() || `Sprint ${totalEtapas + 1}`;

    const sprint = await prisma.$transaction(async (tx) => {
      const created = await tx.etapaProyecto.create({
        data: {
          proyecto_id,
          nombre: nombreFinal,
          fase: FaseMetodologia.SPRINT,
          orden: siguienteOrden,
          fecha_inicio: new Date(fecha_inicio),
          fecha_fin: new Date(fecha_fin),
          descripcion: descripcion?.trim() || 'Sprint iterativo SCRUM',
        },
      });

      await tx.auditoriaLog.create({
        data: {
          usuario_id: session.userId,
          accion: 'CREAR_SPRINT',
          entidad: 'ETAPA_PROYECTO',
          entidad_id: created.id,
          datos_nuevos: {
            nombre: created.nombre,
            fecha_inicio: created.fecha_inicio,
            fecha_fin: created.fecha_fin,
          },
        },
      });

      return created;
    });

    return NextResponse.json(
      { success: true, message: `${sprint.nombre} creado exitosamente`, data: sprint },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error al crear Sprint:', error);
    return NextResponse.json({ success: false, message: 'Error interno del servidor' }, { status: 500 });
  }
}
