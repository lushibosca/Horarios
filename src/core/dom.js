import { CORTES_LAYOUT } from './constantes.js';
export const $ = id => (document.getElementById(id));
export const CONSULTA_PUNTERO_FINO = '(hover: hover) and (pointer: fine)';
export const esPunteroFino = () => window.matchMedia(CONSULTA_PUNTERO_FINO).matches;
export const esEscritorio = () => typeof window !== 'undefined' && !!window.matchMedia?.(CORTES_LAYOUT.ESCRITORIO).matches;
export const esPWAInstalada = () => window.matchMedia('(display-mode: standalone)').matches || (window.navigator).standalone === true;
export function alternarVisibilidadClave(campo) {
    if (campo)
        campo.type = campo.type === 'password' ? 'text' : 'password';
}
export function setColapsable(el, abierto, { animar = true } = {}) {
    if (!el)
        return;
    if (animar) {
        el.classList.toggle('expanded', abierto);
        return;
    }
    el.classList.add('sin-transicion');
    el.classList.toggle('expanded', abierto);
    void el.offsetHeight;
    el.classList.remove('sin-transicion');
}
export function superaUnaLinea(el, altura) {
    const estilo = getComputedStyle(el);
    const alto = parseFloat(estilo.lineHeight) || parseFloat(estilo.fontSize) * 1.2;
    return altura > alto * 1.5;
}
export function alClic(manejadores) {
    Object.entries(manejadores).forEach(([id, fn]) => $(id)?.addEventListener('click', fn));
}
