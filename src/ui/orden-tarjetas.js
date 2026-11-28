import { Preferencias } from '../core/preferencias.js';
import { STORAGE_KEYS, CARDS, CORTES_LAYOUT, TOAST_MS } from '../core/constantes.js';
import { clavesDeLayout, leerLayout, columnasDesdeOrden, prepararColumnas, moverCard, tamanosDeColumnas } from '../services/orden-cards.js';
import { $, alClic, esEscritorio } from '../core/dom.js';
import { EventosApp } from '../core/eventos.js';
import { Almacenamiento } from '../core/almacenamiento.js';
import { Controles } from './controles.js';
import { uiAnimarReubicacion, uiArrastreLargo, REUBICACION_MS } from './arrastre.js';
import { mostrarToast, _cerrarToastActual } from './toast.js';
import { VistaPrevia, VENTANA_PERSONALIZAR_MS, AVISO_PERSONALIZAR_MS } from './vista-previa.js';
import { vibrar } from './gestos.js';
const { crearToggleConfig, setBtnActivo } = Controles;
const { toggle: togglePersistirTarjetas, actualizarEstado: actualizarEstadoBotonPersistir } = crearToggleConfig({
    getVal: () => Preferencias.PERSISTIR_TARJETAS.get(),
    setVal: (v) => Preferencias.PERSISTIR_TARJETAS.set(v),
    btnId: 'btn-toggle-persistir-tarjetas',
});
function toggleVisibilidadCard(cual) {
    setVisibilidadCard(cual, !Almacenamiento.getBoolean(STORAGE_KEYS.CARD_VISIBLE(cual), true, true));
}
function setVisibilidadCard(cual, visible) {
    Almacenamiento.setItem(STORAGE_KEYS.CARD_VISIBLE(cual), visible, true);
    aplicarVisibilidadCard(cual, visible);
    setBtnActivo('btn-toggle-card-' + cual, visible);
    aplicarOrdenCards(obtenerOrdenCards());
    EventosApp.emit('tarjetas:visibilidad');
}
function aplicarVisibilidadCard(cual, visible) {
    const card = $('card-' + cual);
    if (card)
        card.classList.toggle('hidden', !visible);
}
function aplicarVisibilidadCards() {
    CARDS.forEach(cual => {
        const visible = Almacenamiento.getBoolean(STORAGE_KEYS.CARD_VISIBLE(cual), true, true);
        aplicarVisibilidadCard(cual, visible);
        setBtnActivo('btn-toggle-card-' + cual, visible);
    });
    EventosApp.emit('tarjetas:visibilidad');
}
const _consultaEscritorio = window.matchMedia(CORTES_LAYOUT.ESCRITORIO);
const _consultaAncha = window.matchMedia(CORTES_LAYOUT.ANCHO);
const _esEscritorio = esEscritorio;
const _modo = () => (!_esEscritorio() ? 1 : _consultaAncha.matches ? 3 : 2);
const _maxColumnas = () => _modo();
const _leerLayout = () => leerLayout(_modo(), (clave) => Almacenamiento.getObject(clave, null, true));
function obtenerOrdenCards() {
    return _leerLayout().orden;
}
function guardarOrdenCards(orden) {
    Almacenamiento.setItem(clavesDeLayout(_modo()).orden, orden, true);
}
const _elCard = (cual) => (cual === 'estado' ? $('stats-card') : $('card-' + cual));
const _idDeCard = (el) => (el.id === 'stats-card' ? 'estado' : el.id.replace('card-', ''));
const _esCard = (el) => el.id === 'stats-card' || el.id.startsWith('card-');
const _tarjetasVisibles = () => new Set(['estado', ...CARDS.filter(c => Almacenamiento.getBoolean(STORAGE_KEYS.CARD_VISIBLE(c), true, true))]);
function _columnasActuales(orden = obtenerOrdenCards()) {
    if (!_esEscritorio())
        return [orden];
    return prepararColumnas(columnasDesdeOrden(orden, _leerLayout().tamanos), _maxColumnas(), _tarjetasVisibles());
}
function _guardarColumnas(columnas) {
    guardarOrdenCards(columnas.flat());
    const claveTamanos = clavesDeLayout(_modo()).columnas;
    if (claveTamanos)
        Almacenamiento.setItem(claveTamanos, tamanosDeColumnas(columnas), true);
}
function _contenedores() {
    const primero = $('columna-1');
    return [primero, $('right-column'), $('columna-3')];
}
function _actualizarColumnas() {
    const contenedores = _contenedores();
    const hayTarjetaVisible = (c) => (Array.from(c.children)).some(el => _esCard(el) && !el.classList.contains('hidden'));
    let n = 1;
    contenedores.forEach((c, i) => {
        if (!c || i === 0)
            return;
        const vacia = !hayTarjetaVisible(c);
        c.classList.toggle('columna-vacia', vacia);
        if (!vacia)
            n++;
    });
    const raiz = (document.querySelector('.container'));
    if (!raiz)
        return;
    raiz.dataset.columnas = String(n);
    raiz.style.setProperty('--columnas', String(n));
}
function aplicarOrdenCards(orden, columnas = null) {
    const contenedores = _contenedores();
    if (contenedores.some(c => !c))
        return;
    const cols = columnas ?? _columnasActuales(orden);
    const delays = [0.10, 0.15, 0.20, 0.25];
    let idx = 0;
    cols.forEach((col, ci) => col.forEach(cual => {
        const card = _elCard(cual);
        if (!card)
            return;
        card.style.animationDelay = `${delays[idx++] ?? 0.25}s`;
        contenedores[Math.min(ci, contenedores.length - 1)]?.appendChild(card);
    }));
    _actualizarColumnas();
    const etiqueta = $('label-orden-cards');
    if (etiqueta)
        etiqueta.textContent = `Tarjetas y posición (${!_esEscritorio() ? 'celular' : _modo() === 3 ? 'PC, 3 columnas' : 'PC, 2 columnas'})`;
    const lista = $('lista-orden-cards');
    if (lista) {
        let i = 0;
        cols.flat().forEach(cual => {
            const item = $('orden-item-' + cual);
            if (!item)
                return;
            if (lista.children[i] !== item)
                lista.insertBefore(item, lista.children[i] ?? null);
            i++;
        });
    }
}
EventosApp.on('config:tarjetas', () => {
    aplicarVisibilidadCards();
    aplicarOrdenCards(obtenerOrdenCards());
});
_consultaEscritorio.addEventListener('change', () => aplicarOrdenCards(obtenerOrdenCards()));
_consultaAncha.addEventListener('change', () => aplicarOrdenCards(obtenerOrdenCards()));
function obtenerCardsVisibles() {
    const cards = [];
    _contenedores().forEach(columna => {
        if (!columna)
            return;
        (Array.from(columna.children)).forEach(el => {
            if (el.id && _esCard(el) && !el.classList.contains('hidden')) {
                cards.push(el);
            }
        });
    });
    return cards;
}
function evaluarNuevasColumnas(arrastrado, columnas, clientX, clientY) {
    const contenedores = _contenedores();
    const zonas = [];
    contenedores.forEach((c, i) => {
        if (c && (i === 0 || !c.classList.contains('columna-vacia')))
            zonas.push({ indice: i, el: c });
    });
    if (!zonas.length)
        return null;
    const opciones = { max: _maxColumnas(), visibles: _tarjetasVisibles(), exigirDosColumnas: _esEscritorio() };
    const id = _idDeCard(arrastrado);
    const raiz = document.querySelector('.container');
    if (raiz && _esEscritorio() && columnas.length < _maxColumnas()) {
        const r = raiz.getBoundingClientRect();
        if (clientX > r.right - Math.min(100, r.width * 0.08))
            return moverCard(columnas, id, columnas.length, null, opciones);
    }
    const distancia = (z) => { const r = z.el.getBoundingClientRect(); return clientX < r.left ? r.left - clientX : clientX > r.right ? clientX - r.right : 0; };
    const zona = zonas.reduce((mejor, z) => (distancia(z) < distancia(mejor) ? z : mejor), zonas[0]);
    const antes = (Array.from(zona.el.children))
        .filter(el => _esCard(el) && el !== arrastrado && !el.classList.contains('hidden'))
        .find(el => { const r = el.getBoundingClientRect(); return clientY < r.top + r.height / 2; });
    return moverCard(columnas, id, zona.indice, antes ? _idDeCard(antes) : null, opciones);
}
const _SELECTOR_ENCABEZADOS = '#stats-card, #card-registrar .card-registrar-header, #card-estadisticas .card-header-clickable, #card-historico .card-header-clickable, #card-atajos';
const _SELECTOR_CARDS = '#stats-card, #card-registrar, #card-estadisticas, #card-historico, #card-atajos';
function columnasTrasTecla(id, tecla) {
    const columnas = _columnasActuales();
    const visibles = _tarjetasVisibles();
    const colActual = columnas.findIndex(c => c.includes(id));
    if (colActual === -1)
        return null;
    const enColumna = (i) => columnas[i].filter(c => visibles.has(c));
    const pos = enColumna(colActual).indexOf(id);
    const opciones = { max: _maxColumnas(), visibles, exigirDosColumnas: _esEscritorio() };
    const vertical = tecla === 'ArrowUp' || tecla === 'ArrowDown' || _maxColumnas() === 1;
    const atras = tecla === 'ArrowLeft' || tecla === 'ArrowUp';
    if (vertical) {
        const propias = enColumna(colActual);
        if (atras ? pos <= 0 : pos >= propias.length - 1)
            return null;
        return moverCard(columnas, id, colActual, atras ? propias[pos - 1] : (propias[pos + 2] ?? null), opciones);
    }
    const destino = colActual + (atras ? -1 : 1);
    if (destino < 0)
        return null;
    return moverCard(columnas, id, destino, destino < columnas.length ? (enColumna(destino)[pos] ?? null) : null, opciones);
}
const PERSONALIZABLES = { 'stats-card': 'estado', 'card-historico': 'calendario' };
const NOMBRES_CARDS = { registrar: 'Fichar', estadisticas: 'Estadísticas', historico: 'Registros', atajos: 'Atajos' };
const _sePuedeOcultar = (cual) => CARDS.includes(cual);
function ocultarConAviso(cual) {
    if (!_sePuedeOcultar(cual))
        return;
    const cambiarVisibilidad = (visible) => uiAnimarReubicacion(() => obtenerCardsVisibles(), c => c.id, () => setVisibilidadCard(cual, visible));
    cambiarVisibilidad(false);
    mostrarToast(`Tarjeta «${NOMBRES_CARDS[cual] ?? cual}» oculta`, 'info', TOAST_MS.AVISO, 'para volver a mostrarla: Perfiles → Ajustes → Tarjetas y posición (tocá acá para deshacer)', () => cambiarVisibilidad(true));
}
const _franja = () => $('franja-ocultar');
const _franjaVisible = () => !!_franja()?.classList.contains('visible');
const _TOLERANCIA_FRANJA_PX = 12;
function _mostrarFranja(mostrar) {
    _franja()?.classList.toggle('visible', mostrar);
}
function _sobreFranja(x, y) {
    const franja = _franja();
    if (!franja || !_franjaVisible())
        return false;
    const r = franja.getBoundingClientRect();
    const t = _TOLERANCIA_FRANJA_PX;
    return x >= r.left - t && x <= r.right + t && y >= r.top - t && y <= r.bottom + t;
}
function _altoFranja() {
    const franja = _franja();
    if (!franja || !_franjaVisible())
        return 0;
    return Math.max(0, window.innerHeight - franja.getBoundingClientRect().top + _TOLERANCIA_FRANJA_PX);
}
function iniciarDragTarjetas() {
    let columnasInicial = null;
    let columnasEnCurso = null;
    let deslizandoHasta = 0;
    let sobreFranja = false;
    const marcarSobreFranja = (card, sobre) => {
        if (sobre === sobreFranja)
            return;
        sobreFranja = sobre;
        _franja()?.classList.toggle('activa', sobre);
        card?.classList.toggle('sobre-ocultar', sobre);
        if (sobre)
            vibrar(15);
    };
    const reubicar = (columnas, encima) => {
        columnasEnCurso = columnas;
        return uiAnimarReubicacion(() => obtenerCardsVisibles(), c => c.id, () => aplicarOrdenCards(columnas.flat(), columnas), { encima });
    };
    uiArrastreLargo(document, {
        elegir: (e) => {
            const el = e.target instanceof Element ? e.target : null;
            if (!el)
                return null;
            if (el.closest('#btn-timer-main'))
                return null;
            if (VistaPrevia.activa())
                return null;
            const header = el.closest(_SELECTOR_ENCABEZADOS);
            if (!header)
                return null;
            return header.closest(_SELECTOR_CARDS);
        },
        capturar: (card) => card.querySelector('.card-registrar-header, .card-header-clickable') || card,
        alEmpezar: (card) => {
            columnasInicial = _columnasActuales();
            columnasEnCurso = columnasInicial;
            card.classList.add('reordenando');
            document.body.classList.add('tarjeta-arrastrando-activa');
            if (card.id in PERSONALIZABLES)
                mostrarToast('Soltá para personalizar', 'info', AVISO_PERSONALIZAR_MS);
            (document.querySelectorAll('.animated-card')).forEach(c => c.style.animation = 'none');
        },
        alPrimerMovimiento: (card) => {
            _cerrarToastActual();
            if (_sePuedeOcultar(_idDeCard(card)))
                _mostrarFranja(true);
        },
        margenInferior: _altoFranja,
        alMover: (e, card) => {
            const sobre = _sobreFranja(e.clientX, e.clientY);
            marcarSobreFranja(card, sobre);
            if (sobre)
                return;
            if (performance.now() < deslizandoHasta || !columnasEnCurso)
                return;
            const nuevas = evaluarNuevasColumnas(card, columnasEnCurso, e.clientX, e.clientY);
            if (!nuevas)
                return;
            if (reubicar(nuevas, card).length > 0) {
                deslizandoHasta = performance.now() + REUBICACION_MS;
            }
        },
        alTerminar: (card, confirmar, { movido, duracion }) => {
            const ocultar = confirmar && sobreFranja;
            marcarSobreFranja(card, false);
            _mostrarFranja(false);
            card.classList.remove('reordenando');
            document.body.classList.remove('tarjeta-arrastrando-activa');
            if (ocultar) {
                columnasInicial = null;
                columnasEnCurso = null;
                ocultarConAviso(_idDeCard(card));
                return;
            }
            const destino = confirmar ? columnasEnCurso : columnasInicial;
            if (destino) {
                uiAnimarReubicacion(() => obtenerCardsVisibles(), c => c.id, () => aplicarOrdenCards(destino.flat(), prepararColumnas(destino, _maxColumnas(), _tarjetasVisibles())));
                if (confirmar)
                    _guardarColumnas(destino);
            }
            else {
                _actualizarColumnas();
            }
            columnasInicial = null;
            columnasEnCurso = null;
            if (confirmar && !movido && duracion <= VENTANA_PERSONALIZAR_MS && card.id in PERSONALIZABLES) {
                _cerrarToastActual();
                vibrar(20);
                EventosApp.emit('tarjeta:personalizar', { tarjeta: PERSONALIZABLES[(card.id)] });
            }
        }
    });
    const headers = (document.querySelectorAll(_SELECTOR_ENCABEZADOS));
    headers.forEach(header => {
        header.addEventListener('keydown', (e) => {
            if (e.altKey && e.key === 'Delete') {
                const card = header.closest(_SELECTOR_CARDS);
                if (!card || VistaPrevia.activa() || !_sePuedeOcultar(_idDeCard(card)))
                    return;
                e.preventDefault();
                ocultarConAviso(_idDeCard(card));
                (Array.from(document.querySelectorAll(_SELECTOR_ENCABEZADOS))
                    .find(h => !h.closest('.hidden') && h.getClientRects().length > 0))?.focus();
                return;
            }
            if (!e.altKey || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key))
                return;
            if (VistaPrevia.activa())
                return;
            const card = header.closest(_SELECTOR_CARDS);
            if (!card)
                return;
            const nuevas = columnasTrasTecla(_idDeCard(card), e.key);
            if (!nuevas)
                return;
            e.preventDefault();
            reubicar(nuevas, card);
            _guardarColumnas(nuevas);
            columnasEnCurso = null;
            (header === card ? (e.target) : header).focus();
        });
    });
}
function iniciarDragOrdenCards() {
    const lista = $('lista-orden-cards');
    if (!lista)
        return;
    let draggingEl = null;
    let dragClone = null;
    let startY = 0;
    let initialYOffset = 0;
    let dragTimer = null;
    const DRAG_DELAY = 150;
    function getCardFromItem(el) {
        const handle = el?.classList?.contains('drag-handle') ? el : el?.querySelector('.drag-handle');
        return handle?.dataset?.card;
    }
    function initDrag(item, clientY) {
        draggingEl = item;
        const rect = item.getBoundingClientRect();
        initialYOffset = clientY - rect.top;
        dragClone = item.cloneNode(true);
        dragClone.classList.add('drag-clone');
        Object.assign(dragClone.style, {
            top: `${rect.top}px`, left: `${rect.left}px`,
            width: `${rect.width}px`, height: `${rect.height}px`
        });
        document.body.appendChild(dragClone);
        draggingEl.classList.add('arrastrando');
        vibrar(30);
    }
    function moveDrag(clientY) {
        if (!dragClone || !draggingEl)
            return;
        const area = lista.getBoundingClientRect();
        const alto = dragClone.getBoundingClientRect().height;
        const top = Math.min(Math.max(clientY - initialYOffset, area.top), Math.max(area.top, area.bottom - alto));
        dragClone.style.top = `${top}px`;
        const target = [...lista.querySelectorAll('.orden-card-item')].find(item => {
            if (item === draggingEl)
                return false;
            const r = item.getBoundingClientRect();
            return clientY >= r.top && clientY <= r.bottom;
        });
        if (target) {
            const targetRect = target.getBoundingClientRect();
            const targetMiddle = targetRect.top + targetRect.height / 2;
            if (clientY < targetMiddle) {
                lista.insertBefore(draggingEl, target);
            }
            else {
                lista.insertBefore(draggingEl, target.nextSibling);
            }
        }
    }
    function endDrag() {
        clearTimeout(dragTimer);
        if (!draggingEl)
            return;
        if (dragClone) {
            dragClone.remove();
            dragClone = null;
        }
        draggingEl.classList.remove('arrastrando');
        const itemsDOM = Array.from(lista.querySelectorAll('.orden-card-item'));
        const nuevoOrden = itemsDOM.map(i => getCardFromItem(i)).filter(Boolean);
        guardarOrdenCards(nuevoOrden);
        aplicarOrdenCards(nuevoOrden);
        draggingEl = null;
    }
    const bindStart = (eventType, getY, opts) => lista.addEventListener(eventType, (e) => {
        const item = e.target.closest('.drag-handle')?.closest('.orden-card-item');
        if (!item)
            return;
        startY = getY(e);
        dragTimer = setTimeout(() => initDrag(item, startY), DRAG_DELAY);
    }, opts);
    const bindMove = (target, eventType, getY, opts) => target.addEventListener(eventType, (e) => {
        if (!draggingEl) {
            if (Math.abs(getY(e) - startY) > 10)
                clearTimeout(dragTimer);
            return;
        }
        e.preventDefault();
        moveDrag(getY(e));
    }, opts);
    bindStart('touchstart', e => e.touches[0].clientY, { passive: true });
    bindStart('mousedown', e => e.clientY);
    bindMove(lista, 'touchmove', e => e.touches[0].clientY, { passive: false });
    bindMove(document, 'mousemove', e => e.clientY);
    lista.addEventListener('touchend', endDrag);
    lista.addEventListener('touchcancel', endDrag);
    document.addEventListener('mouseup', endDrag);
}
function bindEventos() {
    alClic({
        'btn-toggle-persistir-tarjetas': () => togglePersistirTarjetas(),
        'btn-toggle-card-registrar': () => toggleVisibilidadCard('registrar'),
        'btn-toggle-card-estadisticas': () => toggleVisibilidadCard('estadisticas'),
        'btn-toggle-card-historico': () => toggleVisibilidadCard('historico'),
        'btn-toggle-card-atajos': () => toggleVisibilidadCard('atajos'),
    });
}
export const OrdenTarjetas = {
    actualizarEstadoBotonPersistir, aplicarVisibilidadCards, setVisibilidadCard, ocultarConAviso, obtenerOrdenCards, aplicarOrdenCards,
    iniciarDragOrdenCards, iniciarDragTarjetas, bindEventos
};
