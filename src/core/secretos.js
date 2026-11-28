function _almacen(cual) {
    try {
        return globalThis[cual] ?? null;
    }
    catch {
        return null;
    }
}
function _leer(cual, clave) {
    try {
        return _almacen(cual)?.getItem(clave) ?? '';
    }
    catch {
        return '';
    }
}
function _quitar(cual, clave) {
    try {
        _almacen(cual)?.removeItem(clave);
    }
    catch { }
}
function leer(clave) {
    return _leer('sessionStorage', clave) || _leer('localStorage', clave);
}
function esRecordado(clave) {
    return _leer('localStorage', clave) !== '';
}
function olvidar(clave) {
    _quitar('sessionStorage', clave);
    _quitar('localStorage', clave);
}
function guardar(clave, valor, recordar = false) {
    if (!valor) {
        olvidar(clave);
        return true;
    }
    const donde = recordar ? 'localStorage' : 'sessionStorage';
    const otro = recordar ? 'sessionStorage' : 'localStorage';
    try {
        const almacen = _almacen(donde);
        if (!almacen)
            return false;
        almacen.setItem(clave, valor);
        _quitar(otro, clave);
        return true;
    }
    catch {
        return false;
    }
}
export const Secretos = { leer, guardar, olvidar, esRecordado };
