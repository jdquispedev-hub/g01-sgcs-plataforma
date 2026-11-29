/**
 * Convierte una fecha (Date o ISO string) al formato YYYY-MM-DD para comparación y inputs type="date".
 */
export function toDateInputString(value?: string | Date | null): string {
  if (!value) return '';
  if (typeof value === 'string') {
    const match = value.match(/^\d{4}-\d{2}-\d{2}/);
    if (match) return match[0];
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().split('T')[0];
}

/**
 * Valida que una fecha o rango [start, end] sea coherente y esté dentro de [projectStart, projectEnd].
 * Retorna un mensaje de error claro o null si es válido.
 */
export function validateWithinProjectRange(params: {
  start?: string | Date | null;
  end?: string | Date | null;
  projectStart?: string | Date | null;
  projectEnd?: string | Date | null;
  entityLabel?: string;
}): string | null {
  const { start, end, projectStart, projectEnd, entityLabel = 'el registro' } = params;
  const s = toDateInputString(start);
  const e = toDateInputString(end);
  const pStart = toDateInputString(projectStart);
  const pEnd = toDateInputString(projectEnd);

  if (s && e && e < s) {
    return 'La fecha de fin no puede ser anterior a la fecha de inicio.';
  }

  if (pStart) {
    if (s && s < pStart) {
      return `La fecha de inicio de ${entityLabel} no puede ser anterior al inicio del proyecto (${pStart}).`;
    }
    if (e && e < pStart) {
      return `La fecha límite de ${entityLabel} no puede ser anterior al inicio del proyecto (${pStart}).`;
    }
  }

  if (pEnd) {
    if (s && s > pEnd) {
      return `La fecha de inicio de ${entityLabel} no puede superar la fecha límite del proyecto (${pEnd}).`;
    }
    if (e && e > pEnd) {
      return `La fecha límite de ${entityLabel} no puede superar la fecha límite del proyecto (${pEnd}).`;
    }
  }

  return null;
}
