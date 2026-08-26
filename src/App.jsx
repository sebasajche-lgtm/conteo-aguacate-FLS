import React, { useState, useEffect, useMemo } from "react";
import { syncRegistro, fetchHistorial } from "./lib/sheetsSync.js";

// Configuración de fábrica: así ningún operador tiene que pegar la URL/token
// a mano. Sigue siendo editable en Ajustes por si se cambia de Sheet.
const DEFAULT_SHEETS_URL =
  "https://script.google.com/macros/s/AKfycbwt13I5S4bjZLwLv4IWt-1E5A7XqwSVOiZ6qGJnsGGkK2LWmwNmJ3N9FcscbXgoE1ep/exec";
const DEFAULT_SHEETS_TOKEN = "AGUACATITO";

function mapRemoteRow(row) {
  return {
    id: row.id || `remote-${row.fecha}-${row.lote}-${row.anio}-${row.cosecha}`,
    fecha: String(row.fecha).slice(0, 10),
    cosecha: row.cosecha,
    anio: row.anio,
    lote: row.lote,
    nConFruta: row.n_con_fruta,
    muestreados: row.muestreados,
    cv: row.cv_pct,
    promedio: row.promedio_fruta_arbol,
    totalFruta: row.total_fruta,
    totalKg: row.total_kg,
    pesoFruto: row.peso_fruto_kg,
    confianza: row.confianza,
    margen: row.margen_error,
    cvAsumidoUsado: row.cv_asumido_usado,
    synced: true,
    syncError: null,
    remote: true,
  };
}

const LOTS = [
  { id: 1, nombre: "Lote 1", plantas: 1157 },
  { id: 2, nombre: "Lote 2", plantas: 1219 },
  { id: 3, nombre: "Lote 3", plantas: 1313 },
  { id: 4, nombre: "Lote 4", plantas: 2204 },
  { id: 5, nombre: "Lote 5", plantas: 1073 },
];

function mean(arr) {
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}
function stdev(arr) {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  const v = arr.reduce((a, b) => a + (b - m) ** 2, 0) / (arr.length - 1);
  return Math.sqrt(v);
}
function zFor(conf) {
  if (conf === 90) return 1.645;
  if (conf === 99) return 2.576;
  return 1.96;
}
function sampleSize({ z, cvPct, ePct, N }) {
  const cv = cvPct / 100;
  const e = ePct / 100;
  if (!cv || !e) return null;
  const n0 = (z * z * cv * cv) / (e * e);
  const n = N ? n0 / (1 + (n0 - 1) / N) : n0;
  return Math.max(1, Math.ceil(n));
}
function letraHilera(i) {
  return String.fromCharCode(65 + (i % 26)) + (i >= 26 ? Math.floor(i / 26) : "");
}
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

const inputBase = {
  padding: "12px 14px",
  fontSize: 17,
  border: "1px solid #C9C2AE",
  borderRadius: 8,
  background: "#FFFFFF",
  color: "#2B2417",
  fontFamily: "'Source Sans Pro', system-ui, sans-serif",
};
const labelStyle = {
  fontSize: 12,
  color: "#6B6350",
  fontWeight: 600,
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  display: "block",
  marginBottom: 4,
};
const cardStyle = {
  background: "#FFFFFF",
  border: "1px solid #E4DEC9",
  borderRadius: 12,
  padding: "16px 16px",
};
const btnPrimary = {
  padding: "12px 18px",
  background: "#8A5A34",
  color: "#fff",
  border: "none",
  borderRadius: 8,
  fontWeight: 600,
  cursor: "pointer",
  fontSize: 15,
  width: "100%",
};
const btnGhost = {
  padding: "10px 14px",
  background: "#F4EFE0",
  color: "#5A5340",
  border: "none",
  borderRadius: 8,
  fontWeight: 600,
  cursor: "pointer",
  fontSize: 14,
};
const btnDelete = {
  width: 36,
  height: 36,
  minWidth: 36,
  background: "#FBF7EE",
  color: "#B0A98F",
  border: "1px solid #E4DEC9",
  borderRadius: 8,
  cursor: "pointer",
  fontSize: 16,
};
const metric = (label, value, accent) => (
  <div style={{ background: accent ? "#EFE4D3" : "#F4EFE0", borderRadius: 8, padding: "10px 12px", minWidth: 130, flex: "1 1 130px" }}>
    <div style={{ fontSize: 11, color: accent ? "#8A5A34" : "#8A8371" }}>{label}</div>
    <div style={{ fontSize: 19, fontWeight: 700, color: accent ? "#8A5A34" : "#2B2417" }}>{value}</div>
  </div>
);

function ConfirmButton({ label, confirmLabel, onConfirm, style }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      style={{
        ...style,
        background: armed ? "#C1502E" : style.background,
        color: armed ? "#fff" : style.color,
      }}
      onClick={() => {
        if (armed) {
          onConfirm();
          setArmed(false);
        } else {
          setArmed(true);
        }
      }}
    >
      {armed ? confirmLabel || "¿Seguro? Toca de nuevo" : label}
    </button>
  );
}

export default function App() {
  const [cosecha, setCosecha] = useState("Loca");
  const [anio, setAnio] = useState(new Date().getFullYear());
  const [confianza, setConfianza] = useState(95);
  const [margen, setMargen] = useState(15);
  const [cvAsumido, setCvAsumido] = useState(50);
  const [pesoFruto, setPesoFruto] = useState(0.25);
  const [sheetsUrl, setSheetsUrl] = useState(DEFAULT_SHEETS_URL);
  const [sheetsToken, setSheetsToken] = useState(DEFAULT_SHEETS_TOKEN);
  const [sincronizando, setSincronizando] = useState(false);
  const [errorNube, setErrorNube] = useState(null);
  const [lotState, setLotState] = useState({});
  const [historial, setHistorial] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState("lotes");
  const [loteAbierto, setLoteAbierto] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const cfg = await window.storage.get("fruta-config-v2");
        if (cfg && cfg.value) {
          const c = JSON.parse(cfg.value);
          if (c.confianza) setConfianza(c.confianza);
          if (c.margen) setMargen(c.margen);
          if (c.pesoFruto) setPesoFruto(c.pesoFruto);
          if (c.cvAsumido) setCvAsumido(c.cvAsumido);
          if (c.sheetsUrl) setSheetsUrl(c.sheetsUrl);
          if (c.sheetsToken) setSheetsToken(c.sheetsToken);
        }
      } catch (e) {}
      try {
        const d = await window.storage.get("fruta-lotstate-v2");
        if (d && d.value) setLotState(JSON.parse(d.value));
      } catch (e) {}
      try {
        const h = await window.storage.get("fruta-historial-v2");
        if (h && h.value) setHistorial(JSON.parse(h.value));
      } catch (e) {}
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    window.storage
      .set("fruta-config-v2", JSON.stringify({ confianza, margen, pesoFruto, cvAsumido, sheetsUrl, sheetsToken }))
      .catch(() => {});
  }, [confianza, margen, pesoFruto, cvAsumido, sheetsUrl, sheetsToken, loaded]);

  const persist = (next) => {
    setLotState(next);
    window.storage.set("fruta-lotstate-v2", JSON.stringify(next)).catch(() => {});
  };

  const claveActual = `${cosecha}-${anio}`;
  const keyFor = (lotId) => claveActual + "-" + lotId;

  const getEstado = (lotId) => {
    return (
      lotState[keyFor(lotId)] || {
        hileraIndex: 0,
        hileraActual: "A",
        numeroActual: 1,
        arboles: [], // { id, hilera, numero } — árboles con fruta encontrados en el censo
        acciones: [], // pila para deshacer: { tipo: 'con'|'sin', arbolId? }
        censoFinalizado: false,
        nMinimo: null,
        seleccion: null, // [{ id, treeId, hilera, numero, valor, lat, lon, gpsError }]
      }
    );
  };

  const setEstado = (lotId, patch) => {
    const key = keyFor(lotId);
    const next = { ...lotState, [key]: { ...getEstado(lotId), ...patch } };
    persist(next);
  };

  const lotCalcs = useMemo(() => {
    return LOTS.map((l) => {
      const est = getEstado(l.id);
      const N = est.arboles.length;
      const seleccion = est.seleccion || [];
      const valores = seleccion.map((s) => parseFloat(s.valor)).filter((v) => !isNaN(v) && v >= 0);
      const m = valores.length ? mean(valores) : null;
      const cvReal = valores.length >= 2 && m > 0 ? (stdev(valores) / m) * 100 : null;
      const nMinimo = est.nMinimo;
      const faltan = est.censoFinalizado ? Math.max(0, seleccion.length - valores.length) : null;
      const totalFruta = m != null && N ? Math.round(m * N) : null;
      const totalKg = totalFruta != null ? totalFruta * pesoFruto : null;
      const completo = est.censoFinalizado && seleccion.length > 0 && faltan === 0;
      return { ...l, est, N, seleccion, valores, m, nMinimo, faltan, cvReal, totalFruta, totalKg, completo };
    });
  }, [lotState, claveActual, pesoFruto]);

  // --- Paso 1: censo árbol por árbol ---
  const marcarSinFruta = (lotId) => {
    const est = getEstado(lotId);
    if (est.censoFinalizado) return;
    setEstado(lotId, { numeroActual: est.numeroActual + 1, acciones: [...est.acciones, { tipo: "sin" }] });
  };
  const marcarConFruta = (lotId) => {
    const est = getEstado(lotId);
    if (est.censoFinalizado) return;
    const id = uid();
    const arbol = { id, hilera: est.hileraActual, numero: est.numeroActual };
    setEstado(lotId, {
      arboles: [...est.arboles, arbol],
      numeroActual: est.numeroActual + 1,
      acciones: [...est.acciones, { tipo: "con", arbolId: id }],
    });
  };
  const deshacerUltimo = (lotId) => {
    const est = getEstado(lotId);
    if (est.censoFinalizado || !est.acciones.length) return;
    const ultimo = est.acciones[est.acciones.length - 1];
    const acciones = est.acciones.slice(0, -1);
    if (ultimo.tipo === "con") {
      setEstado(lotId, {
        arboles: est.arboles.filter((a) => a.id !== ultimo.arbolId),
        acciones,
        numeroActual: Math.max(1, est.numeroActual - 1),
      });
    } else {
      setEstado(lotId, { acciones, numeroActual: Math.max(1, est.numeroActual - 1) });
    }
  };
  const terminarHilera = (lotId) => {
    const est = getEstado(lotId);
    if (est.censoFinalizado) return;
    const nuevoIndex = est.hileraIndex + 1;
    setEstado(lotId, { hileraIndex: nuevoIndex, hileraActual: letraHilera(nuevoIndex), numeroActual: 1 });
  };
  const editarHileraManual = (lotId, texto) => {
    setEstado(lotId, { hileraActual: texto });
  };
  const eliminarArbolCenso = (lotId, arbolId) => {
    const est = getEstado(lotId);
    setEstado(lotId, {
      arboles: est.arboles.filter((a) => a.id !== arbolId),
      acciones: est.acciones.filter((a) => a.arbolId !== arbolId),
    });
  };

  const finalizarCenso = (lotId) => {
    const est = getEstado(lotId);
    const N = est.arboles.length;
    if (!N) return;
    const z = zFor(confianza);
    const nCalc = sampleSize({ z, cvPct: cvAsumido, ePct: margen, N });
    const nFinal = Math.min(nCalc, N);
    const step = Math.max(1, Math.floor(N / nFinal));
    const start = Math.floor(step / 2);
    const seleccion = [];
    for (let i = 0; seleccion.length < nFinal; i++) {
      const idx = start + i * step;
      if (idx >= N) break;
      const arbol = est.arboles[idx];
      seleccion.push({ id: uid(), treeId: arbol.id, hilera: arbol.hilera, numero: arbol.numero, valor: "", lat: "", lon: "", gpsError: null });
    }
    setEstado(lotId, { censoFinalizado: true, nMinimo: nCalc, seleccion });
  };

  const reabrirCenso = (lotId) => {
    setEstado(lotId, { censoFinalizado: false, seleccion: null, nMinimo: null });
  };

  // --- Paso 2: conteo de fruta en árboles seleccionados ---
  const actualizarSeleccionValor = (lotId, selId, valor) => {
    const est = getEstado(lotId);
    setEstado(lotId, { seleccion: est.seleccion.map((s) => (s.id === selId ? { ...s, valor } : s)) });
  };
  const capturarUbicacionSeleccion = (lotId, selId) => {
    if (!navigator.geolocation) {
      const est = getEstado(lotId);
      setEstado(lotId, { seleccion: est.seleccion.map((s) => (s.id === selId ? { ...s, gpsError: "Este navegador no soporta geolocalización" } : s)) });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const est = getEstado(lotId);
        setEstado(lotId, {
          seleccion: est.seleccion.map((s) =>
            s.id === selId ? { ...s, lat: pos.coords.latitude.toFixed(6), lon: pos.coords.longitude.toFixed(6), gpsError: null } : s
          ),
        });
      },
      (err) => {
        const est = getEstado(lotId);
        let msg = `Error (${err.code}): ${err.message}`;
        if (err.code === 1) msg = "Permiso denegado — revisa los permisos de ubicación del navegador/app para este sitio.";
        if (err.code === 2) msg = "Ubicación no disponible — puede ser que este espacio no tenga acceso a GPS habilitado.";
        if (err.code === 3) msg = "Se agotó el tiempo esperando la ubicación.";
        setEstado(lotId, { seleccion: est.seleccion.map((s) => (s.id === selId ? { ...s, gpsError: msg } : s)) });
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const setUbicacionManual = (lotId, selId, lat, lon) => {
    const est = getEstado(lotId);
    setEstado(lotId, { seleccion: est.seleccion.map((s) => (s.id === selId ? { ...s, lat, lon, gpsError: null } : s)) });
  };

  const guardarEnHistorial = (l) => {
    const registro = {
      id: uid(),
      fecha: new Date().toISOString().slice(0, 10),
      cosecha,
      anio,
      lote: l.nombre,
      nConFruta: l.N,
      muestreados: l.valores.length,
      cv: l.cvReal ? l.cvReal.toFixed(1) : "",
      promedio: l.m ? l.m.toFixed(1) : "",
      totalFruta: l.totalFruta,
      totalKg: l.totalKg ? l.totalKg.toFixed(1) : "",
      pesoFruto,
      confianza,
      margen,
      cvAsumidoUsado: cvAsumido,
      synced: false,
      syncError: null,
    };
    const next = [registro, ...historial];
    setHistorial(next);
    window.storage.set("fruta-historial-v2", JSON.stringify(next)).catch(() => {});
    sincronizarRegistro(registro.id, next);
  };

  const sincronizarRegistro = async (id, listaActual) => {
    const lista = listaActual || historial;
    const registro = lista.find((h) => h.id === id);
    if (!registro) return;
    try {
      await syncRegistro(sheetsUrl, sheetsToken, registro);
      setHistorial((prev) => {
        const next = prev.map((h) => (h.id === id ? { ...h, synced: true, syncError: null } : h));
        window.storage.set("fruta-historial-v2", JSON.stringify(next)).catch(() => {});
        return next;
      });
    } catch (err) {
      setHistorial((prev) => {
        const next = prev.map((h) => (h.id === id ? { ...h, synced: false, syncError: err.message } : h));
        window.storage.set("fruta-historial-v2", JSON.stringify(next)).catch(() => {});
        return next;
      });
    }
  };

  // Trae los registros que hayan guardado otros dispositivos, para que el
  // historial se vea igual en cualquier celular/computadora conectados a
  // la misma Google Sheet.
  const cargarHistorialRemoto = async () => {
    if (!sheetsUrl) return;
    setSincronizando(true);
    setErrorNube(null);
    try {
      const rows = await fetchHistorial(sheetsUrl, sheetsToken);
      setHistorial((prev) => {
        const existingIds = new Set(prev.map((h) => h.id));
        const nuevos = (rows || []).map(mapRemoteRow).filter((r) => !existingIds.has(r.id));
        if (nuevos.length === 0) return prev;
        const next = [...prev, ...nuevos].sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
        window.storage.set("fruta-historial-v2", JSON.stringify(next)).catch(() => {});
        return next;
      });
    } catch (err) {
      setErrorNube(err.message);
    } finally {
      setSincronizando(false);
    }
  };

  useEffect(() => {
    if (!loaded) return;
    cargarHistorialRemoto();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  const reiniciarLote = (lotId) => {
    const key = keyFor(lotId);
    const next = { ...lotState };
    delete next[key];
    persist(next);
  };

  const eliminarHistorialItem = (id) => {
    const next = historial.filter((h) => h.id !== id);
    setHistorial(next);
    window.storage.set("fruta-historial-v2", JSON.stringify(next)).catch(() => {});
  };

  const borrarTodo = () => {
    setLotState({});
    setHistorial([]);
    window.storage.set("fruta-lotstate-v2", JSON.stringify({})).catch(() => {});
    window.storage.set("fruta-historial-v2", JSON.stringify([])).catch(() => {});
  };

  const exportarCSV = () => {
    const headers = ["fecha", "cosecha", "anio", "lote", "n_con_fruta", "muestreados", "cv_pct", "promedio_fruta_arbol", "total_fruta", "total_kg", "peso_fruto_kg", "confianza", "margen_error"];
    const rows = historial.map((h) => headers.map((k) => h[k]));
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `conteo_fruta_${claveActual}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalFincaFruta = lotCalcs.reduce((a, l) => a + (l.totalFruta || 0), 0);
  const totalFincaKg = lotCalcs.reduce((a, l) => a + (l.totalKg || 0), 0);
  const abierto = lotCalcs.find((l) => l.id === loteAbierto);

  return (
    <div style={{ fontFamily: "'Source Sans Pro', system-ui, sans-serif", background: "#FBF7EE", minHeight: "100vh" }}>
      <link
        href="https://fonts.googleapis.com/css2?family=Zilla+Slab:wght@500;600;700&family=Source+Sans+Pro:wght@400;600;700&display=swap"
        rel="stylesheet"
      />
      <div style={{ background: "#33472B", padding: "18px 18px", color: "#F4F0E4", position: "sticky", top: 0, zIndex: 5 }}>
        {loteAbierto ? (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              onClick={() => setLoteAbierto(null)}
              style={{ background: "transparent", border: "none", color: "#F4F0E4", fontSize: 22, cursor: "pointer", padding: 0 }}
              aria-label="Volver"
            >
              ←
            </button>
            <div>
              <div style={{ fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", color: "#B9CCA0", fontWeight: 700 }}>
                {cosecha} {anio}
              </div>
              <div style={{ fontFamily: "'Zilla Slab', Georgia, serif", fontSize: 20, fontWeight: 700 }}>{abierto.nombre}</div>
            </div>
          </div>
        ) : (
          <>
            <div style={{ fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", color: "#B9CCA0", fontWeight: 700 }}>
              Finca — proyección de cosecha
            </div>
            <h1 style={{ fontFamily: "'Zilla Slab', Georgia, serif", fontSize: 22, fontWeight: 700, margin: "3px 0 10px 0" }}>
              Conteo de fruta
            </h1>
            <div style={{ display: "flex", gap: 8 }}>
              <select value={cosecha} onChange={(e) => setCosecha(e.target.value)} style={{ ...inputBase, fontSize: 14, padding: "8px 10px", flex: 1 }}>
                <option value="Principal">Cosecha principal</option>
                <option value="Loca">Cosecha loca</option>
              </select>
              <input
                type="number"
                value={anio}
                onChange={(e) => setAnio(parseInt(e.target.value) || anio)}
                style={{ ...inputBase, fontSize: 14, padding: "8px 10px", width: 80 }}
              />
            </div>
          </>
        )}
      </div>

      <div style={{ padding: "14px 14px 40px" }}>
        {!loteAbierto && (
          <>
            <div style={{ display: "flex", gap: 4, borderBottom: "1px solid #E4DEC9", marginBottom: 16, overflowX: "auto" }}>
              {[
                ["lotes", "Lotes"],
                ["resultados", "Resultados"],
                ["historial", "Historial"],
                ["ajustes", "Ajustes"],
              ].map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setTab(k)}
                  style={{
                    padding: "9px 12px",
                    fontSize: 13.5,
                    fontWeight: 600,
                    border: "none",
                    borderBottom: tab === k ? "3px solid #8A5A34" : "3px solid transparent",
                    background: "transparent",
                    color: tab === k ? "#2B2417" : "#8A8371",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === "lotes" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {lotCalcs.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => setLoteAbierto(l.id)}
                    style={{ ...cardStyle, textAlign: "left", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}
                  >
                    <div>
                      <div style={{ fontFamily: "'Zilla Slab', Georgia, serif", fontSize: 17, fontWeight: 600 }}>{l.nombre}</div>
                      <div style={{ fontSize: 12.5, color: "#8A8371", marginTop: 2 }}>
                        {l.N ? `${l.N} árboles con fruta · ${l.valores.length} contados` : "Sin censo todavía"}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      {l.completo ? (
                        <span style={{ fontSize: 11.5, fontWeight: 700, color: "#3B6D11", background: "#EAF3DE", padding: "3px 9px", borderRadius: 20 }}>Listo</span>
                      ) : l.N ? (
                        <span style={{ fontSize: 11.5, fontWeight: 700, color: "#8A5A34", background: "#FBF3E4", padding: "3px 9px", borderRadius: 20 }}>En progreso</span>
                      ) : (
                        <span style={{ fontSize: 20, color: "#C9C2AE" }}>›</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {tab === "resultados" && (
              <div>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 18 }}>
                  {metric(`Total finca (frutos)`, totalFincaFruta ? totalFincaFruta.toLocaleString() : "—", true)}
                  {metric("Total finca (kg)", totalFincaKg ? Math.round(totalFincaKg).toLocaleString() : "—", true)}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {lotCalcs.map((l) => (
                    <div key={l.id} style={{ ...cardStyle, padding: "12px 14px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 4 }}>
                        <strong>{l.nombre}</strong>
                        <span style={{ fontSize: 13.5, color: "#5A5340" }}>
                          {l.totalFruta ? `${l.totalFruta.toLocaleString()} frutos ≈ ${l.totalKg.toFixed(0)} kg` : "Sin datos suficientes"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === "historial" && (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <div style={{ fontSize: 13, color: "#5A5340" }}>{historial.length} registros</div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button style={{ ...btnGhost }} onClick={cargarHistorialRemoto} disabled={sincronizando}>
                      {sincronizando ? "Actualizando…" : "↻ Actualizar desde la nube"}
                    </button>
                    <button style={{ ...btnGhost }} onClick={exportarCSV}>Exportar CSV</button>
                  </div>
                </div>
                {errorNube && (
                  <div style={{ fontSize: 12, color: "#C1502E", marginBottom: 10 }}>
                    No se pudo traer el historial de la nube: {errorNube}
                  </div>
                )}
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {historial.length === 0 && <p style={{ color: "#8A8371" }}>Todavía no hay cosechas guardadas.</p>}
                  {historial.map((h) => (
                    <div key={h.id} style={{ ...cardStyle, padding: "12px 14px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap" }}>
                        <strong>{h.lote} — {h.cosecha} {h.anio}</strong>
                        <span style={{ fontSize: 12, color: "#8A8371" }}>
                          {h.remote && "☁️ "}
                          {h.fecha}
                        </span>
                      </div>
                      <div style={{ fontSize: 12.5, color: "#5A5340", marginTop: 4 }}>
                        {h.nConFruta} con fruta · muestreó {h.muestreados} · CV real {h.cv}% (asumido usado: {h.cvAsumidoUsado}%)
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
                        <div style={{ fontSize: 14, fontWeight: 600 }}>
                          {Number(h.totalFruta).toLocaleString()} frutos ≈ {h.totalKg} kg
                        </div>
                        <ConfirmButton
                          label="Eliminar"
                          confirmLabel="¿Seguro?"
                          onConfirm={() => eliminarHistorialItem(h.id)}
                          style={{ background: "transparent", color: "#B0A98F", border: "none", fontSize: 12, cursor: "pointer", padding: "4px 8px" }}
                        />
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 6 }}>
                        {h.synced ? (
                          <span style={{ fontSize: 11.5, fontWeight: 700, color: "#3B6D11", background: "#EAF3DE", padding: "2px 8px", borderRadius: 20 }}>
                            ✓ En Google Sheets
                          </span>
                        ) : (
                          <span style={{ fontSize: 11.5, color: "#C1502E" }}>
                            {h.syncError ? `Sin sincronizar: ${h.syncError}` : "Sin sincronizar"}
                          </span>
                        )}
                        {!h.synced && (
                          <button
                            style={{ ...btnGhost, fontSize: 11.5, padding: "4px 10px" }}
                            onClick={() => sincronizarRegistro(h.id)}
                          >
                            Reintentar
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === "ajustes" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div>
                  <label style={labelStyle}>Nivel de confianza</label>
                  <select style={{ ...inputBase, width: "100%" }} value={confianza} onChange={(e) => setConfianza(parseInt(e.target.value))}>
                    <option value={90}>90%</option>
                    <option value={95}>95% (recomendado)</option>
                    <option value={99}>99%</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Margen de error aceptable (%)</label>
                  <input type="number" style={{ ...inputBase, width: "100%" }} value={margen} onChange={(e) => setMargen(parseFloat(e.target.value) || 15)} />
                </div>
                <div>
                  <label style={labelStyle}>CV estimado antes de tener datos reales (%)</label>
                  <input type="number" style={{ ...inputBase, width: "100%" }} value={cvAsumido} onChange={(e) => setCvAsumido(parseFloat(e.target.value) || 50)} />
                  <p style={{ fontSize: 12, color: "#8A8371", marginTop: 4 }}>
                    Este valor determina el mínimo de árboles a contar apenas registras el censo — es fijo durante todo el conteo. Al terminar cada cosecha, revisa el CV real en el Historial y decide si quieres subir o bajar este número para la próxima.
                  </p>
                </div>
                <div>
                  <label style={labelStyle}>Peso promedio por fruto (kg)</label>
                  <input type="number" step="0.01" style={{ ...inputBase, width: "100%" }} value={pesoFruto} onChange={(e) => setPesoFruto(parseFloat(e.target.value) || 0.25)} />
                </div>

                <div style={{ marginTop: 8, paddingTop: 16, borderTop: "1px solid #E4DEC9" }}>
                  <label style={labelStyle}>Google Sheets — respaldo automático</label>
                  <p style={{ fontSize: 12, color: "#8A8371", marginBottom: 8 }}>
                    Cada vez que guardas un lote en el Historial, se envía también a esta Google Sheet. Ver{" "}
                    <code>google-apps-script/Code.gs</code> en el repo para desplegarla.
                  </p>
                  <label style={labelStyle}>URL del Web App (Apps Script)</label>
                  <input
                    placeholder="https://script.google.com/macros/s/.../exec"
                    style={{ ...inputBase, width: "100%", marginBottom: 10 }}
                    value={sheetsUrl}
                    onChange={(e) => setSheetsUrl(e.target.value.trim())}
                  />
                  <label style={labelStyle}>Token compartido</label>
                  <input
                    placeholder="debe coincidir con SHARED_TOKEN en Code.gs"
                    style={{ ...inputBase, width: "100%" }}
                    value={sheetsToken}
                    onChange={(e) => setSheetsToken(e.target.value)}
                  />
                </div>

                <div style={{ marginTop: 12, paddingTop: 16, borderTop: "1px solid #E4DEC9" }}>
                  <label style={{ ...labelStyle, color: "#C1502E" }}>Zona de riesgo</label>
                  <p style={{ fontSize: 12, color: "#8A8371", marginBottom: 8 }}>
                    Borra todos los censos, conteos e historial guardados (útil mientras pruebas la app). No se puede deshacer.
                  </p>
                  <ConfirmButton
                    label="Borrar todos los datos guardados"
                    confirmLabel="Esto borra TODO — toca de nuevo para confirmar"
                    onConfirm={borrarTodo}
                    style={{ padding: "10px 14px", background: "#FBF3E4", color: "#C1502E", border: "1px solid #E8C9B8", borderRadius: 8, fontWeight: 600, cursor: "pointer", fontSize: 13.5, width: "100%" }}
                  />
                </div>
              </div>
            )}
          </>
        )}

        {loteAbierto && abierto && (
          <div>
            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
              <ConfirmButton
                label="Reiniciar este lote"
                confirmLabel="¿Borrar censo y conteos de este lote? Toca de nuevo"
                onConfirm={() => reiniciarLote(abierto.id)}
                style={{ ...btnGhost, fontSize: 12.5, padding: "7px 12px" }}
              />
            </div>

            <div style={{ ...cardStyle, marginBottom: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <div style={{ fontWeight: 600, fontSize: 15 }}>Paso 1 — Censo árbol por árbol</div>
                {abierto.est.censoFinalizado && (
                  <ConfirmButton
                    label="Reabrir censo"
                    confirmLabel="¿Reabrir? se borra la selección"
                    onConfirm={() => reabrirCenso(abierto.id)}
                    style={{ background: "transparent", color: "#8A8371", border: "none", fontSize: 12, cursor: "pointer", padding: "4px 8px" }}
                  />
                )}
              </div>

              {!abierto.est.censoFinalizado ? (
                <>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                    <span style={{ fontSize: 13, color: "#8A8371" }}>Hilera</span>
                    <input
                      style={{ ...inputBase, width: 70, textAlign: "center", padding: "10px 6px" }}
                      value={abierto.est.hileraActual}
                      onChange={(e) => editarHileraManual(abierto.id, e.target.value)}
                    />
                  </div>
                  <div style={{ textAlign: "center", padding: "14px 0", background: "#F4EFE0", borderRadius: 10, marginBottom: 12 }}>
                    <div style={{ fontSize: 12, color: "#8A8371", textTransform: "uppercase", letterSpacing: "0.05em" }}>Árbol</div>
                    <div style={{ fontFamily: "'Zilla Slab', Georgia, serif", fontSize: 40, fontWeight: 700, color: "#2B2417" }}>
                      #{abierto.est.numeroActual}
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                    <button
                      onClick={() => marcarSinFruta(abierto.id)}
                      style={{ flex: 1, padding: "18px 8px", background: "#EFEAE0", color: "#5A5340", border: "none", borderRadius: 10, fontWeight: 700, fontSize: 15, cursor: "pointer" }}
                    >
                      Sin fruta →
                    </button>
                    <button
                      onClick={() => marcarConFruta(abierto.id)}
                      style={{ flex: 1, padding: "18px 8px", background: "#6B8E4E", color: "#fff", border: "none", borderRadius: 10, fontWeight: 700, fontSize: 15, cursor: "pointer" }}
                    >
                      ✓ Con fruta
                    </button>
                  </div>

                  <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                    <button style={{ ...btnGhost, flex: 1 }} onClick={() => deshacerUltimo(abierto.id)}>Deshacer último</button>
                    <button style={{ ...btnGhost, flex: 1 }} onClick={() => terminarHilera(abierto.id)}>Terminar hilera →</button>
                  </div>

                  <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>
                    Árboles con fruta registrados: {abierto.N}
                  </div>

                  {abierto.est.arboles.length > 0 && (
                    <details>
                      <summary style={{ fontSize: 12.5, color: "#8A8371", cursor: "pointer", marginBottom: 8 }}>Ver / corregir lista completa</summary>
                      <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 220, overflowY: "auto" }}>
                        {abierto.est.arboles.map((a) => (
                          <div key={a.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, background: "#FBF7EE", borderRadius: 6, padding: "6px 10px" }}>
                            <span>Hilera {a.hilera} · Árbol #{a.numero}</span>
                            <button style={{ background: "transparent", border: "none", color: "#B0A98F", cursor: "pointer", fontSize: 15 }} onClick={() => eliminarArbolCenso(abierto.id, a.id)}>×</button>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}

                  <button
                    style={{ ...btnPrimary, marginTop: 12, opacity: abierto.N === 0 ? 0.5 : 1 }}
                    disabled={abierto.N === 0}
                    onClick={() => finalizarCenso(abierto.id)}
                  >
                    Finalizar censo y calcular selección
                  </button>
                </>
              ) : (
                <div style={{ fontSize: 14, color: "#5A5340" }}>
                  Censo finalizado: <strong>{abierto.N}</strong> árboles con fruta. Mínimo a contar:{" "}
                  <strong>{abierto.nMinimo}</strong>.
                </div>
              )}
            </div>

            {abierto.est.censoFinalizado && (
              <div style={cardStyle}>
                <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 10 }}>Paso 2 — Conteo en árboles seleccionados</div>

                <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 12 }}>
                  {abierto.seleccion.map((s, i) => (
                    <div key={s.id} style={{ border: "1px solid #E4DEC9", borderRadius: 10, padding: "10px 12px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                        <strong style={{ fontSize: 14 }}>{i + 1}. Hilera {s.hilera} · Árbol #{s.numero}</strong>
                        {s.lat && (
                          <a
                            href={`https://www.google.com/maps?q=${s.lat},${s.lon}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ fontSize: 11.5, color: "#8A5A34", textDecoration: "none" }}
                          >
                            📍 ver mapa
                          </a>
                        )}
                      </div>
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <input
                          type="number"
                          inputMode="numeric"
                          placeholder="cantidad de fruta"
                          style={{ ...inputBase, flex: 1 }}
                          value={s.valor}
                          onChange={(e) => actualizarSeleccionValor(abierto.id, s.id, e.target.value)}
                        />
                        <button style={btnGhost} onClick={() => capturarUbicacionSeleccion(abierto.id, s.id)}>📍</button>
                      </div>
                      {s.gpsError && (
                        <div style={{ fontSize: 11.5, color: "#C1502E", marginTop: 6 }}>
                          {s.gpsError}
                          <details style={{ marginTop: 4 }}>
                            <summary style={{ cursor: "pointer", color: "#8A5A34" }}>Escribir coordenada a mano</summary>
                            <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                              <input
                                placeholder="latitud"
                                style={{ ...inputBase, flex: 1, fontSize: 13, padding: "8px 10px" }}
                                value={s.lat}
                                onChange={(e) => setUbicacionManual(abierto.id, s.id, e.target.value, s.lon)}
                              />
                              <input
                                placeholder="longitud"
                                style={{ ...inputBase, flex: 1, fontSize: 13, padding: "8px 10px" }}
                                value={s.lon}
                                onChange={(e) => setUbicacionManual(abierto.id, s.id, s.lat, e.target.value)}
                              />
                            </div>
                          </details>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                  {metric("Media", abierto.m != null ? abierto.m.toFixed(1) : "—")}
                  {metric("Objetivo", abierto.seleccion.length, true)}
                  {metric("Contados", abierto.valores.length, true)}
                  {metric("Faltan", abierto.faltan ?? "—", true)}
                </div>

                {abierto.completo && (
                  <div>
                    <div style={{ padding: "12px 14px", background: "#EAF3DE", borderRadius: 8, fontSize: 14, color: "#3B6D11", fontWeight: 600, marginBottom: 10 }}>
                      Selección completa — estimado: {abierto.totalFruta?.toLocaleString()} frutos ≈ {abierto.totalKg?.toFixed(0)} kg
                      {abierto.cvReal != null && <> · CV real de este ciclo: {abierto.cvReal.toFixed(0)}%</>}
                    </div>
                    <button style={btnPrimary} onClick={() => guardarEnHistorial(abierto)}>Guardar en historial</button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
