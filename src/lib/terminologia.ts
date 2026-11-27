export type RubroTipo = 'CONSTRUCCION' | 'SOFTWARE' | 'VETERINARIA';

export interface PasoFlujo {
  paso: number;
  badge: string;
  titulo: string;
  subtitulo: string;
  descripcion: string;
  ejemploReal: string;
  iconName: 'Users' | 'Layers' | 'ShieldCheck' | 'Lock' | 'AlertTriangle';
}

export interface ModuloCardInfo {
  titulo: string;
  descripcion: string;
}

export interface RubroModulos {
  reuniones: ModuloCardInfo;
  canvas: ModuloCardInfo;
  ecs: ModuloCardInfo;
  aprobaciones: ModuloCardInfo;
  lineasBase: ModuloCardInfo;
  cambios: ModuloCardInfo;
  bitacora: ModuloCardInfo;
  trazabilidad: ModuloCardInfo;
  reportes: ModuloCardInfo;
  ecsAtajoSubtitulo: string;
}

export interface RubroConfig {
  nombreIndustria: string;
  badgeIndustria: string;

  // Entidad principal
  proyectoLabel: string;
  proyectoLabelPlural: string;
  proyectoPlaceholder: string;
  proyectoCodigoEjemplo: string;
  clienteLabel: string;
  clientePlaceholder: string;

  // Paso 1: Reuniones / Acuerdos
  reunionesTitulo: string;
  reunionesSubtitulo: string;
  reunionTipoClienteLabel: string;
  reunionTipoEquipoLabel: string;
  reunionEjemploTema: string;

  // Paso 2: Entregables (ECS)
  ecsLabel: string;
  ecsLabelPlural: string;
  ecsSubtitulo: string;
  ecsTipos: { valor: string; label: string; placeholder: string }[];
  ecsEjemploCodigo: string;
  ecsEjemploNombre: string;
  ecsUbicacionLabel: string;
  ecsUbicacionPlaceholder: string;
  ecsDescripcionPlaceholder: string;
  versionEjemploMotivo: string;

  // Paso 3: Aprobación Técnica
  aprobadorCargo: string;
  aprobadorRolLabel: string;
  aprobacionSubtitulo: string;

  // Paso 4: Línea Base
  lineaBaseLabel: string;
  lineaBaseSubtitulo: string;
  lineaBaseExplicacion: string;
  lineaBaseEjemploCodigo: string;
  lineaBaseEjemploNombre: string;

  // Paso 5: Control de Cambios (RFC)
  cambioLabel: string;
  cambioSubtitulo: string;
  cambioEjemploCodigo: string;
  cambioEjemploDescripcion: string;
  cambioEjemploJustificacion: string;
  cambioEjemploResolucion: string;

  // Bitácora Técnica
  bitacoraLabel: string;
  bitacoraSubtitulo: string;
  bitacoraUnidadAvanzada: string;
  bitacoraMaterialConsumido: string;

  // Matriz de Trazabilidad
  trazabilidadLabel: string;
  trazabilidadSubtitulo: string;

  // Recomendaciones Dinámicas
  recomendaciones: {
    pendientesAprobacion: (n: number) => string;
    sinLineaBase: string;
    lineaBaseVigente: string;
    sinProyectos: string;
  };

  // Módulos del Sistema
  modulos: RubroModulos;

  // Guía de 5 Pasos
  pasosGuia: PasoFlujo[];
}

const CONFIG_SGCS_UNIFICADA: RubroConfig = {
  nombreIndustria: 'Ingeniería de Software (SGCS)',
  badgeIndustria: 'Gestión de Configuración y Proyectos',

  proyectoLabel: 'Proyecto',
  proyectoLabelPlural: 'Proyectos',
  proyectoPlaceholder: 'Ej. Plataforma Web de Gestión Académica y Pagos',
  proyectoCodigoEjemplo: 'PRY-SGCS-01',
  clienteLabel: 'Cliente / Área Solicitante',
  clientePlaceholder: 'Ej. Facultad de Ingeniería / Empresa Cliente',

  reunionesTitulo: 'Comités, Minutas y Acuerdos',
  reunionesSubtitulo: 'Acuerdos de alcance, requisitos y compromisos pactados con el equipo y cliente',
  reunionTipoClienteLabel: 'Con Cliente / Product Owner (Revisión de Alcance y Demo)',
  reunionTipoEquipoLabel: 'Con Equipo Técnico (Planificación / Seguimiento)',
  reunionEjemploTema: 'Validación de requisitos del módulo de pagos y cronograma de entregas',

  ecsLabel: 'Entregable (ECS)',
  ecsLabelPlural: 'Entregables (ECS)',
  ecsSubtitulo: 'Catálogo versionado de documentos, arquitectura, código fuente, base de datos y pruebas',
  ecsTipos: [
    { valor: 'DOCUMENTO', label: 'Especificación / Documento (SRS, Manual)', placeholder: 'Ej. Especificación de Requerimientos del Sistema (SRS)' },
    { valor: 'DISENO', label: 'Arquitectura y Diseño (SAD, UI/UX)', placeholder: 'Ej. Documento de Arquitectura de Software (SAD) o Prototipo' },
    { valor: 'CODIGO_FUENTE', label: 'Módulo / Código Fuente (Backend / Frontend)', placeholder: 'Ej. Servicio de Autenticación y Roles de Usuario' },
    { valor: 'BASE_DATOS', label: 'Modelo de Datos / Scripts SQL', placeholder: 'Ej. Esquema Prisma y Tablas Principales PostgreSQL' },
    { valor: 'CASO_PRUEBA', label: 'Casos y Evidencias de Prueba (QA)', placeholder: 'Ej. Matriz de Pruebas Funcionales e Integración' },
    { valor: 'OTRO', label: 'Configuración / Despliegue', placeholder: 'Ej. Manual de Despliegue y Variables de Entorno' },
  ],
  ecsEjemploCodigo: 'SRS-CU01',
  ecsEjemploNombre: 'Especificación de Requisitos - Caso de Uso 01',
  ecsUbicacionLabel: 'Enlace o Evidencia del Entregable (GitHub, Drive, Figma o Documento)',
  ecsUbicacionPlaceholder: 'Ej. https://github.com/equipo/proyecto/docs/SRS-CU01.md o enlace de Drive',
  ecsDescripcionPlaceholder: 'Ej. Detalle funcional del caso de uso, reglas de negocio y criterios de aceptación.',
  versionEjemploMotivo: 'Ej. Incorporación de validaciones solicitadas tras la revisión del equipo.',

  aprobadorCargo: 'Líder Técnico / Calidad (QA)',
  aprobadorRolLabel: 'Aprobador / Calidad',
  aprobacionSubtitulo: 'Revisión y visto bueno formal del entregable antes de congelarlo en una línea base',

  lineaBaseLabel: 'Línea Base (Hito Congelado)',
  lineaBaseSubtitulo: 'Conjunto oficial e inmutable de entregables aprobados en una etapa o release',
  lineaBaseExplicacion: 'Congela los entregables aprobados para proteger el alcance. Cualquier modificación posterior debe tramitarse mediante una Solicitud de Cambio (RFC).',
  lineaBaseEjemploCodigo: 'LB-ELAB-01',
  lineaBaseEjemploNombre: 'Línea Base de Arquitectura y Requisitos Aprobados',

  cambioLabel: 'Solicitud de Cambio (RFC)',
  cambioSubtitulo: 'Evaluación secuencial de cambios por Caso de Uso, Requerimiento y objetos afectados',
  cambioEjemploCodigo: 'RFC-001',
  cambioEjemploDescripcion: 'Agregar validación de doble factor y ajuste en el flujo del Caso de Uso CU01.',
  cambioEjemploJustificacion: 'Requerimiento de seguridad solicitado para proteger el acceso de administradores.',
  cambioEjemploResolucion: 'Se aprueba la RFC-001 con impacto moderado y se autoriza la nueva versión v1.1.0.',

  bitacoraLabel: 'Bitácora de Avances e Impedimentos',
  bitacoraSubtitulo: 'Registro diario de progreso del equipo, bloqueos activos y seguimiento operativo',
  bitacoraUnidadAvanzada: 'Entregables / Tareas Completadas',
  bitacoraMaterialConsumido: 'Horas Invertidas',

  trazabilidadLabel: 'Matriz de Trazabilidad (CU → SRS → SAD → Código)',
  trazabilidadSubtitulo: 'Conexión completa desde los casos de uso y requisitos hasta la arquitectura, código y cambios',

  recomendaciones: {
    pendientesAprobacion: (n) => `Hay ${n} entregable(s) esperando revisión y dictamen de aprobación.`,
    sinLineaBase: 'Tienes entregables aprobados listos para consolidar en tu primera Línea Base oficial.',
    lineaBaseVigente: 'Línea Base vigente activa. El equipo puede continuar con las siguientes actividades del cronograma.',
    sinProyectos: 'Aún no hay proyectos registrados. Crea tu primer proyecto eligiendo metodología RUP o SCRUM.',
  },

  modulos: {
    reuniones: {
      titulo: 'Comités y Minutas',
      descripcion: 'Acuerdos de alcance, requisitos y compromisos registrados con el cliente y el equipo.',
    },
    canvas: {
      titulo: 'Línea de Tiempo del Proyecto',
      descripcion: 'Seguimiento cronológico de etapas, entregables, aprobaciones y solicitudes de cambio.',
    },
    ecs: {
      titulo: 'Catálogo de Entregables (ECS)',
      descripcion: 'Gestión versionada de documentos SRS, arquitectura SAD, código fuente, base de datos y pruebas.',
    },
    aprobaciones: {
      titulo: 'Aprobaciones y Dictamen',
      descripcion: 'Control de calidad y visto bueno formal sobre cada nueva versión subida por el equipo.',
    },
    lineasBase: {
      titulo: 'Líneas Base Oficiales',
      descripcion: 'Congelamiento formal de entregables aprobados por hito o release para evitar cambios sin control.',
    },
    cambios: {
      titulo: 'Control de Cambios (RFC)',
      descripcion: 'Flujo secuencial por Caso de Uso, Requerimiento y objetos impactados ante el comité.',
    },
    bitacora: {
      titulo: 'Bitácora y Bloqueos',
      descripcion: 'Reporte diario de avance de actividades y alertas tempranas ante impedimentos técnicos.',
    },
    trazabilidad: {
      titulo: 'Trazabilidad por Caso de Uso',
      descripcion: 'Mapa bidireccional conectando Caso de Uso, SRS, SAD, Implementación y Solicitudes de Cambio.',
    },
    reportes: {
      titulo: 'Reportes Formales (CSA)',
      descripcion: 'Emisión de actas auditadas, matrices de trazabilidad y exportación de inventarios en CSV/PDF.',
    },
    ecsAtajoSubtitulo: 'Documentos SRS, SAD, código o pruebas',
  },

  pasosGuia: [
    {
      paso: 1,
      badge: 'Configuración',
      titulo: 'Proyecto y Metodología',
      subtitulo: 'RUP o SCRUM con Cronograma',
      descripcion: 'Se define el proyecto, su fecha de inicio/fin y la metodología para generar sus etapas y entregables.',
      ejemploReal: 'Creación del proyecto bajo metodología RUP con sus fases Inicio, Elaboración, Construcción y Transición.',
      iconName: 'Users',
    },
    {
      paso: 2,
      badge: 'Asignación',
      titulo: 'Entrega y Aceptación (Handshake)',
      subtitulo: 'Control de Entregables (ECS)',
      descripcion: 'Cada responsable acepta formalmente su asignación en la bandeja y registra las versiones de su entregable.',
      ejemploReal: 'El desarrollador acepta la actividad CU01 y registra la versión v1.0.0 del entregable.',
      iconName: 'Layers',
    },
    {
      paso: 3,
      badge: 'Calidad',
      titulo: 'Dictamen de Aprobación',
      subtitulo: 'Revisión del Aprobador / QA',
      descripcion: 'El responsable de calidad revisa la evidencia o enlace del entregable y emite su aprobación formal.',
      ejemploReal: 'El aprobador valida la versión v1.0.0 y la deja lista para formar parte de la línea base.',
      iconName: 'ShieldCheck',
    },
    {
      paso: 4,
      badge: 'Congelamiento',
      titulo: 'Línea Base Oficial',
      subtitulo: 'Hito Inmutable del Proyecto',
      descripcion: 'Se congelan los entregables aprobados formando una Línea Base protegida contra modificaciones directas.',
      ejemploReal: 'Se congela la Línea Base de Elaboración (Hito LCA) con el SRS y SAD aprobados.',
      iconName: 'Lock',
    },
    {
      paso: 5,
      badge: 'Control CCB',
      titulo: 'Solicitud de Cambio (RFC)',
      subtitulo: 'Gestión Secuencial de Impacto',
      descripcion: 'Si se requiere modificar un entregable congelado, se radica una RFC indicando Caso de Uso, Requerimiento y objetos afectados.',
      ejemploReal: 'Se radica la RFC-001 sobre CU01, se aprueba el impacto y se genera la versión v1.1.0 trazable.',
      iconName: 'AlertTriangle',
    },
  ],
};

export const CATALOGO_TERMINOLOGIA: Record<RubroTipo, RubroConfig> = {
  CONSTRUCCION: CONFIG_SGCS_UNIFICADA,
  SOFTWARE: CONFIG_SGCS_UNIFICADA,
  VETERINARIA: CONFIG_SGCS_UNIFICADA,
};

export function getTerminologia(_rubro?: string | null): RubroConfig {
  return CONFIG_SGCS_UNIFICADA;
}
