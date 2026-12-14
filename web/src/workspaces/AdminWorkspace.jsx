import { useState } from 'react';
import WorkspaceShell from '../components/WorkspaceShell.jsx';
import { useParking } from '../context/ParkingContext.jsx';
import { ShieldCheck, Flame, Sliders, Award, Trash2, Plus, Save } from 'lucide-react';

export default function AdminWorkspace() {
  const { state, updateTariffs, addVipPass, removeVipPass, simulateTelemetry } = useParking();
  const { tariffs, hardware, vipPasses, auditLogs } = state;

  const [tarifaMinuto, setTarifaMinuto] = useState(String(tariffs.tarifaMinuto));
  const [tarifaMinima, setTarifaMinima] = useState(String(tariffs.tarifaMinima));
  const [minutosGracia, setMinutosGracia] = useState(String(tariffs.minutosGracia));
  const [whatsappPhone, setWhatsappPhone] = useState(String(tariffs.whatsappPhone));

  const [vipPlaca, setVipPlaca] = useState('');
  const [vipTitular, setVipTitular] = useState('');
  const [vipPlan, setVipPlan] = useState('Mensual 24/7');

  const [humoSim, setHumoSim] = useState(String(hardware.humoMq2));
  const [tempSim, setTempSim] = useState(String(hardware.tempC));
  const [feedback, setFeedback] = useState('');

  const handleSaveTariffs = async (e) => {
    e.preventDefault();
    setFeedback('');
    await updateTariffs({
      tarifaMinuto: Number(tarifaMinuto),
      tarifaMinima: Number(tarifaMinima),
      minutosGracia: Number(minutosGracia),
      whatsappPhone,
    });
    setFeedback('Tarifas flexibles y número WhatsApp actualizados.');
  };

  const handleAddVip = async (e) => {
    e.preventDefault();
    setFeedback('');
    try {
      await addVipPass({ placa: vipPlaca, titular: vipTitular, plan: vipPlan });
      setVipPlaca('');
      setVipTitular('');
      setFeedback('Abonado VIP registrado (tarifa automática Bs. 0.00 en caseta).');
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleSimHardware = async (e) => {
    e.preventDefault();
    await simulateTelemetry(humoSim, tempSim);
    setFeedback(`Telemetría Arduino/ESP32 actualizada (MQ-2: ${humoSim} ppm, Temp: ${tempSim}°C).`);
  };

  return (
    <WorkspaceShell
      title="Administración IoT, Tarifas y Auditoría"
      subtitle="Control centralizado del ecosistema ESP32/Arduino, reglas tarifarias, abonados VIP mensuales y bitácora inmutable."
      badgeText="Control Total"
    >
      {feedback && (
        <div className="sp-card" style={{ marginBottom: '16px', borderColor: 'var(--primary)', fontWeight: 600 }}>
          {feedback}
        </div>
      )}

      <div className="sp-grid-3" style={{ marginBottom: '22px' }}>
        <section className="sp-card">
          <h2 style={{ fontSize: '16px', fontWeight: 800, marginBottom: '10px', display: 'flex', gap: '8px', alignItems: 'center' }}>
            <Flame size={17} /> Telemetría Edge (Arduino + ESP32)
          </h2>
          <div style={{ fontSize: '13px', marginBottom: '12px', lineHeight: 1.7 }}>
            <div>Estado ESP32: <strong style={{ color: 'var(--success)' }}>{hardware.esp32Online ? 'ONLINE' : 'OFFLINE'}</strong> ({hardware.esp32Ip})</div>
            <div>Sensor Humo MQ-2: <strong style={{ color: hardware.humoMq2 >= hardware.umbralHumo ? 'var(--danger)' : 'var(--success)' }}>{hardware.humoMq2} ppm</strong> (umbral {hardware.umbralHumo})</div>
            <div>Temperatura LM35: <strong>{hardware.tempC} °C</strong> · Buzzer: <strong>{hardware.alarmaBuzzer ? 'ACTIVO' : 'Silencio'}</strong></div>
          </div>
          <form onSubmit={handleSimHardware} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <input type="number" className="sp-input" value={humoSim} onChange={(e) => setHumoSim(e.target.value)} title="MQ-2 ppm" />
              <input type="number" step="0.5" className="sp-input" value={tempSim} onChange={(e) => setTempSim(e.target.value)} title="Temp °C" />
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button type="submit" className="sp-btn sp-btn-primary" style={{ flex: 1 }}>Aplicar</button>
              <button type="button" className="sp-btn sp-btn-danger" onClick={() => { setHumoSim('460'); setTempSim('54'); simulateTelemetry(460, 54); }}>
                Simular Alarma
              </button>
            </div>
          </form>
        </section>

        <section className="sp-card">
          <h2 style={{ fontSize: '16px', fontWeight: 800, marginBottom: '10px', display: 'flex', gap: '8px', alignItems: 'center' }}>
            <Sliders size={17} /> Tarifas Flexibles y Canal WhatsApp
          </h2>
          <form onSubmit={handleSaveTariffs} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div>
                <label style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Bs / Minuto</label>
                <input type="number" step="0.1" className="sp-input" value={tarifaMinuto} onChange={(e) => setTarifaMinuto(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Mínima (Bs)</label>
                <input type="number" step="0.5" className="sp-input" value={tarifaMinima} onChange={(e) => setTarifaMinima(e.target.value)} />
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div>
                <label style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Min. Gracia</label>
                <input type="number" className="sp-input" value={minutosGracia} onChange={(e) => setMinutosGracia(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>WhatsApp VIP</label>
                <input className="sp-input" value={whatsappPhone} onChange={(e) => setWhatsappPhone(e.target.value)} />
              </div>
            </div>
            <button type="submit" className="sp-btn sp-btn-primary"><Save size={14} /> Guardar Reglas</button>
          </form>
        </section>

        <section className="sp-card">
          <h2 style={{ fontSize: '16px', fontWeight: 800, marginBottom: '10px', display: 'flex', gap: '8px', alignItems: 'center' }}>
            <Award size={17} /> Abonados VIP ({vipPasses.length})
          </h2>
          <form onSubmit={handleAddVip} style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '10px' }}>
            <input className="sp-input" placeholder="Placa (ej. 2210-AAA)" value={vipPlaca} onChange={(e) => setVipPlaca(e.target.value)} required />
            <input className="sp-input" placeholder="Titular / Empresa" value={vipTitular} onChange={(e) => setVipTitular(e.target.value)} required />
            <select className="sp-select" value={vipPlan} onChange={(e) => setVipPlan(e.target.value)}>
              <option value="Mensual 24/7">Mensual 24/7</option>
              <option value="Diurno Ejecutivo">Diurno Ejecutivo</option>
            </select>
            <button type="submit" className="sp-btn sp-btn-primary"><Plus size={14} /> Registrar Pase VIP</button>
          </form>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '130px', overflowY: 'auto' }}>
            {vipPasses.map((v) => (
              <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px', borderTop: '1px solid var(--border)', paddingTop: '6px' }}>
                <div><strong>{v.placa}</strong> · {v.titular}</div>
                <button type="button" className="sp-btn sp-btn-danger" style={{ padding: '4px 6px' }} onClick={() => removeVipPass(v.id)}>
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="sp-card">
        <h2 style={{ fontSize: '17px', fontWeight: 800, marginBottom: '12px', display: 'flex', gap: '8px', alignItems: 'center' }}>
          <ShieldCheck size={18} /> Bitácora Inmutable de Auditoría (`audit_logs`)
        </h2>
        <div className="sp-table-wrap">
          <table className="sp-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Actor (Rol)</th>
                <th>Acción</th>
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.slice(0, 20).map((log) => (
                <tr key={log.id}>
                  <td style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>{new Date(log.createdAt).toLocaleString()}</td>
                  <td><strong>{log.actor}</strong> ({log.role})</td>
                  <td><code>{log.action}</code></td>
                  <td>{log.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </WorkspaceShell>
  );
}
