function normalizarConMapa(texto) {
    let normal = '';
    const indices = [];
    for (let i = 0; i < texto.length; i++) {
        const base = texto[i].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
        for (const c of base) {
            normal += c;
            indices.push(i);
        }
    }
    return { normal, indices };
}
export function normalizarBusqueda(texto) {
    return normalizarConMapa(texto).normal;
}
export function terminosDeBusqueda(consulta) {
    return normalizarBusqueda(consulta).split(/\s+/).filter(t => t.length >= 2);
}
export function textoCoincide(texto, terminos) {
    if (!terminos.length)
        return false;
    const normal = normalizarBusqueda(texto);
    return terminos.every(t => normal.includes(t));
}
export function rangosCoincidencia(texto, terminos) {
    const { normal, indices } = normalizarConMapa(texto);
    const crudos = [];
    for (const t of terminos) {
        if (!t)
            continue;
        let desde = 0;
        for (let pos = normal.indexOf(t, desde); pos !== -1; pos = normal.indexOf(t, desde)) {
            crudos.push([indices[pos], indices[pos + t.length - 1] + 1]);
            desde = pos + t.length;
        }
    }
    crudos.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const unidos = [];
    for (const r of crudos) {
        const ultimo = unidos[unidos.length - 1];
        if (ultimo && r[0] <= ultimo[1])
            ultimo[1] = Math.max(ultimo[1], r[1]);
        else
            unidos.push([r[0], r[1]]);
    }
    return unidos;
}
export function teclaIniciaBusqueda({ key, ctrlKey = false, metaKey = false, altKey = false }, focoEnCampo) {
    if (focoEnCampo || ctrlKey || metaKey || altKey)
        return false;
    return key.length === 1 && /^\p{L}$/u.test(key);
}
