import { Movimiento } from '../core/movimiento.js';
import { vibrar } from './gestos.js';
const PULSACION_LARGA_MS = 300;
const UMBRAL_MOVIMIENTO_PX = 8;
export const REUBICACION_MS = 300;
const REUBICACION_TRANSICION = 'transform 0.28s cubic-bezier(0.2, 0, 0, 1)';
export function uiAnimarReubicacion(obtener, clave, cambiar, { encima = null } = {}) {
    const antes = new Map();
    for (const el of obtener())
        antes.set(clave(el), el.getBoundingClientRect());
    cambiar();
    return uiAnimarDesdePosiciones(obtener, clave, antes, { encima });
}
export function uiAnimarDesdePosiciones(obtener, clave, antes, { encima = null } = {}) {
    if (antes.size === 0 || Movimiento.reducido())
        return [];
    const animables = [];
    for (const el of obtener()) {
        const r0 = antes.get(clave(el));
        if (!r0)
            continue;
        el.style.transition = 'none';
        el.style.transform = '';
        const r1 = el.getBoundingClientRect();
        const dx = r0.left - r1.left;
        const dy = r0.top - r1.top;
        if (Math.abs(dx) <= 0.5 && Math.abs(dy) <= 0.5) {
            el.style.transition = '';
            continue;
        }
        el.style.transform = `translate(${dx}px, ${dy}px)`;
        el.style.zIndex = el === encima ? '10' : '2';
        animables.push(el);
    }
    if (!animables.length)
        return [];
    void animables[0].offsetHeight;
    requestAnimationFrame(() => {
        for (const el of animables) {
            el.style.transition = REUBICACION_TRANSICION;
            el.style.transform = '';
            const limpiar = (e) => {
                if (e.propertyName !== 'transform')
                    return;
                el.style.transition = '';
                el.style.zIndex = '';
                el.removeEventListener('transitionend', limpiar);
                el.removeEventListener('transitioncancel', limpiar);
            };
            el.addEventListener('transitionend', limpiar);
            el.addEventListener('transitioncancel', limpiar);
        }
    });
    return animables;
}
export function uiArrastreLargo(raiz, { elegir, capturar = (el) => el, alEmpezar = () => { }, alMover = () => { }, alPrimerMovimiento = () => { }, alTerminar = () => { }, margenInferior = () => 0 }) {
    let timer = null;
    let arrastrando = false;
    let el = null;
    let pointerId = null;
    let targetCaptura = null;
    let inicio = null;
    let tragarClic = false;
    let inicioArrastre = 0;
    let movido = false;
    function terminar(confirmar) {
        clearTimeout(timer);
        timer = null;
        window.removeEventListener('pointermove', alMoverPuntero);
        window.removeEventListener('pointerup', alSoltar);
        window.removeEventListener('pointercancel', alCancelar);
        window.removeEventListener('touchmove', onTouchMove);
        window.removeEventListener('touchend', onTouchEnd);
        const arrastrado = arrastrando ? el : null;
        arrastrando = false;
        el = null;
        if (arrastrado) {
            if (targetCaptura) {
                try {
                    targetCaptura.releasePointerCapture(pointerId);
                }
                catch (_) { }
            }
            try {
                capturar(arrastrado).releasePointerCapture(pointerId);
            }
            catch (_) { }
            tragarClic = true;
            setTimeout(() => { tragarClic = false; }, 120);
            alTerminar(arrastrado, confirmar, { movido, duracion: performance.now() - inicioArrastre });
        }
        pointerId = null;
        targetCaptura = null;
    }
    function onTouchMove(e) {
        if (arrastrando) {
            e.preventDefault();
        }
    }
    function onTouchEnd() {
        if (arrastrando) {
            terminar(true);
        }
    }
    function alMoverPuntero(e) {
        if (e.pointerId !== pointerId)
            return;
        if (!arrastrando) {
            const dist = Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y);
            if (timer && dist > 8) {
                clearTimeout(timer);
                timer = null;
            }
            return;
        }
        e.preventDefault();
        if (!movido && Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > UMBRAL_MOVIMIENTO_PX) {
            movido = true;
            alPrimerMovimiento(el);
        }
        if (e.pointerType === 'touch') {
            const fondo = window.innerHeight - margenInferior();
            if (e.clientY < 70)
                window.scrollBy(0, -7);
            else if (e.clientY > fondo - 70 && e.clientY < fondo)
                window.scrollBy(0, 7);
        }
        alMover(e, el);
    }
    function alSoltar(e) {
        if (e.pointerId === pointerId)
            terminar(true);
    }
    function alCancelar(e) {
        if (e.pointerId === pointerId) {
            if (arrastrando)
                return;
            terminar(false);
        }
    }
    raiz.addEventListener('click', (e) => {
        if (!tragarClic)
            return;
        e.stopPropagation();
        e.stopImmediatePropagation();
        e.preventDefault();
    }, true);
    raiz.addEventListener('contextmenu', (e) => {
        if (arrastrando || timer !== null) {
            e.preventDefault();
        }
    }, true);
    raiz.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || el)
            return;
        const elegido = elegir(e);
        if (!elegido)
            return;
        el = elegido;
        pointerId = e.pointerId;
        targetCaptura = e.target;
        inicio = { x: e.clientX, y: e.clientY };
        timer = setTimeout(() => {
            timer = null;
            arrastrando = true;
            inicioArrastre = performance.now();
            movido = false;
            if (targetCaptura) {
                try {
                    targetCaptura.setPointerCapture(pointerId);
                }
                catch (_) { }
            }
            try {
                capturar(el).setPointerCapture(pointerId);
            }
            catch (_) { }
            vibrar(35);
            alEmpezar(el, inicio);
        }, PULSACION_LARGA_MS);
        window.addEventListener('pointermove', alMoverPuntero, { passive: false });
        window.addEventListener('touchmove', onTouchMove, { passive: false });
        window.addEventListener('pointerup', alSoltar);
        window.addEventListener('touchend', onTouchEnd);
        window.addEventListener('pointercancel', alCancelar);
    });
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && arrastrando)
            terminar(false);
    });
    return { activo: () => arrastrando };
}
