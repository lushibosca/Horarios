import { bytesABase64, base64ABytes } from './codificacion.js';
export const FORMATO_SOBRE = 'horarios-cifrado';
const VERSION_SOBRE = 1;
const KDF = 'PBKDF2-SHA-256';
export const ITERACIONES = 600000;
const ITERACIONES_MAX = 2000000;
const LARGO_SAL = 16;
const LARGO_IV = 12;
const MAX_DATOS_BASE64 = 6 * 1024 * 1024;
export const FRASE_MIN = 20;
const AAD = `${FORMATO_SOBRE}/${VERSION_SOBRE}`;
const CONSONANTES = 'bcdfgjklmnprstvz';
const VOCALES = 'aeiou';
const PALABRAS = 5;
const SILABAS_POR_PALABRA = 3;
export class ErrorCifrado extends Error {
    constructor(mensaje, codigo = 'formato') {
        super(mensaje);
        this.name = 'ErrorCifrado';
        this.codigo = codigo;
    }
}
const aBase64 = bytesABase64;
function desdeBase64(texto, largoMax = MAX_DATOS_BASE64) {
    if (typeof texto !== 'string' || texto.length > largoMax || !/^[A-Za-z0-9+/]*={0,2}$/.test(texto)) {
        throw new ErrorCifrado('el sobre cifrado no tiene el formato esperado', 'formato');
    }
    return base64ABytes(texto);
}
export function normalizarFrase(frase) {
    return String(frase === null || frase === undefined ? '' : frase).normalize('NFC').trim();
}
export function evaluarFrase(frase) {
    const f = normalizarFrase(frase);
    if (f.length < FRASE_MIN) {
        return { ok: false, frase: f, debil: false, motivo: `La frase tiene que tener al menos ${FRASE_MIN} caracteres (tiene ${f.length}).` };
    }
    const distintos = new Set(f.toLowerCase()).size;
    const debil = distintos < 8 || /^[\d\s]+$/.test(f) || /^(.{1,4})\1+$/.test(f);
    return { ok: true, frase: f, debil, motivo: debil ? 'La frase parece fácil de adivinar: conviene generar una.' : '' };
}
export function generarFrase(bytesAleatorios) {
    const silabas = CONSONANTES.length * VOCALES.length;
    const tope = Math.floor(256 / silabas) * silabas;
    const pila = [];
    const siguiente = () => {
        for (;;) {
            if (!pila.length)
                pila.push(...Array.from(bytesAleatorios(64)));
            const b = (pila.pop());
            if (b < tope)
                return b % silabas;
        }
    };
    const palabras = [];
    for (let p = 0; p < PALABRAS; p++) {
        let w = '';
        for (let s = 0; s < SILABAS_POR_PALABRA; s++) {
            const i = siguiente();
            w += CONSONANTES[Math.floor(i / VOCALES.length)] + VOCALES[i % VOCALES.length];
        }
        palabras.push(w);
    }
    return palabras.join('-');
}
let _claveCache = null;
async function derivarClave(frase, sal, iter, cripto) {
    const c = _claveCache;
    if (c && c.frase === frase && c.sal === sal && c.iter === iter)
        return c.clave;
    const material = await cripto.subtle.importKey('raw', new TextEncoder().encode(frase), 'PBKDF2', false, ['deriveKey']);
    const clave = await cripto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: (desdeBase64(sal, 64)), iterations: iter }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    _claveCache = { frase, sal, iter, clave };
    return clave;
}
export function olvidarClave() {
    _claveCache = null;
}
export function esSobre(dato) {
    return !!dato && typeof dato === 'object' && !Array.isArray(dato) && (dato).formato === FORMATO_SOBRE;
}
export function sobreValido(sobre) {
    const mal = (m) => new ErrorCifrado(m, 'formato');
    if (!sobre || typeof sobre !== 'object' || Array.isArray(sobre))
        throw mal('el contenido no es un sobre cifrado de Horarios');
    const s = (sobre);
    if (s.formato !== FORMATO_SOBRE)
        throw mal('el contenido no está cifrado por Horarios (¿es de otra app?)');
    if (s.version !== VERSION_SOBRE || s.kdf !== KDF)
        throw mal('el contenido cifrado es de una versión que esta app no conoce');
    if (!Number.isInteger(s.iter) || s.iter < ITERACIONES || s.iter > ITERACIONES_MAX)
        throw mal('el contenido cifrado tiene parámetros no válidos');
    if (desdeBase64(s.sal, 64).length !== LARGO_SAL || desdeBase64(s.iv, 64).length !== LARGO_IV)
        throw mal('el contenido cifrado tiene parámetros no válidos');
    if (typeof s.datos !== 'string' || s.datos.length < 24)
        throw mal('el contenido cifrado no tiene datos');
    return s;
}
export async function cifrar(texto, frase, { sal = null, cripto = globalThis.crypto } = {}) {
    const e = evaluarFrase(frase);
    if (!e.ok)
        throw new ErrorCifrado(e.motivo, 'frase');
    if (sal !== null && desdeBase64(sal, 64).length !== LARGO_SAL)
        throw new ErrorCifrado('la sal no es válida', 'formato');
    const salB64 = sal || aBase64(cripto.getRandomValues(new Uint8Array(LARGO_SAL)));
    const iv = cripto.getRandomValues(new Uint8Array(LARGO_IV));
    const clave = await derivarClave(e.frase, salB64, ITERACIONES, cripto);
    const cifrado = new Uint8Array(await cripto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(AAD) }, clave, new TextEncoder().encode(texto)));
    return { formato: FORMATO_SOBRE, version: VERSION_SOBRE, kdf: KDF, iter: ITERACIONES, sal: salB64, iv: aBase64(iv), datos: aBase64(cifrado) };
}
export async function descifrar(sobre, frase, { cripto = globalThis.crypto } = {}) {
    const s = sobreValido(sobre);
    const e = evaluarFrase(frase);
    if (!e.ok)
        throw new ErrorCifrado(e.motivo, 'frase');
    const clave = await derivarClave(e.frase, s.sal, s.iter, cripto);
    try {
        const plano = await cripto.subtle.decrypt({ name: 'AES-GCM', iv: (desdeBase64(s.iv, 64)), additionalData: new TextEncoder().encode(AAD) }, clave, (desdeBase64(s.datos)));
        return new TextDecoder('utf-8', { fatal: true }).decode(plano);
    }
    catch (err) {
        if (err instanceof ErrorCifrado)
            throw err;
        throw new ErrorCifrado('No se pudo descifrar: la frase es incorrecta o el contenido fue alterado.', 'descifrado');
    }
}
