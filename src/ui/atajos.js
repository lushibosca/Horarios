import { $ } from '../core/dom.js';
import { STORAGE_KEYS } from '../core/constantes.js';
import { Almacenamiento } from '../core/almacenamiento.js';
import { EventosApp } from '../core/eventos.js';
import { Movimiento } from '../core/movimiento.js';
import { html, montar } from '../core/html.js';
import { DestinoRespaldo } from '../services/destino-respaldo.js';
import { RecordatorioPush } from '../services/recordatorio-push.js';
import { SincronizacionGist } from '../services/sincronizacion-gist.js';
import { SincronizacionDrive } from '../services/sincronizacion-drive.js';
import { MAX_ATAJOS, normalizarAtajos, alternarAtajo } from '../services/atajos.js';
import { Animaciones } from './animaciones.js';
import { GestorModales } from './gestor-modales.js';
import { Configuracion } from './configuracion.js';
import { Personalizacion } from './personalizacion.js';
import { CentroRespaldo } from './centro-respaldo.js';
import { Notificaciones } from './notificaciones.js';
import { RespaldoLocal } from './respaldo-local.js';
import { IconosAnimados } from './iconos-animados.js';
import { OrdenTarjetas } from './orden-tarjetas.js';
import { mostrarToast } from './toast.js';
const _ETIQUETAS_ANIMACIONES = { auto: 'Auto', on: 'Sí', off: 'No' };
const _NOMBRE_NUBE = { gist: 'Gist', drive: 'Drive' };
function _flechaRespaldo(tipo) {
    const nube = DestinoRespaldo.nubeActiva();
    if (nube) {
        return {
            flecha: { base: nube === 'drive' ? 'drive' : 'nube', sentido: tipo },
            titulo: `${tipo === 'subir' ? 'Subir a' : 'Bajar de'} ${_NOMBRE_NUBE[nube]}`
        };
    }
    return tipo === 'subir'
        ? { flecha: { base: 'bandeja', sentido: 'bajar' }, titulo: 'Respaldar' }
        : { flecha: { base: 'bandeja', sentido: 'subir' }, titulo: 'Restaurar' };
}
async function _compartirApp() {
    const url = new URL('./', location.href).href;
    if (navigator.share) {
        try {
            await navigator.share({ title: 'Horarios', url });
            return;
        }
        catch (e) {
            if ((e).name === 'AbortError')
                return;
        }
    }
    try {
        await navigator.clipboard.writeText(url);
        mostrarToast('Enlace de la app copiado', 'success');
    }
    catch {
        mostrarToast(`No se pudo copiar el enlace: ${url}`, 'error');
    }
}
const CATALOGO = [
    {
        id: 'bajar', nombre: 'Bajar / Restaurar', descripcion: 'Baja del destino principal (Gist o Drive); si es un archivo, restaura desde uno',
        estado: () => _flechaRespaldo('bajar'),
        accion: (btn) => { IconosAnimados.animarFlecha(btn, DestinoRespaldo.nubeActiva() ? 'bajar' : 'subir'); $('btn-hist-restaurar')?.click(); }
    },
    {
        id: 'subir', nombre: 'Subir / Respaldar', descripcion: 'Sube al destino principal (Gist o Drive); si es un archivo, guarda uno de respaldo',
        estado: () => _flechaRespaldo('subir'),
        accion: (btn) => { IconosAnimados.animarFlecha(btn, DestinoRespaldo.nubeActiva() ? 'subir' : 'bajar'); $('btn-hist-respaldar')?.click(); }
    },
    {
        id: 'exportar', nombre: 'Exportar a archivo', descripcion: 'Guarda tus registros en un archivo, uses o no la nube',
        estado: () => ({ icono: '#icon-download', titulo: 'Exportar a archivo' }),
        accion: () => RespaldoLocal.mostrarExportar(true)
    },
    {
        id: 'importar', nombre: 'Importar desde archivo', descripcion: 'Carga registros desde un archivo, uses o no la nube',
        estado: () => ({ icono: '#icon-upload', titulo: 'Importar desde archivo' }),
        accion: () => RespaldoLocal.mostrarImportar(true)
    },
    {
        id: 'deshacer', nombre: 'Deshacer', descripcion: 'Deshace el último cambio en los registros',
        estado: () => ({ icono: '#icon-undo', titulo: 'Deshacer (Ctrl+Z)', desactivado: !!(($('btn-undo'))?.disabled) }),
        accion: (btn) => { IconosAnimados.girarIcono(btn, -1); $('btn-undo')?.click(); }
    },
    {
        id: 'rehacer', nombre: 'Rehacer', descripcion: 'Vuelve a aplicar el cambio deshecho',
        estado: () => ({ icono: '#icon-redo', titulo: 'Rehacer (Ctrl+Y)', desactivado: !!(($('btn-redo'))?.disabled) }),
        accion: (btn) => { IconosAnimados.girarIcono(btn, 1); $('btn-redo')?.click(); }
    },
    {
        id: 'personalizar', nombre: 'Personalizar', descripcion: 'Abre la personalización: tema, énfasis, tarjeta de estado y calendario',
        estado: () => ({ icono: '#icon-grid-group', titulo: 'Personalizar' }),
        accion: () => Personalizacion.abrir()
    },
    {
        id: 'respaldo', nombre: 'Respaldo y sincronización', descripcion: 'Abre el respaldo: destinos, cifrado y sincronización automática',
        estado: () => (SincronizacionGist.conectado() || SincronizacionDrive.conectado())
            ? { icono: '#icon-cloud', titulo: 'Respaldo y sincronización' }
            : { icono: '#icon-cloud', tachado: true, titulo: 'Respaldo y sincronización (sin Gist ni Drive configurados)' },
        accion: () => CentroRespaldo.abrir()
    },
    {
        id: 'ayuda', nombre: 'Ayuda', descripcion: 'Abre la ayuda con buscador',
        estado: () => ({ icono: '#icon-help', titulo: 'Ayuda' }),
        accion: () => Configuracion.abrirModalAyuda()
    },
    {
        id: 'compartir', nombre: 'Compartir la app', descripcion: 'Envía el enlace de la app, o lo copia si el dispositivo no permite compartir',
        estado: () => ({ icono: '#icon-share', titulo: 'Compartir la app' }),
        accion: () => { _compartirApp(); }
    },
    {
        id: 'ajustes', nombre: 'Ajustes', descripcion: 'Abre los ajustes de la app',
        estado: () => ({ icono: '#icon-settings', titulo: 'Ajustes' }),
        accion: () => Configuracion.abrirConfig()
    },
    {
        id: 'notificaciones', nombre: 'Notificaciones', descripcion: 'Activa o configura el aviso de horario cumplido',
        estado: () => RecordatorioPush.getHabilitado()
            ? { icono: '#icon-bell', titulo: 'Notificaciones' }
            : { icono: '#icon-bell', tachado: true, titulo: 'Notificaciones (desactivadas)' },
        accion: () => Notificaciones.abrirModalNotificaciones()
    },
    {
        id: 'animaciones', nombre: 'Reducir animaciones', descripcion: 'Alterna entre Auto, Sí y No',
        estado: () => ({ icono: '#icon-activity', titulo: `Reducir animaciones: ${_ETIQUETAS_ANIMACIONES[Movimiento.modo()]}` }),
        accion: () => { Movimiento.siguienteModo(); mostrarToast(`Reducir animaciones: ${_ETIQUETAS_ANIMACIONES[Movimiento.modo()]}`, 'info'); }
    },
];
const _IDS = CATALOGO.map(a => a.id);
const _porId = (id) => CATALOGO.find(a => a.id === id);
function obtenerAtajos() {
    return normalizarAtajos(Almacenamiento.getObject(STORAGE_KEYS.ATAJOS, null, true), _IDS);
}
function _guardar(lista) {
    Almacenamiento.setItem(STORAGE_KEYS.ATAJOS, lista, true);
}
const _SVG_NS = 'http://www.w3.org/2000/svg';
let _mascaras = 0;
function _svg(tag, attrs) {
    const el = document.createElementNS(_SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    return el;
}
function _iconoTachado(svg, href) {
    const id = `atajo-tachado-${++_mascaras}`;
    const mascara = _svg('mask', { id, maskUnits: 'userSpaceOnUse', x: '0', y: '0', width: '16', height: '16' });
    mascara.append(_svg('rect', { width: '16', height: '16', fill: 'white' }), _svg('path', { d: 'M1.2 1.2 14.8 14.8', stroke: 'black', 'stroke-width': '3.2', 'stroke-linecap': 'round' }));
    const defs = _svg('defs', {});
    defs.append(mascara);
    svg.replaceChildren(defs, _svg('use', { href, mask: `url(#${id})` }), _svg('use', { href: '#icon-tachado' }));
}
function _ponerIcono(btn, est) {
    const svg = btn.querySelector('svg');
    if (!svg)
        return;
    const clave = est.flecha ? `${est.flecha.base}-${est.flecha.sentido}` : `${est.icono ?? ''}${est.tachado ? '|tachado' : ''}`;
    if (svg.dataset.icono === clave)
        return;
    svg.dataset.icono = clave;
    if (est.flecha) {
        IconosAnimados.ponerIconoFlecha(btn, est.flecha.base, est.flecha.sentido);
        return;
    }
    if (est.tachado) {
        _iconoTachado(svg, est.icono ?? '');
        return;
    }
    svg.replaceChildren(_svg('use', { href: est.icono ?? '' }));
}
function _aplicarEstado(btn, def) {
    const est = def.estado();
    btn.title = est.titulo;
    btn.setAttribute('aria-label', est.titulo);
    btn.disabled = !!est.desactivado;
    _ponerIcono(btn, est);
}
function actualizarEstados() {
    const grilla = $('atajos-botones');
    if (!grilla)
        return;
    grilla.querySelectorAll('button[data-atajo]').forEach(btn => {
        const def = _porId((btn).dataset.atajo);
        if (def)
            _aplicarEstado((btn), def);
    });
}
function _dibujar() {
    const grilla = $('atajos-botones');
    if (!grilla)
        return;
    const defs = obtenerAtajos().flatMap(id => _porId(id) ?? []);
    montar(grilla, html `${defs.map(def => html `<button class="atajo-btn" id="atajo-${def.id}" data-atajo="${def.id}" type="button"><svg class="icon"></svg></button>`)}`);
    actualizarEstados();
}
function renderizar(animar = true) {
    if (animar)
        Animaciones._animarAlturaCambio($('card-atajos'), _dibujar);
    else
        _dibujar();
}
function _sincronizarSelector() {
    const lista = $('lista-atajos-opciones');
    if (!lista)
        return;
    const elegidos = obtenerAtajos();
    const llena = elegidos.length >= MAX_ATAJOS;
    lista.querySelectorAll('button[data-atajo]').forEach(btn => {
        const activo = elegidos.includes((btn).dataset.atajo ?? '');
        btn.classList.toggle('btn-activo', activo);
        (btn).disabled = !activo && llena;
    });
    const contador = $('atajos-contador');
    if (contador)
        contador.textContent = `${elegidos.length}/${MAX_ATAJOS}`;
}
function _renderizarSelector() {
    const lista = $('lista-atajos-opciones');
    if (!lista)
        return;
    const elegidos = obtenerAtajos();
    const llena = elegidos.length >= MAX_ATAJOS;
    montar(lista, html `${CATALOGO.map(def => {
        const activo = elegidos.includes(def.id);
        return html `<button type="button" class="${activo ? 'btn-activo' : ''}" data-atajo="${def.id}" ${!activo && llena ? 'disabled' : ''}>
            <svg class="icon"></svg>
            <span class="settings-list-text"><span>${def.nombre}</span><span class="settings-list-desc">${def.descripcion}</span></span>
            <span class="toggle-switch" aria-hidden="true"></span>
        </button>`;
    })}`);
    lista.querySelectorAll('button[data-atajo]').forEach(btn => {
        const def = _porId((btn).dataset.atajo);
        if (def)
            _ponerIcono(btn, def.estado());
    });
    const contador = $('atajos-contador');
    if (contador)
        contador.textContent = `${elegidos.length}/${MAX_ATAJOS}`;
}
function abrirSelectorAtajos() {
    GestorModales.abrirConPadre('modal-atajos', _renderizarSelector);
}
function cerrarModalAtajos() {
    GestorModales.cerrarConPadre('modal-atajos');
}
function _ocultarTarjeta() {
    cerrarModalAtajos();
    OrdenTarjetas.ocultarConAviso('atajos');
}
function _alternarDesdeSelector(id) {
    const { lista, lleno } = alternarAtajo(obtenerAtajos(), id);
    if (lleno) {
        mostrarToast(`Máximo ${MAX_ATAJOS} atajos`, 'error');
        return;
    }
    _guardar(lista);
    _sincronizarSelector();
    renderizar();
}
function bindEventos() {
    $('atajos-botones')?.addEventListener('click', (e) => {
        const btn = (e.target).closest('button[data-atajo]');
        if (!btn)
            return;
        const def = _porId((btn).dataset.atajo);
        if (!def || (btn).disabled)
            return;
        def.accion((btn));
        actualizarEstados();
    });
    $('btn-atajos-agregar')?.addEventListener('click', () => abrirSelectorAtajos());
    $('lista-atajos-opciones')?.addEventListener('click', (e) => {
        const btn = (e.target).closest('button[data-atajo]');
        if (btn)
            _alternarDesdeSelector((btn).dataset.atajo ?? '');
    });
    document.querySelector('#modal-atajos .btn-cancel')?.addEventListener('click', () => cerrarModalAtajos());
    $('btn-atajos-ocultar')?.addEventListener('click', () => _ocultarTarjeta());
    GestorModales.registrarAccionVolver('modal-atajos', cerrarModalAtajos);
}
EventosApp.on('historial:cambio', actualizarEstados);
EventosApp.on('historico:botones', actualizarEstados);
EventosApp.on('config:atajos', () => renderizar());
EventosApp.on('push:habilitado', actualizarEstados);
EventosApp.on('respaldo:conexion', actualizarEstados);
export const Atajos = { renderizar, actualizarEstados, obtenerAtajos, cerrarModalAtajos, bindEventos };
