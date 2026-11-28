import { STORAGE_KEYS, CORTES_LAYOUT } from './constantes.js';
import { Almacenamiento } from './almacenamiento.js';
import { EventosApp } from './eventos.js';
import { catalogoCiclico } from './catalogo.js';
import { esEscritorio } from './dom.js';
export const POSICIONES_HEADER = Object.freeze([
    { id: 'top', label: 'Arriba' },
    { id: 'bottom', label: 'Abajo' },
    { id: 'left', label: 'Izquierda' },
    { id: 'right', label: 'Derecha' }
]);
const ID_POR_DEFECTO = 'top';
const _IDS_MOVIL = Object.freeze(['top', 'bottom']);
const _esEscritorio = esEscritorio;
export function posicionesPermitidas(escritorio) {
    return escritorio ? POSICIONES_HEADER.map(p => p.id) : [..._IDS_MOVIL];
}
export function normalizarPosicion(id, escritorio) {
    return posicionesPermitidas(escritorio).includes(id) ? id : ID_POR_DEFECTO;
}
export const etiquetaPosicion = catalogoCiclico(POSICIONES_HEADER).etiqueta;
const _clave = (escritorio) => (escritorio ? STORAGE_KEYS.POSICION_HEADER : STORAGE_KEYS.POSICION_HEADER_MOVIL);
function guardada(escritorio) {
    return normalizarPosicion(Almacenamiento.getItem(_clave(escritorio), ID_POR_DEFECTO), escritorio);
}
let _previa = null;
function actual() {
    if (_previa && !posicionesPermitidas(_esEscritorio()).includes(_previa))
        _previa = null;
    return _previa ?? guardada(_esEscritorio());
}
function _aplicar() {
    if (typeof document === 'undefined')
        return;
    document.documentElement.setAttribute('data-header-pos', actual());
    EventosApp.emit('header:posicion', { posicion: actual() });
}
function fijar(escritorio, id) {
    if (!posicionesPermitidas(escritorio).includes(id))
        return;
    Almacenamiento.setItem(_clave(escritorio), id);
    if (escritorio === _esEscritorio())
        _aplicar();
}
function setPosicion(id) {
    _previa = null;
    fijar(_esEscritorio(), id);
}
function previsualizar(id) {
    if (!posicionesPermitidas(_esEscritorio()).includes(id))
        return;
    _previa = id;
    _aplicar();
}
function restaurar() {
    _previa = null;
    _aplicar();
}
function altoSuperior() {
    if (typeof document === 'undefined' || actual() !== 'top')
        return 0;
    const header = (document.querySelector('.header'));
    return header ? header.offsetHeight : 0;
}
function init() {
    _aplicar();
    if (typeof window !== 'undefined')
        window.matchMedia?.(CORTES_LAYOUT.ESCRITORIO).addEventListener('change', _aplicar);
}
export const PosicionHeader = { init, actual, guardada, fijar, setPosicion, previsualizar, restaurar, altoSuperior };
