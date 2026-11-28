import { SeguridadYUtils } from './seguridad.js';
const SCRIPTS_PERMITIDOS = ['./sw.js'];
const _politica = (globalThis).trustedTypes?.createPolicy?.('horarios', {
    createHTML: (s) => s,
    createScriptURL: (url) => {
        if (!SCRIPTS_PERMITIDOS.includes(url))
            throw new TypeError(`Script no permitido: ${url}`);
        return url;
    },
});
class HtmlSeguro {
    constructor(valor) { this.valor = valor; }
    toString() { return this.valor; }
}
function aTexto(v) {
    if (v == null || v === false)
        return '';
    if (v instanceof HtmlSeguro)
        return v.valor;
    if (Array.isArray(v))
        return v.map(aTexto).join('');
    return SeguridadYUtils.escapeHtml(v);
}
export function html(literales, ...valores) {
    let out = literales[0];
    for (let i = 0; i < valores.length; i++)
        out += aTexto(valores[i]) + literales[i + 1];
    return new HtmlSeguro(out);
}
export function crudo(s) { return new HtmlSeguro(String(s)); }
export function icono(href, clase = '') {
    return html `<svg class="${clase ? `icon ${clase}` : 'icon'}"><use href="${href}"/></svg>`;
}
export function esHtmlSeguro(v) { return v instanceof HtmlSeguro; }
export function aHtmlConfiable(contenido) {
    if (!esHtmlSeguro(contenido))
        throw new TypeError('aHtmlConfiable: el contenido debe ser un html`...`');
    return _politica ? _politica.createHTML(contenido.valor) : contenido.valor;
}
export function urlScriptConfiable(url) {
    if (!SCRIPTS_PERMITIDOS.includes(url))
        throw new TypeError(`Script no permitido: ${url}`);
    return _politica ? _politica.createScriptURL(url) : url;
}
export function montar(el, contenido) {
    el.innerHTML = aHtmlConfiable(contenido);
}
