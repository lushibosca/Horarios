import { $, superaUnaLinea } from '../core/dom.js';
import { TiempoUtils } from '../core/tiempo-utils.js';
import { Animaciones } from './animaciones.js';
import { TarjetaTiempoFuera } from './tarjeta-tiempo-fuera.js';
const { _animarMutacion } = Animaciones;
const { _formatearMinutosCorto } = TarjetaTiempoFuera;
let _cicloStatsInterval = null;
let _cicloStatsValorHoras = '';
let _cicloStatsEntrada = '';
let _cicloStatsSalida = '';
let _cicloStatsSalidaEstimada = '';
let _cicloStatsSalidaBanco = '';
let _cicloStatsTiempoFuera = '';
let _cicloStatsHitosEnBarra = false;
let _cicloStatsNombreEnNumero = false;
let _faseFija = null;
let _cicloStatsFaseAlRenderizar = null;
let _alCambiarFase = null;
const _CICLO_DURACION_MS = 1500;
function _emitirFase(tipo) {
    if (_alCambiarFase)
        _alCambiarFase(tipo);
}
function _detenerCicloStats() {
    clearTimeout(_cicloStatsInterval);
    _cicloStatsInterval = null;
    _faseFija = null;
    const el = $('stats-semana');
    if (el)
        el.classList.remove('mutacion-entrante');
    _emitirFase(null);
}
function _prepararMostrarFaseAlRenderizar(tipo) {
    _cicloStatsFaseAlRenderizar = tipo;
}
function _faseHito(tipo, texto, corto) {
    return _cicloStatsHitosEnBarra && !_cicloStatsNombreEnNumero
        ? { tipo, texto: () => _cicloStatsValorHoras }
        : { tipo, texto, corto };
}
function _escribirTextoFase(el, fase) {
    el.textContent = fase.texto();
    if (!fase.corto)
        return;
    if (superaUnaLinea(el, Math.max(el.scrollHeight, el.getBoundingClientRect().height)))
        el.textContent = fase.corto();
}
function _fasesCiclo() {
    const fases = [
        { tipo: 'horas', texto: () => _cicloStatsValorHoras },
        _faseHito('entrada', () => `Entrada ${_cicloStatsEntrada}`),
    ];
    if (_cicloStatsSalida) {
        fases.push(_faseHito('salida', () => `Salida ${_cicloStatsSalida}`));
    }
    if (_cicloStatsSalidaEstimada)
        fases.push(_faseHito('salidaEstimada', () => `Salida estimada ${_cicloStatsSalidaEstimada}`, () => `S. estimada ${_cicloStatsSalidaEstimada}`));
    if (_cicloStatsSalidaBanco)
        fases.push(_faseHito('banco', () => `Con banco ${_cicloStatsSalidaBanco}`, () => `Con banco ${_cicloStatsSalidaBanco}`));
    if (_cicloStatsTiempoFuera) {
        fases.push({ tipo: 'tiempoFuera', texto: () => `Tiempo fuera ${_formatearMinutosCorto(TiempoUtils.horaAMinutos(_cicloStatsTiempoFuera))}` });
    }
    return fases;
}
function _crearCicloTick(fases, estado) {
    const _cicloTick = () => {
        const el = $('stats-semana');
        if (!el) {
            _detenerCicloStats();
            return;
        }
        const aplicar = () => {
            estado.idx++;
            const terminado = estado.idx >= fases.length;
            if (terminado)
                el.textContent = _cicloStatsValorHoras;
            else
                _escribirTextoFase(el, fases[estado.idx]);
            if (terminado) {
                _detenerCicloStats();
                return;
            }
            _emitirFase(fases[estado.idx].tipo);
            _cicloStatsInterval = setTimeout(_cicloTick, _CICLO_DURACION_MS);
        };
        const siguiente = estado.idx + 1 >= fases.length ? _cicloStatsValorHoras : fases[estado.idx + 1].texto();
        if (siguiente === el.textContent)
            aplicar();
        else
            _animarMutacion(el, aplicar);
    };
    return _cicloTick;
}
function _cicloStatsActivo() {
    return !!_cicloStatsInterval || _faseFija !== null;
}
function _iniciarCicloStats(inmediato = false) {
    if (_cicloStatsInterval)
        return true;
    _detenerCicloStats();
    if (!_cicloStatsEntrada)
        return false;
    const fases = _fasesCiclo();
    const estado = { idx: 0 };
    const tick = _crearCicloTick(fases, estado);
    _cicloStatsInterval = setTimeout(tick, inmediato ? 0 : _CICLO_DURACION_MS);
    return true;
}
function _iniciarCicloEnFase(tipo) {
    if (!_cicloStatsEntrada)
        return false;
    clearTimeout(_cicloStatsInterval);
    const fases = _fasesCiclo();
    const idx = fases.findIndex(f => f.tipo === tipo);
    if (idx === -1)
        return false;
    const estado = { idx };
    const tick = _crearCicloTick(fases, estado);
    const el = $('stats-semana');
    if (el)
        _escribirTextoFase(el, fases[idx]);
    _emitirFase(fases[idx].tipo);
    _cicloStatsInterval = setTimeout(tick, _CICLO_DURACION_MS);
    return true;
}
function _fijarFase(tipos) {
    if (!_cicloStatsEntrada)
        return false;
    const fase = _fasesCiclo().find(f => tipos.includes(f.tipo));
    if (!fase)
        return false;
    clearTimeout(_cicloStatsInterval);
    _cicloStatsInterval = null;
    _faseFija = fase.tipo;
    const el = $('stats-semana');
    if (el)
        Animaciones._animarTextoHover(el, () => { el.textContent = _cicloStatsValorHoras; });
    _emitirFase(fase.tipo);
    return true;
}
function _soltarFase() {
    if (_faseFija === null)
        return;
    _faseFija = null;
    const el = $('stats-semana');
    if (el)
        Animaciones._animarTextoHover(el, () => { el.textContent = _cicloStatsValorHoras; });
    _emitirFase(null);
}
function _actualizarDatos({ valorHoras, entrada, salida, tiempoFuera, salidaEstimada = '', salidaBanco = '', hitosEnBarra = false, nombreEnNumero = false }) {
    _cicloStatsValorHoras = valorHoras;
    _cicloStatsEntrada = entrada;
    _cicloStatsSalida = salida;
    _cicloStatsTiempoFuera = tiempoFuera;
    _cicloStatsSalidaEstimada = salidaEstimada;
    _cicloStatsSalidaBanco = salidaBanco;
    _cicloStatsHitosEnBarra = hitosEnBarra;
    _cicloStatsNombreEnNumero = hitosEnBarra && nombreEnNumero;
}
function _tomarFasePendiente() {
    const tipo = _cicloStatsFaseAlRenderizar;
    _cicloStatsFaseAlRenderizar = null;
    return tipo;
}
function _registrarAlCambiarFase(fn) {
    _alCambiarFase = fn;
}
export const CicloStats = {
    actualizarDatos: _actualizarDatos,
    tomarFasePendiente: _tomarFasePendiente,
    prepararFase: _prepararMostrarFaseAlRenderizar,
    iniciar: _iniciarCicloStats,
    iniciarEnFase: _iniciarCicloEnFase,
    detener: _detenerCicloStats,
    fijarFase: _fijarFase,
    soltarFase: _soltarFase,
    activo: _cicloStatsActivo,
    alCambiarFase: _registrarAlCambiarFase,
};
