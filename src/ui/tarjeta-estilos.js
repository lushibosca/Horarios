import { $ } from '../core/dom.js';
import { uiAnimarReubicacion } from './arrastre.js';
import { Animaciones } from './animaciones.js';
import { EstiloTarjeta } from '../core/estilo-tarjeta.js';
import { resumenesDeMedida } from '../core/resumen-tarjeta.js';
import { el, pintarDuracion, fijarQueEntre, versionesQueEntre } from './tarjeta-estilos-piezas.js';
import { crearAnillo, pintarAnillo, pintarNumeroAnillo } from './tarjeta-estilos-anillo.js';
import { crearLinea, pintarLinea, alinearLinea, BASE_ENTRADA, duracionLinea } from './tarjeta-estilos-linea.js';
import { crearFilas, pintarFilas } from './tarjeta-estilos-filas.js';
const DISENOS = {
    anillo: { crear: crearAnillo, pintar: pintarAnillo, fija: true, reservaSemana: false, alinear: null },
    linea: { crear: crearLinea, pintar: pintarLinea, fija: false, reservaSemana: true, alinear: alinearLinea },
    filas: { crear: crearFilas, pintar: pintarFilas, fija: false, reservaSemana: false, alinear: null }
};
let _montado = null;
const NUMEROS = {
    anillo: pintarNumeroAnillo,
    linea: (r, t) => pintarDuracion(r.duracion, t),
    filas: (r, t) => pintarDuracion(r.duracion, t)
};
let _conteo = null;
function _cancelarConteo() {
    _conteo?.();
    _conteo = null;
}
function _contar(id, refs, total, duracion) {
    const pintarNumero = NUMEROS[(id)];
    pintarNumero(refs, { horas: 0, minutos: 0 });
    const cancelar = Animaciones._recorrerCurva(duracion, (e, t) => {
        pintarNumero(refs, t >= 1 ? total : { horas: Math.round(total.horas * e), minutos: Math.round(total.minutos * e) });
    }, () => { if (_conteo === cancelar)
        _conteo = null; });
    _conteo = cancelar;
}
function _sinAvance(d) {
    return {
        ...d, progreso: 0,
        anillo: d.anillo ? { ...d.anillo, progreso: 0 } : d.anillo,
        linea: d.linea ? { ...d.linea, ahoraRel: 0 } : d.linea,
        dias: d.dias ? d.dias.map((x) => ({ ...x, fraccion: 0 })) : d.dias
    };
}
function _montar(host, id, diseno) {
    host.replaceChildren();
    const refs = diseno.crear();
    let refsSemana = null;
    if (!diseno.fija && !diseno.reservaSemana) {
        host.append(refs.raiz);
    }
    else {
        const capas = el('div', 'est-capas');
        const visible = el('div', 'est-capa');
        visible.append(refs.raiz);
        capas.append(visible);
        const capaMedida = () => {
            const capa = el('div', 'est-capa est-capa--medida');
            capa.setAttribute('aria-hidden', 'true');
            capa.setAttribute('inert', '');
            return capa;
        };
        if (diseno.fija) {
            for (const medida of resumenesDeMedida()) {
                const capa = capaMedida();
                const r = diseno.crear();
                diseno.pintar(r, medida);
                capa.append(r.raiz);
                capas.append(capa);
            }
        }
        if (diseno.reservaSemana) {
            const capa = capaMedida();
            refsSemana = diseno.crear();
            capa.append(refsSemana.raiz);
            capas.append(capa);
        }
        host.append(capas);
    }
    _montado = { id, refs, refsSemana };
    _anchoObservado = 0;
    _observadorAncho?.disconnect();
    _observadorAncho?.observe(host);
}
function actualizar(resumen, { conteoInicial = false, cargaInicial = false, duracion = 0, resumenSemana } = {}) {
    const host = $('stats-estilo');
    _cancelarConteo();
    if (!host)
        return false;
    const id = EstiloTarjeta.actual();
    const diseno = DISENOS[(id)];
    if (!diseno || !resumen) {
        if (_montado) {
            host.replaceChildren();
            _montado = null;
        }
        return false;
    }
    if (!_montado || _montado.id !== id || !host.firstChild)
        _montar(host, id, diseno);
    const refs = _montado?.refs;
    const pendiente = (id === 'linea' || id === 'anillo') && resumen.tipo === 'registro' && _destelloPendiente > performance.now();
    const carga = conteoInicial || pendiente;
    const contar = carga && duracion > 1 && !!resumen.trabajado && resumen.trabajadoMin > 0;
    if (contar) {
        diseno.pintar(refs, _sinAvance(resumen));
        void host.offsetWidth;
    }
    const entra = id === 'linea' && duracion > 1 && (resumen.tipo === 'semana' ? conteoInicial || cargaInicial : resumen.tipo === 'registro' && (carga || cargaInicial));
    diseno.pintar(refs, {
        ...resumen,
        ...(contar && { conteoMs: duracion }),
        ...(entra && { entradaMs: duracion })
    });
    const refsSemana = _montado?.refsSemana;
    const semana = refsSemana && resumenSemana ? resumenSemana() : null;
    if (refsSemana && semana) {
        diseno.pintar(refsSemana, semana);
        diseno.alinear?.(refs, refsSemana);
    }
    if (contar)
        _contar(id, refs, resumen.trabajado, duracion);
    if ((id === 'linea' || id === 'anillo') && resumen.tipo === 'registro') {
        if (carga)
            destellarBalance(refs, resumen, entra ? BASE_ENTRADA + duracionLinea(duracion) : (contar ? duracion : 0));
        _destelloPendiente = 0;
    }
    return true;
}
let _destelloPendiente = 0;
function pedirDestelloBalance() {
    _destelloPendiente = performance.now() + 5000;
}
function destellarBalance(refs, resumen, espera) {
    if (resumen.tipo !== 'registro' || resumen.cerrado || !resumen.balance)
        return;
    if (resumen.balance.tono !== 'gold' && resumen.balance.tono !== 'green')
        return;
    const nodo = refs.balance.raiz;
    setTimeout(() => {
        if (nodo.isConnected && _montado?.refs === refs)
            Animaciones._flashElemento(nodo, 'mosaico-flash');
    }, espera + 20);
}
function reajustarDetalles() {
    const raiz = _montado?.id === 'linea' || _montado?.id === 'anillo' ? _montado.refs?.raiz : null;
    if (!raiz)
        return;
    raiz.querySelectorAll('.est-dato-detalle').forEach((n) => {
        const versiones = versionesQueEntre.get(n);
        if (versiones && versiones.length > 1 && n.offsetParent !== null)
            fijarQueEntre(n, versiones);
    });
}
let _anchoObservado = 0;
const _observadorAncho = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(entradas => {
    const ancho = Math.round(entradas[entradas.length - 1].contentRect.width);
    if (ancho === _anchoObservado)
        return;
    _anchoObservado = ancho;
    reajustarDetalles();
});
function reubicar(cambiar) {
    const host = $('stats-estilo');
    const obtener = () => host ? [...(host.querySelectorAll('.est-linea-cabecera, .est-linea-cuerpo, .est-mosaicos, .est-linea-nota, .est-anillo-aro, .est-anillo-datos, .est-anillo-pie, .est-dias'))].filter(n => !n.closest('.est-capa--medida')) : [];
    Animaciones._animarAlturaCambio($('stats-card'), () => uiAnimarReubicacion(obtener, (el) => el.className.split(' ')[0], () => { cambiar(); reajustarDetalles(); }));
}
export const TarjetaEstilos = { actualizar, reubicar, pedirDestelloBalance };
