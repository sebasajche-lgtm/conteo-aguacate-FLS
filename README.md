# Conteo de fruta — Finca

App para censar árboles con fruta lote por lote, calcular una muestra estadísticamente representativa y proyectar la cosecha total (frutos y kg).

## Desarrollo

```bash
npm install
npm run dev
```

## Build de producción

```bash
npm run build
npm run preview
```

Los datos (censos, conteos e historial) se guardan localmente en el navegador (`localStorage`) — no hay backend ni base de datos.

## Despliegue (GitHub Pages)

Cada push a `main` dispara `.github/workflows/deploy.yml`, que compila y publica en GitHub Pages.
Solo la primera vez hay que habilitarlo: **Settings → Pages → Source → "GitHub Actions"**.
Una vez activo, la app queda disponible en `https://<usuario>.github.io/conteo-aguacate-FLS/`.

## Respaldo en Google Sheets (opcional)

1. En la cuenta de Google donde quieras el histórico, crea una Sheet nueva.
2. Extensiones → Apps Script, borra el contenido y pega [`google-apps-script/Code.gs`](google-apps-script/Code.gs).
3. Cambia `SHARED_TOKEN` por un valor propio.
4. Implementar → Nueva implementación → tipo "Aplicación web" → Ejecutar como "Yo" → Quién tiene acceso "Cualquier usuario" → Implementar.
5. Copia la URL que termina en `/exec`.
6. En la app, pestaña **Ajustes**, pega esa URL y el mismo token en "Google Sheets — respaldo automático".

Cada vez que guardes un lote en el Historial se enviará también a esa Sheet. Si falla (sin señal, token incorrecto, etc.) el registro queda marcado "Sin sincronizar" con un botón "Reintentar".
