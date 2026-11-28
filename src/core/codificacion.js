export function bytesABase64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000)
        s += String.fromCharCode.apply(null, (bytes.subarray(i, i + 0x8000)));
    return btoa(s);
}
export function base64ABytes(texto) {
    const s = atob(texto);
    const b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++)
        b[i] = s.charCodeAt(i);
    return b;
}
export function bytesABase64Url(bytes) {
    return bytesABase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function base64UrlABytes(texto) {
    const relleno = '='.repeat((4 - texto.length % 4) % 4);
    return base64ABytes((texto + relleno).replace(/-/g, '+').replace(/_/g, '/'));
}
export function bytesAHex(bytes) {
    return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}
export function hexAleatorio(n = 32, cripto = globalThis.crypto) {
    return bytesAHex(cripto.getRandomValues(new Uint8Array(n)));
}
export function uuidAleatorio(prefijo = '', cripto = globalThis.crypto) {
    return cripto?.randomUUID ? cripto.randomUUID() : `${prefijo}${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
