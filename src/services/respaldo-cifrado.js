import { cifrar, descifrar, esSobre, ErrorCifrado } from '../core/cifrado.js';
import { SeguridadYUtils as S } from '../core/seguridad.js';
function _comoError(err) {
    if (err instanceof ErrorCifrado)
        return { error: err.message, codigo: err.codigo };
    return { error: 'No se pudo procesar el respaldo', codigo: 'formato' };
}
function _parsear(texto) {
    try {
        const dato = JSON.parse(texto, S.reviverJSONSeguro);
        return dato && typeof dato === 'object' && !Array.isArray(dato) ? dato : null;
    }
    catch {
        return null;
    }
}
async function sellar(respaldo, frase, { sal = null } = {}) {
    try {
        const sobre = await cifrar(JSON.stringify(respaldo), frase, { sal });
        return { texto: JSON.stringify(sobre), sal: sobre.sal };
    }
    catch (err) {
        return _comoError(err);
    }
}
async function abrir(texto, frase, { exigirCifrado = false } = {}) {
    if (typeof texto !== 'string' || texto.length > S.SECURITY_LIMITS.MAX_JSON_SIZE) {
        return { error: 'El contenido es demasiado grande o no es texto', codigo: 'formato' };
    }
    const dato = _parsear(texto);
    if (!dato)
        return { error: 'Formato de archivo inválido', codigo: 'formato' };
    if (!esSobre(dato)) {
        if (exigirCifrado)
            return { error: 'El contenido tendría que estar cifrado y está en claro: alguien lo cambió. No se usa', codigo: 'sin-cifrar' };
        return { datos: dato, cifrado: false, sal: null };
    }
    if (!frase)
        return { error: 'El contenido está cifrado: ingresá la frase de cifrado', codigo: 'sin-frase' };
    try {
        const plano = await descifrar(dato, frase);
        const datos = _parsear(plano);
        if (!datos || esSobre(datos))
            return { error: 'El contenido cifrado no tiene el formato de un respaldo', codigo: 'formato' };
        return { datos, cifrado: true, sal: (dato).sal };
    }
    catch (err) {
        return _comoError(err);
    }
}
export const RespaldoCifrado = { sellar, abrir };
