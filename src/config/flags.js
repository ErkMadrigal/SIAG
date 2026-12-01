// Las altas de empleados llegan por el webhook de la plataforma de Grupo SS.
// true = ya no se pueden dar de alta empleados a mano desde el panel (los colaboradores/usuarios sí).
export const ALTA_EMPLEADOS_BLOQUEADA = true

// Vistas descontinuadas (nómina, tabulador, registro rápido, altas/bajas): no se muestran a nadie, ni a SuperAdmin.
export const VISTAS_OCULTAS = [
  'prenomina', 'cargar_nomina', 'fatiga_buscador', 'nomina_workflow', 'revisar_nomina',
  'dispersar_nomina', 'altas_bajas', 'tabulador', 'registro_rapido',
]

// Roles/módulos del catálogo de permisos que ya no se ofrecen al dar de alta o editar un colaborador (por nombre)
export const ROLES_OCULTOS_RE = /n[oó]mina|tabulador|registro\s*r[aá]pido|altas?\s*y\s*bajas?|fatiga|dispers/i
