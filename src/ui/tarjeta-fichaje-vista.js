import { Preferencias } from '../core/preferencias.js';
import { ESTADO_DIA, CUMPLIMIENTO, horasGte, horasEq, MARGEN_HORAS } from '../core/constantes.js';
import { EventosApp } from '../core/eventos.js';
import { TiempoUtils } from '../core/tiempo-utils.js';
import { TiposRegistro } from '../services/tipos-registro.js';
import { SaldoSemanal } from '../services/saldo-semanal.js';
import { TarjetaTiempoFuera } from './tarjeta-tiempo-fuera.js';
import { TiempoFuera } from '../services/tiempo-fuera.js';
import { EstadoApp } from '../services/estado-app.js';
import { html, icono } from '../core/html.js';
import { Objetivos } from '../services/objetivos.js';
import { EstiloTarjeta } from '../core/estilo-tarjeta.js';
import { partesDuracion, duracionCompacta, duracionConSigno } from '../core/resumen-tarjeta.js';
const { _minutosAHoraWrap } = TarjetaTiempoFuera;
function _calcularProgreso(valor, objetivo) {
    return objetivo > 0 ? Math.min((valor / objetivo) * 100, 100) : 100;
}
function _estaCumplido(valor, objetivo) {
    return objetivo === 0 || horasGte(valor, objetivo);
}
let _formatoCortoStatsCache = false;
function _refrescarFormatoCortoStatsCache() {
    _formatoCortoStatsCache = Preferencias.FORMATO_CORTO_STATS.get();
}
EventosApp.on('config:formato-corto-stats', _refrescarFormatoCortoStatsCache);
const _hintActivo = () => EstiloTarjeta.hintIntegrado();
const _estiloPropioActivo = () => EstiloTarjeta.propio();
let _descHitosNumero = Preferencias.DESC_HITOS_NUMERO.get();
let _cicloHintAuto = Preferencias.CICLO_HINT_AUTO.get();
EventosApp.on('config:hint-integrado', () => {
    _cicloHintAuto = Preferencias.CICLO_HINT_AUTO.get();
    _descHitosNumero = Preferencias.DESC_HITOS_NUMERO.get();
});
let _forzarCorto = false;
function _modoTextoStats() {
    return _formatoCortoStatsCache || _forzarCorto ? 'short' : 'long';
}
function _cantidadHorasCorta(horasDecimales) {
    if (_formatoCortoStatsCache)
        return _cantidadHoras(horasDecimales);
    _forzarCorto = true;
    try {
        return _cantidadHoras(horasDecimales);
    }
    finally {
        _forzarCorto = false;
    }
}
function _conMensajeCorto(derivar) {
    return (est) => {
        const vista = derivar(est);
        if (_formatoCortoStatsCache)
            return vista;
        _forzarCorto = true;
        try {
            const corta = derivar(est);
            if (vista.mostrarMensaje)
                vista.mensajeCorto = corta.mensaje;
            if (corta.stats !== vista.stats)
                vista.statsCorto = corta.stats;
        }
        finally {
            _forzarCorto = false;
        }
        return vista;
    };
}
const _TEXTO_COMENZANDO = 'Comenzando...';
const _TEXTO_SEMANA_SIN_HORAS = 'Sin horas todavía';
const _sinMinutos = horasDecimales => TiempoUtils.horasAMinutosRedondeados(horasDecimales) === 0;
function _horasTextoStats(horasDecimales) {
    return TiempoUtils.horasATexto(horasDecimales, _modoTextoStats());
}
function _cantidadHoras(horasDecimales) {
    const { horas, minutos } = TiempoUtils.descomponerHorasDecimales(horasDecimales);
    const texto = _horasTextoStats(horasDecimales);
    const singular = horas === 1 || (horas === 0 && minutos === 1);
    return { texto, singular };
}
function _fraseCantidad(horasDecimales, singular, plural) {
    const { texto, singular: esSingular } = _cantidadHoras(horasDecimales);
    return `${esSingular ? singular : plural} ${texto}`;
}
function _fraseCantidadSufijo(horasDecimales, singular, plural) {
    const { texto, singular: esSingular } = _cantidadHoras(horasDecimales);
    return `${texto} ${esSingular ? singular : plural}`;
}
function _hintSalidaODefault(reg, objetivoAplica, bufferSemanal, diasHabiles, hintDefault, permiteEstimado) {
    if (permiteEstimado && reg && reg.entrada && objetivoAplica > 0 && !TiposRegistro.esRegistroEspecial(reg.entrada, reg.salida)) {
        return _calcularHintSalidaEstimada(reg, objetivoAplica, bufferSemanal, diasHabiles);
    }
    return { hint: hintDefault };
}
function _tituloDia(nombreDia) {
    return html `${icono('#icon-clock')}${nombreDia}`;
}
function _badgeEstadoHoy(dayClosed, colorFinal, objetivoCumplido = false) {
    if (!dayClosed) {
        return html `<span class="estado-badge estado-badge--en-curso${objetivoCumplido ? ' estado-badge--cumplido' : ''}">En curso</span>`;
    }
    const color = colorFinal || 'green';
    return html `<span class="estado-badge estado-badge--finalizado estado-badge--${color}">Finalizado</span>`;
}
function _conAvisoAyer(vista, avisoAyerHint) {
    return avisoAyerHint ? { ...vista, ...avisoAyerHint } : vista;
}
const _SIGLAS_DIA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const _INICIALES_DIA = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const _COLOR_CUMPLIMIENTO = { [CUMPLIMIENTO.CUMPLIDO]: 'green', [CUMPLIMIENTO.CUBIERTO]: 'gold', [CUMPLIMIENTO.FALTANTE]: 'red' };
function _colorEstadoDia(d) {
    if (d.activo)
        return 'blue';
    return _COLOR_CUMPLIMIENTO[d.cumplimiento] ?? 'red';
}
const _PALABRA_CUMPLIMIENTO = { [CUMPLIMIENTO.CUMPLIDO]: 'cumplido', [CUMPLIMIENTO.CUBIERTO]: 'cubierto por el saldo', [CUMPLIMIENTO.FALTANTE]: 'con faltante' };
function _palabraEstadoDia(d) {
    switch (d.estado) {
        case ESTADO_DIA.ACTIVO: return 'en curso';
        case ESTADO_DIA.ESPECIAL: return 'día especial';
        case ESTADO_DIA.SIN_SALIDA: return 'sin salida registrada';
        case ESTADO_DIA.SIN_REGISTRO: return 'sin registro';
        case ESTADO_DIA.FUTURO: return 'pendiente';
        default: return _PALABRA_CUMPLIMIENTO[d.cumplimiento] ?? '';
    }
}
function _tipoDiaSinHoras(d) {
    switch (d.estado) {
        case ESTADO_DIA.ESPECIAL: return `${d.emoji ?? ''} ${d.etiqueta ?? 'Día especial'}`.trim();
        case ESTADO_DIA.SIN_SALIDA: return 'Sin salida';
        case ESTADO_DIA.FUTURO: return 'Pendiente';
        case ESTADO_DIA.SIN_REGISTRO: return 'Sin registro';
        default: return _horasTextoStats(d.total);
    }
}
function _textoHoverDia(d, esHoy, conRegistro) {
    const nombre = `${TiempoUtils.obtenerNombreDia(d.fecha)}${esHoy ? ' (hoy)' : ''}`;
    if (!conRegistro || !d.entrada)
        return { stats: _tipoDiaSinHoras(d), mensaje: `${nombre}: ${_palabraEstadoDia(d)}` };
    const rango = d.salida ? `${d.entrada} – ${d.salida}` : `${d.entrada} – en curso`;
    return { stats: _horasTextoStats(d.total), mensaje: `${nombre} · ${rango}` };
}
function _detalleDia(d) {
    if (d.estado === ESTADO_DIA.ACTIVO || d.estado === ESTADO_DIA.CERRADO)
        return TiempoUtils.horasATexto(d.total, 'short');
    switch (d.estado) {
        case ESTADO_DIA.ESPECIAL: return d.etiqueta ?? 'especial';
        case ESTADO_DIA.SIN_SALIDA: return 'sin salida';
        case ESTADO_DIA.FUTURO: return 'pendiente';
        default: return 'sin registro';
    }
}
const _PESO_DIA_SIN_HORAS = 1;
function _franjasSemana(todosLosDias, horasDiarias, objetivoSemana, hoy) {
    const diasSemana = (todosLosDias ?? []).filter(d => d.estado !== ESTADO_DIA.FUTURO || d.fecha === hoy);
    if (!diasSemana.length || !(horasDiarias > 0))
        return null;
    const diaSemana = d => TiempoUtils.parsearFechaLocal(d.fecha).getDay();
    const inicial = d => _INICIALES_DIA[diaSemana(d)];
    const nombre = d => _SIGLAS_DIA[diaSemana(d)];
    const conRegistro = d => d.estado === ESTADO_DIA.ACTIVO || d.estado === ESTADO_DIA.CERRADO;
    const conHoras = d => conRegistro(d) && d.total > 0;
    const esHoy = d => d.fecha === hoy;
    const tipoFusion = d => esHoy(d) ? null
        : d.estado === ESTADO_DIA.SIN_REGISTRO || d.estado === ESTADO_DIA.FUTURO ? d.estado
            : d.estado === ESTADO_DIA.ESPECIAL ? `${ESTADO_DIA.ESPECIAL}-${d.especial}` : null;
    const pesos = diasSemana.map(d => conHoras(d) ? d.total : _PESO_DIA_SIN_HORAS);
    const horasTrabajadas = diasSemana.reduce((acc, d, i) => acc + (conHoras(d) ? pesos[i] : 0), 0);
    const fijos = diasSemana.reduce((acc, d, i) => acc + (conHoras(d) ? 0 : pesos[i]), 0);
    const total = Math.max(objetivoSemana > 0 ? objetivoSemana : 0, horasTrabajadas) + fijos;
    const tramos = [];
    const hitos = [];
    let inicio = 0;
    let previo = null;
    let colorPrimera = 'vacio';
    diasSemana.forEach((d, i) => {
        const fin = inicio + pesos[i] / total;
        const color = d.estado === ESTADO_DIA.ESPECIAL ? d.especial : conHoras(d) ? (d.estado === ESTADO_DIA.ACTIVO ? 'blue' : _colorEstadoDia(d)) : null;
        if (color)
            tramos.push({ desde: inicio, hasta: fin, color });
        if (i === 0)
            colorPrimera = color ?? 'vacio';
        const tipo = tipoFusion(d);
        if (previo && tipo && previo.tipo === tipo) {
            previo.hito.fraccion = fin;
            previo.hito.sigla = `${previo.primera}–${nombre(d)}`;
            previo.hito.inicial = `${previo.inicialPrimera}–${inicial(d)}`;
            previo.hito.descripcion = `${previo.hito.sigla} ${_palabraEstadoDia(d)}`;
            const stats = previo.hito.hover.stats === _tipoDiaSinHoras(d) ? previo.hito.hover.stats : 'Días especiales';
            previo.hito.hover = { stats, mensaje: `${previo.hito.sigla}: ${_palabraEstadoDia(d)}` };
        }
        else {
            const hito = {
                fecha: d.fecha, sigla: nombre(d), inicial: inicial(d), detalle: _detalleDia(d), fraccion: fin, hoy: esHoy(d), futuro: !esHoy(d) && d.estado === ESTADO_DIA.FUTURO,
                descripcion: `${nombre(d)}${esHoy(d) ? ' (hoy)' : ''} ${_palabraEstadoDia(d)}`,
                hover: _textoHoverDia(d, esHoy(d), conRegistro(d)),
                prioridad: esHoy(d) ? 3 : conRegistro(d) ? 2 : d.estado === ESTADO_DIA.ESPECIAL || d.estado === ESTADO_DIA.SIN_SALIDA ? 1 : 0
            };
            hitos.push(hito);
            previo = { tipo, hito, primera: hito.sigla, inicialPrimera: hito.inicial };
        }
        inicio = fin;
    });
    if (!tramos.length)
        return null;
    return { hitos, tramos, fin: tramos[tramos.length - 1].hasta, colorPrimera };
}
function _textoStatsSemana(total, est, semanaAbierta) {
    if (!_sinMinutos(total))
        return _horasTextoStats(total);
    const hoy = est.regHoy;
    const jornadaAbierta = !!est.ayerAbierto || !!(hoy?.entrada && !hoy.salida && !est.tipoEspecialHoy);
    if (jornadaAbierta)
        return _TEXTO_COMENZANDO;
    return semanaAbierta ? _TEXTO_SEMANA_SIN_HORAS : _horasTextoStats(total);
}
function _resumenDiaSemana(d, hoy) {
    const conRegistro = d.estado === ESTADO_DIA.ACTIVO || d.estado === ESTADO_DIA.CERRADO;
    const totalMin = TiempoUtils.horasAMinutosRedondeados(d.total);
    const objetivoMin = TiempoUtils.horasAMinutosRedondeados(d.objetivo);
    const dow = TiempoUtils.parsearFechaLocal(d.fecha).getDay();
    let color = null;
    if (d.estado === ESTADO_DIA.ESPECIAL)
        color = d.especial ?? null;
    else if (conRegistro)
        color = _colorEstadoDia(d);
    else if (d.estado === ESTADO_DIA.SIN_SALIDA)
        color = 'red';
    return {
        fecha: d.fecha, sigla: _SIGLAS_DIA[dow], inicial: _INICIALES_DIA[dow], hoy: d.fecha === hoy,
        estado: d.estado, color, totalMin, objetivoMin,
        fraccion: objetivoMin > 0 ? Math.min(1, totalMin / objetivoMin) : (totalMin > 0 ? 1 : 0),
        emoji: d.emoji ?? '', etiqueta: d.etiqueta ?? '',
        especial: d.especial ?? null,
    };
}
function derivarVistaSemana(est) {
    const { totalSemana: tot, totalSemanaProgreso, objetivoSemana, semanaAbierta, horasDiarias, todosEspeciales, hoy } = est;
    const prog = totalSemanaProgreso ?? tot;
    const progreso = _calcularProgreso(prog, objetivoSemana);
    let colorBarra, colorBorde, estadoFondo, mensaje, mostrarMensaje;
    if (horasDiarias === 0) {
        colorBarra = 'blue';
        colorBorde = 'transparent';
        estadoFondo = 'esperando';
        mensaje = `Total fichado: ${_horasTextoStats(tot)}`;
        mostrarMensaje = false;
    }
    else if (todosEspeciales) {
        colorBarra = 'blue';
        colorBorde = 'transparent';
        estadoFondo = 'esperando';
        mensaje = 'Semana sin días laborables';
        mostrarMensaje = true;
    }
    else if (semanaAbierta) {
        estadoFondo = 'en_curso';
        if (horasGte(prog, objetivoSemana)) {
            colorBarra = 'green';
            colorBorde = 'green';
            const dif = prog - objetivoSemana;
            mensaje = horasEq(dif, 0) ? 'Vas justo' : `Vas ${_horasTextoStats(dif)} de más`;
        }
        else {
            colorBarra = 'blue';
            colorBorde = 'blue';
            mensaje = objetivoSemana === 0
                ? `${_horasTextoStats(prog)} (Sin objetivo)`
                : _fraseCantidad(objetivoSemana - prog, 'Falta', 'Faltan');
        }
        mostrarMensaje = true;
    }
    else if (horasGte(prog, objetivoSemana)) {
        colorBarra = 'green';
        colorBorde = 'green';
        estadoFondo = 'finalizado_ok';
        const dif = prog - objetivoSemana;
        mensaje = horasEq(dif, 0) ? 'Perfecto' : `Hiciste ${_horasTextoStats(dif)} de más`;
        mostrarMensaje = true;
    }
    else {
        colorBarra = 'red';
        colorBorde = 'red';
        estadoFondo = 'finalizado_fail';
        mensaje = _fraseCantidad(objetivoSemana - prog, 'Faltó', 'Faltaron');
        mostrarMensaje = true;
    }
    const cerrado = !semanaAbierta && !todosEspeciales && horasDiarias > 0;
    const franjasSemana = horasDiarias > 0 && !todosEspeciales ? _franjasSemana(est.diasSemana, horasDiarias, objetivoSemana, hoy) : null;
    const trabajadoMin = TiempoUtils.horasAMinutosRedondeados(tot);
    const resumen = todosEspeciales
        ? { tipo: 'espera', emoji: '🌞', mensaje, banco: null, libre: true }
        : {
            tipo: 'semana', abierta: semanaAbierta, color: colorBarra, mensaje: mostrarMensaje ? mensaje : '', progreso: progreso,
            trabajadoMin, trabajado: partesDuracion(trabajadoMin),
            objetivoMin: TiempoUtils.horasAMinutosRedondeados(objetivoSemana),
            balance: _resumenBalance(prog, objetivoSemana, !semanaAbierta, colorBarra),
            banco: _resumenBanco(est),
            anillo: _anilloSemana(franjasSemana),
            dias: (est.diasSemana ?? []).map(d => _resumenDiaSemana(d, hoy)),
        };
    const franjas = _hintActivo() ? franjasSemana : null;
    return {
        titulo: html `${icono('#icon-calendar-simple')} Esta Semana`,
        stats: todosEspeciales ? '🌞' : _textoStatsSemana(tot, est, semanaAbierta),
        mensaje, mostrarMensaje,
        colorBarra, anchoBarra: franjas ? franjas.fin * 100 : progreso,
        colorBorde, estadoFondo,
        colorCierre: colorBarra,
        cerrado,
        hint: 'Tocá para ver Hoy',
        resumen,
        ...(franjas ? {
            hitosSemana: franjas.hitos, tramosSemana: franjas.tramos,
            siglasCortas: _formatoCortoStatsCache,
            colorInicioSemana: franjas.colorPrimera, colorFinSemana: franjas.tramos[franjas.tramos.length - 1].color
        } : {}),
    };
}
function _calcularHintSalidaEstimada(reg, objetivoDiario, bufferSemanal, diasHabiles) {
    let minutosTotal = TiempoUtils.horaAMinutos(reg.entrada) + (objetivoDiario * 60);
    if (reg.tiempoFuera && !EstadoApp.getIgnorarTiempoFuera()) {
        minutosTotal += TiempoUtils.horaAMinutos(reg.tiempoFuera);
    }
    minutosTotal += TiempoFuera.minutosActivos();
    const horaSalida = _minutosAHoraWrap(minutosTotal);
    const esLaborable = TiempoUtils.esFechaHabil(reg.fecha, diasHabiles);
    const mostrarBuffer = Math.abs(bufferSemanal) > MARGEN_HORAS && esLaborable;
    if (mostrarBuffer) {
        const minutosConBuffer = minutosTotal - TiempoUtils.horasAMinutosRedondeados(bufferSemanal);
        const horaBuf = _minutosAHoraWrap(minutosConBuffer);
        const claseBuffer = bufferSemanal > 0 ? ' hint-buffer-color--green' : bufferSemanal < 0 ? ' hint-buffer-color--red' : '';
        return {
            hint: html `Salida estimada: <strong>${horaSalida}</strong> | <span class="hint-buffer-color${claseBuffer}"><strong>${horaBuf}</strong></span>`
        };
    }
    return {
        hint: html `Salida estimada: <strong>${horaSalida}</strong>`
    };
}
function _calcularLinea(reg, objetivoDiario, bufferSemanal, diasHabiles) {
    if (!reg || !reg.entrada || !(objetivoDiario > 0) || TiposRegistro.esRegistroEspecial(reg.entrada, reg.salida))
        return null;
    const entrada = TiempoUtils.horaAMinutos(reg.entrada);
    const rel = minutos => TiempoUtils.normalizarMinutosDia(minutos - entrada);
    const cerrado = !!reg.salida;
    let salidaRel = objetivoDiario * 60;
    if (reg.tiempoFuera && !EstadoApp.getIgnorarTiempoFuera())
        salidaRel += TiempoUtils.horaAMinutos(reg.tiempoFuera);
    salidaRel += TiempoFuera.minutosActivos();
    const ahoraRel = rel(TiempoUtils.horaAMinutos(cerrado ? reg.salida : TiempoUtils.obtenerHoraActual()));
    const hayBuffer = !cerrado && TiempoUtils.esFechaHabil(reg.fecha, diasHabiles) && Math.abs(bufferSemanal) > MARGEN_HORAS;
    const bufferRel = hayBuffer ? Math.max(0, salidaRel - TiempoUtils.horasAMinutosRedondeados(bufferSemanal)) : null;
    const hayBanda = bufferRel !== null && Math.abs(bufferRel - salidaRel) >= 1;
    return {
        entrada, cerrado, salidaRel, bufferRel,
        marcaSalidaRel: cerrado ? ahoraRel : salidaRel, ahoraRel, hayBanda,
        bufferPositivo: bufferSemanal > 0,
        horaEntrada: reg.entrada,
        horaSalida: cerrado ? reg.salida : _minutosAHoraWrap(entrada + salidaRel),
        horaBuffer: bufferRel !== null ? _minutosAHoraWrap(entrada + bufferRel) : '',
    };
}
function _colorSiCerraraAhora(tiempoHoy, objetivo, bufferSemanal) {
    if (objetivo === 0 || horasGte(tiempoHoy, objetivo))
        return 'green';
    return SaldoSemanal.logicaCubiertoActiva() && horasGte(bufferSemanal, objetivo - tiempoHoy) ? 'gold' : 'red';
}
function _aclaracionProgreso(cumplido, tiempoHoy, objetivoDiario, bufferSemanal) {
    if (objetivoDiario === 0)
        return '';
    if (cumplido) {
        const extra = tiempoHoy - objetivoDiario;
        return bufferSemanal < 0 && Math.abs(bufferSemanal) > extra ? ['Te podés ir, pero debés tiempo', 'Debés tiempo'] : 'Te podés ir';
    }
    return bufferSemanal >= objetivoDiario - tiempoHoy ? ['Pero te podés ir', 'Te podés ir'] : '';
}
function _mensajeProgreso(cumplido, tiempoHoy, objetivoDiario, bufferSemanal, labelCero = '') {
    if (objetivoDiario === 0)
        return labelCero;
    if (cumplido) {
        const extra = tiempoHoy - objetivoDiario;
        if (bufferSemanal < 0 && Math.abs(bufferSemanal) > extra)
            return 'Te podés ir, pero debés tiempo';
        return extra > 0 ? `Te podés ir (+${_horasTextoStats(extra)})` : 'Te podés ir';
    }
    const faltante = objetivoDiario - tiempoHoy;
    const faltanteTexto = _fraseCantidad(faltante, 'Falta', 'Faltan');
    return bufferSemanal >= faltante ? `${faltanteTexto}, pero te podés ir` : faltanteTexto;
}
function _resumenBanco(est) {
    const { bufferSemanal, horasDiarias, semanaAbierta } = est;
    if (!(horasDiarias > 0 && Math.abs(bufferSemanal) > MARGEN_HORAS && semanaAbierta))
        return null;
    const minutos = TiempoUtils.horasAMinutosRedondeados(bufferSemanal);
    return { minutos, positivo: bufferSemanal > 0, texto: duracionConSigno(minutos) };
}
function _resumenTiempoFuera(reg) {
    const registrado = reg && TiposRegistro.tieneTiempoFuera(reg) ? TiempoUtils.horaAMinutos(reg.tiempoFuera) : 0;
    const corriendo = TiempoFuera.corriendo();
    const minutos = registrado + (corriendo ? TiempoFuera.minutosActivos() : 0);
    return minutos > 0 || corriendo ? { minutos, corriendo, texto: duracionCompacta(minutos), descuenta: !EstadoApp.getIgnorarTiempoFuera() } : null;
}
function _resumenBalance(tiempoHoy, objetivo, cerrado, colorCierre, aclaracion = ('')) {
    if (!(objetivo > 0))
        return null;
    const falta = TiempoUtils.horasAMinutosRedondeados(objetivo - tiempoHoy);
    const detalle = !cerrado && aclaracion ? { detalle: aclaracion } : {};
    if (falta > 0) {
        return cerrado
            ? { etiqueta: 'Faltó', texto: duracionCompacta(falta), tono: colorCierre === 'gold' ? 'gold' : 'red', ...(colorCierre === 'gold' && { detalle: 'Cubierto' }) }
            : { etiqueta: 'Faltan', texto: duracionCompacta(falta), tono: detalle.detalle ? 'gold' : 'neutro', ...detalle };
    }
    return falta === 0
        ? { etiqueta: 'Objetivo', texto: 'Cumplido', tono: 'green', ...detalle }
        : { etiqueta: 'Extra', texto: duracionConSigno(-falta), tono: 'green', ...detalle };
}
function _anilloEnCurso(linea, tiempoHoy, objetivo) {
    if (!linea || linea.cerrado || !(objetivo > 0))
        return null;
    const objetivoMin = objetivo * 60;
    const trabajadoMin = Math.max(0, tiempoHoy * 60);
    const distancia = linea.hayBanda ? Math.abs(linea.salidaRel - linea.bufferRel) : 0;
    const lo = linea.hayBanda && linea.bufferPositivo ? Math.max(0, objetivoMin - distancia) : objetivoMin;
    const hi = linea.hayBanda && !linea.bufferPositivo ? objetivoMin + distancia : objetivoMin;
    const fin = Math.max(hi, trabajadoMin);
    const pct = min => (min / fin) * 100;
    const colorMedio = linea.bufferPositivo ? (SaldoSemanal.logicaCubiertoActiva() ? 'gold' : 'green') : 'red';
    const tramos = [
        { desde: 0, hasta: pct(lo), color: 'blue' },
        { desde: pct(lo), hasta: pct(hi), color: colorMedio },
        { desde: pct(hi), hasta: 100, color: 'green' }
    ].filter(t => t.hasta - t.desde > 1e-6);
    return { progreso: pct(trabajadoMin), tramos, colorMedio };
}
function _anilloSemana(franjas) {
    if (!franjas)
        return null;
    return {
        progreso: franjas.fin * 100,
        tramos: franjas.tramos.map((t) => ({ desde: t.desde * 100, hasta: t.hasta * 100, color: t.color }))
    };
}
function _resumenRegistro({ reg, linea, tiempoHoy, objetivo, progreso, cerrado, color, colorCierre, mensaje, est, aclaracion = ('') }) {
    const trabajadoMin = TiempoUtils.horasAMinutosRedondeados(tiempoHoy);
    return {
        tipo: 'registro', cerrado, color, mensaje, progreso,
        anillo: _anilloEnCurso(linea, tiempoHoy, objetivo),
        trabajadoMin, trabajado: partesDuracion(trabajadoMin),
        entrada: reg.entrada,
        salida: cerrado ? reg.salida : '',
        salidaEstimada: !cerrado && linea ? linea.horaSalida : '',
        salidaBanco: !cerrado && linea?.hayBanda ? linea.horaBuffer : '',
        linea,
        balance: _resumenBalance(tiempoHoy, objetivo, cerrado, colorCierre, aclaracion),
        banco: _resumenBanco(est),
        tiempoFuera: _resumenTiempoFuera(reg),
    };
}
function _vistaAyerAbierto(est) {
    const { tiempoHoy, bufferSemanalBase, diasHabiles, horasDiarias, regHoy } = est;
    const objetivoDiario = regHoy ? Objetivos.objetivoDeRegistro(regHoy) : horasDiarias;
    const objetivoDiarioAyerAplica = TiempoUtils.esFechaHabil(est.ayerStr, diasHabiles)
        ? (est.regAyer ? Objetivos.objetivoDeRegistro(est.regAyer) : objetivoDiario)
        : 0;
    const prog = _calcularProgreso(tiempoHoy, objetivoDiarioAyerAplica);
    const cumplido = _estaCumplido(tiempoHoy, objetivoDiarioAyerAplica);
    const colorBarra = objetivoDiarioAyerAplica === 0 ? 'blue' : (cumplido ? 'green' : 'blue');
    const mensaje = _mensajeProgreso(cumplido, tiempoHoy, objetivoDiarioAyerAplica, bufferSemanalBase, 'En curso (cruce de medianoche)');
    const nombreDiaAyer = TiempoUtils.obtenerNombreDia(est.ayerStr);
    const linea = _calcularLinea(est.regAyer, objetivoDiarioAyerAplica, bufferSemanalBase, diasHabiles);
    const { hint } = _hintSalidaODefault(est.regAyer, objetivoDiarioAyerAplica, bufferSemanalBase, diasHabiles, 'Tocá Fichar para registrar salida', true);
    return {
        titulo: html `${_tituloDia(nombreDiaAyer)} (ayer)${_badgeEstadoHoy(false, undefined, objetivoDiarioAyerAplica > 0 && cumplido)}`,
        stats: _sinMinutos(tiempoHoy) ? _TEXTO_COMENZANDO : _horasTextoStats(tiempoHoy),
        mensaje, mostrarMensaje: true,
        colorBarra, anchoBarra: prog,
        colorBorde: colorBarra, estadoFondo: 'en_curso', estadoFondoColor: null,
        colorCierre: _colorSiCerraraAhora(tiempoHoy, objetivoDiarioAyerAplica, bufferSemanalBase),
        cerrado: false,
        hint,
        linea,
        resumen: est.regAyer ? _resumenRegistro({
            reg: est.regAyer, linea, tiempoHoy, objetivo: objetivoDiarioAyerAplica, progreso: prog, cerrado: false,
            color: colorBarra, colorCierre: colorBarra, mensaje, est,
            aclaracion: _aclaracionProgreso(cumplido, tiempoHoy, objetivoDiarioAyerAplica, bufferSemanalBase)
        }) : null,
    };
}
function _vistaSinRegistro(est) {
    const { horasDiarias, esDiaHabil } = est;
    return {
        titulo: _tituloDia(TiempoUtils.obtenerNombreDia(TiempoUtils.obtenerFechaHoy())),
        stats: esDiaHabil ? '🎒' : '🌞',
        mensaje: esDiaHabil
            ? (horasDiarias === 0 ? '' : 'Pendiente…')
            : (horasDiarias === 0 ? '' : 'Día libre'),
        mostrarMensaje: horasDiarias > 0,
        colorBarra: 'blue', anchoBarra: 0,
        colorBorde: 'transparent', estadoFondo: 'esperando',
        cerrado: false,
        hint: 'Tocá para ver la Semana',
        resumen: {
            tipo: 'espera', emoji: esDiaHabil ? '🎒' : '🌞',
            mensaje: esDiaHabil ? (horasDiarias === 0 ? '' : 'Pendiente…') : (horasDiarias === 0 ? '' : 'Día libre'),
            libre: !esDiaHabil,
            banco: _resumenBanco(est),
        },
    };
}
function _vistaEspecial(tipoEspecialHoy) {
    return {
        titulo: _tituloDia(TiempoUtils.obtenerNombreDia(TiempoUtils.obtenerFechaHoy())),
        stats: `${tipoEspecialHoy.emoji} ${tipoEspecialHoy.label}`,
        mensaje: `¡${tipoEspecialHoy.descripcion}!`,
        mostrarMensaje: true,
        colorBarra: tipoEspecialHoy.color, anchoBarra: 100,
        colorBorde: tipoEspecialHoy.color,
        estadoFondo: 'especial', estadoFondoColor: tipoEspecialHoy.color,
        cerrado: false,
        hint: 'Tocá para ver la Semana',
        resumen: {
            tipo: 'especial', emoji: tipoEspecialHoy.emoji, etiqueta: tipoEspecialHoy.label,
            descripcion: `¡${tipoEspecialHoy.descripcion}!`, color: tipoEspecialHoy.color,
        },
    };
}
function derivarVistaHoy(est) {
    const { regHoy, tiempoHoy, horasDiarias, esDiaHabil, tipoEspecialHoy, bufferSemanalBase, diasHabiles } = est;
    const objetivoDiario = regHoy ? Objetivos.objetivoDeRegistro(regHoy) : horasDiarias;
    if (!regHoy || !regHoy.entrada) {
        if (est.ayerAbierto)
            return _vistaAyerAbierto(est);
        return _vistaSinRegistro(est);
    }
    const avisoAyerHint = est.ayerAbierto
        ? { hint: `⚠️ Ayer (${TiempoUtils.obtenerNombreDia(est.ayerStr)}) quedó un fichaje sin cerrar`, aviso: `⚠️ Ayer (${TiempoUtils.obtenerNombreDia(est.ayerStr)}) quedó un fichaje sin cerrar` }
        : null;
    if (tipoEspecialHoy)
        return _conAvisoAyer(_vistaEspecial(tipoEspecialHoy), avisoAyerHint);
    const dayClosed = !!regHoy.salida;
    const objetivoDiarioAplica = esDiaHabil ? objetivoDiario : 0;
    const prog = _calcularProgreso(tiempoHoy, objetivoDiarioAplica);
    const cumplido = _estaCumplido(tiempoHoy, objetivoDiarioAplica);
    let colorBarra, colorBorde, estadoFondo, estadoFondoColor = null, mensaje, mostrarMensaje;
    if (objetivoDiarioAplica === 0) {
        colorBarra = dayClosed ? 'green' : 'blue';
        colorBorde = dayClosed ? 'green' : 'blue';
        estadoFondo = dayClosed ? 'finalizado_ok' : 'en_curso';
        const noLaborable = !esDiaHabil && horasDiarias > 0;
        mensaje = noLaborable ? 'Día libre' : '';
        mostrarMensaje = noLaborable;
    }
    else if (dayClosed) {
        const dif = tiempoHoy - objetivoDiarioAplica;
        if (horasGte(dif, 0)) {
            colorBarra = 'green';
            colorBorde = 'green';
            estadoFondo = 'finalizado_ok';
            mensaje = horasEq(dif, 0) ? 'Perfecto' : _fraseCantidadSufijo(dif, 'extra', 'extras');
        }
        else {
            const faltoTexto = _fraseCantidad(Math.abs(dif), 'Faltó', 'Faltaron');
            if (SaldoSemanal.cubiertoPorSaldo(est.hoy)) {
                colorBarra = 'gold';
                colorBorde = 'gold';
                estadoFondo = 'especial';
                estadoFondoColor = 'gold';
                mensaje = `${faltoTexto} (Cubierto)`;
            }
            else {
                colorBarra = 'red';
                colorBorde = 'red';
                estadoFondo = 'finalizado_fail';
                mensaje = faltoTexto;
            }
        }
        mostrarMensaje = true;
    }
    else {
        colorBarra = cumplido ? 'green' : 'blue';
        colorBorde = cumplido ? 'green' : 'blue';
        estadoFondo = 'en_curso';
        mostrarMensaje = true;
        mensaje = _mensajeProgreso(cumplido, tiempoHoy, objetivoDiarioAplica, bufferSemanalBase);
    }
    const linea = _calcularLinea(regHoy, objetivoDiarioAplica, bufferSemanalBase, diasHabiles);
    const { hint } = _hintSalidaODefault(regHoy, objetivoDiarioAplica, bufferSemanalBase, diasHabiles, 'Tocá para ver la Semana', !dayClosed);
    const colorFinal = estadoFondoColor || (estadoFondo === 'finalizado_fail' ? 'red' : 'green');
    return _conAvisoAyer({
        titulo: html `${est.esRetenido ? html `${_tituloDia(TiempoUtils.obtenerNombreDia(regHoy.fecha))} (ayer)` : _tituloDia(TiempoUtils.obtenerNombreDia(TiempoUtils.obtenerFechaHoy()))}${_badgeEstadoHoy(dayClosed, colorFinal, objetivoDiarioAplica > 0 && cumplido)}`,
        stats: !dayClosed && _sinMinutos(tiempoHoy) ? _TEXTO_COMENZANDO : _horasTextoStats(tiempoHoy),
        mensaje, mostrarMensaje,
        colorBarra, anchoBarra: prog,
        colorBorde, estadoFondo, estadoFondoColor,
        colorCierre: dayClosed ? colorBarra : _colorSiCerraraAhora(tiempoHoy, objetivoDiarioAplica, bufferSemanalBase),
        cerrado: dayClosed,
        hint,
        linea,
        resumen: _resumenRegistro({
            reg: regHoy, linea, tiempoHoy, objetivo: objetivoDiarioAplica, progreso: prog, cerrado: dayClosed,
            color: colorBarra, colorCierre: colorBarra, mensaje: mostrarMensaje ? mensaje : '', est,
            aclaracion: dayClosed ? '' : _aclaracionProgreso(cumplido, tiempoHoy, objetivoDiarioAplica, bufferSemanalBase)
        }),
    }, avisoAyerHint);
}
export const TarjetaFichajeVista = {
    derivarVistaSemana: _conMensajeCorto(derivarVistaSemana),
    derivarVistaHoy: _conMensajeCorto(derivarVistaHoy),
    _cantidadHoras,
    _cantidadHorasCorta,
    _modoTextoStats,
    _hintIntegradoActivo: _hintActivo,
    _estiloPropioActivo,
    _descHitosEnNumero: () => EstiloTarjeta.hintIntegrado() && _cicloHintAuto && _descHitosNumero,
    _cicloAutoActivo: () => !_estiloPropioActivo() && (!EstiloTarjeta.hintIntegrado() || _cicloHintAuto),
    _refrescarFormatoCortoStatsCache
};
