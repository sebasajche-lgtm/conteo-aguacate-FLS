// Pega este código en Extensiones > Apps Script de tu Google Sheet.
// Cambia SHARED_TOKEN por un valor propio y usa el mismo valor en
// la app, en Ajustes > "Token compartido".
const SHARED_TOKEN = "CAMBIA-ESTE-TOKEN";

const COLUMNS = [
  "id",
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
];

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    if (SHARED_TOKEN && data.token !== SHARED_TOKEN) {
      return jsonResponse({ ok: false, error: "Token inválido" });
    }
    getOrCreateSheet().appendRow([
      data.id,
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

// GET .../exec?token=... — devuelve todo el historial guardado, para que
// cualquier dispositivo pueda mostrar los registros de todos los demás.
function doGet(e) {
  try {
    if (SHARED_TOKEN && (e.parameter.token || "") !== SHARED_TOKEN) {
      return jsonResponse({ ok: false, error: "Token inválido" });
    }
    const sheet = getOrCreateSheet();
    const values = sheet.getDataRange().getValues();
    const rows = values.slice(1).map((row) => {
      const record = {};
      COLUMNS.forEach((key, i) => (record[key] = row[i]));
      return record;
    });
    return jsonResponse({ ok: true, rows });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function getOrCreateSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName("Historial");
  if (!sheet) {
    sheet = ss.insertSheet("Historial");
    sheet.appendRow(COLUMNS);
  }
  return sheet;
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
