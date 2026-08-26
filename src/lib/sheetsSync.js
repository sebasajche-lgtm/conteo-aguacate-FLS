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
