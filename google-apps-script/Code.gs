// Pega este código en Extensiones > Apps Script de tu Google Sheet.
// Cambia SHARED_TOKEN por un valor propio y usa el mismo valor en
// la app, en Ajustes > "Token compartido".
const SHARED_TOKEN = "CAMBIA-ESTE-TOKEN";

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    if (SHARED_TOKEN && data.token !== SHARED_TOKEN) {
      return jsonResponse({ ok: false, error: "Token inválido" });
    }
    getOrCreateSheet().appendRow([
      data.fecha,
      data.cosecha,
      data.anio,
      data.lote,
      data.nConFruta,
      data.muestreados,
      data.cv,
      data.promedio,
      data.totalFruta,
      data.totalKg,
      data.pesoFruto,
      data.confianza,
      data.margen,
      data.cvAsumidoUsado,
      new Date(),
    ]);
    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function getOrCreateSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName("Historial");
  if (!sheet) {
    sheet = ss.insertSheet("Historial");
    sheet.appendRow([
      "fecha",
      "cosecha",
      "anio",
      "lote",
      "n_con_fruta",
      "muestreados",
      "cv_pct",
      "promedio_fruta_arbol",
      "total_fruta",
      "total_kg",
      "peso_fruto_kg",
      "confianza",
      "margen_error",
      "cv_asumido_usado",
      "recibido_en",
    ]);
  }
  return sheet;
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
