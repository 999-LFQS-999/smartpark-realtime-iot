// =====================================================================
// SMARTPARK IOT - CLIENTE WEB EN TIEMPO REAL v2.1
// Conexión WebSocket, IA PP-OCRv4, Telemetría Arduino y Control ESP32
// =====================================================================

let socket = null;
let reconnectTimer = null;
let buzzerActivo = false;
let buzzerManual = false;
let configActual = {};
let confirmarLimpiezaTimer = null;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Fallback SVG limpio cuando IP Webcam está desconectada
const SVG_CAM_OFFLINE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='640' height='360' viewBox='0 0 640 360'>" +
      "<rect width='640' height='360' fill='#090d16'/>" +
      "<text x='50%' y='46%' fill='#64748b' font-family='sans-serif' font-size='18' text-anchor='middle'>📷 Cámara IP sin señal (modo espera)</text>" +
      "<text x='50%' y='56%' fill='#475569' font-family='sans-serif' font-size='13' text-anchor='middle'>Usa 'Probar IA' o inicia IP Webcam y pulsa Reconectar</text>" +
    "</svg>"
  );

// Elementos DOM
const pillWs = document.getElementById('pill-ws');
const pillEsp32 = document.getElementById('pill-esp32');
const pillArduino = document.getElementById('pill-arduino');

const imgCamPreview = document.getElementById('img-cam-preview');
const camTimestamp = document.getElementById('cam-timestamp');
const camIpBadge = document.getElementById('cam-ip-badge');
const badgeCamStatus = document.getElementById('badge-cam-status');
const btnReconectarCam = document.getElementById('btn-reconectar-cam');

const txtPlacaActual = document.getElementById('txt-placa-actual');
const txtEventoTipo = document.getElementById('txt-evento-tipo');
const txtEventoCajon = document.getElementById('txt-evento-cajon');
const txtEventoCobro = document.getElementById('txt-evento-cobro');
const txtConfianzaVal = document.getElementById('txt-confianza-val');
const txtTiempoIa = document.getElementById('txt-tiempo-ia');
const barConfianzaFill = document.getElementById('bar-confianza-fill');
const txtOcrCrudo = document.getElementById('txt-ocr-crudo');

const statusBarEntrada = document.getElementById('status-barrera-entrada');
const statusBarSalida = document.getElementById('status-barrera-salida');

const txtCuposLibres = document.getElementById('txt-cupos-libres');
const slot1Card = document.getElementById('slot-1');
const slot2Card = document.getElementById('slot-2');
const distC1 = document.getElementById('dist-c1');
const distC2 = document.getElementById('dist-c2');
const placaC1 = document.getElementById('placa-c1');
const placaC2 = document.getElementById('placa-c2');

const txtHumoVal = document.getElementById('txt-humo-val');
const barHumoFill = document.getElementById('bar-humo-fill');
const txtHumoEstado = document.getElementById('txt-humo-estado');
const txtTempVal = document.getElementById('txt-temp-val');
const barTempFill = document.getElementById('bar-temp-fill');
const txtTempEstado = document.getElementById('txt-temp-estado');
const badgeBuzzer = document.getElementById('badge-buzzer');
const btnToggleBuzzer = document.getElementById('btn-toggle-buzzer');

const bannerIncendio = document.getElementById('banner-incendio');
const btnSilenciarAlarma = document.getElementById('btn-silenciar-alarma');

const tbodyRegistros = document.getElementById('tbody-registros');
const btnRefreshHistorial = document.getElementById('btn-refresh-historial');

// KPIs
const kpiCuposVal = document.getElementById('kpi-cupos-val');
const kpiCuposSub = document.getElementById('kpi-cupos-sub');
const kpiActivosVal = document.getElementById('kpi-activos-val');
const kpiActivosSub = document.getElementById('kpi-activos-sub');
const kpiRecaudacionVal = document.getElementById('kpi-recaudacion-val');
const kpiRecaudacionSub = document.getElementById('kpi-recaudacion-sub');
const kpiIaMotor = document.getElementById('kpi-ia-motor');
const kpiIaMetrics = document.getElementById('kpi-ia-metrics');

// Modal Config
const modalConfig = document.getElementById('modal-config');
const btnAbrirConfig = document.getElementById('btn-abrir-config');
const btnCerrarConfig = document.getElementById('btn-cerrar-config');
const btnCancelarConfig = document.getElementById('btn-cancelar-config');
const formConfig = document.getElementById('form-config');
const btnDetectarCom = document.getElementById('btn-detectar-com');
const listaPuertosCom = document.getElementById('lista-puertos-com');
const btnLimpiarHistorial = document.getElementById('btn-limpiar-historial');

// Modal Editar Placa
const modalEditarPlaca = document.getElementById('modal-editar-placa');
const formEditarPlaca = document.getElementById('form-editar-placa');
const editRegistroId = document.getElementById('edit-registro-id');
const inputEditarPlaca = document.getElementById('input-editar-placa');
const btnCerrarEditarPlaca = document.getElementById('btn-cerrar-editar-placa');
const btnCancelarEditarPlaca = document.getElementById('btn-cancelar-editar-placa');

// Modal Foto
const modalFoto = document.getElementById('modal-foto');
const btnCerrarFoto = document.getElementById('btn-cerrar-foto');
const imgEvidenciaFull = document.getElementById('img-evidencia-full');
const modalFotoTitulo = document.getElementById('modal-foto-titulo');

const toastContainer = document.getElementById('toast-container');

// 0. TOAST NOTIFICATIONS
function mostrarToast(mensaje, tipo = 'info', duracionMs = 3800) {
  if (!toastContainer) return;
  const el = document.createElement('div');
  el.className = `toast-item ${tipo}`;
  el.textContent = mensaje;
  toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(20px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, duracionMs);
}

// 1. INICIALIZACIÓN Y WEBSOCKET
function conectarWebSocket() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/ws`;

  socket = new WebSocket(wsUrl);

  socket.onopen = () => {
    actualizarPill(pillWs, true, 'Online');
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  socket.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      manejarMensajeWebSocket(data);
    } catch (e) {
      console.error('[WS] Error parseando mensaje:', e);
    }
  };

  socket.onclose = () => {
    actualizarPill(pillWs, false, 'Desconectado');
    reconnectTimer = setTimeout(conectarWebSocket, 3000);
  };

  socket.onerror = () => {
    socket.close();
  };
}

function actualizarPill(elemento, online, texto) {
  if (!elemento) return;
  elemento.classList.remove('online', 'offline');
  elemento.classList.add(online ? 'online' : 'offline');
  elemento.querySelector('.pill-val').textContent = texto;
}

// 2. PROCESAMIENTO DE MENSAJES EN TIEMPO REAL
let hudTimer = null;
let streamTimer = null;

function mostrarAlertaProceso(titulo, descripcion, duracionMs = 4000) {
  const hud = document.getElementById('cam-hud-alert');
  const txtTitulo = document.getElementById('hud-alert-title');
  const txtDesc = document.getElementById('hud-alert-desc');
  if (!hud) return;

  txtTitulo.textContent = titulo;
  txtDesc.textContent = descripcion;
  hud.classList.remove('hidden');

  if (hudTimer) clearTimeout(hudTimer);
  hudTimer = setTimeout(() => {
    hud.classList.add('hidden');
  }, duracionMs);
}

function iniciarStreamEnVivo() {
  if (configActual && configActual.camera_url && !configActual.camera_url.startsWith('test')) {
    imgCamPreview.onerror = () => {
      imgCamPreview.onerror = null;
      imgCamPreview.src = SVG_CAM_OFFLINE;
      const modeTag = document.getElementById('cam-mode-tag');
      if (modeTag) modeTag.textContent = '⚫ SIN SEÑAL';
      if (badgeCamStatus) badgeCamStatus.textContent = 'En Espera';
    };
    imgCamPreview.onload = () => {
      if (!imgCamPreview.src.startsWith('data:')) {
        const modeTag = document.getElementById('cam-mode-tag');
        if (modeTag && imgCamPreview.src.includes('/api/camara/stream')) {
          modeTag.textContent = '🔴 EN VIVO';
          if (badgeCamStatus) badgeCamStatus.textContent = 'Cámara Activa';
        }
      }
    };
    imgCamPreview.src = '/api/camara/stream?t=' + Date.now();
  } else {
    imgCamPreview.src = SVG_CAM_OFFLINE;
  }
}

function actualizarMetricasIA(datos) {
  const conf = datos.confianza !== undefined ? Number(datos.confianza) : null;
  const ms = datos.tiempo_ms !== undefined ? Number(datos.tiempo_ms) : null;

  if (conf !== null && !Number.isNaN(conf)) {
    txtConfianzaVal.textContent = `${conf.toFixed(1)}%`;
    barConfianzaFill.style.width = `${Math.min(100, Math.max(0, conf))}%`;
    if (kpiIaMetrics) {
      kpiIaMetrics.textContent = `Última: ${conf.toFixed(1)}% (${ms || 0} ms)`;
    }
  }
  if (ms !== null && !Number.isNaN(ms)) {
    txtTiempoIa.textContent = `${ms} ms`;
  }
  if (datos.texto_crudo !== undefined) {
    txtOcrCrudo.textContent = datos.texto_crudo ? `OCR crudo: ${datos.texto_crudo}` : 'OCR crudo: --';
  }
  if (datos.motor_ia && kpiIaMotor) {
    kpiIaMotor.textContent = datos.motor_ia;
  }
}

function mostrarCapturaEnVisor(fotoUrl) {
  if (!fotoUrl) return;
  imgCamPreview.onerror = null;
  imgCamPreview.src = `${fotoUrl}?t=${Date.now()}`;
  const modeTag = document.getElementById('cam-mode-tag');
  if (modeTag) modeTag.textContent = '📸 CAPTURA IA';
  if (streamTimer) clearTimeout(streamTimer);
  streamTimer = setTimeout(iniciarStreamEnVivo, 6000);
}

function manejarMensajeWebSocket(msg) {
  const tipo = msg.tipo;
  const datos = msg.datos;

  switch (tipo) {
    case 'init_state':
      aplicarEstadoInicial(datos);
      break;

    case 'esp32_detectado':
      if (datos && datos.ip) configActual.esp32_ip = datos.ip;
      else if (msg.ip) configActual.esp32_ip = msg.ip;
      actualizarBadgesConfig();
      mostrarAlertaProceso('📡 ESP32 CONECTADO', `IP asignada automáticamente: ${configActual.esp32_ip}`);
      mostrarToast(`ESP32 en línea (${configActual.esp32_ip})`, 'ok');
      break;

    case 'alerta_proceso':
      mostrarAlertaProceso(
        msg.etapa === 'detectado' ? '🚨 ¡VEHÍCULO EN CARRIL!' : '🧠 INTELIGENCIA ARTIFICIAL',
        msg.mensaje
      );
      break;

    case 'telemetria_arduino':
      actualizarTelemetriaArduino(datos);
      break;

    case 'vehiculo_entrada':
      procesarEntrada(datos);
      break;

    case 'vehiculo_salida':
      procesarSalida(datos);
      break;

    case 'ocr_prueba':
      procesarPruebaOCR(datos);
      break;

    case 'estado_barrera':
      actualizarTagBarrera(msg.barrera, msg.estado);
      break;

    case 'estado_alarma':
      actualizarEstadoAlarma(msg.buzzer_activo);
      break;

    case 'historial_actualizado':
      cargarHistorial();
      break;

    case 'config_actualizada':
      configActual = datos;
      actualizarBadgesConfig();
      iniciarStreamEnVivo();
      break;
  }
}

function aplicarEstadoCajonesDesdeBD(cajones) {
  if (!Array.isArray(cajones)) return;
  let libres = 0;
  cajones.forEach(c => {
    const ocupado = c.estado === 'ocupado';
    if (!ocupado) libres++;
    const card = c.id === 1 ? slot1Card : slot2Card;
    const distEl = c.id === 1 ? distC1 : distC2;
    const placaEl = c.id === 1 ? placaC1 : placaC2;
    if (!card) return;

    card.classList.toggle('ocupado', ocupado);
    card.classList.toggle('libre', !ocupado);
    card.querySelector('.slot-status-text').textContent = ocupado ? 'OCUPADO' : 'LIBRE';

    if (c.distancia_cm !== undefined && c.distancia_cm !== null && c.distancia_cm < 900) {
      distEl.textContent = `${Math.round(c.distancia_cm)} cm`;
    } else {
      distEl.textContent = ocupado ? '< 12 cm' : 'Despejado';
    }
    placaEl.textContent = ocupado ? (c.placa_actual || 'Vehículo Detectado') : 'Ninguno';
  });

  txtCuposLibres.textContent = `${libres} de 2 Libres`;
  if (kpiCuposVal) kpiCuposVal.textContent = `${libres} / 2`;
}

function aplicarEstadisticasKPI(est) {
  if (!est) return;
  if (kpiActivosVal) kpiActivosVal.textContent = String(est.vehiculos_activos ?? 0);
  if (kpiActivosSub) kpiActivosSub.textContent = `Ingresos hoy: ${est.entradas_hoy ?? 0}`;
  if (kpiRecaudacionVal) kpiRecaudacionVal.textContent = `Bs. ${Number(est.recaudacion_total ?? 0).toFixed(2)}`;
  if (kpiRecaudacionSub) kpiRecaudacionSub.textContent = `Hoy: Bs. ${Number(est.recaudacion_hoy ?? 0).toFixed(2)}`;
}

function aplicarEstadoInicial(datos) {
  if (datos.config) {
    configActual = datos.config;
    actualizarBadgesConfig();
    iniciarStreamEnVivo();
  }
  if (datos.cajones) {
    aplicarEstadoCajonesDesdeBD(datos.cajones);
  }
  if (datos.estadisticas) {
    aplicarEstadisticasKPI(datos.estadisticas);
  }
  if (datos.ia && kpiIaMotor) {
    kpiIaMotor.textContent = datos.ia.motor || 'RapidOCR PP-OCRv4';
  }
  if (datos.arduino) {
    actualizarTelemetriaArduino(datos.arduino);
  }
  cargarHistorial();
}

function actualizarBadgesConfig() {
  if (configActual.camera_url) {
    camIpBadge.textContent = configActual.camera_url;
  }
  if (configActual.esp32_ip) {
    actualizarPill(pillEsp32, true, configActual.esp32_ip);
  }
}

function actualizarTelemetriaArduino(datos) {
  actualizarPill(pillArduino, datos.conectado, datos.conectado ? datos.puerto : 'Desconectado');
  if (kpiCuposSub) {
    kpiCuposSub.textContent = datos.conectado ? `Arduino ${datos.puerto}` : 'Arduino desconectado';
  }

  // Cajón 1
  const c1Ocupado = datos.c1 === 1;
  slot1Card.classList.toggle('ocupado', c1Ocupado);
  slot1Card.classList.toggle('libre', !c1Ocupado);
  slot1Card.querySelector('.slot-status-text').textContent = c1Ocupado ? 'OCUPADO' : 'LIBRE';
  if (datos.d1 !== undefined && datos.d1 !== null && datos.d1 < 900) {
    distC1.textContent = `${Math.round(datos.d1)} cm`;
  } else {
    distC1.textContent = c1Ocupado ? '< 12 cm' : 'Despejado';
  }
  if (!c1Ocupado) {
    placaC1.textContent = 'Ninguno';
  } else if (placaC1.textContent === 'Ninguno' || !placaC1.textContent) {
    placaC1.textContent = 'Vehículo Detectado';
  }

  // Cajón 2
  const c2Ocupado = datos.c2 === 1;
  slot2Card.classList.toggle('ocupado', c2Ocupado);
  slot2Card.classList.toggle('libre', !c2Ocupado);
  slot2Card.querySelector('.slot-status-text').textContent = c2Ocupado ? 'OCUPADO' : 'LIBRE';
  if (datos.d2 !== undefined && datos.d2 !== null && datos.d2 < 900) {
    distC2.textContent = `${Math.round(datos.d2)} cm`;
  } else {
    distC2.textContent = c2Ocupado ? '< 12 cm' : 'Despejado';
  }
  if (!c2Ocupado) {
    placaC2.textContent = 'Ninguno';
  } else if (placaC2.textContent === 'Ninguno' || !placaC2.textContent) {
    placaC2.textContent = 'Vehículo Detectado';
  }

  // Cupos Libres
  const libres = (c1Ocupado ? 0 : 1) + (c2Ocupado ? 0 : 1);
  txtCuposLibres.textContent = `${libres} de 2 Libres`;
  if (kpiCuposVal) kpiCuposVal.textContent = `${libres} / 2`;

  // Telemetría Humo
  const humo = datos.humo || 0;
  txtHumoVal.textContent = `${humo} ppm`;
  const pctHumo = Math.min(100, Math.round((humo / 600) * 100));
  barHumoFill.style.width = `${pctHumo}%`;

  const alertaHumoActiva = humo >= 400 || datos.alarma === 1;
  if (alertaHumoActiva) {
    barHumoFill.classList.add('danger');
    txtHumoEstado.textContent = '¡PELIGRO!';
    txtHumoEstado.style.color = 'var(--accent-red)';
    bannerIncendio.classList.remove('hidden');
    actualizarEstadoAlarma(true);
  } else {
    barHumoFill.classList.remove('danger');
    txtHumoEstado.textContent = 'Normal';
    txtHumoEstado.style.color = 'var(--text-dim)';
    bannerIncendio.classList.add('hidden');
    if (!buzzerManual && buzzerActivo) {
      actualizarEstadoAlarma(false);
    }
  }

  // Temperatura dinámica
  if (datos.temp !== undefined && datos.temp !== null) {
    const tVal = Number(datos.temp);
    txtTempVal.textContent = `${tVal.toFixed(1)} °C`;
    const pctTemp = Math.min(100, Math.max(5, Math.round((tVal / 50) * 100)));
    barTempFill.style.width = `${pctTemp}%`;

    if (txtTempEstado) {
      if (tVal < 18) {
        txtTempEstado.textContent = 'Ambiente Frío';
        txtTempEstado.style.color = 'var(--accent-cyan)';
      } else if (tVal <= 30) {
        txtTempEstado.textContent = 'Ambiente Óptimo';
        txtTempEstado.style.color = 'var(--accent-green)';
      } else if (tVal <= 40) {
        txtTempEstado.textContent = 'Temp. Elevada';
        txtTempEstado.style.color = 'var(--accent-amber)';
      } else {
        txtTempEstado.textContent = '¡Temperatura Alta!';
        txtTempEstado.style.color = 'var(--accent-red)';
      }
    }
  }
}

function procesarEntrada(datos) {
  txtPlacaActual.textContent = datos.placa;
  txtEventoTipo.textContent = 'ENTRADA REGISTRADA';
  txtEventoTipo.style.color = 'var(--accent-cyan)';
  const cajonNum = datos.registro ? datos.registro.cajon_id : null;
  txtEventoCajon.textContent = cajonNum ? `Cajón 0${cajonNum}` : 'Parqueo Lleno';
  txtEventoCobro.textContent = 'Tarifa en curso';

  actualizarMetricasIA(datos);
  mostrarCapturaEnVisor(datos.foto_url);
  camTimestamp.textContent = new Date().toLocaleTimeString();

  if (cajonNum === 1) placaC1.textContent = datos.placa;
  if (cajonNum === 2) placaC2.textContent = datos.placa;

  mostrarToast(`Ingreso: ${datos.placa}${cajonNum ? ` → Cajón 0${cajonNum}` : ''}`, 'ok');
  cargarHistorial();
}

function procesarSalida(datos) {
  txtPlacaActual.textContent = datos.placa;
  txtEventoTipo.textContent = 'SALIDA LIQUIDADA';
  txtEventoTipo.style.color = 'var(--accent-green)';
  txtEventoCajon.textContent = 'Desocupado';
  const costo = datos.liquidacion ? Number(datos.liquidacion.costo).toFixed(2) : '0.00';
  txtEventoCobro.textContent = `Bs. ${costo}`;

  actualizarMetricasIA(datos);
  mostrarCapturaEnVisor(datos.foto_url);
  camTimestamp.textContent = new Date().toLocaleTimeString();

  mostrarToast(`Salida: ${datos.placa} — Cobro Bs. ${costo}`, 'ok');
  cargarHistorial();
}

function procesarPruebaOCR(datos) {
  txtPlacaActual.textContent = datos.placa;
  txtEventoTipo.textContent = 'ESCANEO DE PRUEBA (IA)';
  txtEventoTipo.style.color = 'var(--accent-amber)';
  txtEventoCajon.textContent = datos.origen === 'camara_ip' ? 'Cámara en vivo' : 'Muestra local';
  txtEventoCobro.textContent = 'Sin registro';

  actualizarMetricasIA(datos);
  mostrarCapturaEnVisor(datos.foto_url);
  camTimestamp.textContent = new Date().toLocaleTimeString();

  const esValida = datos.placa && datos.placa !== 'NO-DETECTADA' && datos.placa !== 'SIN-CAMARA';
  mostrarToast(
    esValida
      ? `IA detectó: ${datos.placa} (${datos.confianza}% en ${datos.tiempo_ms} ms)`
      : 'IA no detectó matrícula legible en la toma',
    esValida ? 'ok' : 'warn'
  );
}

function actualizarTagBarrera(barrera, estado) {
  const el = barrera === 'entrada' ? statusBarEntrada : statusBarSalida;
  el.textContent = estado.toUpperCase();
  el.classList.toggle('abierta', estado === 'abierta');
}

function actualizarEstadoAlarma(activa) {
  buzzerActivo = activa;
  badgeBuzzer.textContent = activa ? 'SONANDO' : 'APAGADO';
  badgeBuzzer.classList.toggle('activo', activa);
  btnToggleBuzzer.textContent = activa ? '🔇 Detener Alarma' : '🔔 Probar Alarma';
}

// 3. LLAMADAS A LA API REST
async function probarOCR() {
  try {
    const res = await fetch('/api/ocr/probar', { method: 'POST' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (e) {
    mostrarToast('Error probando IA: ' + e.message, 'error');
  }
}

async function simularLlegada(tipo) {
  const endpoint = tipo === 'entrada' ? '/api/vehiculo/llegada_entrada' : '/api/vehiculo/llegada_salida';
  try {
    const res = await fetch(endpoint, { method: 'POST' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (e) {
    mostrarToast('Error al simular llegada: ' + e.message, 'error');
  }
}

async function controlManualBarrera(barrera, accion) {
  try {
    const res = await fetch('/api/barrera/manual', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ barrera, accion })
    });
    const data = await res.json();
    mostrarToast(
      data.enviado_a_esp32
        ? `Barrera ${barrera}: ${accion.toUpperCase()} enviada al ESP32`
        : `Barrera ${barrera} actualizada (ESP32 no respondió)`,
      data.enviado_a_esp32 ? 'ok' : 'warn'
    );
  } catch (e) {
    mostrarToast('Error controlando barrera: ' + e.message, 'error');
  }
}

async function enviarEstadoBuzzer(estado) {
  buzzerManual = estado;
  try {
    await fetch('/api/alarma/buzzer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado })
    });
  } catch (e) {
    mostrarToast('Error con el buzzer: ' + e.message, 'error');
  }
}

async function toggleBuzzer() {
  await enviarEstadoBuzzer(!buzzerActivo);
}

async function toggleSimularCajon(cajonNum) {
  const isC1 = cajonNum === 1;
  const isOcupadoActual = isC1 ? slot1Card.classList.contains('ocupado') : slot2Card.classList.contains('ocupado');
  const nuevoEstado = !isOcupadoActual;

  const payload = {
    c1: isC1 ? (nuevoEstado ? 1 : 0) : (slot1Card.classList.contains('ocupado') ? 1 : 0),
    c2: !isC1 ? (nuevoEstado ? 1 : 0) : (slot2Card.classList.contains('ocupado') ? 1 : 0),
    humo: 120,
    temp: 24.5
  };

  try {
    await fetch('/api/simular/arduino', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch (e) {
    mostrarToast('Error al simular cajón: ' + e.message, 'error');
  }
}

// 4. HISTORIAL DE REGISTROS Y EDICIÓN
async function cargarHistorial() {
  try {
    const res = await fetch('/api/dashboard');
    const data = await res.json();
    const registros = data.registros || [];

    if (data.estadisticas) {
      aplicarEstadisticasKPI(data.estadisticas);
    }

    if (registros.length === 0) {
      tbodyRegistros.innerHTML = '<tr><td colspan="7" class="empty-state">No hay registros de vehículos aún.</td></tr>';
      return;
    }

    tbodyRegistros.innerHTML = registros.map(r => {
      const esInvalida = r.placa === 'NO-DETECTADA' || r.placa === 'SIN-CAMARA';
      const placaSafe = escapeHtml(r.placa);
      const fotoEntSafe = escapeHtml(r.foto_entrada);
      const fotoSalSafe = escapeHtml(r.foto_salida);
      const horaEntradaSafe = escapeHtml(r.hora_entrada ? r.hora_entrada.substring(11, 19) : '--');
      const horaSalidaHtml = r.hora_salida
        ? escapeHtml(r.hora_salida.substring(11, 19))
        : '<span style="color:var(--accent-amber)">En parqueo</span>';
      return `
      <tr>
        <td>
          <span class="plate-cell">
            <span class="badge-plate-sm ${esInvalida ? 'no-detect' : ''}">${placaSafe}</span>
            <button type="button" class="btn-edit-plate" data-id="${Number(r.id)}" data-placa="${placaSafe}" title="Corregir placa">✏️</button>
          </span>
        </td>
        <td>${r.cajon_id ? `Cajón ${Number(r.cajon_id)}` : 'Sin asignar'}</td>
        <td>${horaEntradaSafe}</td>
        <td>${horaSalidaHtml}</td>
        <td>${r.duracion_minutos ? escapeHtml(r.duracion_minutos) + ' min' : '--'}</td>
        <td style="font-weight:700; color:var(--accent-green)">Bs. ${r.costo_total ? Number(r.costo_total).toFixed(2) : '0.00'}</td>
        <td>
          <span class="evidence-actions">
            ${r.foto_entrada ? `<button type="button" class="btn-thumb-foto" data-foto="${fotoEntSafe}" data-titulo="Foto Entrada — ${placaSafe}" title="Ver foto de entrada">📷 Ent</button>` : ''}
            ${r.foto_salida ? `<button type="button" class="btn-thumb-foto" data-foto="${fotoSalSafe}" data-titulo="Foto Salida — ${placaSafe}" title="Ver foto de salida">📷 Sal</button>` : ''}
            ${!r.foto_entrada && !r.foto_salida ? '--' : ''}
          </span>
        </td>
      </tr>
    `;
    }).join('');
  } catch (e) {
    console.error('Error cargando historial:', e);
  }
}

function verFoto(url, titulo = 'Evidencia de Captura') {
  modalFotoTitulo.textContent = titulo;
  imgEvidenciaFull.src = `${url}?t=${Date.now()}`;
  modalFoto.classList.remove('hidden');
}

function abrirEditarPlaca(id, placaActual) {
  editRegistroId.value = id;
  inputEditarPlaca.value = placaActual === 'NO-DETECTADA' || placaActual === 'SIN-CAMARA' ? '' : placaActual;
  modalEditarPlaca.classList.remove('hidden');
  setTimeout(() => inputEditarPlaca.focus(), 50);
}

async function guardarPlacaEditada(e) {
  e.preventDefault();
  const id = editRegistroId.value;
  const placa = inputEditarPlaca.value.trim().toUpperCase();
  if (!placa) return;

  try {
    const res = await fetch(`/api/registros/${id}/placa`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ placa })
    });
    if (!res.ok) throw new Error('No se pudo actualizar');
    modalEditarPlaca.classList.add('hidden');
    mostrarToast(`Placa actualizada a ${placa}`, 'ok');
    cargarHistorial();
  } catch (err) {
    mostrarToast('Error editando placa: ' + err.message, 'error');
  }
}

// 5. MODAL DE AJUSTES DE IP
async function abrirModalConfig() {
  try {
    const res = await fetch('/api/config');
    const cfg = await res.json();

    document.getElementById('cfg-camera-url').value = cfg.camera_url || '';
    document.getElementById('cfg-esp32-ip').value = cfg.esp32_ip || '';
    document.getElementById('cfg-esp32-port').value = cfg.esp32_port || 80;
    document.getElementById('cfg-arduino-port').value = cfg.arduino_port || 'COM8';
    document.getElementById('cfg-arduino-baud').value = cfg.arduino_baud || 9600;
    document.getElementById('cfg-tarifa').value = cfg.tarifa_minuto ?? 2.6;
    document.getElementById('cfg-tiempo-barrera').value = cfg.tiempo_barrera_segundos || 4;

    listaPuertosCom.classList.add('hidden');
    listaPuertosCom.innerHTML = '';
    resetearBotonLimpiar();
    modalConfig.classList.remove('hidden');
  } catch (e) {
    mostrarToast('Error al abrir configuración: ' + e.message, 'error');
  }
}

async function guardarConfiguracion(e) {
  e.preventDefault();
  const nuevoConfig = {
    camera_url: document.getElementById('cfg-camera-url').value.trim(),
    esp32_ip: document.getElementById('cfg-esp32-ip').value.trim(),
    esp32_port: parseInt(document.getElementById('cfg-esp32-port').value, 10),
    arduino_port: document.getElementById('cfg-arduino-port').value.trim(),
    arduino_baud: parseInt(document.getElementById('cfg-arduino-baud').value, 10),
    tarifa_minuto: parseFloat(document.getElementById('cfg-tarifa').value),
    tiempo_barrera_segundos: parseInt(document.getElementById('cfg-tiempo-barrera').value, 10)
  };

  try {
    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nuevoConfig)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    mostrarToast('Configuración guardada y aplicada en caliente', 'ok');
    modalConfig.classList.add('hidden');
  } catch (e) {
    mostrarToast('Error guardando configuración: ' + e.message, 'error');
  }
}

async function detectarPuertosCOM() {
  try {
    const res = await fetch('/api/puertos_com');
    const data = await res.json();
    const puertos = data.puertos || [];

    if (puertos.length === 0) {
      mostrarToast('No se detectaron puertos COM USB conectados', 'warn');
      listaPuertosCom.classList.add('hidden');
      return;
    }

    listaPuertosCom.innerHTML = puertos
      .map(
        p => `<button type="button" class="com-pill-btn" data-device="${escapeHtml(p.device)}" title="${escapeHtml(p.description)}">${escapeHtml(p.device)}</button>`
      )
      .join('');
    listaPuertosCom.classList.remove('hidden');
    mostrarToast(`${puertos.length} puerto(s) COM detectado(s)`, 'info');
  } catch (e) {
    mostrarToast('Error detectando puertos: ' + e.message, 'error');
  }
}

function seleccionarPuertoCOM(device) {
  document.getElementById('cfg-arduino-port').value = device;
  mostrarToast(`Puerto seleccionado: ${device}`, 'info', 2000);
}

function resetearBotonLimpiar() {
  if (confirmarLimpiezaTimer) clearTimeout(confirmarLimpiezaTimer);
  btnLimpiarHistorial.classList.remove('confirming');
  btnLimpiarHistorial.textContent = '🗑️ Limpiar Historial';
}

async function manejarLimpiarHistorial() {
  if (!btnLimpiarHistorial.classList.contains('confirming')) {
    btnLimpiarHistorial.classList.add('confirming');
    btnLimpiarHistorial.textContent = '⚠️ ¿Confirmar borrado?';
    confirmarLimpiezaTimer = setTimeout(resetearBotonLimpiar, 4000);
    return;
  }

  try {
    const res = await fetch('/api/registros', { method: 'DELETE' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    resetearBotonLimpiar();
    modalConfig.classList.add('hidden');
    mostrarToast('Historial y cajones reiniciados para el examen', 'ok');
    cargarHistorial();
  } catch (e) {
    mostrarToast('Error limpiando historial: ' + e.message, 'error');
  }
}

// 6. EVENT LISTENERS
document.getElementById('btn-probar-ocr').addEventListener('click', probarOCR);
document.getElementById('btn-sim-llegada-entrada').addEventListener('click', () => simularLlegada('entrada'));
document.getElementById('btn-sim-llegada-salida').addEventListener('click', () => simularLlegada('salida'));

document.getElementById('btn-abrir-entrada').addEventListener('click', () => controlManualBarrera('entrada', 'abrir'));
document.getElementById('btn-cerrar-entrada').addEventListener('click', () => controlManualBarrera('entrada', 'cerrar'));
document.getElementById('btn-abrir-salida').addEventListener('click', () => controlManualBarrera('salida', 'abrir'));
document.getElementById('btn-cerrar-salida').addEventListener('click', () => controlManualBarrera('salida', 'cerrar'));

btnReconectarCam.addEventListener('click', () => {
  iniciarStreamEnVivo();
  mostrarToast('Reconectando stream de cámara IP...', 'info', 2200);
});

btnToggleBuzzer.addEventListener('click', toggleBuzzer);
btnSilenciarAlarma.addEventListener('click', () => {
  bannerIncendio.classList.add('hidden');
  enviarEstadoBuzzer(false);
});

btnRefreshHistorial.addEventListener('click', cargarHistorial);

btnAbrirConfig.addEventListener('click', abrirModalConfig);
btnCerrarConfig.addEventListener('click', () => modalConfig.classList.add('hidden'));
btnCancelarConfig.addEventListener('click', () => modalConfig.classList.add('hidden'));
formConfig.addEventListener('submit', guardarConfiguracion);
btnDetectarCom.addEventListener('click', detectarPuertosCOM);
btnLimpiarHistorial.addEventListener('click', manejarLimpiarHistorial);

btnCerrarEditarPlaca.addEventListener('click', () => modalEditarPlaca.classList.add('hidden'));
btnCancelarEditarPlaca.addEventListener('click', () => modalEditarPlaca.classList.add('hidden'));
formEditarPlaca.addEventListener('submit', guardarPlacaEditada);

btnCerrarFoto.addEventListener('click', () => modalFoto.classList.add('hidden'));

listaPuertosCom.addEventListener('click', (e) => {
  const pill = e.target.closest('.com-pill-btn');
  if (pill && pill.dataset.device) {
    seleccionarPuertoCOM(pill.dataset.device);
  }
});

tbodyRegistros.addEventListener('click', (e) => {
  const editBtn = e.target.closest('.btn-edit-plate');
  if (editBtn) {
    abrirEditarPlaca(Number(editBtn.dataset.id), editBtn.dataset.placa || '');
    return;
  }
  const fotoBtn = e.target.closest('.btn-thumb-foto');
  if (fotoBtn) {
    verFoto(fotoBtn.dataset.foto || '', fotoBtn.dataset.titulo || 'Evidencia de Captura');
  }
});

// Reloj en vivo
setInterval(() => {
  camTimestamp.textContent = new Date().toLocaleTimeString();
}, 1000);

// Iniciar al cargar página
window.addEventListener('DOMContentLoaded', () => {
  conectarWebSocket();
  cargarHistorial();
});
