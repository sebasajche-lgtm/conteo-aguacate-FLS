// Envía un registro de historial a un Google Apps Script Web App
// (ver /google-apps-script/Code.gs) para respaldarlo en una Google Sheet.
export async function syncRegistro(url, token, registro) {
  if (!url) throw new Error("Falta configurar la URL del Web App en Ajustes");
  const res = await fetch(url, {
    method: "POST",
    // Sin header Content-Type: evita el preflight CORS que Apps Script no maneja bien.
    body: JSON.stringify({ ...registro, token }),
  });
  const data = await res.json().catch(() => null);
  if (!data || !data.ok) {
    throw new Error((data && data.error) || `Respuesta inesperada (${res.status})`);
  }
  return data;
}

// Trae todo el historial guardado en la Google Sheet, para que cualquier
// dispositivo pueda ver los registros que guardaron otros.
export async function fetchHistorial(url, token) {
  if (!url) throw new Error("Falta configurar la URL del Web App en Ajustes");
  const sep = url.includes("?") ? "&" : "?";
  const res = await fetch(`${url}${sep}token=${encodeURIComponent(token || "")}`);
  const data = await res.json().catch(() => null);
  if (!data || !data.ok) {
    throw new Error((data && data.error) || `Respuesta inesperada (${res.status})`);
  }
  return data.rows;
}
