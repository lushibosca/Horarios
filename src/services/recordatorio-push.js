import { base64UrlABytes, hexAleatorio, uuidAleatorio } from '../core/codificacion.js';
import { Preferencias } from '../core/preferencias.js';
import { STORAGE_KEYS, TOAST_MS } from '../core/constantes.js';
import { TiempoUtils } from '../core/tiempo-utils.js';
import { Almacenamiento } from '../core/almacenamiento.js';
import { EventosApp } from '../core/eventos.js';
import { GestorPerfiles } from './gestor-perfiles.js';
import { TiposRegistro } from './tipos-registro.js';
import { EstadoApp } from './estado-app.js';
import { WorkerCliente } from './worker-cliente.js';
import { SERVICIOS } from '../core/servicios.js';
const MARGEN_CRON_MS = 60 * 1000;
const AVISO_FALLO_CADA_MS = 10 * 60 * 1000;
const REINTENTOS_MAX = 3;
const REINTENTO_ESPERA_MS = 60 * 1000;
let _generacionProgramacion = 0;
let _generacionCancelada = 0;
let notify = { mostrarToast: () => { } };
function configurarNotificaciones(handlers) { notify = { ...notify, ...handlers }; }
const _ultimoAvisoFallo = {};
function _avisarFallo(accion, status) {
    const motivo = status == null
        ? (navigator.onLine === false ? 'sin conexión' : 'no se pudo contactar al servicio')
        : status === 409 ? 'este dispositivo está vinculado a otra instalación'
            : status === 429 ? 'el servicio está recibiendo demasiados pedidos'
                : 'el servicio no está disponible ahora';
    const clave = `${accion}|${motivo}`;
    const ahora = Date.now();
    if (ahora - (_ultimoAvisoFallo[clave] || 0) < AVISO_FALLO_CADA_MS)
        return;
    _ultimoAvisoFallo[clave] = ahora;
    const mensaje = accion === 'cancelar'
        ? 'No se pudo cancelar el aviso de hoy (puede que igual te llegue)'
        : 'No se pudo programar el aviso de fin de jornada';
    notify.mostrarToast(mensaje, 'warning', TOAST_MS.AVISO, motivo);
}
const _postWorker = WorkerCliente.post;
let _idInstalacionFallback = null;
function _idInstalacion() {
    const KEY = STORAGE_KEYS.PUSH_INSTALL_ID;
    const existente = Almacenamiento.getItem(KEY, null);
    if (existente)
        return existente;
    const nuevo = uuidAleatorio();
    if (Almacenamiento.setItem(KEY, nuevo))
        return nuevo;
    if (!_idInstalacionFallback)
        _idInstalacionFallback = uuidAleatorio('sin-storage-');
    return _idInstalacionFallback;
}
let _ownerTokenFallback = null;
const _generarOwnerToken = () => hexAleatorio(32);
function _ownerToken() {
    const KEY = STORAGE_KEYS.PUSH_OWNER_TOKEN;
    const existente = Almacenamiento.getItem(KEY, null);
    if (existente && /^[a-f0-9]{64}$/.test(existente))
        return existente;
    const nuevo = _generarOwnerToken();
    if (Almacenamiento.setItem(KEY, nuevo))
        return nuevo;
    if (!_ownerTokenFallback)
        _ownerTokenFallback = _generarOwnerToken();
    return _ownerTokenFallback;
}
function _perfilActivo() {
    return GestorPerfiles.obtenerPerfilActual() || 'default';
}
function _claveRecordatorio(fechaISO, perfilId) {
    return `${_idInstalacion()}:${perfilId || _perfilActivo()}:${fechaISO}`;
}
function _getLegacyOPerfil(key, defaultValue, parseFn) {
    const val = Almacenamiento.getItem(key, null, true);
    if (val !== null)
        return parseFn ? parseFn(val) : val;
    const legacyVal = Almacenamiento.getItem(key, null, false);
    if (legacyVal !== null) {
        const parsed = parseFn ? parseFn(legacyVal) : legacyVal;
        Almacenamiento.setItem(key, parsed, true);
        Almacenamiento.removeItem(key, false);
        return parsed;
    }
    return defaultValue;
}
function getAnticipacionMin() {
    return _getLegacyOPerfil(STORAGE_KEYS.PUSH_ANTICIPACION_MIN, 0, v => {
        const n = parseFloat(v);
        return isNaN(n) ? 0 : n;
    });
}
function setAnticipacionMin(minutos) {
    const n = Number(minutos);
    const seguro = Number.isFinite(n) ? Math.min(60, Math.max(0, n)) : 0;
    Almacenamiento.setItem(STORAGE_KEYS.PUSH_ANTICIPACION_MIN, seguro, true);
}
const getUsarBufferSemanal = () => Preferencias.PUSH_USAR_BUFFER_SEMANAL.get();
const setUsarBufferSemanal = (valor) => Preferencias.PUSH_USAR_BUFFER_SEMANAL.set(!!valor);
const getBufferSoloUltimoDia = () => Preferencias.PUSH_BUFFER_SOLO_ULTIMO_DIA.get();
const setBufferSoloUltimoDia = (valor) => Preferencias.PUSH_BUFFER_SOLO_ULTIMO_DIA.set(!!valor);
const getHabilitado = () => Preferencias.PUSH_HABILITADO.get();
const setHabilitado = (valor) => {
    Preferencias.PUSH_HABILITADO.set(!!valor);
    EventosApp.emit('push:habilitado', { habilitado: !!valor });
};
const UMBRAL_REGISTROS_ACTIVACION = 15;
const AVISOS_INICIALES = 3;
function _soportaPush() {
    return ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);
}
function puedeHabilitarse() {
    if (!_soportaPush())
        return false;
    if (Notification.permission === 'denied')
        return false;
    const registros = EstadoApp.registros() || [];
    const regulares = registros.filter(r => !TiposRegistro.obtenerTipoPorCodigo(r.entrada, r.salida));
    return regulares.length > UMBRAL_REGISTROS_ACTIVACION;
}
function _getAvisosRestantes() {
    return Almacenamiento.getNumber(STORAGE_KEYS.PUSH_AVISOS_RESTANTES, AVISOS_INICIALES, true);
}
function avisoPendiente() {
    const hayEleccion = [true, false].some(porPerfil => Almacenamiento.getItem(STORAGE_KEYS.PUSH_HABILITADO, null, porPerfil) !== null);
    return !hayEleccion && puedeHabilitarse() && _getAvisosRestantes() > 0;
}
function consumirAviso() {
    Almacenamiento.setItem(STORAGE_KEYS.PUSH_AVISOS_RESTANTES, Math.max(0, _getAvisosRestantes() - 1), true);
}
function _guardarInfoActiva(fechaISO, targetTimeMs) {
    Almacenamiento.setItem(STORAGE_KEYS.PUSH_INFO_ACTIVA, JSON.stringify({ fechaISO, targetTimeMs }), true);
}
function _borrarInfoActiva(perfilId) {
    try {
        if (perfilId) {
            Almacenamiento.removeItem(`${STORAGE_KEYS.PUSH_INFO_ACTIVA}_${perfilId}`);
        }
        else {
            Almacenamiento.removeItem(STORAGE_KEYS.PUSH_INFO_ACTIVA, true);
            Almacenamiento.removeItem(STORAGE_KEYS.PUSH_INFO_ACTIVA, false);
        }
    }
    catch { }
}
function _infoVigente(info) {
    const hoy = TiempoUtils.obtenerFechaHoy();
    if (info.fechaISO === hoy)
        return true;
    return info.fechaISO === TiempoUtils.sumarDias(hoy, -1) && Number(info.targetTimeMs) + MARGEN_CRON_MS >= Date.now();
}
function obtenerInfoActiva(perfilId) {
    const info = perfilId
        ? Almacenamiento.getObject(`${STORAGE_KEYS.PUSH_INFO_ACTIVA}_${perfilId}`)
        : (Almacenamiento.getObject(STORAGE_KEYS.PUSH_INFO_ACTIVA, null, true)
            ?? Almacenamiento.getObject(STORAGE_KEYS.PUSH_INFO_ACTIVA, null, false));
    return info && typeof info === 'object' && _infoVigente(info) ? info : null;
}
function mismaClaveVapid(suscripcion, claveActual) {
    const guardada = suscripcion?.options?.applicationServerKey;
    if (!guardada)
        return true;
    const bytes = new Uint8Array(guardada);
    return bytes.length === claveActual.length && bytes.every((b, i) => b === claveActual[i]);
}
async function _asegurarSuscripcion() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window))
        return null;
    try {
        const permiso = await Notification.requestPermission();
        if (permiso !== 'granted')
            return null;
        const reg = await navigator.serviceWorker.ready;
        const clave = base64UrlABytes(SERVICIOS.worker.vapidPublica);
        const existente = await reg.pushManager.getSubscription();
        if (existente && mismaClaveVapid(existente, clave))
            return existente;
        if (existente)
            await existente.unsubscribe().catch(() => false);
        return await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: clave
        });
    }
    catch (err) {
        console.error('No se pudo suscribir a push:', err);
        return null;
    }
}
function _calcularTarget(fechaISO, entradaHHMM, objetivoHoras, bufferSemanalHoras = 0, minutosTiempoFuera = 0) {
    if (!fechaISO || !entradaHHMM || !objetivoHoras)
        return null;
    const [h, m] = entradaHHMM.split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m))
        return null;
    let objetivoAjustado = objetivoHoras;
    if (getUsarBufferSemanal() && Number.isFinite(bufferSemanalHoras)) {
        objetivoAjustado = Math.max(0, objetivoHoras - bufferSemanalHoras);
    }
    const anticipacionMin = getAnticipacionMin();
    const target = TiempoUtils.parsearFechaLocal(fechaISO);
    target.setHours(h, m, 0, 0);
    const extraMs = Number.isFinite(minutosTiempoFuera) ? minutosTiempoFuera * 60 * 1000 : 0;
    target.setTime(target.getTime() + objetivoAjustado * 60 * 60 * 1000 + extraMs - anticipacionMin * 60 * 1000 - MARGEN_CRON_MS);
    return target.getTime();
}
function _construirMensajeNotificacion(anticipacionMin, bufferSemanalHoras) {
    const usaBuffer = getUsarBufferSemanal() && Number.isFinite(bufferSemanalHoras) && Math.abs(bufferSemanalHoras * 60) >= 1;
    if (!usaBuffer) {
        return anticipacionMin > 0
            ? `Te faltan ${anticipacionMin} min para cumplir tu horario de hoy`
            : 'Se cumplió tu horario de hoy. ¡Podés irte!';
    }
    const tiempoTexto = TiempoUtils.horasATexto(Math.abs(bufferSemanalHoras));
    const debeTiempo = bufferSemanalHoras < 0;
    if (debeTiempo) {
        return anticipacionMin > 0
            ? `En ${anticipacionMin} min podés irte (incluye recuperar ${tiempoTexto} faltantes)`
            : `Podés irte. Ya recuperaste los ${tiempoTexto} faltantes de la semana`;
    }
    else {
        return anticipacionMin > 0
            ? `En ${anticipacionMin} min podés irte (salís ${tiempoTexto} antes por tiempo extra)`
            : `Podés irte ${tiempoTexto} antes por tu tiempo extra semanal`;
    }
}
async function programarFinDeJornada(fechaISO, entradaHHMM, objetivoHoras, bufferSemanalHoras = 0, minutosTiempoFuera = 0) {
    if (!getHabilitado())
        return;
    const targetMs = _calcularTarget(fechaISO, entradaHHMM, objetivoHoras, bufferSemanalHoras, minutosTiempoFuera);
    if (targetMs == null)
        return;
    const generacion = ++_generacionProgramacion;
    const sub = await _asegurarSuscripcion();
    if (!sub || generacion !== _generacionProgramacion || !getHabilitado())
        return;
    const anticipacionMin = getAnticipacionMin();
    const mensaje = _construirMensajeNotificacion(anticipacionMin, bufferSemanalHoras);
    const payload = {
        id: _claveRecordatorio(fechaISO),
        ownerToken: _ownerToken(),
        subscription: sub.toJSON(),
        targetTime: targetMs,
        title: 'Horarios',
        message: mensaje
    };
    for (let intento = 0;; intento++) {
        let status = null;
        try {
            const res = await _postWorker('/api/schedule', payload);
            if (res.ok) {
                if (generacion === _generacionProgramacion) {
                    _guardarInfoActiva(fechaISO, targetMs);
                }
                else if (_generacionCancelada > generacion && _generacionCancelada === _generacionProgramacion) {
                    _postWorker('/api/cancel', { id: payload.id, ownerToken: payload.ownerToken }, true).catch(() => { });
                }
                return;
            }
            status = res.status;
        }
        catch (err) {
            console.error('No se pudo programar el recordatorio:', err);
        }
        const reintentable = status == null || status === 429 || status >= 500;
        if (!reintentable || intento >= REINTENTOS_MAX) {
            _avisarFallo('programar', status);
            return;
        }
        await TiempoUtils.esperar(REINTENTO_ESPERA_MS);
        if (generacion !== _generacionProgramacion || !getHabilitado() || Date.now() >= targetMs)
            return;
    }
}
function limpiarNotificacionVisible() {
    if ('serviceWorker' in navigator && navigator.serviceWorker.ready) {
        navigator.serviceWorker.ready.then(reg => {
            if (reg && typeof reg.getNotifications === 'function') {
                reg.getNotifications({ tag: 'horarios-recordatorio' })
                    .then(notifs => notifs.forEach(n => n.close()))
                    .catch(() => { });
            }
        }).catch(() => { });
    }
}
function cancelarFinDeJornada(fechaISO, perfilId) {
    if (!fechaISO)
        return;
    const esPerfilActivo = !perfilId || perfilId === _perfilActivo();
    if (esPerfilActivo)
        limpiarNotificacionVisible();
    const infoVigente = obtenerInfoActiva(perfilId);
    const esHoy = fechaISO === TiempoUtils.obtenerFechaHoy() || infoVigente?.fechaISO === fechaISO;
    if (esHoy && esPerfilActivo)
        _generacionCancelada = ++_generacionProgramacion;
    const activa = esHoy ? infoVigente : null;
    if (esHoy)
        _borrarInfoActiva(perfilId);
    if (!activa && !getHabilitado()) {
        return;
    }
    if (activa?.targetTimeMs && (Date.now() > activa.targetTimeMs + MARGEN_CRON_MS)) {
        return;
    }
    if (!esHoy && fechaISO < TiempoUtils.obtenerFechaHoy()) {
        return;
    }
    _postWorker('/api/cancel', { id: _claveRecordatorio(fechaISO, perfilId), ownerToken: _ownerToken() }, true)
        .then(res => { if (!res.ok && activa)
        _avisarFallo('cancelar', res.status); })
        .catch(err => {
        console.error('No se pudo cancelar el recordatorio:', err);
        if (activa)
            _avisarFallo('cancelar', null);
    });
}
function restablecer() {
    cancelarFinDeJornada(TiempoUtils.obtenerFechaHoy());
    [
        STORAGE_KEYS.PUSH_HABILITADO,
        STORAGE_KEYS.PUSH_ANTICIPACION_MIN,
        STORAGE_KEYS.PUSH_USAR_BUFFER_SEMANAL,
        STORAGE_KEYS.PUSH_BUFFER_SOLO_ULTIMO_DIA,
        STORAGE_KEYS.PUSH_INFO_ACTIVA
    ].forEach(k => {
        Almacenamiento.removeItem(k, true);
        Almacenamiento.removeItem(k, false);
    });
}
const USO_INTERVALO_MS = 30 * 60 * 1000;
function _idEstadisticas() {
    const KEY = STORAGE_KEYS.STATS_ID;
    const existente = Almacenamiento.getItem(KEY, null);
    if (existente)
        return existente;
    const nuevo = crypto.randomUUID ? crypto.randomUUID() : null;
    if (nuevo)
        Almacenamiento.setItem(KEY, nuevo);
    return nuevo;
}
async function _versionApp() {
    try {
        const claves = await caches.keys();
        return claves.find(k => k.startsWith('horarios-')) || 'desconocida';
    }
    catch {
        return 'desconocida';
    }
}
async function enviarNotificacionPrueba(demoraMs = 10000) {
    if (!('Notification' in window) || !('serviceWorker' in navigator))
        return 'no-soportado';
    if (Notification.permission === 'denied')
        return 'denegado';
    if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted')
        return 'denegado';
    const reg = await navigator.serviceWorker.ready;
    if (!reg.active)
        return 'no-soportado';
    reg.active.postMessage({ tipo: 'notificacion-prueba', demoraMs });
    return 'ok';
}
async function registrarUso({ visible, pwa }) {
    if (!visible || navigator.onLine === false)
        return;
    if (!Preferencias.STATS_HABILITADO.get())
        return;
    const KEY = STORAGE_KEYS.STATS_ULTIMO_PING;
    const ahora = Date.now();
    if (ahora - Number(Almacenamiento.getItem(KEY, 0)) < USO_INTERVALO_MS)
        return;
    const id = _idEstadisticas();
    if (!id)
        return;
    Almacenamiento.setItem(KEY, String(ahora));
    try {
        await _postWorker('/api/hola', { id, modo: pwa ? 'pwa' : 'navegador', version: await _versionApp() });
    }
    catch { }
}
export const RecordatorioPush = {
    mismaClaveVapid,
    configurarNotificaciones,
    registrarUso,
    enviarNotificacionPrueba,
    programarFinDeJornada,
    cancelarFinDeJornada,
    getAnticipacionMin,
    setAnticipacionMin,
    setBufferSoloUltimoDia,
    getUsarBufferSemanal,
    setUsarBufferSemanal,
    getHabilitado,
    setHabilitado,
    puedeHabilitarse,
    avisoPendiente,
    consumirAviso,
    getBufferSoloUltimoDia,
    calcularTarget: _calcularTarget,
    targetProgramadoParaHoy: () => obtenerInfoActiva()?.targetTimeMs ?? null,
    fechaProgramadaActiva: () => obtenerInfoActiva()?.fechaISO ?? null,
    restablecer
};
