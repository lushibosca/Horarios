import { $, setColapsable } from '../core/dom.js';
import { Movimiento } from '../core/movimiento.js';
import { PosicionHeader } from '../core/posicion-header.js';
import { Animaciones } from './animaciones.js';
const NS_SVG = 'http://www.w3.org/2000/svg';
const DEMORA_APERTURA_MS = 160;
const DEMORA_CIERRE_MS = 90;
const MARGEN_PX = 12;
export const VENTANA_PERSONALIZAR_MS = 1000;
export const AVISO_PERSONALIZAR_MS = 800;
const DESLIZ_MS = 130;
const DESLIZ_PX = 36;
const DESLIZ_SALIDA_MS = 300;
const UMBRAL_DESLIZAR_PX = 50;
const UMBRAL_RUEDA = 40;
const PAUSA_RUEDA_MS = 400;
const REPOSO_RUEDA_MS = 150;
const TOLERANCIA_ALINEAR_PX = 40;
const _preparadores = {};
const _vistas = {};
let _orden = [];
let _activa = null;
let _cambiando = false;
let _iniciada = false;
let _cerrando = false;
function registrarPreparador(id, fn) {
    _preparadores[id] = fn;
}
function registrarVista(id, fabrica) {
    _vistas[id] = fabrica;
}
function definirOrden(ids) {
    _orden = ids;
}
function _icono(href) {
    const svg = document.createElementNS(NS_SVG, 'svg');
    svg.setAttribute('class', 'icon');
    const uso = document.createElementNS(NS_SVG, 'use');
    uso.setAttribute('href', href);
    svg.append(uso);
    return svg;
}
function _construirFilas(defs) {
    const cont = $('vista-previa-filas');
    if (!cont)
        return [];
    cont.replaceChildren();
    return defs.map(def => {
        const btn = document.createElement('button');
        btn.type = 'button';
        const texto = document.createElement('span');
        texto.className = 'settings-list-text';
        const titulo = document.createElement('span');
        titulo.textContent = def.etiqueta;
        texto.append(titulo);
        if (def.descripcion) {
            const desc = document.createElement('span');
            desc.className = 'settings-list-desc';
            desc.textContent = def.descripcion;
            texto.append(desc);
        }
        const valor = document.createElement('span');
        btn.append(_icono(def.icono ?? '#icon-eye'), texto, valor);
        const envoltorio = document.createElement('div');
        envoltorio.className = 'collapsible';
        const interior = document.createElement('div');
        interior.className = 'collapsible-inner';
        interior.append(btn);
        envoltorio.append(interior);
        btn.addEventListener('click', () => {
            def.alTocar();
            _refrescar();
            clearTimeout(_activa?.timer);
            if (_activa)
                _activa.timer = setTimeout(_llevarAVista, 380);
        });
        cont.append(envoltorio);
        return { def, envoltorio, btn, valor };
    });
}
function _construirCirculos(cont, def) {
    const seccion = document.createElement('div');
    seccion.className = 'vista-previa-circulos-seccion';
    if (def.titulo) {
        const rotulo = document.createElement('span');
        rotulo.className = 'vista-previa-circulos-titulo';
        rotulo.textContent = def.titulo;
        seccion.append(rotulo);
    }
    const grupo = document.createElement('div');
    grupo.className = 'vista-previa-circulos';
    grupo.setAttribute('role', 'group');
    if (def.titulo)
        grupo.setAttribute('aria-label', def.titulo);
    const btns = def.opciones.map(op => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'vista-previa-circulo';
        btn.style.setProperty('--muestra-fondo', op.fondo);
        btn.style.setProperty('--muestra-acento', op.acento);
        btn.setAttribute('aria-label', op.etiqueta);
        btn.title = op.etiqueta;
        btn.addEventListener('click', () => { def.alElegir(op.id); _refrescar(); });
        grupo.append(btn);
        return { id: op.id, btn };
    });
    seccion.append(grupo);
    cont.append(seccion);
    _activa?.circulos.push({ def, btns });
}
function _marcarCirculos() {
    _activa?.circulos.forEach(c => {
        const actual = c.def.actual();
        c.btns.forEach(({ id, btn }) => {
            btn.classList.toggle('activo', id === actual);
            btn.setAttribute('aria-pressed', String(id === actual));
        });
    });
}
function _poblar() {
    if (!_activa)
        return;
    const { cfg } = _activa;
    const titulo = $('vista-previa-titulo-texto');
    if (titulo)
        titulo.textContent = cfg.titulo;
    $('vista-previa-titulo')?.classList.toggle('con-otras', _orden.length > 1);
    document.body.classList.toggle('vista-previa-sin-velo', !!cfg.sinVelo);
    const cont = $('vista-previa-filas');
    _activa.circulos = [];
    if (cont)
        cont.classList.toggle('settings-list', !cfg.circulos);
    if (cfg.circulos && cont) {
        cont.replaceChildren();
        _activa.filas = [];
        cfg.circulos.forEach(def => _construirCirculos(cont, def));
    }
    else {
        _activa.filas = _construirFilas(cfg.filas);
    }
    _refrescar(false);
}
function _anchoConTexto(el, texto) {
    const medidor = (el.cloneNode(false));
    medidor.removeAttribute('style');
    medidor.textContent = texto;
    Object.assign(medidor.style, { position: 'absolute', visibility: 'hidden', width: 'auto', pointerEvents: 'none' });
    el.parentElement?.append(medidor);
    const ancho = medidor.getBoundingClientRect().width;
    medidor.remove();
    return ancho;
}
function _cambiarValor(el, texto) {
    const dur = Animaciones._durSiAnima('--dur-valor', el);
    const antes = el.getBoundingClientRect().width;
    if (!(dur > 1) || !(antes > 0) || el.textContent === texto) {
        Animaciones._animarValor(el, texto, 1);
        return;
    }
    const despues = _anchoConTexto(el, texto);
    el.style.width = `${antes}px`;
    Animaciones._animarValor(el, texto, 1);
    if (Math.abs(despues - antes) < 1) {
        el.style.width = '';
        return;
    }
    void el.offsetWidth;
    el.style.transition = `width ${dur}ms ease-out`;
    el.style.width = `${despues}px`;
    clearTimeout((el).__finAncho);
    (el).__finAncho = setTimeout(() => { el.style.width = ''; el.style.transition = ''; }, dur + 60);
}
function _refrescar(animar = true) {
    if (!_activa)
        return;
    _marcarCirculos();
    const filas = _activa.filas;
    const visibles = filas.map(f => (f.def.visible ? f.def.visible() : true));
    const aplicar = () => {
        filas.forEach((f, i) => {
            if (animar)
                _cambiarValor(f.valor, f.def.valor());
            else
                Animaciones._animarValor(f.valor, f.def.valor(), 0);
            if (f.envoltorio.classList.contains('expanded') !== visibles[i])
                setColapsable(f.envoltorio, visibles[i], { animar });
        });
    };
    const cambiaVisibilidad = filas.some((f, i) => f.envoltorio.classList.contains('expanded') !== visibles[i]);
    const panel = $('vista-previa-panel');
    if (animar && !cambiaVisibilidad && panel)
        Animaciones._animarAlturaCambio(panel, aplicar);
    else
        aplicar();
}
function _llevarAVista() {
    if (!_activa?.objetivo)
        return;
    const bordeEncabezado = PosicionHeader.altoSuperior();
    const libreSup = bordeEncabezado + MARGEN_PX;
    const libreInf = window.innerHeight - _alturaReservada() - MARGEN_PX;
    const r = _activa.objetivo.getBoundingClientRect();
    const panel = $('vista-previa-panel');
    const finVisible = window.innerHeight - (panel ? panel.offsetHeight : 0);
    if (r.top >= bordeEncabezado && r.bottom <= finVisible)
        return;
    let delta = 0;
    if (r.height > libreInf - libreSup || r.top < libreSup) {
        delta = r.top - libreSup;
        if (r.top >= bordeEncabezado && Math.abs(delta) <= TOLERANCIA_ALINEAR_PX)
            delta = 0;
    }
    else if (r.bottom > libreInf)
        delta = r.bottom - libreInf;
    if (Math.abs(delta) > 1)
        window.scrollBy({ top: delta, behavior: Movimiento.scrollBehavior() });
}
function _alturaReservada() {
    const panel = $('vista-previa-panel');
    if (!panel)
        return 0;
    const filas = _activa ? _activa.filas : [];
    const alto = (f) => f.btn.offsetHeight;
    const base = panel.offsetHeight - filas.reduce((suma, f) => suma + f.envoltorio.offsetHeight, 0);
    const fijas = filas.filter(f => !f.def.visible).reduce((suma, f) => suma + alto(f), 0);
    const subopciones = Math.max(0, ...filas.filter(f => f.def.visible).map(alto));
    return Math.ceil(base + fijas + subopciones);
}
function _medirPanel() {
    const panel = $('vista-previa-panel');
    if (panel)
        document.body.style.setProperty('--vp-panel-h', `${_alturaReservada()}px`);
}
function _mostrar() {
    if (!_activa)
        return;
    const { objetivo } = _activa;
    const panel = $('vista-previa-panel');
    const velo = $('vista-previa-velo');
    if (!panel || !velo)
        return;
    _poblar();
    objetivo?.classList.add('vista-previa-objetivo');
    document.body.classList.add('vista-previa-activa');
    velo.classList.add('show');
    panel.classList.add('show');
    panel.inert = false;
    _sinRestaurarScroll();
    history.pushState({ vistaPrevia: true }, '');
    _medirPanel();
    _activa.observer = new ResizeObserver(() => { _medirPanel(); });
    _activa.observer.observe(panel);
    _activa.timer = setTimeout(_llevarAVista, 60);
    _activa.filas.find(f => !f.def.visible)?.btn.focus({ preventScroll: true });
}
function abrir(cfg) {
    if (_activa)
        return;
    const objetivo = cfg.idObjetivo ? $(cfg.idObjetivo) : null;
    if (cfg.idObjetivo && !objetivo)
        return;
    _animSalida?.();
    _activa = { cfg, objetivo, restaurar: null, filas: [], circulos: [], observer: null, timer: null };
    _cerrando = false;
    cfg.antes?.();
    _activa.restaurar = _preparadores[cfg.id]?.() ?? null;
    setTimeout(_mostrar, DEMORA_APERTURA_MS);
}
async function _deslizar(dx, entrando) {
    if (Movimiento.reducido())
        return [];
    const quieto = { transform: 'translateX(0)', opacity: 1 };
    const lejos = { transform: `translateX(${dx}px)`, opacity: 0 };
    const anims = [$('vista-previa-titulo-texto'), $('vista-previa-filas')]
        .filter(el => el)
        .map(el => (el).animate(entrando ? [lejos, quieto] : [quieto, lejos], { duration: DESLIZ_MS, easing: 'ease-out', fill: 'forwards' }));
    await Promise.all(anims.map(a => a.finished.catch(() => { })));
    return anims;
}
async function cambiar(delta) {
    if (!_activa || _cerrando || _cambiando || _orden.length < 2)
        return;
    const i = _orden.indexOf(_activa.cfg.id);
    if (i < 0)
        return;
    const nueva = _vistas[_orden[(i + delta + _orden.length) % _orden.length]]?.();
    if (!nueva)
        return;
    const objetivo = nueva.idObjetivo ? $(nueva.idObjetivo) : null;
    if (nueva.idObjetivo && !objetivo)
        return;
    _cambiando = true;
    try {
        const salida = await _deslizar(-delta * DESLIZ_PX, false);
        const activa = _activa;
        if (!activa || _cerrando)
            return;
        clearTimeout(activa.timer);
        activa.objetivo?.classList.remove('vista-previa-objetivo');
        activa.restaurar?.();
        activa.cfg = { ...nueva, antes: activa.cfg.antes, alCerrar: activa.cfg.alCerrar };
        activa.objetivo = objetivo;
        activa.restaurar = _preparadores[nueva.id]?.() ?? null;
        Animaciones._animarAlturaCambio($('vista-previa-filas'), () => _poblar());
        objetivo?.classList.add('vista-previa-objetivo');
        _medirPanel();
        activa.timer = setTimeout(_llevarAVista, 380);
        salida.forEach(a => a.cancel());
        const entrada = await _deslizar(delta * DESLIZ_PX, true);
        entrada.forEach(a => a.cancel());
    }
    finally {
        _cambiando = false;
    }
}
function _bindDeslizar() {
    const panel = $('vista-previa-panel');
    if (!panel)
        return;
    let inicio = null;
    let tragarClic = false;
    panel.addEventListener('pointerdown', (e) => {
        inicio = e.pointerType === 'touch' ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null;
    });
    panel.addEventListener('pointerup', (e) => {
        if (!inicio || e.pointerId !== inicio.id)
            return;
        const dx = e.clientX - inicio.x;
        const dy = e.clientY - inicio.y;
        inicio = null;
        if (Math.abs(dx) < UMBRAL_DESLIZAR_PX || Math.abs(dx) < Math.abs(dy) * 1.5)
            return;
        tragarClic = true;
        setTimeout(() => { tragarClic = false; }, 120);
        cambiar(dx < 0 ? 1 : -1);
    });
    panel.addEventListener('pointercancel', () => { inicio = null; });
    panel.addEventListener('click', (e) => {
        if (!tragarClic)
            return;
        e.stopPropagation();
        e.preventDefault();
    }, true);
}
function _bindRueda() {
    const panel = $('vista-previa-panel');
    if (!panel)
        return;
    let acumulado = 0;
    let hastaPausa = 0;
    let timerReposo = null;
    panel.addEventListener('wheel', (e) => {
        if (!_activa || _cerrando)
            return;
        e.preventDefault();
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (Math.abs(delta) < 4 || performance.now() < hastaPausa)
            return;
        clearTimeout(timerReposo);
        timerReposo = setTimeout(() => { acumulado = 0; }, REPOSO_RUEDA_MS);
        acumulado += delta;
        if (Math.abs(acumulado) < UMBRAL_RUEDA)
            return;
        const direccion = acumulado > 0 ? 1 : -1;
        acumulado = 0;
        hastaPausa = performance.now() + PAUSA_RUEDA_MS;
        cambiar(direccion);
    }, { passive: false });
}
let _restauracionAnterior = null;
let _timerRestauracion = 0;
function _sinRestaurarScroll() {
    clearTimeout(_timerRestauracion);
    if (!('scrollRestoration' in history))
        return;
    if (_restauracionAnterior === null)
        _restauracionAnterior = history.scrollRestoration;
    history.scrollRestoration = 'manual';
}
function _restaurarScrollComoEstaba() {
    clearTimeout(_timerRestauracion);
    _timerRestauracion = window.setTimeout(() => {
        if (_activa || _restauracionAnterior === null)
            return;
        history.scrollRestoration = _restauracionAnterior;
        _restauracionAnterior = null;
    }, DESLIZ_SALIDA_MS + 200);
}
function cerrar() {
    if (!_activa || _cerrando)
        return;
    _cerrando = true;
    history.back();
    setTimeout(() => { if (_activa && _cerrando)
        _finalizar(); }, 600);
}
let _animSalida = null;
function _quitarEspacioInferior() {
    document.body.classList.remove('vista-previa-activa');
    document.body.style.removeProperty('--vp-panel-h');
}
function _soltarEspacioInferior() {
    _animSalida?.();
    const reservado = parseFloat(getComputedStyle(document.body).paddingBottom) || 0;
    const maximo = Math.max(0, document.documentElement.scrollHeight - reservado - window.innerHeight);
    const desde = window.scrollY;
    if (desde <= maximo + 1 || Movimiento.reducido()) {
        _quitarEspacioInferior();
        return;
    }
    _animSalida = Animaciones._recorrerCurva(DESLIZ_SALIDA_MS, (e) => {
        if (_activa)
            return false;
        window.scrollTo(0, desde + (maximo - desde) * e);
        return true;
    }, _quitarEspacioInferior);
}
function _finalizar() {
    const activa = _activa;
    if (!activa)
        return;
    _activa = null;
    _cerrando = false;
    clearTimeout(activa.timer);
    activa.observer?.disconnect();
    activa.objetivo?.classList.remove('vista-previa-objetivo');
    document.body.classList.remove('vista-previa-sin-velo');
    _soltarEspacioInferior();
    _restaurarScrollComoEstaba();
    $('vista-previa-velo')?.classList.remove('show');
    const panel = $('vista-previa-panel');
    if (panel && document.activeElement instanceof HTMLElement && panel.contains(document.activeElement))
        document.activeElement.blur();
    panel?.classList.remove('show');
    if (panel)
        panel.inert = true;
    activa.restaurar?.();
    if (activa.cfg.alCerrar)
        setTimeout(() => activa.cfg.alCerrar?.(), DEMORA_CIERRE_MS);
}
function bindEventos() {
    if (_iniciada)
        return;
    _iniciada = true;
    $('vista-previa-listo')?.addEventListener('click', () => cerrar());
    $('vista-previa-anterior')?.addEventListener('click', () => cambiar(-1));
    $('vista-previa-siguiente')?.addEventListener('click', () => cambiar(1));
    _bindDeslizar();
    _bindRueda();
    $('vista-previa-velo')?.addEventListener('click', () => cerrar());
    window.addEventListener('popstate', () => { if (_activa && document.body.classList.contains('vista-previa-activa'))
        _finalizar(); });
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && _activa && document.body.classList.contains('vista-previa-activa')) {
            e.preventDefault();
            cerrar();
        }
    });
    window.addEventListener('resize', () => { _medirPanel(); });
}
export const VistaPrevia = { abrir, cerrar, cambiar, bindEventos, registrarPreparador, registrarVista, definirOrden, activa: () => !!_activa };
