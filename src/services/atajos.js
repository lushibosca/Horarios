export const MAX_ATAJOS = 20;
export const ATAJOS_POR_DEFECTO = Object.freeze(['personalizar', 'notificaciones', 'respaldo', 'ayuda', 'compartir']);
export function normalizarAtajos(guardado, idsValidos, max = MAX_ATAJOS) {
    const base = Array.isArray(guardado) ? guardado : ATAJOS_POR_DEFECTO;
    return [...new Set(base.filter(id => typeof id === 'string' && idsValidos.includes(id)))].slice(0, max);
}
export function alternarAtajo(lista, id, max = MAX_ATAJOS) {
    if (lista.includes(id))
        return { lista: lista.filter(a => a !== id), lleno: false };
    if (lista.length >= max)
        return { lista: [...lista], lleno: true };
    return { lista: [...lista, id], lleno: false };
}
