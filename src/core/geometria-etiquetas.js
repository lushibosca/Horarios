export const ANCHO_CONECTOR = 27;
export const SEPARACION_ETIQUETA = 2;
export const MARGEN_HORAS = 12;
const ANCHO_DIAGONAL = 16;
const MEDIO_ANCHO_MARCA = 3;
export function geometriaConector(x, w, margen = 0, forzarEspejado = false) {
    const espejado = forzarEspejado || x - ANCHO_CONECTOR - SEPARACION_ETIQUETA - w < 0;
    const left = espejado ? x + ANCHO_CONECTOR + SEPARACION_ETIQUETA : x - ANCHO_CONECTOR - SEPARACION_ETIQUETA - w;
    return {
        espejado,
        left,
        desde: espejado ? x - MEDIO_ANCHO_MARCA : left - margen / 2,
        hasta: espejado ? left + w + margen / 2 : x + MEDIO_ANCHO_MARCA
    };
}
export function geometriaDiagonal(x, w, margen = 0) {
    const espejado = x - ANCHO_DIAGONAL - w < 0;
    const left = espejado ? x + ANCHO_DIAGONAL : x - ANCHO_DIAGONAL - w;
    return {
        espejado,
        left,
        desde: espejado ? x - MEDIO_ANCHO_MARCA : left - margen / 2,
        hasta: espejado ? left + w + margen / 2 : x + MEDIO_ANCHO_MARCA
    };
}
export function repartirLados(items) {
    const ocupado = { arriba: [], abajo: [] };
    const libre = (lado, it) => ocupado[lado].every(o => it.hasta <= o.desde || it.desde >= o.hasta);
    const resultado = new Map();
    [...items].sort((a, b) => (b.prioridad ?? 2) - (a.prioridad ?? 2) || a.orden - b.orden).forEach(it => {
        const lado = it.preferido === 'arriba' ? (libre('arriba', it) ? 'arriba' : libre('abajo', it) ? 'abajo' : null)
            : (libre('abajo', it) ? 'abajo' : libre('arriba', it) ? 'arriba' : null);
        resultado.set(it, lado);
        if (lado)
            ocupado[lado].push(it);
    });
    return resultado;
}
export function entradaDebeSubir({ ancho, entradaLeft, entradaAncho, salidaLeft, bufferLeft = null }) {
    if (!(ancho > 0))
        return false;
    const finEntrada = entradaLeft + entradaAncho + MARGEN_HORAS;
    const salidaChoca = salidaLeft < finEntrada;
    const arribaOcupado = bufferLeft !== null && bufferLeft < finEntrada;
    return salidaChoca && !arribaOcupado;
}
export function salidaDebeEspejarse({ ancho, entradaLeft, entradaAncho, salidaLeft, bufferLeft = null }) {
    if (!(ancho > 0))
        return false;
    const finEntrada = entradaLeft + entradaAncho + MARGEN_HORAS;
    return salidaLeft < finEntrada && bufferLeft !== null && bufferLeft < finEntrada;
}
export const SEPARACION_DESCRIPCION = 6;
export const MARGEN_DESCRIPCION_DERECHA = 0;
export function holguraDescripcion(direccion, borde, limite) {
    return direccion === 'izquierda' ? borde - limite : limite - borde;
}
export function nivelDescripcion(holgura, anchoLarga, anchoCorta = Infinity) {
    if (holgura >= anchoLarga + SEPARACION_DESCRIPCION)
        return 'larga';
    if (holgura >= anchoCorta + SEPARACION_DESCRIPCION)
        return 'corta';
    return 'ninguna';
}
export function holguraHaciaDerecha(left, w, ancho) {
    return holguraDescripcion('derecha', left + w, ancho + MARGEN_DESCRIPCION_DERECHA);
}
