import { PosicionHeader, posicionesPermitidas } from '../core/posicion-header.js';
import { uiAnimarReubicacion, uiArrastreLargo } from './arrastre.js';
import { elementosDelLayout, claveDelLayout } from './transicion-layout.js';
import { VistaPrevia, VENTANA_PERSONALIZAR_MS, AVISO_PERSONALIZAR_MS } from './vista-previa.js';
import { EventosApp } from '../core/eventos.js';
import { mostrarToast, _cerrarToastActual } from './toast.js';
import { vibrar } from './gestos.js';
import { esEscritorio } from '../core/dom.js';
const _SELECTOR_CONTROLES = 'button, a, input, select, textarea';
const HISTERESIS_PX = 24;
function _posicionMasCercana(x, y, permitidas, actual) {
    const distancia = { top: y, bottom: window.innerHeight - y, left: x, right: window.innerWidth - x };
    const mejor = permitidas.reduce((m, id) => (distancia[id] < distancia[m] ? id : m), permitidas[0]);
    if (!permitidas.includes(actual))
        return mejor;
    return distancia[mejor] < distancia[actual] - HISTERESIS_PX ? mejor : actual;
}
function iniciar() {
    let permitidas = [];
    let destino = null;
    const mostrarEn = (id, header) => uiAnimarReubicacion(elementosDelLayout, claveDelLayout, () => PosicionHeader.previsualizar(id), { encima: header });
    uiArrastreLargo(document, {
        elegir: (e) => {
            const el = e.target instanceof Element ? e.target : null;
            if (!el)
                return null;
            const header = el.closest('.header');
            if (!header || el.closest(_SELECTOR_CONTROLES))
                return null;
            if (VistaPrevia.activa())
                return null;
            return header;
        },
        alEmpezar: (header) => {
            permitidas = posicionesPermitidas(esEscritorio());
            destino = PosicionHeader.actual();
            header.classList.add('reubicando');
            document.body.classList.add('header-arrastrando-activa');
            mostrarToast('Soltá para personalizar', 'info', AVISO_PERSONALIZAR_MS);
            (document.querySelectorAll('.animated-card')).forEach(c => c.style.animation = 'none');
        },
        alPrimerMovimiento: () => _cerrarToastActual(),
        alMover: (e, header) => {
            const nueva = _posicionMasCercana(e.clientX, e.clientY, permitidas, destino);
            if (nueva === destino)
                return;
            destino = nueva;
            mostrarEn(destino, header);
        },
        alTerminar: (header, confirmar, { movido, duracion }) => {
            header.classList.remove('reubicando');
            document.body.classList.remove('header-arrastrando-activa');
            if (confirmar && destino)
                PosicionHeader.setPosicion(destino);
            else
                uiAnimarReubicacion(elementosDelLayout, claveDelLayout, () => PosicionHeader.restaurar(), { encima: header });
            destino = null;
            if (confirmar && !movido && duracion <= VENTANA_PERSONALIZAR_MS) {
                _cerrarToastActual();
                vibrar(20);
                EventosApp.emit('tarjeta:personalizar', { tarjeta: 'tema' });
            }
        }
    });
}
export const HeaderPosicion = { iniciar };
