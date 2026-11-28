import { $ } from '../core/dom.js';
import { siguienteEnCiclo } from '../core/catalogo.js';
import { STORAGE_KEYS, ENFASIS_IDS } from '../core/constantes.js';
import { Almacenamiento } from '../core/almacenamiento.js';
import { EventosApp } from '../core/eventos.js';
const TEMAS = ['light', 'dark', 'medianoche', 'pink', 'green', 'blue', 'lilac', 'crema'];
const MUESTRAS = Object.freeze({
    light: { etiqueta: 'Claro', fondo: '#f5f6fa', acento: 'rgba(76, 114, 172, 0.8)' },
    dark: { etiqueta: 'Oscuro', fondo: '#131314', acento: 'rgba(76, 114, 172, 0.8)' },
    medianoche: { etiqueta: 'Medianoche', fondo: '#0b1120', acento: 'rgba(8, 145, 178, 0.9)' },
    pink: { etiqueta: 'Rosa', fondo: '#fdf1f6', acento: 'rgba(194, 85, 127, 0.9)' },
    green: { etiqueta: 'Verde', fondo: '#f0f8f2', acento: 'rgba(63, 143, 99, 0.9)' },
    blue: { etiqueta: 'Azul', fondo: '#eef4fc', acento: 'rgba(76, 114, 172, 0.8)' },
    lilac: { etiqueta: 'Lila', fondo: '#f6f3fc', acento: 'rgba(124, 92, 191, 0.9)' },
    crema: { etiqueta: 'Crema', fondo: '#fbf6ee', acento: 'rgba(176, 106, 50, 0.9)' }
});
const ENFASIS = ENFASIS_IDS;
const FONDO_MUESTRA_ENFASIS = 'var(--bg-body)';
const MUESTRAS_ENFASIS = Object.freeze({
    predeterminado: { etiqueta: 'Predeterminado', fondo: FONDO_MUESTRA_ENFASIS, acento: 'rgba(76, 114, 172, 0.8)' },
    lima: { etiqueta: 'Lima', fondo: FONDO_MUESTRA_ENFASIS, acento: '#9ab85a' },
    naranja: { etiqueta: 'Naranja', fondo: FONDO_MUESTRA_ENFASIS, acento: '#d9935f' },
    neutro: { etiqueta: 'Neutro', fondo: FONDO_MUESTRA_ENFASIS, acento: '#d4d4d8' },
    violeta: { etiqueta: 'Violeta', fondo: FONDO_MUESTRA_ENFASIS, acento: '#8c84d4' },
    azul: { etiqueta: 'Azul', fondo: FONDO_MUESTRA_ENFASIS, acento: '#5b88cc' },
    rosa: { etiqueta: 'Rosa', fondo: FONDO_MUESTRA_ENFASIS, acento: '#d4829f' },
    turquesa: { etiqueta: 'Turquesa', fondo: FONDO_MUESTRA_ENFASIS, acento: '#5fb4c4' }
});
function muestras() {
    return TEMAS.map(id => ({ id, ...MUESTRAS[id] }));
}
function muestrasEnfasis() {
    return ENFASIS.map(id => ({ id, ...MUESTRAS_ENFASIS[id] }));
}
function enfasisGuardado() {
    const raw = Almacenamiento.getItem(STORAGE_KEYS.ENFASIS, null, true);
    return ENFASIS.includes(raw) ? raw : 'predeterminado';
}
function guardarEnfasis(enfasis) {
    Almacenamiento.setItem(STORAGE_KEYS.ENFASIS, enfasis, true);
}
function migrarEnfasisLegado(idsPerfiles) {
    const legado = Almacenamiento.getItem(STORAGE_KEYS.ENFASIS, null);
    if (legado === null)
        return;
    idsPerfiles.forEach(id => {
        const clave = `${STORAGE_KEYS.ENFASIS}_${id}`;
        if (Almacenamiento.getItem(clave) === null)
            Almacenamiento.setItem(clave, legado);
    });
    Almacenamiento.removeItem(STORAGE_KEYS.ENFASIS);
}
EventosApp.on('config:enfasis', () => aplicarEnfasis(enfasisGuardado()));
function aplicarEnfasis(enfasis) {
    if (enfasis === 'predeterminado' || !ENFASIS.includes(enfasis))
        document.documentElement.removeAttribute('data-enfasis');
    else
        document.documentElement.setAttribute('data-enfasis', enfasis);
    sincronizarBarraDelSistema();
}
function temaGuardado() {
    const raw = Almacenamiento.getItem(STORAGE_KEYS.TEMA_OSCURO, null);
    if (raw === null)
        return 'dark';
    if (raw === 'true')
        return 'dark';
    if (raw === 'false')
        return 'light';
    return TEMAS.includes(raw) ? raw : 'dark';
}
function aplicarTema(tema) {
    document.documentElement.classList.toggle('dark-mode', tema === 'dark');
    if (tema === 'light' || tema === 'dark') {
        document.documentElement.removeAttribute('data-theme');
    }
    else {
        document.documentElement.setAttribute('data-theme', tema);
    }
    const esClaro = tema === 'light';
    ['theme-toggle', 'theme-toggle-config', 'btn-tema-selector'].forEach(id => {
        const icon = $(id)?.querySelector('use');
        if (icon)
            icon.setAttribute('href', esClaro ? '#icon-moon' : '#icon-sun');
    });
    sincronizarBarraDelSistema();
}
function sincronizarBarraDelSistema() {
    const color = getComputedStyle(document.body).getPropertyValue('--bg-body').trim();
    if (!/^#[0-9a-f]{3,8}$/i.test(color))
        return;
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'theme-color';
        document.head.appendChild(meta);
    }
    meta.setAttribute('content', color);
}
const siguienteTema = (temaActual) => siguienteEnCiclo(TEMAS, temaActual);
export const GestorTemas = { temaGuardado, aplicarTema, siguienteTema, muestras, MUESTRAS, enfasisGuardado, guardarEnfasis, migrarEnfasisLegado, aplicarEnfasis, muestrasEnfasis, MUESTRAS_ENFASIS };
