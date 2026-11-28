import { GestorHistorial } from './gestor-historial.js';
import { EstadoApp } from './estado-app.js';
async function confirmar(descripcion, { ids = null, animarCard = false } = {}) {
    GestorHistorial.saveState(EstadoApp.registros(), descripcion);
    return EstadoApp.guardarYActualizar(ids, animarCard);
}
async function confirmarEnTarjeta(descripcion, ids, esHoy, fase = null) {
    GestorHistorial.saveState(EstadoApp.registros(), descripcion);
    return EstadoApp._guardarConCicloSiHoy(ids, esHoy, fase);
}
export const Cambios = { confirmar, confirmarEnTarjeta };
