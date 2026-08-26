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

## Respaldo en Google Sheets

La app viene configurada de fábrica (`DEFAULT_SHEETS_URL` / `DEFAULT_SHEETS_TOKEN` en [`src/App.jsx`](src/App.jsx)) para que ningún operador tenga que escribir nada — todos los dispositivos guardan y leen de la misma Sheet automáticamente. Cada vez que se guarda un lote en el Historial se envía a la Sheet, y al abrir la app (o con el botón "↻ Actualizar desde la nube") se trae lo que hayan guardado otros dispositivos.

Para configurarlo desde cero o cambiar de Sheet:

1. En la cuenta de Google donde quieras el histórico, crea una Sheet nueva.
2. Extensiones → Apps Script, borra el contenido y pega [`google-apps-script/Code.gs`](google-apps-script/Code.gs).
3. Cambia `SHARED_TOKEN` por un valor propio.
4. Implementar → Nueva implementación → tipo "Aplicación web" → Ejecutar como "Yo" → Quién tiene acceso "Cualquier usuario" → Implementar.
5. Copia la URL que termina en `/exec`.
6. Reemplaza `DEFAULT_SHEETS_URL` y `DEFAULT_SHEETS_TOKEN` en `src/App.jsx` con esos valores (o pégalos en Ajustes de la app para probar sin tocar código).

**Si ya tenías una versión anterior del script desplegada:** el código actual agregó una columna `id` al inicio. Borra la pestaña "Historial" de tu Sheet (o vacíala) antes de volver a desplegar, para que el script la recree con las columnas correctas — si no, las columnas viejas quedan desalineadas con las nuevas. Además, para que el cambio de código tome efecto en la URL ya existente, ve a **Implementar → Administrar implementaciones → ícono de lápiz → Versión: Nueva versión → Implementar** (no crear una implementación nueva, para no cambiar la URL).

Si el envío o la lectura fallan (sin señal, token incorrecto, etc.) el registro queda marcado "Sin sincronizar" con un botón "Reintentar", y la app sigue funcionando con los datos locales.
