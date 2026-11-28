import { DIAS_HABILES_DEFAULT, HORAS_DIARIAS_DEFAULT, MINUTOS_DIA } from '../core/constantes.js';
import { TiempoUtils } from '../core/tiempo-utils.js';
import { SeguridadYUtils as S } from '../core/seguridad.js';
import { TiposRegistro } from './tipos-registro.js';
let notify = {
    abrirModal: () => { },
    actualizarEstadoBotonTimerMain: () => { },
    actualizarHintGrupo: () => { },
    actualizarUI: () => { },
    animarExitoFichaje: () => { },
    aplicarFeedbackCampos: () => { },
    avisarFichaje: () => { },
    cerrarEdicion: () => { },
    cerrarEdicionGrupo: () => { },
    cerrarFiltros: () => { },
    cerrarImportar: () => { },
    cerrarTodosModales: () => { },
    confirmarModal: async () => false,
    confirmarConCasilla: async () => ({ confirmado: false, marcada: false }),
    descargarArchivo: () => { },
    pedirFrase: async () => null,
    forzarVista: (vista, fn) => fn(),
    cambiarConFundido: (fn) => fn(),
    formularioRegistro: {
        leer: () => ({ fecha: '', entrada: '', salida: '' }),
        escribir: () => { },
        bloquearBoton: () => null,
    },
    formularioEdicion: {
        leer: () => ({ fecha: '', entrada: '', salida: '', tiempoFuera: '', notas: '', objetivo: NaN, referencia: '', creditoActivo: false }),
        poblar: () => { },
        refrescarHintResumen: () => { },
        tieneCampoReferencia: () => false,
        escribirReferencia: () => { },
        bloquearGuardar: () => null,
        bloquearEliminar: () => null,
        liberarEliminar: () => { },
        abrir: () => { },
    },
    hayUIBloqueante: () => false,
    leerObjetivoEdicion: () => NaN,
    iniciarTimerAutoCierreBotones: () => { },
    limpiarError: () => { },
    mostrarError: () => { },
    mostrarToast: () => { },
    obtenerNombrePerfilSafe: () => '',
    prepararMostrarFaseAlRenderizar: () => { },
    refrescarConfigSiVisible: () => { },
    retenerRegistroAyer: () => { },
    resetearBoton: () => { },
    restaurarBotonGuardarEdicion: () => { },
    setBloqueoEdicionGrupo: () => { },
    temaGuardado: () => 'claro',
};
function configurarNotificaciones(handlers) {
    notify = { ...notify, ...handlers };
}
let registros = [];
let diasHabiles = [...DIAS_HABILES_DEFAULT];
let horasDiarias = HORAS_DIARIAS_DEFAULT;
let editandoId = null;
let vistaActual = 'diaria';
let ignorarTiempoFuera = false;
let historialDiasHabiles = [];
let filtroActivo = false;
let filtroDesde = null;
let filtroHasta = null;
let filtroTipo = null;
let grupoEnEdicion = null;
let _perfilHooks = {
    obtenerPerfilActual: () => 'default',
    guardarDatosPerfilActual: null
};
let _sincronizarPushHoyFn = () => { };
function setPerfilHooks(hooks) {
    _perfilHooks = { ..._perfilHooks, ...hooks };
}
function setSincronizarPushHoyHook(fn) {
    if (typeof fn === 'function')
        _sincronizarPushHoyFn = fn;
}
function obtenerPerfilIdActual() {
    return _perfilHooks.obtenerPerfilActual ? _perfilHooks.obtenerPerfilActual() : 'default';
}
function ordenarRegistros() {
    registros.sort((a, b) => {
        if (a.fecha !== b.fecha)
            return b.fecha.localeCompare(a.fecha);
        return (b.entrada || '').localeCompare(a.entrada || '');
    });
}
function registroPorFecha(fecha) { return registros.find(r => r.fecha === fecha); }
function registroPorId(id) { return registros.find(r => r.id === id); }
function existeRegistroEnFecha(fecha) { return registros.some(r => r.fecha === fecha); }
function _hayEspacioParaRegistros(cantidadAAgregar = 1) {
    return (registros.length + cantidadAAgregar) <= S.SECURITY_LIMITS.MAX_REGISTROS;
}
function _fechaFuturaInvalida(fecha, entrada, salida) {
    return fecha > TiempoUtils.obtenerFechaHoy() && !TiposRegistro.esRegistroEspecial(entrada, salida);
}
function calcularHoras(e, s, tf = null, cr = null, esCalculoTemporal = false) {
    const tfEfectivo = ignorarTiempoFuera ? null : tf;
    const tfMinutos = tfEfectivo ? TiempoUtils.horaAMinutos(tfEfectivo) : 0;
    const crMinutos = cr ? TiempoUtils.horaAMinutos(cr) : 0;
    if (!esCalculoTemporal) {
        const tipoEspecial = TiposRegistro.obtenerTipoPorCodigo(e, s);
        if (tipoEspecial) {
            const resultado = { horas: 0, minutos: 0, total: horasDiarias };
            resultado[`es${tipoEspecial.label}`] = true;
            return resultado;
        }
    }
    if (!e || !s || !e.includes(':') || !s.includes(':'))
        return null;
    const [hE, mE] = e.split(':').map(Number);
    const [hS, mS] = s.split(':').map(Number);
    if (!Number.isFinite(hE) || !Number.isFinite(mE) || !Number.isFinite(hS) || !Number.isFinite(mS))
        return null;
    const minutosEntrada = hE * 60 + mE;
    const minutosSalida = hS * 60 + mS;
    let minTotal = minutosSalida - minutosEntrada;
    if (minTotal < 0)
        minTotal += MINUTOS_DIA;
    let minNeto = (minTotal - tfMinutos) + crMinutos;
    if (minNeto < 0)
        minNeto = 0;
    return { horas: Math.floor(minNeto / 60), minutos: minNeto % 60, total: minNeto / 60 };
}
function horasTranscurridas(reg, minutosFuera = 0) {
    const t = calcularHoras(reg.entrada, TiempoUtils.obtenerHoraActual(), reg.tiempoFuera || null, null, true);
    return Math.max(0, (t ? t.total : 0) - (minutosFuera / 60));
}
function _aplicarCalculoHoras(r, e, s, tf = null, cr = null) {
    const t = calcularHoras(e, s, tf, cr);
    r.horas = t?.horas || 0;
    r.minutos = t?.minutos || 0;
    r.total = t?.total || 0;
    return t;
}
function _recalcularHorasSiValido(r, e = r.entrada, s = r.salida, tf = r.tiempoFuera || null, cr = r.credito || null) {
    const t = calcularHoras(e, s, tf, cr);
    if (t) {
        r.horas = t.horas;
        r.minutos = t.minutos;
        r.total = t.total;
    }
    return t;
}
function _construirRegistro(fecha, entrada, salida) {
    const e = entrada || null, s = salida || null;
    const t = calcularHoras(e, s, null);
    return {
        id: S.generarIDSeguro(), fecha, entrada: e, salida: s, tiempoFuera: null,
        horas: t?.horas || 0, minutos: t?.minutos || 0, total: t?.total || 0, objetivoHoras: horasDiarias
    };
}
function _persistir() {
    let guardado = false;
    try {
        guardado = typeof _perfilHooks.guardarDatosPerfilActual === 'function' ? _perfilHooks.guardarDatosPerfilActual() : true;
    }
    catch (e) {
        console.error('Error crítico al guardar:', e);
    }
    if (!guardado)
        notify.mostrarToast('Error al guardar. Almacenamiento lleno o bloqueado.', 'error');
    return guardado;
}
async function guardarYActualizar(idNuevo = null, animarCard = false) {
    const guardado = _persistir();
    if (guardado)
        notify.actualizarUI(idNuevo, false, animarCard);
    return guardado;
}
async function _guardarConCicloSiHoy(idOrIds, esHoy, fase = null) {
    if (!_persistir())
        return false;
    const refrescar = () => {
        if (esHoy && fase)
            notify.prepararMostrarFaseAlRenderizar(fase);
        notify.actualizarUI(idOrIds);
    };
    if (esHoy && vistaActual === 'semana')
        await notify.forzarVista('diaria', refrescar);
    else
        refrescar();
    return true;
}
export const EstadoApp = {
    configurarNotificaciones,
    _notify: () => notify,
    setPerfilHooks,
    setSincronizarPushHoyHook,
    sincronizarPushHoy: (...args) => _sincronizarPushHoyFn(...args),
    obtenerPerfilIdActual,
    registros: () => registros,
    _setRegistros: (v) => { registros = v; },
    diasHabiles: () => diasHabiles,
    setDiasHabiles: (v) => { diasHabiles = v; },
    horasDiarias: () => horasDiarias,
    setHorasDiarias: (v) => { horasDiarias = v; },
    horasSemanales: () => (horasDiarias * diasHabiles.length),
    historialDiasHabiles: () => historialDiasHabiles,
    _setHistorialDiasHabilesRaw: (v) => { historialDiasHabiles = v; },
    editandoId: () => editandoId,
    setEditandoId: (id) => { editandoId = id; },
    vistaActual: () => vistaActual,
    setVistaActual: (v) => { vistaActual = v; },
    getIgnorarTiempoFuera: () => ignorarTiempoFuera,
    setIgnorarTiempoFuera: (v) => { ignorarTiempoFuera = v; },
    getFiltroState: () => ({ filtroActivo, filtroDesde, filtroHasta, filtroTipo }),
    setFiltroState: ({ activo, desde, hasta, tipo }) => {
        filtroActivo = !!activo;
        filtroDesde = desde ?? null;
        filtroHasta = hasta ?? null;
        filtroTipo = tipo ?? null;
    },
    getGrupoEnEdicion: () => grupoEnEdicion,
    setGrupoEnEdicion: (val) => { grupoEnEdicion = val; },
    ordenarRegistros,
    registroPorFecha,
    registroPorId,
    existeRegistroEnFecha,
    _hayEspacioParaRegistros,
    _fechaFuturaInvalida,
    calcularHoras,
    horasTranscurridas,
    _aplicarCalculoHoras,
    _recalcularHorasSiValido,
    _construirRegistro,
    guardarYActualizar,
    _guardarConCicloSiHoy
};
