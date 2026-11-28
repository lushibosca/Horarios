import { Almacenamiento } from './almacenamiento.js';
export function siguienteEnCiclo(ids, id) {
    return ids[(ids.indexOf(id) + 1) % ids.length];
}
export function catalogoCiclico(lista, { porDefecto = lista[0].id, desconocidoEsPorDefecto = false } = {}) {
    const ids = lista.map(x => x.id);
    const esValido = id => ids.includes(id);
    const normalizar = id => (esValido(id) ? id : porDefecto);
    return Object.freeze({
        porDefecto,
        esValido,
        normalizar,
        siguiente: id => siguienteEnCiclo(ids, desconocidoEsPorDefecto ? normalizar(id) : id),
        etiqueta: id => lista[ids.indexOf(normalizar(id))].label
    });
}
export function opcionGuardada(clave, catalogo, porDefecto = () => catalogo.porDefecto) {
    let valor = null;
    return {
        get() {
            if (valor === null) {
                const guardado = Almacenamiento.getItem(clave, null);
                valor = catalogo.esValido(guardado) ? guardado : porDefecto();
            }
            return (valor);
        },
        set(id) {
            if (!catalogo.esValido(id))
                return false;
            valor = id;
            Almacenamiento.setItem(clave, id);
            return true;
        },
        olvidar() { valor = null; }
    };
}
