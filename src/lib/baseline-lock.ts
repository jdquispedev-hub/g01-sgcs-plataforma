import { prisma } from '@/lib/prisma';
import { EstadoCambio, EstadoLineaBase } from '@prisma/client';

export interface EcsControlConfiguracion {
  congelado: boolean;
  linea_base_vigente: {
    id: string;
    codigo: string;
    nombre: string;
  } | null;
  rfc_aprobado: {
    id: string;
    codigo: string;
    descripcion: string;
  } | null;
  bloqueado_para_cambios: boolean;
}

/**
 * Determina si un ECS está congelado en una Línea Base VIGENTE y si cuenta
 * con un RFC en estado APROBADA que autorice registrar cambios/nuevas versiones.
 */
export async function getEcsControlConfiguracion(
  ecsId: string
): Promise<EcsControlConfiguracion> {
  const [lineaBaseVersion, rfcAprobado] = await Promise.all([
    prisma.lineaBaseVersion.findFirst({
      where: {
        version_ecs: { ecs_id: ecsId },
        linea_base: { estado: EstadoLineaBase.VIGENTE },
      },
      select: {
        linea_base: {
          select: { id: true, codigo: true, nombre: true },
        },
      },
      orderBy: {
        linea_base: { created_at: 'desc' },
      },
    }),
    prisma.solicitudCambio.findFirst({
      where: {
        ecs_id: ecsId,
        estado: EstadoCambio.APROBADA,
      },
      select: {
        id: true,
        codigo: true,
        descripcion: true,
      },
      orderBy: { fecha_resolucion: 'desc' },
    }),
  ]);

  const lineaBaseVigente = lineaBaseVersion?.linea_base ?? null;
  const congelado = Boolean(lineaBaseVigente);
  const bloqueadoParaCambios = congelado && !rfcAprobado;

  return {
    congelado,
    linea_base_vigente: lineaBaseVigente,
    rfc_aprobado: rfcAprobado,
    bloqueado_para_cambios: bloqueadoParaCambios,
  };
}
