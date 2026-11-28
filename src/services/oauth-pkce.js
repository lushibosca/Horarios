import { bytesABase64Url } from '../core/codificacion.js';
const VERIFICADOR_REGEX = /^[A-Za-z0-9._~-]{43,128}$/;
const base64Url = bytesABase64Url;
function aleatorio(n = 32, cripto = globalThis.crypto) {
    return base64Url(cripto.getRandomValues(new Uint8Array(n)));
}
async function desafioS256(verificador, cripto = globalThis.crypto) {
    const digest = await cripto.subtle.digest('SHA-256', new TextEncoder().encode(verificador));
    return base64Url(new Uint8Array(digest));
}
async function nuevoPedido(cripto = globalThis.crypto) {
    const verificador = aleatorio(48, cripto);
    return { state: aleatorio(32, cripto), verificador, desafio: await desafioS256(verificador, cripto) };
}
function esVerificadorValido(v) { return typeof v === 'string' && VERIFICADOR_REGEX.test(v); }
export const OAuthPKCE = { aleatorio, desafioS256, nuevoPedido, esVerificadorValido, base64Url };
