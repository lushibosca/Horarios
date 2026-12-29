import { $, CONSULTA_PUNTERO_FINO } from '../core/dom.js';
import { DEMORA_HOVER_MS } from '../core/constantes.js';
import { CicloStats } from './tarjeta-ciclo-stats.js';
import { FocoHitos } from './foco-hitos.js';
const _consultaHover = window.matchMedia(CONSULTA_PUNTERO_FINO);
const _TIPOS_POR_ID = {
    'linea-et-entrada': ['entrada'],
    'progress-punto-inicio': ['entrada'],
    'linea-et-salida': ['salida', 'salidaEstimada'],
    'linea-tick-salida': ['salida', 'salidaEstimada'],
    'progress-punto': ['salida'],
    'linea-et-buffer': ['banco'],
    'linea-tick-buffer': ['banco'],
};
let _semana = null;
let _textos = null;
let _tipoDiario = '';
let _diaSemana = '';
let _diaPendiente = '';
let _timerDia;
function actualizarDatos(semana) {
    _semana = semana;
    if (!semana) {
        _salirDeDia();
        return;
    }
    const hito = _diaSemana ? semana.hitos.find(h => h.fecha === _diaSemana) : null;
    if (hito?.hover)
        _textos?.mostrar(hito.hover.stats, hito.hover.mensaje);
}
function conectarTextos(textos) {
    _textos = textos;
}
function _salirDeHito() {
    if (!_tipoDiario)
        return;
    _tipoDiario = '';
    $('stats-card')?.classList.remove('hover-hito');
    CicloStats.soltarFase();
}
function _cancelarPendiente() {
    clearTimeout(_timerDia);
    _diaPendiente = '';
}
function _salirDeDia() {
    _cancelarPendiente();
    if (!_diaSemana)
        return;
    _diaSemana = '';
    FocoHitos.enfocarDia(null);
    _textos?.restaurar();
}
function _sobreDiaria(e) {
    const el = (e.target instanceof Element ? e.target.closest('[id]') : null);
    const tipos = el ? _TIPOS_POR_ID[el.id] : undefined;
    if (!tipos) {
        _salirDeHito();
        return;
    }
    const clave = tipos.join();
    if (clave === _tipoDiario)
        return;
    _salirDeHito();
    if (CicloStats.fijarFase(tipos)) {
        _tipoDiario = clave;
        $('stats-card')?.classList.add('hover-hito');
    }
}
function _sobreSemana(e, pista) {
    if (!_semana || !_textos)
        return;
    const marca = e.target instanceof Element ? e.target.closest('[data-fecha]') : null;
    const { hitos, fin } = _semana;
    let idx = -1;
    if (marca instanceof HTMLElement) {
        idx = hitos.findIndex(h => h.fecha === marca.dataset.fecha);
    }
    else {
        const r = pista.getBoundingClientRect();
        const f = (e.clientX - r.left) / r.width;
        idx = hitos.findIndex(h => f <= h.fraccion);
    }
    const hito = hitos[idx];
    if (!hito?.hover || (idx >= 0 && (idx === 0 ? 0 : hitos[idx - 1].fraccion) >= fin)) {
        _salirDeDia();
        return;
    }
    if (hito.fecha === _diaSemana) {
        _cancelarPendiente();
        return;
    }
    if (hito.fecha === _diaPendiente)
        return;
    _cancelarPendiente();
    _diaPendiente = hito.fecha;
    _timerDia = setTimeout(() => _mostrarDia(_diaPendiente), DEMORA_HOVER_MS);
}
function _mostrarDia(fecha) {
    _diaPendiente = '';
    if (!_semana || !_textos)
        return;
    const { hitos, fin } = _semana;
    const idx = hitos.findIndex(h => h.fecha === fecha);
    const hito = hitos[idx];
    if (!hito?.hover)
        return;
    _diaSemana = fecha;
    const desde = idx === 0 ? 0 : hitos[idx - 1].fraccion;
    FocoHitos.enfocarDia(hito.fecha, { desde: desde / fin, hasta: Math.min(1, hito.fraccion / fin) });
    _textos.mostrar(hito.hover.stats, hito.hover.mensaje);
}
function _alMover(e) {
    if (!_consultaHover.matches)
        return;
    const pista = (e.currentTarget);
    if (!pista || !pista.classList.contains('con-linea'))
        return;
    if (pista.classList.contains('linea-semanal'))
        _sobreSemana(e, pista);
    else
        _sobreDiaria(e);
}
function _alSalir() {
    _salirDeHito();
    _salirDeDia();
}
function bindEventos() {
    const pista = $('progress-bar')?.closest('.progress-pista');
    if (!pista)
        return;
    pista.addEventListener('mouseover', _alMover);
    pista.addEventListener('mousemove', _alMover);
    pista.addEventListener('mouseleave', _alSalir);
}
export const HoverBarra = { bindEventos, actualizarDatos, conectarTextos };
