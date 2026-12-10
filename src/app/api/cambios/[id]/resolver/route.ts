import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { EstadoAsignacion, EstadoCambio, RolUsuario } from '@prisma/client';

export const dynamic = 'force-dynamic';

interface RouteParams {
  params: { id: string };
}

const resolverSchema = z.object({
  decision: z.enum(['APROBADA', 'RECHAZADA'], {
    errorMap: () => ({ message: 'La decisión debe ser APROBADA o RECHAZADA' }),
  }),
  justificacion: z
    .string()
    .min(5, 'La justificación formal del dictamen debe tener al menos 5 caracteres'),
});

// -------------------------------------------------------------
// POST: Dictamen formal del comité aprobador (RF-14, RNF-02, RNF-10)
// -------------------------------------------------------------
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ success: false, message: 'No autenticado' }, { status: 401 });
    }

    // Verificación estricta de rol en servidor (RNF-02, RF-14)
    const rolesPermitidos: RolUsuario[] = [RolUsuario.SUPERADMIN, RolUsuario.ADMINISTRADOR, RolUsuario.APROBADOR];
    if (!rolesPermitidos.includes(session.rol)) {
      return NextResponse.json(
        { success: false, message: 'Permiso denegado: solo el Responsable de Aprobación o Administrador puede dictaminar cambios' },
        { status: 403 }
      );
    }

    const { id: solicitudId } = params;
    const body = await request.json();
    const validation = resolverSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, message: 'Datos de dictamen inválidos', errors: validation.error.format() },
        { status: 400 }
      );
    }

    const data = validation.data;

    // Verificar existencia y pertenencia
    const solicitud = await prisma.solicitudCambio.findFirst({
      where: {
        id: solicitudId,
        ecs: {
          proyecto: {
            organizacion_id: session.organizacionId,
          },
        },
      },
      include: {
        evaluacion: true,
        ecs: {
          select: {
            id: true,
            nombre: true,
            proyecto_id: true,
            responsable_id: true,
            proyecto: {
              select: { fecha_inicio: true, fecha_estimada_fin: true },
            },
          },
        },
      },
    });

    if (!solicitud) {
      return NextResponse.json(
        { success: false, message: 'Solicitud de Cambio no encontrada o no pertenece a su organización' },
        { status: 404 }
      );
    }

    if (solicitud.estado === EstadoCambio.IMPLEMENTADA) {
      return NextResponse.json(
        { success: false, message: 'La solicitud ya ha sido implementada y su dictamen es definitivo' },
        { status: 400 }
      );
    }

    const nuevoEstado = data.decision === 'APROBADA' ? EstadoCambio.APROBADA : EstadoCambio.RECHAZADA;

    // Transacción ACID (RNF-08)
    const solicitudActualizada = await prisma.$transaction(async (tx) => {
      const updated = await tx.solicitudCambio.update({
        where: { id: solicitudId },
        data: {
          estado: nuevoEstado,
          resolutor_id: session.userId,
          resolucion_justificacion: data.justificacion.trim(),
          fecha_resolucion: new Date(),
        },
      });

      // Si se aprueba el RFC, asignar actividad pendiente al responsable del ECS para que le llegue a su Bandeja
      if (nuevoEstado === EstadoCambio.APROBADA && solicitud.ecs?.responsable_id) {
        const hoy = new Date();
        const pInicio = solicitud.ecs.proyecto?.fecha_inicio;
        const pFin = solicitud.ecs.proyecto?.fecha_estimada_fin;
        let inicioAct = pInicio && hoy < pInicio ? pInicio : hoy;
        if (pFin && inicioAct > pFin) inicioAct = pFin;

        const en7Dias = new Date(inicioAct.getTime() + 7 * 24 * 60 * 60 * 1000);
        let finAct = pFin && en7Dias > pFin ? pFin : en7Dias;
        if (finAct < inicioAct) finAct = inicioAct;

        const primeraEtapa = await tx.etapaProyecto.findFirst({
          where: { proyecto_id: solicitud.ecs.proyecto_id },
          orderBy: { orden: 'asc' },
        });

        await tx.actividadCronograma.create({
          data: {
            proyecto_id: solicitud.ecs.proyecto_id,
            etapa_id: primeraEtapa?.id || null,
            titulo: `Implementar ${updated.codigo}: ${solicitud.ecs.nombre}`,
            descripcion: `Cambio aprobado por RFC (${updated.codigo}): ${solicitud.descripcion}`,
            codigo_caso_uso: 'RFC',
            fecha_inicio: inicioAct,
            fecha_fin: finAct,
            responsable_id: solicitud.ecs.responsable_id,
            ecs_id: solicitud.ecs_id,
            estado_asignacion: EstadoAsignacion.PENDIENTE_ACEPTACION,
          },
        });
      }

      // Registro de auditoría (RNF-10)
      await tx.auditoriaLog.create({
        data: {
          usuario_id: session.userId,
          accion: `DICTAMEN_${data.decision}_CAMBIO`,
          entidad: 'SOLICITUD_CAMBIO',
          entidad_id: solicitudId,
          datos_nuevos: {
            codigo: updated.codigo,
            decision: data.decision,
            justificacion: data.justificacion.trim(),
            fecha_resolucion: updated.fecha_resolucion,
          },
          ip_address: request.headers.get('x-forwarded-for') || '127.0.0.1',
          user_agent: request.headers.get('user-agent') || 'desconocido',
        },
      });

      return updated;
    });

    return NextResponse.json({
      success: true,
      message: `Solicitud de Cambio dictaminada como ${data.decision} exitosamente`,
      data: solicitudActualizada,
    });
  } catch (error) {
    console.error('Error al dictaminar Solicitud de Cambio:', error);
    return NextResponse.json(
      { success: false, message: 'Error interno al emitir el dictamen formal' },
      { status: 500 }
    );
  }
}
