import { STORAGE_KEYS, PAUSA_ENTRE_PREGUNTAS_MS } from '../core/constantes.js';
import { FERIADOS_AR } from '../data/feriados.js';
import { TiempoUtils } from '../core/tiempo-utils.js';
import { Almacenamiento } from '../core/almacenamiento.js';
import { SeguridadYUtils as S } from '../core/seguridad.js';
import { EstadoApp } from './estado-app.js';
import { TiposRegistro } from './tipos-registro.js';
import { OperacionesLote } from './operaciones-lote.js';
const SK_PROCESADOS = STORAGE_KEYS.FERIADOS_PROCESADOS;
const FERIADOS = FERIADOS_AR || {};
function _cargarProcesados() {
    const guardados = Almacenamiento.getObject(SK_PROCESADOS, null, true);
    if (!Array.isArray(guardados))
        return new Set();
    return new Set(guardados.filter(f => typeof f === 'string' && TiempoUtils.validarFecha(f)));
}
function _marcarProcesado(fecha) {
    const set = _cargarProcesados();
    set.add(fecha);
    const limiteStr = TiempoUtils.sumarDias(TiempoUtils.obtenerFechaHoy(), -60);
    set.forEach(f => { if (f < limiteStr)
        set.delete(f); });
    Almacenamiento.setItem(SK_PROCESADOS, JSON.stringify([...set]), true);
}
const TIPOS_CATALOGO = ['feriado', 'asueto'];
const _tipoDe = f => f.tipo || 'feriado';
function _getFeriadosDelMes() {
    const hoy = new Date();
    const anioActual = hoy.getFullYear();
    const mesActual = TiempoUtils.pad2(hoy.getMonth() + 1);
    const prefijoMes = `${anioActual}-${mesActual}`;
    const pool = FERIADOS[anioActual] || [];
    return { prefijoMes, feriados: pool.filter(f => f.fecha.startsWith(prefijoMes)) };
}
async function chequearYNotificar() {
    const { prefijoMes, feriados: candidatos } = _getFeriadosDelMes();
    if (!candidatos.length)
        return;
    const procesados = _cargarProcesados();
    const yaExisteRegistro = fecha => EstadoApp.existeRegistroEnFecha(fecha);
    const pendientes = candidatos.filter(f => {
        if (procesados.has(f.fecha))
            return false;
        if (yaExisteRegistro(f.fecha)) {
            _marcarProcesado(f.fecha);
            return false;
        }
        return true;
    });
    let yaPregunto = false;
    for (const tipo of TIPOS_CATALOGO) {
        const delTipo = pendientes.filter(f => _tipoDe(f) === tipo);
        if (!delTipo.length)
            continue;
        if (yaPregunto)
            await TiempoUtils.esperar(PAUSA_ENTRE_PREGUNTAS_MS);
        await _preguntarYRegistrar(prefijoMes, tipo, delTipo);
        yaPregunto = true;
    }
}
async function _preguntarYRegistrar(prefijoMes, tipo, pendientes) {
    const config = TiposRegistro.obtenerTipoPorId(tipo);
    if (!config)
        return;
    const { emoji, label, labelPlural } = config;
    while (EstadoApp._notify().hayUIBloqueante()) {
        await TiempoUtils.esperar(2000);
    }
    const nombreMes = TiempoUtils.formatoTituloMes(prefijoMes).split(' ')[0];
    const lineas = pendientes.map(f => `${emoji} ${TiempoUtils.obtenerNombreDia(f.fecha)} ${parseInt(f.fecha.slice(8), 10)} — ${f.nombre}`);
    const pregunta = pendientes.length > 1 ? `¿Querés agregar estos ${pendientes.length} días como ${label}?` : `¿Querés agregar este día como ${label}?`;
    const texto = `${lineas.join('\n')}\n\n${pregunta}`;
    const confirmo = await EstadoApp._notify().confirmarModal(texto, 'Sí', '#icon-check', {
        titulo: pendientes.length > 1 ? `${labelPlural} de ${nombreMes}` : `${label} de ${nombreMes}`,
        labelCancel: 'No'
    });
    pendientes.forEach(f => _marcarProcesado(f.fecha));
    if (confirmo) {
        for (const feriado of pendientes) {
            await OperacionesLote.registrarDiaEspecial(feriado.fecha, tipo, S.notasHastaPalabra(feriado.nombre));
        }
    }
}
function _describirRegistro(r) {
    const tipo = TiposRegistro.obtenerTipoPorCodigo(r.entrada, r.salida);
    if (tipo)
        return `${tipo.emoji} ${tipo.label}`;
    return r.salida ? `Jornada de ${r.horas}h ${r.minutos}m` : 'Jornada sin cerrar';
}
function _clasificar(f) {
    const nota = S.notasHastaPalabra(f.nombre);
    const tipo = _tipoDe(f);
    const base = { fecha: f.fecha, nombre: f.nombre, tipo, nota };
    const reg = EstadoApp.registroPorFecha(f.fecha);
    if (!reg)
        return { ...base, estado: 'agregar', actual: null };
    if (TiposRegistro.obtenerTipoPorCodigo(reg.entrada, reg.salida)?.id === tipo) {
        if ((reg.notas || null) === nota)
            return null;
        return { ...base, estado: 'actualizar', actual: reg.notas || null };
    }
    return { ...base, estado: 'conflicto', actual: _describirRegistro(reg) };
}
function analizar({ anteriores = true, proximos = true } = {}) {
    const hoy = TiempoUtils.obtenerFechaHoy();
    const anioActual = parseInt(hoy.slice(0, 4), 10);
    const items = [];
    for (const [anio, lista] of Object.entries(FERIADOS)) {
        if (parseInt(anio, 10) > anioActual)
            continue;
        for (const f of lista) {
            const esPasado = f.fecha <= hoy;
            if (esPasado ? !anteriores : !proximos)
                continue;
            const item = _clasificar(f);
            if (item)
                items.push(item);
        }
    }
    return items.sort((a, b) => a.fecha.localeCompare(b.fecha));
}
async function aplicar(selecciones) {
    const elegidas = new Map(selecciones.map(s => [s.fecha, s]));
    const pendientes = analizar();
    const acciones = pendientes.filter(i => {
        const sel = elegidas.get(i.fecha);
        return sel && (i.estado !== 'conflicto' || sel.reemplazar);
    }).map(i => ({ fecha: i.fecha, tipo: i.tipo, nota: i.nota, reemplazar: i.estado === 'conflicto' }));
    const prefijoMes = TiempoUtils.obtenerFechaHoy().slice(0, 7);
    pendientes.filter(i => i.fecha.startsWith(prefijoMes)).forEach(i => _marcarProcesado(i.fecha));
    return OperacionesLote.aplicarFeriados(acciones);
}
export const FeriadosAR = { chequearYNotificar, analizar, aplicar };
