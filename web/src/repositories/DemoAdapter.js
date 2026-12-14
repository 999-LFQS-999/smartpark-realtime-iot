import {
  calculateParkingFee,
  findMatchingActiveEntry,
  generateTicketCode,
  normalizePlate,
} from '../core/parkingEngine.js';
import { createInitialSmartParkState } from './seedData.js';

const STORAGE_KEY = 'smartpark_v2_demo_state';

function readState() {
  try {
    if (typeof localStorage === 'undefined') return createInitialSmartParkState();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = createInitialSmartParkState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    return JSON.parse(raw);
  } catch {
    return createInitialSmartParkState();
  }
}

function writeState(next) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage errors
  }
  return next;
}

function pushAudit(state, user, action, detail) {
  const row = {
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    actor: user?.username || 'system',
    role: user?.role || 'system',
    action,
    detail,
    createdAt: new Date().toISOString(),
  };
  return [row, ...(state.auditLogs || [])].slice(0, 120);
}

export class DemoAdapter {
  getState() {
    return readState();
  }

  resetDemo() {
    return writeState(createInitialSmartParkState());
  }

  async login({ username, roleHint }) {
    const state = readState();
    const match = state.users.find(
      (u) => (roleHint && u.role === roleHint) || u.username.toLowerCase() === String(username || '').toLowerCase()
    );
    if (!match) throw new Error('Usuario no encontrado.');
    return { user: match, token: `demo-token-${match.role}` };
  }

  async openShift({ user, montoInicial }) {
    const state = readState();
    const exists = state.shifts.find((s) => s.estado === 'ABIERTO' && s.usuario === user.username);
    if (exists) throw new Error('Ya tienes un turno abierto.');
    const amt = Number(montoInicial);
    if (Number.isNaN(amt) || amt < 0) throw new Error('Monto inicial inválido.');
    const shift = {
      id: state.shifts.length + 1,
      usuario: user.username,
      operadorNombre: user.name,
      montoInicial: amt,
      efectivoEsperado: amt,
      efectivoDeclarado: null,
      totalQr: 0,
      totalTarjeta: 0,
      diferencia: null,
      estado: 'ABIERTO',
      openedAt: new Date().toISOString(),
      closedAt: null,
    };
    return writeState({
      ...state,
      shifts: [shift, ...state.shifts],
      auditLogs: pushAudit(state, user, 'SHIFT_OPENED', `Apertura turno #${shift.id} con Bs. ${amt.toFixed(2)}`),
    });
  }

  async closeShift({ user, shiftId, efectivoDeclarado }) {
    const state = readState();
    const shift = state.shifts.find((s) => s.id === shiftId && s.estado === 'ABIERTO');
    if (!shift) throw new Error('Turno abierto no encontrado.');
    const declared = Number(efectivoDeclarado);
    if (Number.isNaN(declared) || declared < 0) throw new Error('Efectivo declarado inválido.');
    const diff = Number((declared - shift.efectivoEsperado).toFixed(2));
    const updatedShifts = state.shifts.map((s) =>
      s.id === shiftId
        ? { ...s, efectivoDeclarado: declared, diferencia: diff, estado: 'CERRADO', closedAt: new Date().toISOString() }
        : s
    );
    return writeState({
      ...state,
      shifts: updatedShifts,
      auditLogs: pushAudit(state, user, 'SHIFT_CLOSED', `Cierre turno #${shiftId}: diferencia Bs. ${diff.toFixed(2)}`),
    });
  }

  async registerEntry({ user, placa }) {
    const cleanPlate = String(placa || '').trim().toUpperCase();
    if (normalizePlate(cleanPlate).length < 4) throw new Error('Placa inválida.');
    const state = readState();
    const freeSlot = state.slots.find((s) => s.estado === 'libre');
    if (!freeSlot) throw new Error('Parqueo completo: no hay cajones libres.');
    const nowIso = new Date().toISOString();
    const nextId = (state.records[0]?.id || 100) + 1;
    const ticketCode = generateTicketCode(nextId);
    const vip = state.vipPasses.some((v) => v.activo && normalizePlate(v.placa) === normalizePlate(cleanPlate));

    const record = {
      id: nextId,
      ticketCode,
      placa: cleanPlate,
      cajonId: freeSlot.id,
      horaEntrada: nowIso,
      horaSalida: null,
      duracionMinutos: 0,
      costoTotal: 0,
      pagado: false,
      metodoPago: vip ? 'VIP' : 'Efectivo',
      esVip: vip,
    };

    const updatedSlots = state.slots.map((s) =>
      s.id === freeSlot.id ? { ...s, estado: 'ocupado', placaActual: cleanPlate, horaOcupacion: nowIso, distanciaCm: 6.2 } : s
    );

    const next = writeState({
      ...state,
      slots: updatedSlots,
      records: [record, ...state.records],
      hardware: { ...state.hardware, barreraEntrada: 'abierta' },
      auditLogs: pushAudit(state, user, 'ENTRY_RECORDED', `Ingreso ${cleanPlate} -> Cajón 0${freeSlot.id} (${ticketCode})`),
    });
    return { state: next, record };
  }

  async registerExit({ user, identifier, byQr = false, metodoPago = 'Efectivo' }) {
    const state = readState();
    let target = null;
    let matchInfo = 'qr';

    if (byQr) {
      target = state.records.find(
        (r) => !r.horaSalida && r.ticketCode.toUpperCase() === String(identifier || '').trim().toUpperCase()
      );
    } else {
      const m = findMatchingActiveEntry(state.records, identifier);
      if (m) {
        target = m.entry;
        matchInfo = m.matchType;
      }
    }

    if (!target) throw new Error('No se encontró vehículo o ticket activo coincidente.');

    const mins = Math.max(1, Math.round((Date.now() - Date.parse(target.horaEntrada)) / 60000));
    const vip = state.vipPasses.some((v) => v.activo && normalizePlate(v.placa) === normalizePlate(target.placa));
    const cost = calculateParkingFee({ minutes: mins, isVip: vip, tariffs: state.tariffs });
    const nowIso = new Date().toISOString();

    const updatedRecords = state.records.map((r) =>
      r.id === target.id
        ? { ...r, horaSalida: nowIso, duracionMinutos: mins, costoTotal: cost, pagado: true, metodoPago: vip ? 'VIP' : metodoPago, esVip: vip }
        : r
    );
    const updatedSlots = state.slots.map((s) =>
      s.id === target.cajonId ? { ...s, estado: 'libre', placaActual: null, horaOcupacion: null, distanciaCm: 145.0 } : s
    );

    const openShift = state.shifts.find((s) => s.estado === 'ABIERTO');
    const updatedShifts = state.shifts.map((s) => {
      if (!openShift || s.id !== openShift.id || cost <= 0) return s;
      return {
        ...s,
        efectivoEsperado: metodoPago === 'Efectivo' ? Number((s.efectivoEsperado + cost).toFixed(2)) : s.efectivoEsperado,
        totalQr: metodoPago === 'QR' ? Number((s.totalQr + cost).toFixed(2)) : s.totalQr,
        totalTarjeta: metodoPago === 'Tarjeta' ? Number((s.totalTarjeta + cost).toFixed(2)) : s.totalTarjeta,
      };
    });

    const settled = updatedRecords.find((r) => r.id === target.id);
    const next = writeState({
      ...state,
      slots: updatedSlots,
      records: updatedRecords,
      shifts: updatedShifts,
      hardware: { ...state.hardware, barreraSalida: 'abierta' },
      auditLogs: pushAudit(state, user, 'EXIT_SETTLED', `Salida ${target.placa} (${matchInfo}): Bs. ${cost.toFixed(2)} [${vip ? 'VIP' : metodoPago}]`),
    });
    return { state: next, record: settled, matchInfo };
  }

  async manualBarrier({ user, gate, action, reason }) {
    if (!reason || reason.trim().length < 5) {
      throw new Error('Debe ingresar un motivo obligatorio (mínimo 5 caracteres).');
    }
    const state = readState();
    const field = gate === 'entrada' ? 'barreraEntrada' : 'barreraSalida';
    const nextStateVal = action === 'abrir' ? 'abierta' : 'cerrada';
    return writeState({
      ...state,
      hardware: { ...state.hardware, [field]: nextStateVal },
      auditLogs: pushAudit(state, user, 'MANUAL_BARRIER', `Barrera ${gate} -> ${nextStateVal} | Motivo: ${reason.trim()}`),
    });
  }

  async updateTariffs({ user, patch }) {
    const state = readState();
    return writeState({
      ...state,
      tariffs: { ...state.tariffs, ...patch },
      auditLogs: pushAudit(state, user, 'TARIFFS_UPDATED', `Actualización tarifas (${Object.keys(patch).join(', ')})`),
    });
  }

  async addVipPass({ user, placa, titular, plan }) {
    const clean = String(placa || '').trim().toUpperCase();
    if (!clean || !titular.trim()) throw new Error('Placa y titular son requeridos.');
    const state = readState();
    const exists = state.vipPasses.some((v) => normalizePlate(v.placa) === normalizePlate(clean));
    if (exists) throw new Error('La placa ya tiene un pase VIP activo.');
    const vip = { id: `vip-${Date.now()}`, placa: clean, titular: titular.trim(), plan: plan || 'Mensual 24/7', activo: true };
    return writeState({
      ...state,
      vipPasses: [vip, ...state.vipPasses],
      auditLogs: pushAudit(state, user, 'VIP_ADDED', `Alta pase VIP ${clean} (${vip.titular})`),
    });
  }

  async removeVipPass({ user, vipId }) {
    const state = readState();
    const target = state.vipPasses.find((v) => v.id === vipId);
    return writeState({
      ...state,
      vipPasses: state.vipPasses.filter((v) => v.id !== vipId),
      auditLogs: pushAudit(state, user, 'VIP_REMOVED', `Baja pase VIP ${target?.placa || vipId}`),
    });
  }

  async simulateTelemetry({ user, humoMq2, tempC }) {
    const state = readState();
    const h = Number(humoMq2);
    const t = Number(tempC);
    const danger = h >= state.hardware.umbralHumo || t >= 50;
    const alerts = danger
      ? [{ id: `al-${Date.now()}`, tipo: 'humo', valor: h, mensaje: `Alerta térmica/MQ-2: ${h} ppm · ${t}°C`, timestamp: new Date().toISOString() }, ...state.alerts].slice(0, 10)
      : state.alerts;
    return writeState({
      ...state,
      hardware: { ...state.hardware, humoMq2: h, tempC: t, alarmaBuzzer: danger },
      alerts,
      auditLogs: pushAudit(state, user, 'TELEMETRY_SIM', `Simulación sensores: MQ-2=${h} ppm, Temp=${t}°C`),
    });
  }
}
