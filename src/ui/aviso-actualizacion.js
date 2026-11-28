import { Recarga } from '../core/recarga.js';
import { mostrarToast, iniciarToastProgreso, actualizarToastProgreso, finalizarToastProgreso } from './toast.js';
const DURACION_LISTO_MS = 10000;
const DURACION_ERROR_MS = 6000;
let _descargando = false;
export function porcentajeValido(valor) {
    if (valor === null || valor === undefined || valor === '')
        return null;
    const n = Number(valor);
    return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : null;
}
function iniciar() {
    if (_descargando)
        return;
    _descargando = true;
    iniciarToastProgreso('Descargando actualización');
}
function progreso(porcentaje) {
    const p = porcentajeValido(porcentaje);
    if (p === null)
        return;
    iniciar();
    actualizarToastProgreso(p);
}
function listo() {
    _descargando = false;
    finalizarToastProgreso();
    mostrarToast('Actualización lista. Tocá para recargar', 'success', DURACION_LISTO_MS, null, () => Recarga.solicitar());
}
function error() {
    _descargando = false;
    finalizarToastProgreso();
    mostrarToast('No se pudo descargar la actualización', 'error', DURACION_ERROR_MS);
}
export const AvisoActualizacion = { iniciar, progreso, listo, error };
