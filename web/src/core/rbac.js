export const ROLES = {
  admin: {
    id: 'admin',
    label: 'Administrador / Hardware & Tarifas',
    shortLabel: 'Admin IoT',
    workspace: '/admin',
    color: '#00E5FF',
    accentBg: 'rgba(0, 229, 255, 0.14)',
    summary: 'Control de hardware ESP32/Arduino, tarifas flexibles, abonados VIP, alarma de emergencia y auditoría.',
    canList: ['Configurar tarifas, gracia y WhatsApp', 'Gestionar abonados VIP mensuales', 'Supervisar sensores MQ-2/LM35 y auditoría'],
    cannotList: ['Ninguna restricción operativa o técnica'],
    permissions: ['*'],
  },
  operador: {
    id: 'operador',
    label: 'Operador de Caseta / Caja',
    shortLabel: 'Operador',
    workspace: '/operador',
    color: '#00E676',
    accentBg: 'rgba(0, 230, 118, 0.14)',
    summary: 'Apertura/cierre de turno, captura LPR + Levenshtein, cobro por QR/placa, barrera manual auditada y ticket 80mm.',
    canList: ['Abrir/cerrar su turno de caja', 'Registrar ingresos LPR y cobros por QR/placa', 'Accionar barrera manual con motivo obligatorio'],
    cannotList: ['Modificar tarifas ni reglas de gracia', 'Dar de alta o baja abonados VIP', 'Ver historial completo de auditoría admin'],
    permissions: ['shifts:manage', 'gates:operate', 'gates:manual', 'entries:write', 'exits:write', 'kiosk:read'],
  },
  finanzas: {
    id: 'finanzas',
    label: 'Finanzas / Auditoría de Caja',
    shortLabel: 'Finanzas',
    workspace: '/finanzas',
    color: '#EC4899',
    accentBg: 'rgba(236, 72, 153, 0.14)',
    summary: 'Recaudación desglosada por Efectivo/QR/Tarjeta, conciliación de turnos y exportación CSV.',
    canList: ['Auditar arqueos de turnos cerrados y activos', 'Desglosar ingresos por método de pago', 'Exportar reporte financiero CSV'],
    cannotList: ['Accionar barreras físicas ESP32', 'Registrar entradas/salidas manuales', 'Cambiar tarifas o sensores IoT'],
    permissions: ['finance:read', 'finance:export', 'shifts:read', 'kiosk:read'],
  },
};

export const ROLE_ORDER = ['admin', 'operador', 'finanzas'];

export const WORKSPACE_REQUIRED_ROLE = {
  '/admin': ['admin'],
  '/operador': ['admin', 'operador'],
  '/finanzas': ['admin', 'finanzas'],
};

export function hasPermission(role, perm) {
  const def = ROLES[role];
  if (!def) return false;
  if (def.permissions.includes('*')) return true;
  return def.permissions.includes(perm);
}

export function canAccessWorkspace(role, workspacePath) {
  if (!role || !workspacePath) return false;
  const clean = workspacePath.startsWith('/') ? workspacePath : `/${workspacePath}`;
  const allowed = WORKSPACE_REQUIRED_ROLE[clean];
  return Boolean(allowed && allowed.includes(role));
}

export function getDefaultRouteForRole(role) {
  return ROLES[role]?.workspace || '/';
}
