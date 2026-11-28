import { Movimiento } from '../core/movimiento.js';
import { Animaciones } from './animaciones.js';
import { TiposRegistro } from '../services/tipos-registro.js';
import { icono, html, montar } from '../core/html.js';
import { $ } from '../core/dom.js';
import { mostrarToast } from './toast.js';
import { Controles } from './controles.js';
import { vibrar } from './gestos.js';
const { DUR_FICHAJE_OK, DUR_FICHAJE_SALIDA } = Animaciones;
export function resetearBoton(btn) {
    btn.disabled = false;
    btn.classList.remove('btn-color-muted', 'btn-color-red');
    if (_exitoFichaje.has(btn))
        return;
    montar(btn, html `${icono('#icon-clock')} <span id="btn-registrar-texto">Fichar</span>`);
}
const INICIO_REBOTE_MS = 1200;
export function puedeFicharHoy(regHoy) {
    if (!regHoy)
        return true;
    return !!regHoy.entrada && !regHoy.salida && !TiposRegistro.obtenerTipoPorCodigo(regHoy.entrada, regHoy.salida);
}
export function llamarAtencionFicharAlCargar(btn, regHoy) {
    if (!btn || Movimiento.reducido() || !puedeFicharHoy(regHoy))
        return;
    setTimeout(() => {
        const svg = btn.offsetParent ? btn.querySelector('svg.icon') : null;
        if (!svg || svg.classList.contains('fichaje-ok') || svg.classList.contains('fichaje-error'))
            return;
        svg.classList.add('llamar-atencion');
        svg.addEventListener('animationend', () => svg.classList.remove('llamar-atencion'), { once: true });
    }, INICIO_REBOTE_MS);
}
const _exitoFichaje = new WeakMap();
function _limpiarAnimExito(svg) {
    svg.getAnimations?.().forEach(a => a.cancel());
    svg.style.animation = '';
    svg.classList.remove('fichaje-ok', 'fichaje-error', 'fichaje-ok-vuelta', 'llamar-atencion');
}
function _finalizarExitoFichaje(btn, conVuelta = true) {
    const est = _exitoFichaje.get(btn);
    if (!est)
        return;
    clearTimeout(est.timer);
    _exitoFichaje.delete(btn);
    const { svg, use, original, icono: iconoResultado } = est;
    _limpiarAnimExito(svg);
    if (use.getAttribute('href') !== iconoResultado)
        return;
    use.setAttribute('href', original);
    if (conVuelta && !Movimiento.reducido()) {
        void svg.getBoundingClientRect();
        svg.classList.add('fichaje-ok-vuelta');
    }
}
export function animarExitoFichaje(btn) {
    _animarResultadoFichaje(btn, '#icon-check-circle', 'fichaje-ok');
}
export function animarErrorFichaje(btn) {
    _animarResultadoFichaje(btn, '#icon-x-circle', 'fichaje-error');
}
const _TIPOS_FEEDBACK = ['success', 'error', 'warning', 'info'];
const _feedbackTimers = new WeakMap();
export function destellarResultadoFichar(btn, tipo) {
    if (!btn)
        return;
    clearTimeout(_feedbackTimers.get(btn));
    btn.classList.remove('fichar-feedback', ..._TIPOS_FEEDBACK.map(t => `fichar-feedback--${t}`));
    void btn.offsetWidth;
    btn.classList.add('fichar-feedback', `fichar-feedback--${_TIPOS_FEEDBACK.includes(tipo) ? tipo : 'info'}`);
    _feedbackTimers.set(btn, setTimeout(() => btn.classList.remove('fichar-feedback', ..._TIPOS_FEEDBACK.map(t => `fichar-feedback--${t}`)), Animaciones._getCSSdur('--dur-flash') * 2 + 100));
}
function _animarResultadoFichaje(btn, iconoResultado, clase) {
    if (!btn || !btn.offsetParent)
        return;
    const svg = btn.querySelector('svg.icon');
    const use = svg?.querySelector('use');
    if (!svg || !use)
        return;
    const previo = _exitoFichaje.get(btn);
    const original = (previo && previo.svg === svg) ? previo.original : use.getAttribute('href');
    if (previo) {
        clearTimeout(previo.timer);
        _limpiarAnimExito(previo.svg);
    }
    else
        _limpiarAnimExito(svg);
    use.setAttribute('href', iconoResultado);
    void svg.getBoundingClientRect();
    svg.classList.add(clase);
    const timer = setTimeout(() => _finalizarExitoFichaje(btn), DUR_FICHAJE_OK());
    _exitoFichaje.set(btn, { svg, use, original, timer, icono: iconoResultado });
}
export function salirExitoFichaje(btn) {
    const est = btn && _exitoFichaje.get(btn);
    if (!est || est.saliendo)
        return;
    est.saliendo = true;
    clearTimeout(est.timer);
    if (Movimiento.reducido() || !est.svg.isConnected) {
        _finalizarExitoFichaje(btn);
        return;
    }
    const cs = getComputedStyle(est.svg);
    const desde = { transform: cs.transform, opacity: cs.opacity };
    const dur = DUR_FICHAJE_SALIDA();
    est.svg.style.animation = 'none';
    est.svg.animate([desde, { transform: 'scale(0.4)', opacity: 0 }], { duration: dur, easing: 'ease-in', fill: 'forwards' });
    est.timer = setTimeout(() => _finalizarExitoFichaje(btn), dur + 20);
}
export function cancelarExitoFichaje(btn) { _finalizarExitoFichaje(btn, false); }
export function obtenerIconoBtn(btn) {
    return _exitoFichaje.get(btn)?.original ?? btn.querySelector('svg use')?.getAttribute('href');
}
export function restaurarBotonGuardarEdicion(btnGuardar) {
    btnGuardar.disabled = false;
    montar(btnGuardar, html `${icono('#icon-check')} Guardar`);
}
export function setIconoBtn(btn, icono) {
    const exito = _exitoFichaje.get(btn);
    if (exito) {
        exito.original = icono;
        return;
    }
    const use = btn.querySelector('svg use');
    if (use)
        use.setAttribute('href', icono);
}
const _COLOR_TOAST_POR_TIPO = {
    success: 'var(--c-green)', error: 'var(--c-red)', warning: 'var(--c-red)', info: 'var(--c-blue)'
};
function _vibrarFichar(tipo) {
    vibrar(tipo === 'success' ? 40 : [50, 60, 50]);
}
function _flashCampoTipo(tipo, ...ids) {
    const campos = ids.filter(id => id !== 'btn-agregar');
    Controles.flashCampoConClase('campo-flash-color', campos, _COLOR_TOAST_POR_TIPO[tipo] || 'var(--text-main)');
    if (campos.length < ids.length) {
        destellarResultadoFichar($('btn-agregar'), tipo);
        _vibrarFichar(tipo);
    }
}
export function avisarFichaje(msg, tipo = 'error', { btn = null, duracion = undefined } = {}) {
    if (tipo !== 'success')
        salirExitoFichaje($('btn-agregar'));
    if (btn)
        resetearBoton(btn);
    if (msg)
        mostrarToast(msg, tipo, duracion);
    _flashCampoTipo(tipo, 'btn-agregar');
    if (tipo === 'error' || tipo === 'warning')
        animarErrorFichaje($('btn-agregar'));
}
