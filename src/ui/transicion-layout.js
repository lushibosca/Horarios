import { CORTES_LAYOUT } from '../core/constantes.js';
import { Movimiento } from '../core/movimiento.js';
import { uiAnimarDesdePosiciones, REUBICACION_MS } from './arrastre.js';
const CORTES = [CORTES_LAYOUT.ESCRITORIO, CORTES_LAYOUT.ANCHO, CORTES_LAYOUT.TABLETA, CORTES_LAYOUT.MOVIL];
const DURACION_MS = REUBICACION_MS + 100;
const REINTENTO_FOTO_MS = 250;
export const elementosDelLayout = () => ([
    document.querySelector('.header'),
    ...document.querySelectorAll('.animated-card:not(.hidden)')
].filter(Boolean));
export const claveDelLayout = (el) => el.id || 'header';
let _foto = new Map();
let _fotoPendiente = false;
let _cruzando = false;
let _hasta = 0;
let _iniciada = false;
function _medir() {
    return new Map(elementosDelLayout().map(el => [claveDelLayout(el), el.getBoundingClientRect()]));
}
function _programarFoto() {
    if (_fotoPendiente)
        return;
    _fotoPendiente = true;
    requestAnimationFrame(() => {
        _fotoPendiente = false;
        if (_cruzando)
            return;
        if (performance.now() < _hasta || elementosDelLayout().some(el => el.getAnimations().length)) {
            setTimeout(_programarFoto, REINTENTO_FOTO_MS);
            return;
        }
        _foto = _medir();
    });
}
const ESPERA_FOTO_LENTA_MS = 250;
let _timerFotoLenta = 0;
function _programarFotoLenta() {
    if (_timerFotoLenta)
        return;
    _timerFotoLenta = window.setTimeout(() => { _timerFotoLenta = 0; _programarFoto(); }, ESPERA_FOTO_LENTA_MS);
}
function _alCruzarCorte() {
    if (_cruzando)
        return;
    _cruzando = true;
    const antes = _foto;
    requestAnimationFrame(() => {
        _cruzando = false;
        (document.querySelectorAll('.animated-card')).forEach(c => { c.style.animation = 'none'; });
        const ahora = _medir();
        if (!Movimiento.reducido() && antes.size > 0) {
            _hasta = performance.now() + DURACION_MS;
            uiAnimarDesdePosiciones(elementosDelLayout, claveDelLayout, antes, { encima: document.querySelector('.header') });
        }
        _foto = ahora;
    });
}
function iniciar() {
    if (_iniciada)
        return;
    _iniciada = true;
    CORTES.forEach(q => window.matchMedia(q).addEventListener('change', _alCruzarCorte));
    window.addEventListener('resize', _programarFoto);
    window.addEventListener('scroll', _programarFotoLenta, { passive: true });
    const raiz = document.querySelector('.container');
    if (raiz)
        new MutationObserver(_programarFotoLenta).observe(raiz, { childList: true, subtree: true, attributes: true, characterData: true });
    _programarFoto();
}
export const TransicionLayout = { iniciar };
