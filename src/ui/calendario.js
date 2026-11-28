import { Preferencias } from '../core/preferencias.js';
import { STORAGE_KEYS } from '../core/constantes.js';
import { $, esPunteroFino, esEscritorio } from '../core/dom.js';
import { TiempoUtils } from '../core/tiempo-utils.js';
import { Movimiento } from '../core/movimiento.js';
import { EventosApp } from '../core/eventos.js';
import { Almacenamiento } from '../core/almacenamiento.js';
import { TiposRegistro } from '../services/tipos-registro.js';
import { SaldoSemanal } from '../services/saldo-semanal.js';
import { html, icono, montar } from '../core/html.js';
import { Compensatorios } from '../services/compensatorios.js';
import { EstadoApp } from '../services/estado-app.js';
import { registrarSwipe } from './gestos.js';
import { Animaciones } from './animaciones.js';
import { CalendarioPopups } from './calendario-popups.js';
import { DiasHabiles } from '../services/dias-habiles.js';
import { Filtros } from '../services/filtros.js';
const { _animarMutacion, _animarSlideElemento, _flashElemento, DUR_CALENDARIO, _crearFantasmaSiVisible, _aArray, _estaColapsado, _durSiAnima } = Animaciones;
const GUARD_SELECTOR_MESES_MS = 4000;
let _selectorMesesAbiertoEn = 0;
function _selectorMesesProtegido() {
    return Date.now() - _selectorMesesAbiertoEn < GUARD_SELECTOR_MESES_MS;
}
const CIERRE_SELECTOR_INACTIVO_MS = 15000;
const EVENTOS_ACTIVIDAD_SELECTOR = ['pointerdown', 'pointermove', 'wheel', 'touchstart', 'scroll', 'keydown'];
let _timerCierreSelector = null;
function _cancelarCierreSelector() {
    if (_timerCierreSelector !== null)
        clearTimeout(_timerCierreSelector);
    _timerCierreSelector = null;
}
function _programarCierreSelector() {
    _cancelarCierreSelector();
    _timerCierreSelector = setTimeout(() => _cerrarSelectorMeses(), CIERRE_SELECTOR_INACTIVO_MS);
}
function selectorMesesAbierto() {
    const selector = $('calendario-selector-meses');
    return !!selector && !selector.classList.contains('hidden');
}
function _mostrarSelectorMeses(abierto, { selector, grid, navBotones }) {
    selector?.classList.toggle('hidden', !abierto);
    grid?.classList.toggle('hidden', abierto);
    navBotones?.classList.toggle('hidden', abierto);
}
function _cerrarSelectorMeses(idResaltar = null) {
    _cancelarCierreSelector();
    const grid = $('calendario-grid');
    const selector = $('calendario-selector-meses');
    const navBotones = $('calendario-nav-botones');
    _animarMutacion([selector, grid], () => {
        _mostrarSelectorMeses(false, { selector, grid, navBotones });
        _renderizarCalendario(idResaltar);
    });
}
function abrirSelectorMesesCalendario() {
    const grid = $('calendario-grid');
    const selector = $('calendario-selector-meses');
    const navBotones = $('calendario-nav-botones');
    const titulo = $('calendario-titulo-mes');
    if (selectorMesesAbierto()) {
        _cerrarSelectorMeses();
        return;
    }
    const mesesOrdenados = [...new Set(EstadoApp.registros().map(r => TiempoUtils.claveMes(r.fecha)))].sort().reverse();
    selector.replaceChildren();
    if (mesesOrdenados.length === 0) {
        const emptyEl = Object.assign(document.createElement('div'), {
            className: 'empty-state empty-state--calendario',
            textContent: 'No hay registros'
        });
        selector.appendChild(emptyEl);
    }
    else {
        const hoy = new Date();
        const anioActual = _calendarioMes ? _calendarioMes.anio : hoy.getFullYear();
        const mesActual = _calendarioMes ? _calendarioMes.mes : hoy.getMonth();
        TiempoUtils.agruparMesesPorAnio(mesesOrdenados).forEach((meses, anioStr) => {
            const separador = Object.assign(document.createElement('div'), {
                className: 'selector-meses-anio-header',
                textContent: anioStr
            });
            selector.appendChild(separador);
            meses.forEach(mesAnio => {
                const { anio, mes: mesNum } = TiempoUtils.partesClaveMes(mesAnio);
                const mes = mesNum - 1;
                const btn = Object.assign(document.createElement('button'), {
                    className: 'btn-mes-calendario',
                    textContent: TiempoUtils.nombreMesCapitalizado(mesAnio)
                });
                if (anio === anioActual && mes === mesActual)
                    btn.classList.add('activo');
                btn.onclick = (e) => { e.stopPropagation(); _calendarioMes = { anio, mes }; _cerrarSelectorMeses(); };
                selector.appendChild(btn);
            });
        });
    }
    selector.style.height = grid.getBoundingClientRect().height + 'px';
    _animarMutacion([grid, selector], () => {
        _mostrarSelectorMeses(true, { selector, grid, navBotones });
        montar(titulo, html `${icono('#icon-back')} Volver`);
    });
    _selectorMesesAbiertoEn = Date.now();
    _programarCierreSelector();
}
function _activarVistaCalendarioHistorico() {
    if (!_vistaHistoricoCalendario)
        return;
    const lista = $('lista-registros');
    const cal = $('vista-calendario-historico');
    const btnFiltro = $('btn-filtro');
    if (lista)
        lista.classList.add('hidden');
    if (cal)
        cal.classList.remove('hidden');
    if (btnFiltro)
        btnFiltro.disabled = false;
    _renderizarCalendario();
}
let _calendarioMes = null;
let _fechaDibujado = null;
function _crearCeldaDia({ fecha, dia, clase, esHoy, reg, esNuevo, conComentario, asignaciones }) {
    const cell = document.createElement('div');
    let clases = `calendario-dia ${clase}`;
    if (esHoy)
        clases += ' hoy';
    if (clase === 'dia-sin-registro' && !DiasHabiles.esDiaLaboral(fecha))
        clases += ' no-laborable';
    if (esNuevo) {
        clases += ' nuevo-registro-animacion';
        cell.addEventListener('animationend', () => cell.classList.remove('nuevo-registro-animacion'), { once: true });
    }
    if (reg)
        clases += ' con-registro cursor-pointer';
    if (conComentario)
        clases += ' tiene-comentario';
    cell.className = clases;
    cell.textContent = String(dia);
    cell.dataset.dia = fecha;
    if (reg) {
        cell.dataset.regId = reg.id;
        cell.addEventListener('click', (e) => CalendarioPopups.onclickDia(e, reg.id, asignaciones));
        cell.addEventListener('mouseenter', (e) => CalendarioPopups.hoverDia(e, reg.id, asignaciones));
        cell.addEventListener('mouseleave', (e) => CalendarioPopups.cerrarHoverDia(e));
    }
    else if (clase === 'dia-sin-registro') {
        cell.classList.add('cursor-pointer');
        cell.dataset.fecha = fecha;
        cell.addEventListener('click', (e) => CalendarioPopups.diaSinRegistro(e, fecha));
    }
    return cell;
}
function _bandasSemanaActual(anio, mes, offsetInicio, diasDelMes) {
    const { inicio: semIni, fin: semFin } = TiempoUtils.obtenerSemanaRangoActual();
    const esLaborable = (f) => DiasHabiles.esDiaLaboral(f);
    const fechaDeDia = (d) => TiempoUtils.formatearFechaLocal(new Date(anio, mes, d));
    const segmentosSemana = [];
    for (let d = 1; d <= diasDelMes; d++) {
        const f = TiempoUtils.fechaISO(anio, mes, d);
        if (f < semIni || f > semFin || !esLaborable(f))
            continue;
        const idx = offsetInicio + d - 1;
        const fila = 2 + Math.floor(idx / 7);
        const col = 1 + (idx % 7);
        const ultimo = segmentosSemana[segmentosSemana.length - 1];
        if (ultimo && ultimo.fila === fila && ultimo.hasta === col - 1) {
            ultimo.hasta = col;
            ultimo.diaFin = d;
        }
        else {
            segmentosSemana.push({ fila, desde: col, hasta: col, diaIni: d, diaFin: d });
        }
    }
    return segmentosSemana.map(seg => {
        const banda = document.createElement('div');
        banda.className = 'calendario-semana-actual';
        if (seg.desde === 1 && esLaborable(fechaDeDia(seg.diaIni - 1)))
            banda.classList.add('abierta-izq');
        if (seg.hasta === 7 && esLaborable(fechaDeDia(seg.diaFin + 1)))
            banda.classList.add('abierta-der');
        banda.setAttribute('aria-hidden', 'true');
        banda.style.gridArea = `${seg.fila} / ${seg.desde} / ${seg.fila + 1} / ${seg.hasta + 1}`;
        return banda;
    });
}
function _renderizarCalendario(idResaltar = null, asignacionesPrecalculadas = null) {
    const grid = $('calendario-grid');
    const titulo = $('calendario-titulo-mes');
    if (!grid)
        return;
    if (grid.parentNode) {
        registrarSwipe(grid.parentNode, dir => navegarCalendario(dir));
    }
    else {
        registrarSwipe(grid, dir => navegarCalendario(dir));
    }
    CalendarioPopups.registrarLongPressSemana(grid);
    _fechaDibujado = TiempoUtils.obtenerFechaHoy();
    const hoy = new Date();
    const anio = _calendarioMes ? _calendarioMes.anio : hoy.getFullYear();
    const mes = _calendarioMes ? _calendarioMes.mes : hoy.getMonth();
    if (titulo)
        titulo.textContent = `${TiempoUtils.nombreMesPorIndice(mes)} ${anio}`;
    const registrosFiltrados = Filtros.obtenerRegistrosFiltrados();
    const todosLosRegistros = EstadoApp.registros();
    const regsPorFecha = Object.fromEntries(registrosFiltrados.map(r => [r.fecha, r]));
    const todosRegsPorFecha = Object.fromEntries(todosLosRegistros.map(r => [r.fecha, r]));
    const filtroActivo = registrosFiltrados.length !== todosLosRegistros.length;
    const asignacionesCompensatorio = asignacionesPrecalculadas || Compensatorios.calcularAsignacionesCompensatorio();
    const claveMes = TiempoUtils.claveMesDe(anio, mes);
    const notasDelMes = TiposRegistro.mapaNotasPorRegistro(todosLosRegistros.filter(r => r.fecha.startsWith(claveMes)));
    const claseDelDia = (fecha) => {
        const r = regsPorFecha[fecha];
        if (!r && filtroActivo && todosRegsPorFecha[fecha])
            return 'dia-filtrado';
        if (!r)
            return 'dia-sin-registro';
        const { estado, tipo } = SaldoSemanal.estadoDeRegistro(r, asignacionesCompensatorio);
        if (estado === 'especial')
            return `dia-especial-${tipo?.color}`;
        if (estado === 'en-curso')
            return 'dia-en-curso';
        if (estado === 'cubierto')
            return 'dia-cubierto';
        if (estado === 'incompleto' || estado === 'sin-datos')
            return 'dia-incompleto';
        return 'dia-normal';
    };
    const diasNombre = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const primerDia = new Date(anio, mes, 1);
    const ultimoDia = new Date(anio, mes + 1, 0);
    const frag = document.createDocumentFragment();
    diasNombre.forEach(d => {
        const cell = document.createElement('div');
        cell.className = 'calendario-dia-nombre';
        cell.textContent = d;
        frag.appendChild(cell);
    });
    const offsetInicio = primerDia.getDay();
    for (let i = 0; i < offsetInicio; i++) {
        const vacio = document.createElement('div');
        vacio.className = 'calendario-dia vacio';
        frag.appendChild(vacio);
    }
    for (let dia = 1; dia <= ultimoDia.getDate(); dia++) {
        const fecha = TiempoUtils.fechaISO(anio, mes, dia);
        const clase = claseDelDia(fecha);
        const esHoy = anio === hoy.getFullYear() && mes === hoy.getMonth() && dia === hoy.getDate();
        const reg = regsPorFecha[fecha];
        const idsNuevos = _aArray(idResaltar);
        const esNuevo = reg && idsNuevos.includes(reg.id);
        frag.appendChild(_crearCeldaDia({ fecha, dia, clase, esHoy, reg, esNuevo, conComentario: !!reg && notasDelMes.has(reg.id), asignaciones: asignacionesCompensatorio }));
    }
    _bandasSemanaActual(anio, mes, offsetInicio, ultimoDia.getDate()).forEach(banda => frag.appendChild(banda));
    grid.classList.toggle('calendario-filtro-activo', filtroActivo);
    if (idResaltar) {
        const idsAnimados = _aArray(idResaltar).map(String);
        (grid.querySelectorAll('.calendario-dia[data-reg-id]')).forEach(celdaVieja => {
            if (idsAnimados.includes(celdaVieja.dataset.regId ?? ''))
                _crearFantasmaSiVisible(celdaVieja);
        });
    }
    grid.replaceChildren();
    grid.appendChild(frag);
}
const ENTRADA_PASO_MS = 25;
const ENTRADA_TOTAL_MAX_MS = 350;
function _limpiarEntradaCalendario(grid) {
    grid.style.removeProperty('--cal-n');
    grid.style.removeProperty('--cal-paso');
    grid.querySelectorAll('.cal-entrada, .cal-entrada-remate')
        .forEach(c => c.classList.remove('cal-entrada', 'cal-entrada-remate'));
}
let _entradaInicialMs = 0;
function animarEntradaInicial() {
    const grid = $('calendario-grid');
    if (!grid || Movimiento.reducido() || !grid.offsetParent || _estaColapsado(grid))
        return;
    const celdas = (grid.querySelectorAll('.calendario-dia[data-reg-id]'));
    if (!celdas.length)
        return;
    const paso = Math.min(ENTRADA_PASO_MS, Math.floor(ENTRADA_TOTAL_MAX_MS / celdas.length));
    grid.style.setProperty('--cal-n', String(celdas.length));
    grid.style.setProperty('--cal-paso', paso + 'ms');
    celdas.forEach((celda, i) => {
        const num = document.createElement('span');
        num.className = 'calendario-dia-num';
        num.textContent = celda.textContent;
        celda.replaceChildren(num);
        celda.style.setProperty('--i', String(i));
        celda.classList.add('cal-entrada');
    });
    const hoy = (grid.querySelector('.calendario-dia.hoy:not([data-reg-id])'));
    if (hoy) {
        const antes = Array.from(celdas).filter(c => c.compareDocumentPosition(hoy) & Node.DOCUMENT_POSITION_FOLLOWING).length;
        hoy.style.setProperty('--i', String(antes));
        hoy.classList.add('cal-entrada-remate');
    }
    const total = _durSiAnima('--dur-cal-espera') + celdas.length * paso
        + _durSiAnima('--dur-cal-entrada') + _durSiAnima('--dur-anim') + 100;
    _entradaInicialMs = total;
    setTimeout(() => _limpiarEntradaCalendario(grid), total);
}
function destellarHoyAlCargar() {
    const grid = $('calendario-grid');
    if (!esEscritorio())
        return;
    if (!grid || !grid.offsetParent || _estaColapsado(grid))
        return;
    setTimeout(_flashDiaHoyCalendario, _entradaInicialMs + 150);
}
let _vistaHistoricoCalendario = false;
function toggleVistaHistorico() {
    _vistaHistoricoCalendario = !_vistaHistoricoCalendario;
    Almacenamiento.setItem(STORAGE_KEYS.VISTA_HISTORICO_CAL, _vistaHistoricoCalendario);
    EventosApp.emit('historico:vista');
    const lista = $('lista-registros');
    const cal = $('vista-calendario-historico');
    if (lista) {
        lista.querySelectorAll('.nuevo-registro-animacion').forEach(el => el.classList.remove('nuevo-registro-animacion'));
    }
    if (cal) {
        cal.querySelectorAll('.nuevo-registro-animacion').forEach(el => el.classList.remove('nuevo-registro-animacion'));
    }
    const btnFiltro = $('btn-filtro');
    const saliente = _vistaHistoricoCalendario ? lista : cal;
    const entrante = _vistaHistoricoCalendario ? cal : lista;
    _animarMutacion([saliente, entrante], () => {
        if (saliente) {
            saliente.classList.add('hidden');
        }
        if (entrante) {
            entrante.classList.remove('hidden');
        }
        if (btnFiltro)
            btnFiltro.disabled = false;
        if (_vistaHistoricoCalendario)
            _renderizarCalendario();
    });
    const selector = $('calendario-selector-meses');
    const grid = $('calendario-grid');
    const navBotones = $('calendario-nav-botones');
    if (selectorMesesAbierto()) {
        _cancelarCierreSelector();
        _mostrarSelectorMeses(false, { selector, grid, navBotones });
    }
}
function _animarCalendario(delta, renderFn) {
    _animarSlideElemento($('calendario-grid'), delta, renderFn);
}
function navegarCalendario(delta) {
    CalendarioPopups.cerrar();
    const hoy = new Date();
    const base = _calendarioMes || { anio: hoy.getFullYear(), mes: hoy.getMonth() };
    let nuevoMes = base.mes + delta;
    let nuevoAnio = base.anio;
    if (nuevoMes > 11) {
        nuevoMes = 0;
        nuevoAnio++;
    }
    if (nuevoMes < 0) {
        nuevoMes = 11;
        nuevoAnio--;
    }
    _calendarioMes = { anio: nuevoAnio, mes: nuevoMes };
    _animarCalendario(delta, () => _renderizarCalendario());
}
function _flashDiaHoyCalendario() {
    const el = document.querySelector('#calendario-grid .calendario-dia.hoy');
    _flashElemento(el, 'destello-hoy');
}
function irHoyCalendario() {
    const hoy = new Date();
    if (_calendarioMes === null ||
        (_calendarioMes.anio === hoy.getFullYear() && _calendarioMes.mes === hoy.getMonth())) {
        _flashDiaHoyCalendario();
        return;
    }
    const base = _calendarioMes;
    const delta = (base.anio * 12 + base.mes) > (hoy.getFullYear() * 12 + hoy.getMonth()) ? -1 : 1;
    _calendarioMes = null;
    _animarCalendario(delta, () => _renderizarCalendario());
    setTimeout(_flashDiaHoyCalendario, DUR_CALENDARIO() + 20);
}
const RUEDA_UMBRAL_PX = 40;
const RUEDA_PAUSA_TRACKPAD_MS = 120;
const RUEDA_COOLDOWN_EXTRA_MS = 60;
const RUEDA_LINEA_PX = 33;
let _ruedaHabilitada = null;
EventosApp.on('config:rueda-calendario', () => { _ruedaHabilitada = null; });
function _ruedaActiva() {
    _ruedaHabilitada ??= Preferencias.RUEDA_CALENDARIO.get();
    return _ruedaHabilitada;
}
function _registrarRuedaCalendario(grid) {
    const contenedor = grid?.parentNode;
    if (!contenedor || contenedor.dataset.ruedaInit)
        return;
    contenedor.dataset.ruedaInit = '1';
    let acumulado = 0;
    let bloqueadoHasta = 0;
    let zona = null;
    let timerReset = null;
    const dentroDeZona = (x, y) => zona && x >= zona.left && x <= zona.right && y >= zona.top && y <= zona.bottom;
    const esPC = esPunteroFino;
    contenedor.addEventListener('wheel', (e) => {
        if (e.ctrlKey || e.metaKey)
            return;
        if (!esPC())
            return;
        const conAlt = e.altKey;
        if (!conAlt && !_ruedaActiva())
            return;
        const ahora = performance.now();
        const bloqueado = ahora < bloqueadoHasta;
        const animando = grid.offsetParent === null;
        const sobreDias = conAlt || ((bloqueado || animando)
            ? dentroDeZona(e.clientX, e.clientY)
            : !!e.target.closest?.('#calendario-grid'));
        if (!sobreDias)
            return;
        e.preventDefault();
        const factor = e.deltaMode === 1 ? RUEDA_LINEA_PX : e.deltaMode === 2 ? 400 : 1;
        const dx = e.deltaX * factor, dy = e.deltaY * factor;
        const delta = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
        if (!delta)
            return;
        const esTrackpad = Math.abs(delta) < 50;
        if (bloqueado) {
            if (esTrackpad)
                bloqueadoHasta = Math.max(bloqueadoHasta, ahora + RUEDA_PAUSA_TRACKPAD_MS);
            return;
        }
        if (acumulado && Math.sign(acumulado) !== Math.sign(delta))
            acumulado = 0;
        acumulado += delta;
        clearTimeout(timerReset);
        timerReset = setTimeout(() => { acumulado = 0; }, 200);
        if (Math.abs(acumulado) < RUEDA_UMBRAL_PX)
            return;
        const dir = acumulado > 0 ? 1 : -1;
        acumulado = 0;
        if (!animando)
            zona = grid.getBoundingClientRect();
        if (esTrackpad)
            bloqueadoHasta = ahora + DUR_CALENDARIO() + RUEDA_COOLDOWN_EXTRA_MS;
        navegarCalendario(dir);
    }, { passive: false });
}
function bindEventos() {
    $('calendario-titulo-mes')?.addEventListener('click', () => abrirSelectorMesesCalendario());
    document.querySelector('.btn-hoy-calendario')?.addEventListener('click', () => irHoyCalendario());
    const navBotones = $('calendario-nav-botones');
    if (navBotones) {
        const navBtns = navBotones.querySelectorAll('button:not(.btn-hoy-calendario)');
        if (navBtns[0])
            navBtns[0].addEventListener('click', () => navegarCalendario(-1));
        if (navBtns[1])
            navBtns[1].addEventListener('click', () => navegarCalendario(1));
    }
    _registrarRuedaCalendario($('calendario-grid'));
    const selector = $('calendario-selector-meses');
    EVENTOS_ACTIVIDAD_SELECTOR.forEach(tipo => selector?.addEventListener(tipo, () => {
        if (_timerCierreSelector !== null)
            _programarCierreSelector();
    }, { passive: true }));
}
export const Calendario = {
    bindEventos,
    _cerrarSelectorMeses,
    _selectorMesesProtegido,
    selectorMesesAbierto,
    _activarVistaCalendarioHistorico,
    _renderizarCalendario,
    _dibujadoOtroDia: () => _fechaDibujado !== TiempoUtils.obtenerFechaHoy(),
    animarEntradaInicial,
    destellarHoyAlCargar,
    toggleVistaHistorico,
    getVistaHistoricoCalendario: () => _vistaHistoricoCalendario,
    setVistaHistoricoCalendario: (v) => { _vistaHistoricoCalendario = v; }
};
