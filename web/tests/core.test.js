import test from 'node:test';
import assert from 'node:assert/strict';

import { canAccessWorkspace, getDefaultRouteForRole, hasPermission } from '../src/core/rbac.js';
import {
  buildWhatsAppSupportUrl,
  calculateParkingFee,
  findMatchingActiveEntry,
  generateTicketCode,
  levenshteinDistance,
} from '../src/core/parkingEngine.js';

test('SmartPark RBAC isolates admin, operador, and finanzas', () => {
  assert.equal(canAccessWorkspace('admin', '/admin'), true);
  assert.equal(canAccessWorkspace('admin', '/operador'), true);
  assert.equal(canAccessWorkspace('operador', '/operador'), true);
  assert.equal(canAccessWorkspace('operador', '/admin'), false);
  assert.equal(canAccessWorkspace('operador', '/finanzas'), false);
  assert.equal(canAccessWorkspace('finanzas', '/finanzas'), true);
  assert.equal(canAccessWorkspace('finanzas', '/operador'), false);
  assert.equal(getDefaultRouteForRole('operador'), '/operador');
  assert.equal(hasPermission('finanzas', 'gates:manual'), false);
});

test('Levenshtein fuzzy matcher matches 1-char OCR error and rejects distant plates', () => {
  assert.equal(levenshteinDistance('4021XRT', '4021XRF'), 1);
  const entries = [
    { id: 1, placa: '4021-XRT', horaSalida: null },
    { id: 2, placa: '7714-SCZ', horaSalida: '2026-12-13T10:00:00Z' },
  ];
  const exact = findMatchingActiveEntry(entries, '4021-XRT');
  assert.equal(exact?.matchType, 'exact');

  const fuzzy = findMatchingActiveEntry(entries, '4021-XRF');
  assert.equal(fuzzy?.matchType, 'fuzzy');
  assert.equal(fuzzy?.entry.id, 1);

  assert.equal(findMatchingActiveEntry(entries, '9999-ZZZ'), null);
});

test('Flexible tariff engine handles grace period, min fee, VIP pass, and WhatsApp CTA', () => {
  const tariffs = { tarifaMinuto: 1.5, tarifaMinima: 4.0, minutosGracia: 5 };
  assert.equal(calculateParkingFee({ minutes: 4, isVip: false, tariffs }), 0);
  assert.equal(calculateParkingFee({ minutes: 10, isVip: true, tariffs }), 0);
  assert.equal(calculateParkingFee({ minutes: 6, isVip: false, tariffs }), 9.0);
  assert.equal(calculateParkingFee({ minutes: 1, isVip: false, tariffs: { ...tariffs, minutosGracia: 0 } }), 4.0);

  const code = generateTicketCode(105);
  assert.ok(code.startsWith('SP-0105-'));

  const url = buildWhatsAppSupportUrl('+591 700-00000', 'Consulta Plan VIP');
  assert.ok(url.startsWith('https://wa.me/59170000000?text='));

  const genericUrl = buildWhatsAppSupportUrl('', 'Consulta Plan VIP');
  assert.ok(genericUrl.startsWith('https://wa.me/?text='));
});
