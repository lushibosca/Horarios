import { TarjetaFondos } from './tarjeta-fondos.js';
import { TarjetaTiempoFuera } from './tarjeta-tiempo-fuera.js';
import { TarjetaLote } from './tarjeta-lote.js';
import { STORAGE_KEYS, MARGEN_HORAS } from '../core/constantes.js';
import { $, superaUnaLinea, alClic } from '../core/dom.js';
import { TiempoUtils } from '../core/tiempo-utils.js';
import { TiposRegistro } from '../services/tipos-registro.js';
import { Almacenamiento } from '../core/almacenamiento.js';
import { BarraHitos } from './barra-hitos.js';
import { Animaciones } from './animaciones.js';
import { TarjetaFichajeVista } from './tarjeta-fichaje-vista.js';
import { EstadoTarjeta } from '../services/estado-tarjeta.js';
import { TiempoFuera } from '../services/tiempo-fuera.js';
import { Calendario } from './calendario.js';
import { Historico } from './historico.js';
import { Estadisticas } from './estadisticas.js';
import { Compensatorios } from '../services/compensatorios.js';
import { EstadoApp } from '../services/estado-app.js';
import { esHtmlSeguro, montar } from '../core/html.js';
import { CicloStats } from './tarjeta-ciclo-stats.js';
import { FocoHitos } from './foco-hitos.js';
import { HoverBarra } from './hover-barra.js';
import { TarjetaEstilos } from './tarjeta-estilos.js';
import { EstiloTarjeta } from '../core/estilo-tarjeta.js';
const { _renderConFirma, _conRendersSinAnimar, _rendersSinAnimarActivos, _animarFadeSwap, _animarMutacion, _animarConteo, _conteoEnCurso, _cancelarConteo, _durSiAnima } = Animaciones;
const { _cantidadHoras, _cantidadHorasCorta, _modoTextoStats, _hintIntegradoActivo, _estiloPropioActivo, _descHitosEnNumero, _cicloAutoActivo } = TarjetaFichajeVista;
const { setProgressBarColor, actualizarFondoCard } = TarjetaFondos;
const { _formatearMinutosCorto, _obtenerOCrearLabelTF, _quitarLabelTF, actualizarEstadoBotonTimerMain, toggleTimerBreakMain } = TarjetaTiempoFuera;
const { pegarHoraActual, limpiarCampo, toggleModoLote, ejecutarAccionRegistro, actualizarBotonLote, toggleFormulario, alternarFechaActual } = TarjetaLote;
let _timerAutoVista = null;
let _retencionAyer = null;
const _RETENCION_AYER_MS = 4000;
function _cancelarRetencionAyer() {
    if (!_retencionAyer)
        return;
    clearTimeout(_retencionAyer.timer);
    _retencionAyer = null;
}
function _retenerRegistroAyer(id) {
    _cancelarRetencionAyer();
    if (id === null)
        return;
    _retencionAyer = {
        id,
        timer: setTimeout(() => { _retencionAyer = null; actualizarUI(null, false, true); }, _RETENCION_AYER_MS),
    };
}
function _registroRetenidoAyer(registros, regHoy) {
    if (!_retencionAyer)
        return null;
    const reg = registros.find(r => r.id === _retencionAyer?.id);
    if (regHoy?.entrada || !reg?.salida) {
        _cancelarRetencionAyer();
        return null;
    }
    return reg;
}
function _calcularEstadoCard(asignacionesPrecalculadas = null) {
    return EstadoTarjeta.calcularEstadoCard({
        asignacionesPrecalculadas,
        resolverRetenido: _registroRetenidoAyer
    });
}
const _COLORES_BORDE = ['blue', 'green', 'red', 'purple', 'orange', 'gold', 'transparent'];
function _renderTitulo(vista, sinAnimar = false, est = null) {
    const el = $('stats-titulo');
    const aplicarExtra = () => _actualizarTiempoFueraConsolidado(el, est);
    _renderConFirma(el, vista.titulo, aplicarExtra, { forzar: sinAnimar });
}
function _actualizarTiempoFueraConsolidado(el, est) {
    if (!el)
        return;
    const regHoy = est?.regVigente;
    const mostrar = !!regHoy && EstadoApp.vistaActual() !== 'semana'
        && !TiempoFuera.corriendo()
        && TiposRegistro.tieneTiempoFuera(regHoy);
    if (!mostrar) {
        _quitarLabelTF(el);
        return;
    }
    const minutos = TiempoUtils.horaAMinutos(regHoy.tiempoFuera);
    if (!minutos) {
        _quitarLabelTF(el);
        return;
    }
    const label = _obtenerOCrearLabelTF(el);
    const textEl = label.querySelector('.break-counter-label-text');
    const texto = _formatearMinutosCorto(minutos);
    if (textEl) {
        textEl.textContent = texto;
    }
    else {
        label.textContent = texto;
    }
    label.title = 'Tiempo fuera registrado hoy';
}
let _statsActual = '';
function _ajustarStatsAlAncho(vista) {
    vista.statsLargo ??= vista.stats;
    vista.stats = vista.statsLargo;
    vista.statsAjustado = false;
    const el = $('stats-semana');
    const ancho = el?.clientWidth;
    if (!vista.statsCorto || !el?.parentElement || !(ancho > 0))
        return;
    const sonda = document.createElement('div');
    sonda.className = 'stats-number';
    Object.assign(sonda.style, { position: 'absolute', visibility: 'hidden', pointerEvents: 'none', width: `${ancho}px`, minHeight: '0' });
    sonda.textContent = vista.statsLargo;
    el.parentElement.appendChild(sonda);
    const entra = !superaUnaLinea(sonda, sonda.getBoundingClientRect().height);
    sonda.remove();
    if (!entra) {
        vista.stats = vista.statsCorto;
        vista.statsAjustado = true;
    }
}
let _statsVista = null;
let _statsEst = null;
function _renderStats(vista, est, conteo = null) {
    const el = $('stats-semana');
    if (!el)
        return;
    _statsActual = vista.stats;
    const esDiaria = EstadoApp.vistaActual() !== 'semana';
    const regHoy = est.regVigente;
    const esEspecial = !!est.tipoEspecialHoy;
    const entradaHoy = (esDiaria && regHoy && regHoy.entrada && !esEspecial) ? regHoy.entrada : '';
    const salidaHoy = (esDiaria && regHoy && regHoy.salida && !esEspecial) ? regHoy.salida : '';
    const tiempoFueraHoy = (esDiaria && regHoy && TiposRegistro.tieneTiempoFuera(regHoy) && !esEspecial) ? regHoy.tiempoFuera : '';
    const linea = _hintIntegradoActivo() && esDiaria && !esEspecial ? vista.linea : null;
    const salidaEstimada = linea && !linea.cerrado ? linea.horaSalida : '';
    const salidaBanco = linea && !linea.cerrado && linea.hayBanda ? linea.horaBuffer : '';
    const nombreEnNumero = !!linea && _descHitosEnNumero();
    $('stats-card')?.classList.toggle('desc-en-numero', nombreEnNumero);
    CicloStats.actualizarDatos({ valorHoras: vista.stats, entrada: entradaHoy, salida: salidaHoy, tiempoFuera: tiempoFueraHoy, salidaEstimada, salidaBanco, hitosEnBarra: !!linea, nombreEnNumero });
    const fase = CicloStats.tomarFasePendiente();
    if (fase && _cicloAutoActivo() && CicloStats.iniciarEnFase(fase))
        return;
    if (!CicloStats.activo()) {
        if (conteo) {
            _animarConteo(el, conteo.texto);
        }
        else if (_conteoEnCurso(el) === vista.stats) {
            return;
        }
        else {
            _cancelarConteo(el);
            el.textContent = vista.stats;
        }
    }
}
function _renderBarra(vista, desdeCero = false) {
    const el = $('progress-bar');
    if (!el)
        return;
    const card = $('stats-card');
    const punto = $('progress-punto');
    const pista = el.closest('.progress-pista');
    const esDiaria = EstadoApp.vistaActual() !== 'semana';
    const conLinea = !!(_hintIntegradoActivo() && esDiaria && vista.linea && pista);
    const conSemana = !!(_hintIntegradoActivo() && !esDiaria && vista.tramosSemana?.length && vista.anchoBarra > 0 && pista);
    pista?.classList.toggle('con-linea', conLinea || conSemana);
    pista?.classList.toggle('linea-semanal', conSemana);
    pista?.classList.toggle('reserva-linea', _hintIntegradoActivo());
    const anchoBarra = conLinea ? BarraHitos.escalaLinea(vista.linea)(vista.linea.ahoraRel) : vista.anchoBarra;
    const dur = desdeCero && card ? _durSiAnima('--dur-conteo') : 0;
    if (dur > 1) {
        card.classList.add('conteo-inicial');
        el.style.width = '0%';
        if (punto)
            punto.style.left = '0%';
        void el.offsetWidth;
        TiempoUtils.esperar(dur + 100).then(() => card.classList.remove('conteo-inicial'));
    }
    el.style.width = `${anchoBarra}%`;
    el.style.backgroundImage = conSemana ? BarraHitos.gradienteSemana(vista.tramosSemana, vista.anchoBarra / 100) : '';
    el.style.backgroundColor = conSemana ? 'transparent' : '';
    if (punto) {
        punto.style.left = `${anchoBarra}%`;
        const esVisible = (vista.estadoFondo === 'en_curso' || !!vista.cerrado) && anchoBarra > 0;
        punto.classList.toggle('visible', esVisible);
        punto.classList.toggle('cerrado', !!vista.cerrado);
        punto.dataset.color = conSemana ? vista.colorFinSemana : vista.cerrado ? (vista.colorCierre ?? vista.colorBarra) : vista.colorBarra;
        el.style.setProperty('--color-remate', `var(--c-${punto.dataset.color})`);
        el.style.setProperty('--color-barra', `var(--c-${vista.colorBarra})`);
    }
    const inicio = $('progress-punto-inicio');
    if (inicio && punto) {
        inicio.classList.toggle('visible', punto.classList.contains('visible'));
        inicio.classList.add('cerrado');
        inicio.dataset.color = conSemana ? vista.colorInicioSemana : (conLinea && !vista.cerrado ? 'blue' : vista.colorBarra);
    }
    const enProgreso = esDiaria && vista.colorBarra === 'green' && vista.estadoFondo === 'en_curso';
    setProgressBarColor(el, vista.colorBarra, vista.colorBorde, enProgreso);
    card?.classList.remove('desc-en-numero');
    const colorTramo = BarraHitos.render({ vista, pista: (pista), fill: el, conLinea, conSemana });
    card?.classList.toggle('desc-en-numero', conLinea && _descHitosEnNumero());
    if (colorTramo && punto && !vista.cerrado)
        punto.dataset.color = colorTramo(anchoBarra);
    el.classList.toggle('con-remate', !conLinea && !conSemana && vista.estadoFondo === 'en_curso' && !!punto && punto.classList.contains('visible'));
    HoverBarra.actualizarDatos(conSemana ? { hitos: vista.hitosSemana ?? [], fin: vista.anchoBarra / 100 } : null);
}
let _mensajeActual = null;
function _renderMensaje(vista = _mensajeActual) {
    const el = $('stats-mensaje');
    if (!el || !vista)
        return;
    _mensajeActual = vista;
    el.classList.toggle('hidden', !vista.mostrarMensaje);
    el.textContent = vista.mensaje;
    if (!vista.mostrarMensaje || !vista.mensajeCorto || vista.mensajeCorto === vista.mensaje)
        return;
    if (superaUnaLinea(el, el.scrollHeight))
        el.textContent = vista.mensajeCorto;
}
function _renderCard(vista) {
    const card = $('stats-card');
    if (!card)
        return;
    card.classList.remove(..._COLORES_BORDE.map(c => `border-${c}`));
    card.classList.add(`border-${vista.colorBorde}`);
    actualizarFondoCard(vista.estadoFondo, vista.estadoFondoColor ?? null);
}
function _marcarEstiloPropio(vista) {
    const propio = _estiloPropioActivo() && !!vista.resumen;
    $('stats-card')?.classList.toggle('estilo-propio', propio);
    $('stats-card-content')?.classList.toggle('estilo-propio', propio);
    return propio;
}
function _renderEstilo(vista, est, conteo = null, cargaInicial = false) {
    const propio = _marcarEstiloPropio(vista);
    const resumenSemana = () => (EstadoApp.vistaActual() === 'semana' ? vista : TarjetaFichajeVista.derivarVistaSemana(est)).resumen;
    TarjetaEstilos.actualizar(propio ? vista.resumen : null, { conteoInicial: !!conteo, cargaInicial, duracion: _durSiAnima('--dur-conteo'), resumenSemana });
}
let _estiloDibujado = null;
function _alturaCard() {
    const card = $('stats-card');
    return card && _estiloDibujado !== null ? card.offsetHeight : 0;
}
function _animarAlturaCard(antes) {
    const card = $('stats-card');
    if (!card || !(antes > 0))
        return;
    const dur = _durSiAnima('--dur-collapse', card);
    card.style.height = '';
    const despues = card.offsetHeight;
    if (!(dur > 1) || Math.abs(despues - antes) < 2)
        return;
    card.style.transition = 'none';
    card.style.height = `${antes}px`;
    void card.offsetHeight;
    card.style.transition = '';
    card.style.height = `${despues}px`;
    const terminar = () => { card.style.height = ''; };
    card.addEventListener('transitionend', function alTerminar(e) {
        if (e.target !== card || e.propertyName !== 'height')
            return;
        card.removeEventListener('transitionend', alTerminar);
        terminar();
    });
    setTimeout(terminar, dur + 100);
}
function _renderHint(vista) {
    const el = $('toggle-hint');
    if (!el)
        return;
    if (_hintIntegradoActivo()) {
        el.textContent = vista.aviso || '';
        return;
    }
    if (esHtmlSeguro(vista.hint))
        montar(el, vista.hint);
    else
        el.textContent = vista.hint;
}
let _bufferActual = null;
function _dibujarBuffer(est, corto) {
    const el = $('stats-buffer');
    if (!el)
        return;
    el.replaceChildren();
    const { bufferSemanal, horasDiarias, semanaAbierta } = est;
    if (horasDiarias > 0 && Math.abs(bufferSemanal) > MARGEN_HORAS && semanaAbierta) {
        const esPositivo = bufferSemanal > 0;
        const claseColor = esPositivo ? 'positivo' : 'negativo';
        const punto = document.createElement('span');
        punto.className = `buffer-semanal-punto ${claseColor}`;
        const span = document.createElement('span');
        span.className = `buffer-semanal-texto ${claseColor}`;
        const { texto: textoBuffer, singular } = (corto ? _cantidadHorasCorta : _cantidadHoras)(Math.abs(bufferSemanal));
        const adjetivo = esPositivo ? (singular ? 'extra' : 'extras') : (singular ? 'faltante' : 'faltantes');
        span.textContent = `${textoBuffer} ${adjetivo}`;
        span.insertBefore(punto, span.firstChild);
        const sufijo = document.createElement('span');
        sufijo.className = `buffer-semanal-texto buffer-semanal-sufijo ${claseColor}`;
        sufijo.textContent = 'esta semana';
        el.append(span, sufijo);
    }
}
function _renderBuffer(est = _bufferActual) {
    const el = $('stats-buffer');
    if (!el || !est)
        return;
    _bufferActual = est;
    _dibujarBuffer(est, false);
    if (el.scrollHeight > el.clientHeight + 1)
        _dibujarBuffer(est, true);
}
function _animarCambioCard(renderFn) {
    const els = [
        $('stats-semana'),
        $('stats-mensaje'),
        $('stats-buffer'),
        $('toggle-hint'),
        $('stats-estilo'),
    ];
    CicloStats.detener();
    _animarMutacion(els, renderFn);
}
function _planConteoInicial(vista, est) {
    const esSemana = EstadoApp.vistaActual() === 'semana';
    if (!esSemana) {
        const reg = est.regHoy;
        if (!reg || !reg.entrada || est.tipoEspecialHoy)
            return null;
    }
    const valor = esSemana ? est.totalSemana : est.tiempoHoy;
    if (!(valor > 0))
        return null;
    const { horas, minutos } = TiempoUtils.descomponerHorasDecimales(valor);
    const modo = vista.statsAjustado ? 'short' : _modoTextoStats();
    const texto = e => TiempoUtils.partesATexto(Math.round(horas * e), Math.round(minutos * e), modo, { horas, minutos });
    if (texto(1) !== vista.stats)
        return null;
    return { texto };
}
function actualizarUI(idNuevo = null, soloReloj = false, animarCard = false, sinAnimarTitulo = false, conteoInicial = false) {
    const alturaAntes = _alturaCard();
    const asignacionesCompensatorio = Compensatorios.calcularAsignacionesCompensatorio();
    if (!soloReloj)
        Historico.actualizarListaRegistros(EstadoApp.registros(), idNuevo, asignacionesCompensatorio);
    const est = _calcularEstadoCard(asignacionesCompensatorio);
    const vista = EstadoApp.vistaActual() === 'semana'
        ? TarjetaFichajeVista.derivarVistaSemana(est)
        : TarjetaFichajeVista.derivarVistaHoy(est);
    _ajustarStatsAlAncho(vista);
    _statsVista = vista;
    _statsEst = est;
    const conteo = conteoInicial ? _planConteoInicial(vista, est) : null;
    if (!TiempoFuera.corriendo()) {
        _renderTitulo(vista, sinAnimarTitulo, est);
    }
    _renderCard(vista);
    _estiloDibujado = EstiloTarjeta.actual();
    _marcarEstiloPropio(vista);
    _renderBarra(vista, !!conteo);
    Estadisticas._renderSelectorStats();
    actualizarEstadoBotonTimerMain(sinAnimarTitulo);
    if (TarjetaLote.getModoLoteActivo())
        actualizarBotonLote();
    if (Calendario.getVistaHistoricoCalendario()) {
        if (Calendario.selectorMesesAbierto()) {
            if (!soloReloj && !Calendario._selectorMesesProtegido())
                Calendario._cerrarSelectorMeses(idNuevo);
        }
        else if (!soloReloj || Calendario._dibujadoOtroDia()) {
            Calendario._renderizarCalendario(idNuevo, asignacionesCompensatorio);
        }
    }
    const debeAnimar = !_rendersSinAnimarActivos() && (animarCard || (idNuevo !== null && !soloReloj));
    const renderResto = () => {
        _renderStats(vista, est, conteo);
        _renderMensaje(vista);
        _renderHint(vista);
        _renderBuffer(est);
        _renderEstilo(vista, est, conteo, conteoInicial);
        _animarAlturaCard(alturaAntes);
    };
    if (debeAnimar) {
        _animarCambioCard(renderResto);
    }
    else {
        renderResto();
    }
}
function _cambiarConFundido(renderFn, antes = undefined) {
    if (_timerAutoVista) {
        clearTimeout(_timerAutoVista);
        _timerAutoVista = null;
    }
    const card = $('stats-card');
    const content = $('stats-card-content');
    if (card)
        card.classList.add('cambiando-vista');
    return _animarFadeSwap(content, async () => {
        antes?.();
        CicloStats.detener();
        const resultado = await _conRendersSinAnimar(renderFn);
        if (card)
            card.classList.remove('cambiando-vista');
        return resultado;
    });
}
function _forzarVista(nuevaVista, renderFn) {
    if (EstadoApp.vistaActual() === nuevaVista) {
        return Promise.resolve(renderFn());
    }
    return _cambiarConFundido(renderFn, () => {
        EstadoApp.setVistaActual(nuevaVista);
        Almacenamiento.setItem(STORAGE_KEYS.VISTA_ACTUAL, nuevaVista);
    });
}
function alternarVista() {
    const nuevaVista = EstadoApp.vistaActual() === 'semana' ? 'diaria' : 'semana';
    _forzarVista(nuevaVista, () => actualizarUI(null, true));
}
function bindEventos() {
    CicloStats.alCambiarFase(tipo => FocoHitos.enfocar(tipo));
    HoverBarra.conectarTextos({
        mostrar: (stats, mensaje) => {
            const num = $('stats-semana');
            if (num)
                Animaciones._animarTextoHover(num, () => { num.textContent = stats; });
            const msg = $('stats-mensaje');
            if (msg)
                Animaciones._animarTextoHover(msg, () => { msg.classList.remove('hidden'); msg.textContent = mensaje; });
        },
        restaurar: () => {
            const num = $('stats-semana');
            if (num && !CicloStats.activo())
                Animaciones._animarTextoHover(num, () => { num.textContent = _statsActual; });
            Animaciones._animarTextoHover($('stats-mensaje'), () => _renderMensaje());
        }
    });
    HoverBarra.bindEventos();
    (function () {
        if (!$('stats-card'))
            return;
        let resizeTimer = null;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                BarraHitos.redibujar();
                _renderMensaje();
                _renderBuffer();
                if (_statsVista && _statsEst) {
                    _ajustarStatsAlAncho(_statsVista);
                    _renderStats(_statsVista, _statsEst);
                }
            }, 200);
        });
    })();
    $('stats-card')?.addEventListener('click', (e) => {
        const enStatsNumber = (e.target).closest('#stats-semana');
        if (enStatsNumber && EstadoApp.vistaActual() !== 'semana' && !CicloStats.activo() && _cicloAutoActivo()) {
            const ciclado = CicloStats.iniciar(true);
            if (ciclado) {
                e.stopPropagation();
                return;
            }
        }
        alternarVista();
    });
    alClic({
        'btn-timer-main': () => toggleTimerBreakMain(),
        'btn-agregar': () => ejecutarAccionRegistro(),
        'icon-indicator-form': () => toggleFormulario(),
    });
    alClic({
        'btn-ir-modo-lote': () => toggleModoLote(),
        'btn-pegar-entrada': () => pegarHoraActual('entrada'),
        'btn-pegar-salida': () => pegarHoraActual('salida'),
    });
    $('lote-tipo')?.addEventListener('change', () => actualizarBotonLote());
    alClic({
        'btn-ir-modo-normal': () => toggleModoLote(),
        'btn-lote-desde': () => alternarFechaActual('lote-fecha-desde'),
        'btn-lote-hasta': () => alternarFechaActual('lote-fecha-hasta'),
    });
    alClic({
        'btn-edit-entrada': () => pegarHoraActual('edit-entrada'),
        'btn-edit-salida': () => pegarHoraActual('edit-salida'),
        'btn-edit-tf': () => limpiarCampo('edit-tiempo-fuera'),
        'btn-edit-notas': () => limpiarCampo('edit-notas'),
        'btn-grupo-desde': () => alternarFechaActual('edit-grupo-desde'),
        'btn-grupo-hasta': () => alternarFechaActual('edit-grupo-hasta'),
    });
}
export const TarjetaFichaje = {
    bindEventos,
    actualizarUI,
    alternarVista,
    _forzarVista,
    _cambiarConFundido,
    setTimerAutoVista: (v) => { _timerAutoVista = v; },
    _retenerRegistroAyer,
};
