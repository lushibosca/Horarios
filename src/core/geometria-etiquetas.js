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
export function geometriaDiagonal(x, w, margen = 0, forzarEspejado = false) {
    const espejado = forzarEspejado || x - ANCHO_DIAGONAL - w < 0;
    const left = espejado ? x + ANCHO_DIAGONAL : x - ANCHO_DIAGONAL - w;
    return {
        espejado,
        left,
        desde: espejado ? x - MEDIO_ANCHO_MARCA : left - margen / 2,
        hasta: espejado ? left + w + margen / 2 : x + MEDIO_ANCHO_MARCA
    };
}
export function ubicarEtiquetasSemana(items, ancho, margen = 0) {
    const opciones = items.map(it => {
        const izq = geometriaDiagonal(it.x, it.w, margen, false);
        const der = geometriaDiagonal(it.x, it.w, margen, true);
        const direcciones = [];
        if (!izq.espejado)
            direcciones.push({ g: izq, costo: 0 });
        if (der.left + it.w <= ancho)
            direcciones.push({ g: der, costo: izq.espejado ? 0 : 1 });
        const otro = it.preferido === 'arriba' ? 'abajo' : 'arriba';
        const valor = 1000 + 100 * (it.prioridad ?? 2);
        const lista = [];
        [it.preferido, otro].forEach((lado, i) => direcciones.forEach(d => lista.push({ lado, g: d.g, puntos: valor - 2 * i - d.costo })));
        return lista.sort((a, b) => b.puntos - a.puntos);
    });
    const maximo = opciones.map(l => l[0]?.puntos ?? 0);
    const restante = maximo.map((_, i) => maximo.slice(i).reduce((s, v) => s + v, 0));
    const ocupado = { arriba: [], abajo: [] };
    const actual = [];
    let mejor = { puntos: -1, eleccion: [] };
    const buscar = (i, puntos) => {
        if (puntos + (restante[i] ?? 0) <= mejor.puntos)
            return;
        if (i === items.length) {
            mejor = { puntos, eleccion: [...actual] };
            return;
        }
        for (const op of opciones[i]) {
            const { desde, hasta } = op.g;
            if (!ocupado[op.lado].every(o => hasta <= o.desde || desde >= o.hasta))
                continue;
            ocupado[op.lado].push(op.g);
            actual.push(op);
            buscar(i + 1, puntos + op.puntos);
            ocupado[op.lado].pop();
            actual.pop();
        }
        actual.push(null);
        buscar(i + 1, puntos);
        actual.pop();
    };
    buscar(0, 0);
    const resultado = new Map();
    items.forEach((it, i) => {
        const op = mejor.eleccion[i];
        const sinLugar = geometriaDiagonal(it.x, it.w, margen);
        resultado.set(it, op ? { lado: op.lado, left: op.g.left, espejado: op.g.espejado } : { lado: null, left: sinLugar.left, espejado: sinLugar.espejado });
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
