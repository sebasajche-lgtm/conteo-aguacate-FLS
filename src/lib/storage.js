// Adaptador de almacenamiento respaldado por localStorage del navegador.
// Reemplaza el `window.storage` propio del entorno donde se prototipó
// originalmente esta app, para que funcione en cualquier navegador normal.
export function installStoragePolyfill() {
  if (typeof window === "undefined" || window.storage) return;

  window.storage = {
    async get(key) {
      try {
        const value = window.localStorage.getItem(key);
        return value === null ? null : { value };
      } catch (e) {
        return null;
      }
    },
    async set(key, value) {
      window.localStorage.setItem(key, value);
    },
  };
}
