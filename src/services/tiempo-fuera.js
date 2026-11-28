import { STORAGE_KEYS } from '../core/constantes.js';
import { TiempoUtils } from '../core/tiempo-utils.js';
import { Almacenamiento } from '../core/almacenamiento.js';
import { EstadoApp } from './estado-app.js';
const MIN_SEGUNDOS = 30;
const _clave = () => STORAGE_KEYS.BREAK_TIME(EstadoApp.obtenerPerfilIdActual());
function corriendo() { return Almacenamiento.getItem(_clave()) !== null; }
function inicioMs() { return parseInt(Almacenamiento.getItem(_clave())); }
function iniciar() { Almacenamiento.setItem(_clave(), Date.now()); }
function descartar() { Almacenamiento.removeItem(_clave()); }
function segundos() { return Math.floor((Date.now() - inicioMs()) / 1000); }
function alcanzaMinimo() { return segundos() >= MIN_SEGUNDOS; }
function minutosActivos() {
    if (EstadoApp.getIgnorarTiempoFuera() || !corriendo())
        return 0;
    const mins = Math.floor((Date.now() - inicioMs()) / 60000);
    return mins > 0 ? mins : 0;
}
function volcarEnRegistro(registro) {
    if (!corriendo())
        return 0;
    const minutos = alcanzaMinimo() ? TiempoUtils.segundosAMinutosRedondeado(segundos()) : 0;
    if (minutos > 0)
        registro.tiempoFuera = TiempoUtils.sumarMinutosAHora(registro.tiempoFuera || '00:00', minutos);
    descartar();
    return minutos;
}
export const TiempoFuera = { corriendo, inicioMs, iniciar, descartar, alcanzaMinimo, minutosActivos, volcarEnRegistro };
