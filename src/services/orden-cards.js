import { CARDS_ORDEN, STORAGE_KEYS } from '../core/constantes.js';
const CARDS_A_LA_DERECHA = ['historico', 'atajos'];
const _enDerechaPorDefecto = (orden) => Math.max(1, orden.filter(c => CARDS_A_LA_DERECHA.includes(c)).length);
export const MAX_COLUMNAS = 3;
export function clavesDeLayout(modo) {
    if (modo === 1)
        return { orden: STORAGE_KEYS.ORDEN_CARDS_MOVIL, columnas: null };
    if (modo === 3)
        return { orden: STORAGE_KEYS.ORDEN_CARDS_3, columnas: STORAGE_KEYS.COLUMNAS_CARDS_3 };
    return { orden: STORAGE_KEYS.ORDEN_CARDS, columnas: STORAGE_KEYS.COLUMNAS_CARDS };
}
export function leerLayout(modo, leer) {
    const propio = clavesDeLayout(modo);
    const base = clavesDeLayout(2);
    const guardado = leer(propio.orden);
    const claveTamanos = modo === 3 && !guardado ? base.columnas : propio.columnas;
    const crudo = guardado ?? leer(base.orden);
    const orden = normalizarOrdenCards(crudo);
    return { orden, tamanos: sumarTarjetasNuevas(crudo, orden, claveTamanos ? leer(claveTamanos) : null) };
}
export function sumarTarjetasNuevas(guardado, orden, tamanos) {
    if (!Array.isArray(guardado) || !Array.isArray(tamanos))
        return tamanos;
    const previas = orden.filter(c => guardado.includes(c));
    if (previas.length === orden.length || !esTamanosColumnasValidos(tamanos, previas.length))
        return tamanos;
    let desde = 0;
    const columnas = (tamanos).map(n => { const col = previas.slice(desde, desde + n); desde += n; return col; });
    orden.forEach((c, i) => {
        if (previas.includes(c))
            return;
        if (i === 0) {
            columnas[0].unshift(c);
            return;
        }
        const col = columnas.find(cs => cs.includes(orden[i - 1])) ?? columnas[columnas.length - 1];
        col.splice(col.indexOf(orden[i - 1]) + 1, 0, c);
    });
    return columnas.map(c => c.length);
}
export function normalizarOrdenCards(guardado, cards = CARDS_ORDEN) {
    const orden = Array.isArray(guardado) ? [...new Set(guardado.filter(c => cards.includes(c)))] : [];
    cards.forEach((c, i) => {
        if (!orden.includes(c))
            orden.splice(Math.min(i, orden.length), 0, c);
    });
    return orden;
}
export function esTamanosColumnasValidos(tamanos, total) {
    if (!Array.isArray(tamanos) || tamanos.length < 1 || tamanos.length > MAX_COLUMNAS)
        return false;
    if (!tamanos.every((n, i) => Number.isInteger(n) && n >= (i === 0 ? 0 : 1)))
        return false;
    return total === undefined || tamanos.reduce((a, b) => a + b, 0) === total;
}
export function columnasDesdeOrden(orden, tamanos = null) {
    const total = orden.length;
    let t = null;
    if (esTamanosColumnasValidos(tamanos, total)) {
        t = (tamanos);
    }
    else if (esTamanosColumnasValidos(tamanos, total - 1)) {
        t = [(tamanos)[0] + 1, ...(tamanos).slice(1)];
    }
    const enDerecha = _enDerechaPorDefecto(orden);
    t ??= total > enDerecha ? [total - enDerecha, enDerecha] : [total];
    let desde = 0;
    return t.map(n => { const col = orden.slice(desde, desde + n); desde += n; return col; }).filter(col => col.length > 0);
}
export const tamanosDeColumnas = (columnas) => columnas.map(c => c.length);
export function prepararColumnas(columnas, max = MAX_COLUMNAS, visibles = null) {
    const res = [];
    columnas.forEach(col => {
        if (res.length && !col.some(c => !visibles || visibles.has(c)))
            res[res.length - 1].push(...col);
        else
            res.push([...col]);
    });
    if (res.length > 1 && !res[0].some(c => !visibles || visibles.has(c)))
        res[1].unshift(...((res.shift())));
    while (res.length > max) {
        const sobrante = (res.pop());
        res[res.length - 1].push(...sobrante);
    }
    return res;
}
export function moverCard(columnas, id, colDestino, antesDe = null, { max = MAX_COLUMNAS, visibles = null, exigirDosColumnas = false } = {}) {
    const nuevas = columnas.map(c => c.filter(x => x !== id));
    if (colDestino >= nuevas.length) {
        nuevas.push([id]);
    }
    else {
        const destino = nuevas[Math.max(0, colDestino)];
        const i = antesDe ? destino.indexOf(antesDe) : -1;
        destino.splice(i === -1 ? destino.length : i, 0, id);
    }
    const resultado = nuevas.filter(c => c.length > 0);
    const esVisible = (x) => !visibles || visibles.has(x);
    const columnasVisibles = (cols) => cols.filter(c => c.some(esVisible)).length;
    if (columnasVisibles(resultado) > max)
        return null;
    if (exigirDosColumnas && columnasVisibles(columnas) > 1 && columnasVisibles(resultado) < 2)
        return null;
    return JSON.stringify(resultado) === JSON.stringify(columnas) ? null : resultado;
}
