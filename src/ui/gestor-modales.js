import { $ } from '../core/dom.js';
import { Controles } from './controles.js';
const _padres = {};
const _accionesVolver = {
    'modal-confirmar': () => $('modal-confirmar-cancel')?.click(),
};
function registrarAccionVolver(modalId, fn) {
    _accionesVolver[modalId] = fn;
}
let _navegandoHaciaAtras = false;
let _popstatesAIgnorar = 0;
let _resetPopstatesTimeout = null;
const _popstatesPropios = new WeakSet();
function _ignorarProximoPopstate() {
    _popstatesAIgnorar++;
    clearTimeout(_resetPopstatesTimeout);
    _resetPopstatesTimeout = setTimeout(() => { _popstatesAIgnorar = 0; }, 500);
}
let _enAlternanciaHaciaAdelante = false;
let _enAlternanciaHaciaAtras = false;
let _ultimoTrigger = null;
let _ultimoClickCoords = null;
const _origenesModal = {};
const _triggerInfoPorModal = {};
window.addEventListener('pointerdown', (event) => {
    if ((event.target).classList.contains('modal'))
        return;
    _ultimoClickCoords = { x: event.clientX, y: event.clientY };
    _ultimoTrigger = (event.target).closest('button, [role="button"], a, .card, .registro-item, .chip, tr, td, [data-modal], .btn-action, .icon-btn') || event.target;
}, true);
window.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
        const active = document.activeElement;
        if (active && active !== document.body && !active.classList.contains('modal')) {
            _ultimoTrigger = active;
            const r = active.getBoundingClientRect();
            _ultimoClickCoords = { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
        }
    }
}, true);
function _calcularOrigen(triggerEl, coords, content) {
    let origenX = window.innerWidth / 2;
    let origenY = window.innerHeight / 2;
    if (triggerEl && document.body.contains(triggerEl)) {
        const tr = triggerEl.getBoundingClientRect();
        if (tr.width > 0 || tr.height > 0) {
            origenX = tr.left + tr.width / 2;
            origenY = tr.top + tr.height / 2;
        }
        else if (coords && (coords.x !== undefined)) {
            origenX = coords.x;
            origenY = coords.y;
        }
    }
    else if (coords && (coords.x !== undefined)) {
        origenX = coords.x;
        origenY = coords.y;
    }
    const w = content.offsetWidth || 450;
    const h = content.offsetHeight || 350;
    const left = (window.innerWidth - w) / 2;
    const top = (window.innerHeight - h) / 2;
    const relX = Math.round(origenX - left);
    const relY = Math.round(origenY - top);
    return `${relX}px ${relY}px`;
}
function _aplicarOrigenAnimacion(modal, modalId) {
    const content = (modal.querySelector('.modal-content'));
    if (!content)
        return;
    if (_enAlternanciaHaciaAtras && _origenesModal[modalId]) {
        content.style.transformOrigin = _origenesModal[modalId];
        return;
    }
    const originStr = _calcularOrigen(_ultimoTrigger, _ultimoClickCoords, content);
    content.style.transformOrigin = originStr;
    _origenesModal[modalId] = originStr;
    _triggerInfoPorModal[modalId] = { trigger: _ultimoTrigger, coords: _ultimoClickCoords };
}
window.addEventListener('resize', () => {
    document.querySelectorAll('.modal.show').forEach(modal => {
        const content = (modal.querySelector('.modal-content'));
        const info = _triggerInfoPorModal[modal.id];
        if (content && info) {
            const origen = _calcularOrigen(info.trigger, info.coords, content);
            content.style.transformOrigin = origen;
            _origenesModal[modal.id] = origen;
        }
    });
}, { passive: true });
function _getAccionVolver(modalId) {
    return _accionesVolver[modalId] || null;
}
function _ejecutarAccionCierre(modalId) {
    const accionVolver = _getAccionVolver(modalId);
    if (accionVolver)
        accionVolver();
    else
        cerrar(modalId);
}
window.addEventListener('popstate', (event) => {
    if (_popstatesAIgnorar > 0) {
        _popstatesAIgnorar--;
        _popstatesPropios.add(event);
        return;
    }
    _navegandoHaciaAtras = true;
    const modalesAbiertos = Array.from(document.querySelectorAll('.modal.show'));
    if (modalesAbiertos.length > 0) {
        const topModal = modalesAbiertos[modalesAbiertos.length - 1];
        _ejecutarAccionCierre(topModal.id);
    }
    setTimeout(() => { _navegandoHaciaAtras = false; }, 50);
});
let _mousedownEnOverlay = false;
function _handleOverlayMousedown(event) {
    _mousedownEnOverlay = event.target.classList.contains('modal') && event.target.classList.contains('show');
}
function handleOutsideClick(event) {
    if (!_mousedownEnOverlay)
        return;
    if (event.target.classList.contains('modal') && event.target.classList.contains('show')) {
        const modalId = event.target.id;
        if (modalId === 'modal-confirmar') {
            return;
        }
        _ejecutarAccionCierre(modalId);
    }
}
function abrir(modalId, callback = null, opciones = {}) {
    const modal = $(modalId);
    if (!modal)
        return;
    if (callback)
        callback();
    _aplicarOrigenAnimacion(modal, modalId);
    modal.classList.add('show');
    document.body.classList.add('modal-open');
    if (!_navegandoHaciaAtras && !_enAlternanciaHaciaAtras && !opciones.sinHistorial) {
        history.pushState({ modalId: modalId }, "");
    }
    setTimeout(() => {
        modal.addEventListener('mousedown', _handleOverlayMousedown);
        modal.addEventListener('click', handleOutsideClick);
    }, 100);
}
function cerrar(modalId, callback = null, opciones = {}) {
    const modal = $(modalId);
    if (!modal)
        return;
    const content = (modal.querySelector('.modal-content'));
    if (content && _origenesModal[modalId]) {
        content.style.transformOrigin = _origenesModal[modalId];
    }
    const estabaAbierto = modal.classList.contains('show');
    modal.classList.remove('show');
    if (document.querySelectorAll('.modal.show').length === 0) {
        document.body.classList.remove('modal-open');
    }
    modal.removeEventListener('mousedown', _handleOverlayMousedown);
    modal.removeEventListener('click', handleOutsideClick);
    if (estabaAbierto && !_navegandoHaciaAtras && !_enAlternanciaHaciaAdelante && !opciones.sinHistorial) {
        _ignorarProximoPopstate();
        history.back();
    }
    if (callback)
        callback();
    setTimeout(() => {
        if (!modal.classList.contains('show')) {
            delete _origenesModal[modalId];
            delete _triggerInfoPorModal[modalId];
        }
    }, 350);
}
function alternar(modalIdCerrar, modalIdAbrir, callbackCerrar = null, callbackAbrir = null) {
    const esHaciaAtras = (_padres[modalIdCerrar] === modalIdAbrir);
    if (esHaciaAtras) {
        _enAlternanciaHaciaAtras = true;
        delete _padres[modalIdCerrar];
    }
    else {
        _enAlternanciaHaciaAdelante = true;
        if (modalIdCerrar && modalIdAbrir) {
            _padres[modalIdAbrir] = modalIdCerrar;
        }
    }
    cerrar(modalIdCerrar, callbackCerrar);
    abrir(modalIdAbrir, callbackAbrir);
    _enAlternanciaHaciaAdelante = false;
    _enAlternanciaHaciaAtras = false;
}
function cerrarTodos() {
    document.querySelectorAll('.modal.show').forEach(modal => {
        const content = (modal.querySelector('.modal-content'));
        if (content && _origenesModal[modal.id]) {
            content.style.transformOrigin = _origenesModal[modal.id];
        }
        modal.classList.remove('show');
        modal.removeEventListener('mousedown', _handleOverlayMousedown);
        modal.removeEventListener('click', handleOutsideClick);
    });
    Object.keys(_padres).forEach(k => delete _padres[k]);
    document.body.classList.remove('modal-open');
    setTimeout(() => {
        Object.keys(_origenesModal).forEach(k => delete _origenesModal[k]);
        Object.keys(_triggerInfoPorModal).forEach(k => delete _triggerInfoPorModal[k]);
    }, 350);
}
function preguntar(modalId, preparar, valorSiSeCancela) {
    return new Promise((resolve) => {
        const modalPadreId = document.querySelector('.modal.show')?.id ?? null;
        let desconectar;
        function soltar() {
            if (desconectar)
                desconectar();
            window.removeEventListener('popstate', alRetroceder);
        }
        function responder(valor) {
            soltar();
            if (modalPadreId)
                alternar(modalId, modalPadreId);
            else
                cerrar(modalId);
            resolve(valor);
        }
        function alRetroceder(event) {
            if (_popstatesPropios.has(event))
                return;
            soltar();
            resolve(valorSiSeCancela);
        }
        desconectar = preparar(responder);
        window.addEventListener('popstate', alRetroceder);
        if (modalPadreId)
            alternar(modalPadreId, modalId);
        else
            abrir(modalId);
    });
}
async function confirmar(texto, labelOk = 'Confirmar', icono = '#icon-trash', opciones = {}) {
    const { confirmado } = await _confirmar(texto, labelOk, icono, { ...opciones, casilla: undefined });
    return confirmado;
}
function confirmarConCasilla(texto, labelOk, icono, opciones) {
    return _confirmar(texto, labelOk, icono, opciones);
}
function _confirmar(texto, labelOk, icono, opciones) {
    const elTexto = $('modal-confirmar-texto');
    const btnOk = $('modal-confirmar-ok');
    const btnCancel = $('modal-confirmar-cancel');
    const NO = { confirmado: false, marcada: false };
    if (!elTexto || !btnOk || !btnCancel)
        return Promise.resolve(NO);
    return preguntar('modal-confirmar', (responder) => {
        const elLabel = $('modal-confirmar-label-ok');
        const elLabelCancel = $('modal-confirmar-label-cancel');
        const elTitulo = $('modal-confirmar-titulo');
        const elIcono = document.querySelector('#modal-confirmar-ok svg use');
        const elIconoCancel = document.querySelector('#modal-confirmar-cancel svg use');
        elTexto.textContent = texto;
        if (elLabel)
            elLabel.textContent = labelOk;
        if (elLabelCancel)
            elLabelCancel.textContent = opciones.labelCancel || 'Cancelar';
        if (elTitulo)
            elTitulo.textContent = opciones.titulo || 'Atención';
        if (elIcono)
            elIcono.setAttribute('href', icono);
        if (elIconoCancel)
            elIconoCancel.setAttribute('href', opciones.iconoCancel || '#icon-cancelar');
        const contenedor = $('modal-confirmar-opcion');
        const casilla = $('modal-confirmar-casilla');
        const conCasilla = !!(opciones.casilla && contenedor && casilla);
        contenedor?.classList.toggle('hidden', !conCasilla);
        const marcar = (v) => {
            Controles.setBtnActivo(casilla, v);
            casilla?.setAttribute('aria-pressed', String(v));
        };
        marcar(false);
        if (conCasilla && opciones.casilla) {
            const t = $('modal-confirmar-casilla-titulo');
            const d = $('modal-confirmar-casilla-detalle');
            if (t)
                t.textContent = opciones.casilla.titulo;
            if (d) {
                d.textContent = opciones.casilla.detalle || '';
                d.classList.toggle('hidden', !opciones.casilla.detalle);
            }
        }
        const alternarCasilla = () => marcar(!Controles.esBtnActivo(casilla));
        const ok = () => responder({ confirmado: true, marcada: conCasilla && Controles.esBtnActivo(casilla) });
        const cancel = () => responder(NO);
        btnOk.addEventListener('click', ok);
        btnCancel.addEventListener('click', cancel);
        if (conCasilla)
            casilla?.addEventListener('click', alternarCasilla);
        return () => {
            btnOk.removeEventListener('click', ok);
            btnCancel.removeEventListener('click', cancel);
            casilla?.removeEventListener('click', alternarCasilla);
        };
    }, NO);
}
function abrirConPadre(modalId, setupFn = null) {
    const modalAbierto = document.querySelector('.modal.show');
    const padre = modalAbierto ? modalAbierto.id : null;
    if (setupFn)
        setupFn();
    if (padre)
        alternar(padre, modalId);
    else
        abrir(modalId);
}
function cerrarConPadre(modalId, callbackAbrirPadre = null) {
    const padre = (_padres[modalId] || null);
    if (padre)
        alternar(modalId, padre, null, callbackAbrirPadre ? () => callbackAbrirPadre(padre) : null);
    else
        cerrar(modalId);
}
export const GestorModales = { abrir, cerrar, alternar, abrirConPadre, cerrarConPadre, cerrarTodos, confirmar, confirmarConCasilla, preguntar, ejecutarAccionCierre: _ejecutarAccionCierre, getPadre: (id) => _padres[id] || null, registrarAccionVolver };
