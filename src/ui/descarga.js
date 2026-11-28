import { GestorPerfiles } from '../services/gestor-perfiles.js';
function obtenerNombrePerfilSafe() {
    const nombre = String(GestorPerfiles.obtenerDatosPerfil()?.nombre ?? 'Backup');
    return nombre.replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ'\-_ ]/g, '').trim().replace(/\s+/g, '_');
}
function descargarArchivo(contenido, nombreArchivo, mime) {
    const blob = new Blob([contenido], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: nombreArchivo });
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
export const Descarga = { obtenerNombrePerfilSafe, descargarArchivo };
