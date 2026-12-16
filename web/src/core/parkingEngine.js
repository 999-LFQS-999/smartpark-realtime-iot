export function normalizePlate(plate) {
  return String(plate || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function levenshteinDistance(a, b) {
  const s1 = String(a || '');
  const s2 = String(b || '');
  if (s1 === s2) return 0;
  if (!s1.length) return s2.length;
  if (!s2.length) return s1.length;

  let prev = Array.from({ length: s2.length + 1 }, (_, i) => i);
  for (let i = 0; i < s1.length; i += 1) {
    const curr = [i + 1];
    for (let j = 0; j < s2.length; j += 1) {
      const cost = s1[i] === s2[j] ? 0 : 1;
      curr.push(Math.min(curr[j] + 1, prev[j + 1] + 1, prev[j] + cost));
    }
    prev = curr;
  }
  return prev[s2.length];
}

export function findMatchingActiveEntry(entries, scannedPlate) {
  const norm = normalizePlate(scannedPlate);
  if (norm.length < 4) return null;

  const active = entries.filter((e) => !e.horaSalida);
  const exact = active.find((e) => normalizePlate(e.placa) === norm);
  if (exact) return { entry: exact, matchType: 'exact', distance: 0 };

  const fuzzy = active.find((e) => {
    const cand = normalizePlate(e.placa);
    return cand.length >= 4 && levenshteinDistance(norm, cand) <= 1;
  });
  if (fuzzy) return { entry: fuzzy, matchType: 'fuzzy', distance: 1 };

  return null;
}

export function calculateParkingFee({ minutes, isVip, tariffs }) {
  if (isVip) return 0;
  const mins = Math.max(1, Number(minutes || 1));
  const grace = Number(tariffs?.minutosGracia ?? 5);
  if (mins <= grace) return 0;
  const minFee = Number(tariffs?.tarifaMinima ?? 3.0);
  const perMin = Number(tariffs?.tarifaMinuto ?? 1.5);
  return Number(Math.max(minFee, mins * perMin).toFixed(2));
}

export function generateTicketCode(seq = 1) {
  const rand = Math.random().toString(16).slice(2, 6).toUpperCase().padEnd(4, '0');
  return `SP-${String(seq).padStart(4, '0')}-${rand}`;
}

export function formatCurrency(amount, symbol = 'Bs.') {
  return `${symbol} ${Number(amount || 0).toFixed(2)}`;
}

export function buildWhatsAppSupportUrl(phone, message) {
  const digits = String(phone || '').replace(/\D+/g, '');
  const encoded = encodeURIComponent(message || '');
  return digits
    ? `https://wa.me/${digits}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}
