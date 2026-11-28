import { TiempoUtils } from '../core/tiempo-utils.js';
import { superaUnaLinea } from '../core/dom.js';
import { duracionCompacta, horaCorta } from '../core/resumen-tarjeta.js';
export const NS_SVG = 'http://www.w3.org/2000/svg';
export function el(tag, clase = '', texto = '') {
    const n = document.createElement(tag);
    if (clase)
        n.className = clase;
    if (texto)
        n.textContent = texto;
    return n;
}
export function circulo(clase) {
    const c = (document.createElementNS(NS_SVG, 'circle'));
    c.setAttribute('class', clase);
    c.setAttribute('cx', '50');
    c.setAttribute('cy', '50');
    c.setAttribute('r', '44');
    c.setAttribute('pathLength', '100');
    return c;
}
export const fijar = (n, texto) => { if (n.textContent !== texto)
    n.textContent = texto; };
export const mostrar = (n, visible) => n.classList.toggle('hidden', !visible);
export const entonar = (n, tono) => { n.dataset.tono = tono || 'neutro'; };
export const versionesQueEntre = new WeakMap();
export function fijarQueEntre(n, textos) {
    const versiones = [textos ?? ''].flat();
    versionesQueEntre.set(n, versiones);
    fijar(n, versiones[0]);
    for (let i = 1; i < versiones.length && superaUnaLinea(n, n.scrollHeight); i++)
        fijar(n, versiones[i]);
}
export const pad2 = TiempoUtils.pad2;
export const fraseBanco = banco => `${banco.positivo ? '▲' : '▼'} ${duracionCompacta(Math.abs(banco.minutos))} ${banco.positivo ? 'extras' : 'faltantes'} esta semana`;
export const etiquetaBalance = d => (d.tipo === 'registro' && !d.cerrado && d.balance.etiqueta === 'Extra' ? 'Extra de hoy' : d.balance.etiqueta);
export const tonoBanco = banco => (banco ? (banco.positivo ? 'green' : 'red') : 'neutro');
export function crearDuracion(clase = '') {
    const raiz = el('span', `est-duracion ${clase}`.trim());
    const h = el('span', 'est-num');
    const hu = el('span', 'est-unidad', 'h');
    const m = el('span', 'est-num');
    const mu = el('span', 'est-unidad', 'min');
    raiz.append(h, hu, m, mu);
    return { raiz, h, hu, m, mu };
}
export function pintarDuracion(d, { horas, minutos }) {
    const conHoras = horas > 0;
    const conMinutos = !conHoras || minutos > 0;
    mostrar(d.h, conHoras);
    mostrar(d.hu, conHoras);
    mostrar(d.m, conMinutos);
    mostrar(d.mu, conMinutos);
    fijar(d.h, String(horas));
    fijar(d.m, String(minutos));
}
export function crearDato(etiqueta, clase = 'est-dato') {
    const raiz = el('div', clase);
    const e = el('span', 'est-dato-etiqueta', etiqueta);
    const valor = el('span', 'est-dato-valor');
    raiz.append(e, valor);
    return { raiz, etiqueta: e, valor };
}
export function pintarDato(d, etiqueta, valor, tono) {
    fijar(d.etiqueta, etiqueta);
    fijar(d.valor, valor);
    entonar(d.raiz, tono);
}
export function textoDia(dia) {
    if (dia.totalMin > 0)
        return duracionCompacta(dia.totalMin);
    if (dia.estado === 'especial')
        return `${dia.emoji} ${dia.etiqueta}`.trim();
    return { 'sin-salida': 'sin salida', 'sin-registro': 'sin registro', futuro: 'pendiente' }[(dia.estado)] ?? '—';
}
export function crearDias(max = 7) {
    const raiz = el('div', 'est-dias');
    const celdas = Array.from({ length: max }, () => {
        const c = el('div', 'est-dia');
        const sigla = el('span', 'est-dia-sigla');
        const valor = el('span', 'est-dia-valor');
        c.append(sigla, valor);
        raiz.append(c);
        return { raiz: c, sigla, valor };
    });
    return { raiz, celdas };
}
export function pintarDias(d, dias) {
    d.celdas.forEach((c, i) => {
        const dia = dias[i];
        mostrar(c.raiz, !!dia);
        if (!dia)
            return;
        fijar(c.sigla, dia.sigla);
        fijar(c.valor, dia.estado === 'especial' && dia.emoji ? dia.emoji : horaCorta(dia.totalMin));
        c.raiz.dataset.color = dia.color ?? 'neutro';
        c.raiz.dataset.estado = dia.estado;
        c.raiz.classList.toggle('hoy', !!dia.hoy);
    });
}
