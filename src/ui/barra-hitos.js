import { $ } from '../core/dom.js';
import { CORTES_LAYOUT } from '../core/constantes.js';
import { geometriaConector, geometriaDiagonal, holguraHaciaDerecha, repartirLados, entradaDebeSubir, salidaDebeEspejarse, holguraDescripcion, nivelDescripcion, MARGEN_DESCRIPCION_DERECHA } from '../core/geometria-etiquetas.js';
import { SaldoSemanal } from '../services/saldo-semanal.js';
import { Animaciones } from './animaciones.js';
const { _durSiAnima } = Animaciones;
const _consultaMovil = window.matchMedia(CORTES_LAYOUT.MOVIL);
function _escalaLinea(L) {
    const fin = Math.max(L.salidaRel, L.bufferRel ?? 0, L.ahoraRel, 60);
    return t => Math.min(100, Math.max(0, (t / fin) * 100));
}
function _colocarEtiquetaLinea(el, pct, ancho) {
    if (!el)
        return;
    const w = el.offsetWidth;
    el.style.left = `${Math.max(0, Math.min(ancho - w, (pct / 100) * ancho - w / 2))}px`;
}
function _colocarEtiquetaConector(et, tick, pct, ancho, forzarEspejado = false) {
    if (!et)
        return;
    const { espejado, left } = geometriaConector((pct / 100) * ancho, et.offsetWidth, 0, forzarEspejado);
    tick.classList.toggle('espejado', espejado);
    et.classList.toggle('linea-etiqueta--espejada', espejado);
    et.style.left = `${left}px`;
}
const _horaDe = et => (et.querySelector('.linea-et-hora'));
function _elegirDescripcion(et, [larga, corta], holgura) {
    const desc = et.querySelector('.linea-et-desc');
    if (!desc)
        return null;
    const medir = texto => { desc.textContent = texto; return desc.scrollWidth + 1; };
    const anchoLarga = medir(larga);
    const anchoCorta = corta === larga ? Infinity : medir(corta);
    const nivel = nivelDescripcion(holgura, anchoLarga, anchoCorta);
    return {
        nivel,
        texto: nivel === 'corta' ? corta : larga,
        ancho: nivel === 'larga' ? anchoLarga : nivel === 'corta' ? anchoCorta : 0
    };
}
function _aplicarDescripcion(et, d) {
    const desc = et.querySelector('.linea-et-desc');
    if (!desc || !d)
        return;
    desc.textContent = d.texto;
    et.dataset.desc = d.nivel;
    et.style.setProperty('--desc-ancho', `${d.ancho}px`);
}
function _ponerDescripcion(et, textos, holgura) {
    _aplicarDescripcion(et, _elegirDescripcion(et, textos, holgura));
}
const _NIVELES = { ninguna: 0, corta: 1, larga: 2 };
const _despliegues = new WeakMap();
function _prepararDespliegueDerecha(et, textos, holgura, descNatural) {
    clearTimeout(_despliegues.get(et)?.timer);
    _despliegues.delete(et);
    if (!descNatural || descNatural.nivel === 'larga' || et.classList.contains('linea-etiqueta--espejada'))
        return;
    const derecha = _elegirDescripcion(et, textos, holgura);
    _aplicarDescripcion(et, descNatural);
    if (derecha && _NIVELES[derecha.nivel] > _NIVELES[descNatural.nivel])
        _despliegues.set(et, { natural: descNatural, derecha, activo: false });
}
function desplegarADerecha(et, activo) {
    const v = _despliegues.get(et);
    if (!v)
        return;
    clearTimeout(v.timer);
    if (v.activo === activo)
        return;
    const aplicar = () => {
        v.activo = activo;
        et.classList.toggle('linea-etiqueta--espejada', activo);
        _aplicarDescripcion(et, activo ? v.derecha : v.natural);
    };
    if (activo) {
        aplicar();
        return;
    }
    v.timer = setTimeout(aplicar, _msPlegado(et));
}
function _msPlegado(et) {
    const [dur] = getComputedStyle(et, '::after').transitionDuration.split(',');
    return Math.ceil((parseFloat(dur) || 0) * 1000) + 30;
}
function _ajustarDescripciones(L, ancho, { etEntrada, etSalida, etBuffer, tickSalida, tickBuffer }) {
    const izq = et => parseFloat(et.style.left) || 0;
    const finEntrada = izq(etEntrada) + etEntrada.offsetWidth;
    const limiteDerecho = ancho + MARGEN_DESCRIPCION_DERECHA;
    _ponerDescripcion(etEntrada, ['Entrada', 'Entrada'], holguraDescripcion('derecha', finEntrada, limiteDerecho));
    const hacia = (et, espejada, limiteIzquierdo) => espejada
        ? holguraDescripcion('derecha', izq(et) + et.offsetWidth, limiteDerecho)
        : holguraDescripcion('izquierda', izq(et), limiteIzquierdo);
    const espejadaSalida = !L.cerrado && tickSalida.classList.contains('espejado');
    const textosSalida = L.cerrado ? ['Salida', 'Salida'] : ['Salida estimada', 'S. estimada'];
    const descSalida = _elegirDescripcion(etSalida, textosSalida, hacia(etSalida, espejadaSalida, 0));
    _aplicarDescripcion(etSalida, descSalida);
    _prepararDespliegueDerecha(etSalida, textosSalida, holguraHaciaDerecha(izq(etSalida), etSalida.offsetWidth, ancho), descSalida);
    if (L.hayBanda) {
        const textosBuffer = ['Con banco', 'Con banco'];
        const descBuffer = _elegirDescripcion(etBuffer, textosBuffer, hacia(etBuffer, tickBuffer.classList.contains('espejado'), 0));
        _aplicarDescripcion(etBuffer, descBuffer);
        _prepararDespliegueDerecha(etBuffer, textosBuffer, holguraHaciaDerecha(izq(etBuffer), etBuffer.offsetWidth, ancho), descBuffer);
    }
    else {
        _despliegues.delete(etBuffer);
    }
}
function _ponerEntradaArriba(et, arriba) {
    const previo = et.dataset.arriba;
    et.dataset.arriba = String(arriba);
    if (previo === undefined || previo === String(arriba)) {
        et.classList.toggle('linea-etiqueta--entrada-arriba', arriba);
        return;
    }
    const durSalida = _durSiAnima('--dur-fast', et);
    const dur = _durSiAnima('--dur-slow', et);
    if (dur <= 0) {
        et.classList.toggle('linea-etiqueta--entrada-arriba', arriba);
        return;
    }
    const fantasma = (et.cloneNode(true));
    fantasma.removeAttribute('id');
    Object.assign(fantasma.style, { pointerEvents: 'none', animation: 'none', transition: 'none' });
    et.parentNode.appendChild(fantasma);
    et.classList.toggle('linea-etiqueta--entrada-arriba', arriba);
    const salida = fantasma.animate([{ opacity: 1 }, { opacity: 0 }], { duration: durSalida, easing: 'ease', fill: 'forwards' });
    salida.onfinish = () => fantasma.remove();
    const curva = getComputedStyle(document.documentElement).getPropertyValue('--ease-conteo').trim() || 'ease';
    et.animate([{ opacity: 0, translate: '0 0.35rem' }, { opacity: 1, translate: '0 0' }], {
        duration: dur, easing: curva, delay: arriba ? 450 : 300, fill: 'backwards'
    });
}
function _renderLinea(vista, pista, fill) {
    const L = vista.linea;
    const ancho = pista.clientWidth;
    pista.style.setProperty('--ancho-pista', ancho ? `${ancho}px` : '100%');
    const pct = _escalaLinea(L);
    const pSalida = pct(L.salidaRel);
    const pBuffer = L.bufferRel !== null ? pct(L.bufferRel) : null;
    const lo = pBuffer !== null && L.hayBanda ? Math.min(pSalida, pBuffer) : pSalida;
    const hi = pBuffer !== null && L.hayBanda ? Math.max(pSalida, pBuffer) : pSalida;
    const colorMedio = L.bufferPositivo ? (SaldoSemanal.logicaCubiertoActiva() ? 'gold' : 'green') : 'red';
    const banda = $('linea-banda');
    banda.style.left = `${lo}%`;
    banda.style.width = L.hayBanda ? `${hi - lo}%` : '0%';
    banda.style.setProperty('--banda-color', `var(--c-${colorMedio})`);
    const pMarca = pct(L.marcaSalidaRel);
    const tickSalida = $('linea-tick-salida');
    const tickBuffer = $('linea-tick-buffer');
    tickSalida.style.left = `${pMarca}%`;
    tickSalida.style.opacity = L.cerrado ? '0' : '';
    tickBuffer.style.left = `${pBuffer ?? pSalida}%`;
    tickBuffer.style.opacity = L.hayBanda ? '1' : '0';
    tickBuffer.classList.toggle('positivo', L.bufferPositivo);
    tickBuffer.classList.toggle('negativo', !L.bufferPositivo);
    tickSalida.classList.toggle('pendiente', L.ahoraRel < L.salidaRel);
    tickBuffer.classList.toggle('pendiente', L.bufferRel !== null && L.ahoraRel < L.bufferRel);
    const etEntrada = $('linea-et-entrada');
    const etSalida = $('linea-et-salida');
    const etBuffer = $('linea-et-buffer');
    _horaDe(etEntrada).textContent = L.horaEntrada;
    _horaDe(etSalida).textContent = L.horaSalida;
    _horaDe(etBuffer).textContent = L.horaBuffer;
    etBuffer.style.opacity = L.hayBanda ? '1' : '0';
    etBuffer.classList.toggle('positivo', L.bufferPositivo);
    etBuffer.classList.toggle('negativo', !L.bufferPositivo);
    _colocarEtiquetaLinea(etEntrada, 0, ancho);
    if (L.cerrado) {
        _colocarEtiquetaLinea(etSalida, pMarca, ancho);
        etSalida.classList.remove('linea-etiqueta--espejada');
    }
    else {
        _colocarEtiquetaConector(etSalida, tickSalida, pMarca, ancho);
    }
    _colocarEtiquetaConector(etBuffer, tickBuffer, pBuffer ?? pSalida, ancho);
    if (!L.cerrado && salidaDebeEspejarse({
        ancho,
        entradaLeft: parseFloat(etEntrada.style.left),
        entradaAncho: etEntrada.offsetWidth,
        salidaLeft: parseFloat(etSalida.style.left),
        bufferLeft: L.hayBanda ? parseFloat(etBuffer.style.left) : null
    }) && geometriaConector((pMarca / 100) * ancho, etSalida.offsetWidth, 0, true).left + etSalida.offsetWidth <= ancho) {
        _colocarEtiquetaConector(etSalida, tickSalida, pMarca, ancho, true);
    }
    const entradaArriba = entradaDebeSubir({
        ancho,
        entradaLeft: parseFloat(etEntrada.style.left),
        entradaAncho: etEntrada.offsetWidth,
        salidaLeft: parseFloat(etSalida.style.left),
        bufferLeft: L.hayBanda ? parseFloat(etBuffer.style.left) : null
    });
    _ponerEntradaArriba(etEntrada, entradaArriba);
    if (ancho > 0)
        _ajustarDescripciones(L, ancho, { etEntrada, etSalida, etBuffer, tickSalida, tickBuffer });
    if (ancho > 0)
        [etSalida, etBuffer].forEach(et => { if (et.classList.contains('foco'))
            desplegarADerecha(et, true); });
    if (!L.cerrado) {
        fill.classList.add('segmentado');
        fill.style.setProperty('--seg-1', 'var(--c-blue)');
        fill.style.setProperty('--seg-2', `var(--c-${colorMedio})`);
        fill.style.setProperty('--seg-3', 'var(--c-green)');
        fill.style.setProperty('--seg-a', `${lo}%`);
        fill.style.setProperty('--seg-b', `${hi}%`);
    }
    return x => (x < lo ? 'blue' : (x < hi ? colorMedio : 'green'));
}
const _SVG_NS = 'http://www.w3.org/2000/svg';
function _crearMarcaSemana() {
    const svg = document.createElementNS(_SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 26 20');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('focusable', 'false');
    const diagonal = document.createElementNS(_SVG_NS, 'path');
    diagonal.setAttribute('class', 'hito-diagonal');
    diagonal.setAttribute('d', 'M19 2 10.2 10.8');
    const ancla = document.createElementNS(_SVG_NS, 'use');
    ancla.setAttribute('href', '#hito-ancla');
    svg.append(diagonal, ancla);
    return svg;
}
function _renderSemana(vista, pista) {
    const cont = $('linea-semana');
    const ancho = pista.clientWidth;
    if (!cont || !(ancho > 0))
        return;
    const hitos = vista.hitosSemana ?? [];
    const existentes = new Map();
    cont.querySelectorAll('span[data-fecha]').forEach(el => {
        const nodo = (el);
        existentes.set(`${nodo.dataset.fecha}${nodo.dataset.tipo}`, nodo);
    });
    const vigentes = new Set();
    const items = hitos.map((h, i) => {
        let tick = existentes.get(h.fecha + 'tick');
        let et = (existentes.get(h.fecha + 'et'));
        if (!tick) {
            tick = document.createElement('span');
            tick.dataset.fecha = h.fecha;
            tick.dataset.tipo = 'tick';
            tick.appendChild(_crearMarcaSemana());
            et = document.createElement('span');
            et.dataset.fecha = h.fecha;
            et.dataset.tipo = 'et';
            tick.className = 'linea-tick dia';
            et.className = 'linea-etiqueta dia linea-etiqueta--abajo';
            cont.append(tick, et);
        }
        et.classList.remove('linea-etiqueta--oculta');
        et.classList.toggle('linea-etiqueta--hoy', !!h.hoy);
        if (!et.firstChild)
            et.append(document.createElement('span'), document.createElement('span'));
        et.children[0].textContent = _consultaMovil.matches && vista.siglasCortas ? h.inicial : h.sigla;
        et.children[1].textContent = h.detalle ?? '';
        vigentes.add(h.fecha + 'tick');
        vigentes.add(h.fecha + 'et');
        const pct = h.fraccion * 100;
        const { desde, hasta, left, espejado } = geometriaDiagonal((pct / 100) * ancho, et.offsetWidth, 6);
        return { h, orden: i, prioridad: h.prioridad, tick, et, pct, desde, hasta, left, espejado, preferido: (i % 2 === 1 ? 'arriba' : 'abajo') };
    });
    const lados = repartirLados(items);
    items.forEach(it => {
        const lado = lados.get(it) ?? null;
        const arriba = (lado ?? it.preferido) === 'arriba';
        it.tick.className = `linea-tick dia${arriba ? ' linea-tick--buffer' : ''}${it.espejado ? ' espejado' : ''}${lado ? '' : ' solo-punto'}${it.h.futuro ? ' pendiente' : ''}`;
        it.et.className = `linea-etiqueta dia linea-etiqueta--${arriba ? 'arriba' : 'abajo'}${it.h.hoy ? ' linea-etiqueta--hoy' : ''}${it.espejado ? ' linea-etiqueta--espejada' : ''}${lado ? '' : ' linea-etiqueta--oculta'}`;
        it.tick.style.left = `${it.pct}%`;
        it.et.style.left = `${it.left}px`;
    });
    existentes.forEach((el, clave) => { if (!vigentes.has(clave))
        el.remove(); });
}
function _gradienteSemana(tramos, fin) {
    const pct = f => `${((f / fin) * 100).toFixed(3)}%`;
    const paradas = [];
    let cursor = 0;
    tramos.forEach(t => {
        if (t.desde > cursor + 1e-6)
            paradas.push(`transparent ${pct(cursor)} ${pct(t.desde)}`);
        paradas.push(`var(--c-${t.color}) ${pct(t.desde)} ${pct(t.hasta)}`);
        cursor = t.hasta;
    });
    return `linear-gradient(90deg, ${paradas.join(', ')})`;
}
function _escribirResumen(texto) {
    const el = $('linea-resumen-sr');
    if (el && el.textContent !== texto)
        el.textContent = texto;
}
function _resumenLinea(L) {
    const salida = `Salida ${L.cerrado ? '' : 'estimada '}${L.horaSalida}.`;
    return `Entrada ${L.horaEntrada}. ${salida}${L.hayBanda ? ` Salida con buffer ${L.horaBuffer}.` : ''}`;
}
function _reiniciarEntrada() {
    const et = $('linea-et-entrada');
    if (!et)
        return;
    delete et.dataset.arriba;
    et.classList.remove('linea-etiqueta--entrada-arriba');
}
let _ultimo = null;
function _dibujar({ vista, pista, fill, conLinea, conSemana }) {
    if (!conLinea)
        _reiniciarEntrada();
    if (conSemana)
        _renderSemana(vista, pista);
    let colorTramo = null;
    if (conLinea)
        colorTramo = _renderLinea(vista, pista, fill);
    _escribirResumen(conLinea ? _resumenLinea(vista.linea)
        : conSemana ? `Semana: ${(vista.hitosSemana ?? []).map(h => h.descripcion).join(', ')}.` : '');
    return colorTramo;
}
function render(args) {
    _ultimo = args.conLinea || args.conSemana ? args : null;
    return _dibujar(args);
}
function redibujar() {
    if (_ultimo)
        _dibujar(_ultimo);
}
export const BarraHitos = {
    desplegarADerecha,
    render,
    redibujar,
    escalaLinea: _escalaLinea,
    gradienteSemana: _gradienteSemana
};
