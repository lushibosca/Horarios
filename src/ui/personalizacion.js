import { Preferencias } from '../core/preferencias.js';
import { STORAGE_KEYS } from '../core/constantes.js';
import { $, esPunteroFino } from '../core/dom.js';
import { EventosApp } from '../core/eventos.js';
import { Almacenamiento } from '../core/almacenamiento.js';
import { EstiloCalendario } from '../core/estilo-calendario.js';
import { EstiloTarjeta } from '../core/estilo-tarjeta.js';
import { GestorTemas } from './gestor-temas.js';
import { GestorModales } from './gestor-modales.js';
import { TarjetaFondos } from './tarjeta-fondos.js';
import { TarjetaEstilos } from './tarjeta-estilos.js';
import { Animaciones } from './animaciones.js';
import { VistaPrevia } from './vista-previa.js';
import { AccionesUI } from './acciones-ui.js';
const { actualizarUI } = AccionesUI;
const { getFondoCard, _getLabelFondo, toggleFondoCard } = TarjetaFondos;
function elegirTema(tema) {
    Almacenamiento.setItem(STORAGE_KEYS.TEMA_OSCURO, tema);
    GestorTemas.aplicarTema(tema);
}
function elegirEnfasis(enfasis) {
    GestorTemas.guardarEnfasis(enfasis);
    GestorTemas.aplicarEnfasis(enfasis);
}
function alternarTema() {
    elegirTema(GestorTemas.siguienteTema(GestorTemas.temaGuardado()));
}
const _MODOS_ANIM_HINT = ['off', 'barra', 'texto'];
const _ETIQUETAS_ANIM_HINT = { off: 'Desactivado', barra: 'Barra', texto: 'Texto' };
function _modoAnimHint() {
    if (!Preferencias.CICLO_HINT_AUTO.get())
        return 'off';
    return Preferencias.DESC_HITOS_NUMERO.get() ? 'texto' : 'barra';
}
const _esPC = esPunteroFino;
function toggleEstiloTarjeta() {
    EstiloTarjeta.siguiente();
    EventosApp.emit('config:hint-integrado');
    AccionesUI.cambiarConFundido(() => actualizarUI());
}
const toggleDisposicionLinea = () => TarjetaEstilos.reubicar(() => EstiloTarjeta.siguienteDisposicion());
const toggleDisposicionAnillo = () => TarjetaEstilos.reubicar(() => EstiloTarjeta.siguienteAnillo());
const toggleMosaicosLinea = () => TarjetaEstilos.reubicar(() => EstiloTarjeta.siguienteMosaicos());
function toggleAnimacionHint() {
    const siguiente = _MODOS_ANIM_HINT[(_MODOS_ANIM_HINT.indexOf(_modoAnimHint()) + 1) % _MODOS_ANIM_HINT.length];
    Preferencias.CICLO_HINT_AUTO.set(siguiente !== 'off');
    if (siguiente !== 'off')
        Preferencias.DESC_HITOS_NUMERO.set(siguiente === 'texto');
    EventosApp.emit('config:hint-integrado');
    actualizarUI();
}
const toggleEstiloCalendario = () => Animaciones._animarAlturaCambio($('card-historico'), () => EstiloCalendario.siguiente());
const toggleVarianteCalendario = () => Animaciones._animarAlturaCambio($('card-historico'), () => EstiloCalendario.siguienteVariante());
function _configTarjeta({ antes, alCerrar } = {}) {
    return {
        id: 'tarjeta',
        titulo: 'Tarjeta de estado',
        idObjetivo: 'stats-card',
        antes,
        alCerrar,
        filas: [
            {
                etiqueta: 'Disposición', valor: () => EstiloTarjeta.etiquetaDisposicion(),
                alTocar: toggleDisposicionLinea, visible: () => EstiloTarjeta.actual() === 'linea' && _esPC()
            },
            {
                etiqueta: 'Disposición', valor: () => EstiloTarjeta.etiquetaMosaicos(),
                alTocar: toggleMosaicosLinea, visible: () => EstiloTarjeta.actual() === 'linea' && !_esPC()
            },
            {
                etiqueta: 'Disposición', valor: () => EstiloTarjeta.etiquetaAnillo(),
                alTocar: toggleDisposicionAnillo, visible: () => EstiloTarjeta.actual() === 'anillo'
            },
            {
                etiqueta: 'Animación', icono: '#icon-eye', valor: () => _ETIQUETAS_ANIM_HINT[_modoAnimHint()],
                alTocar: toggleAnimacionHint, visible: () => EstiloTarjeta.hintIntegrado()
            },
            { etiqueta: 'Estilo', valor: () => EstiloTarjeta.etiqueta(), alTocar: toggleEstiloTarjeta },
            { etiqueta: 'Fondo', icono: '#icon-landscape', valor: () => _getLabelFondo(getFondoCard()), alTocar: toggleFondoCard }
        ]
    };
}
function _configCalendario({ antes, alCerrar } = {}) {
    return {
        id: 'calendario',
        titulo: 'Calendario',
        idObjetivo: 'card-historico',
        antes,
        alCerrar,
        filas: [
            { etiqueta: 'Variante', valor: () => EstiloCalendario.etiquetaVariante(), alTocar: toggleVarianteCalendario },
            { etiqueta: 'Estilo', icono: '#icon-calendar-simple', valor: () => EstiloCalendario.etiqueta(), alTocar: toggleEstiloCalendario }
        ]
    };
}
function _configTema({ antes, alCerrar } = {}) {
    return {
        id: 'tema',
        titulo: 'Tema',
        sinVelo: true,
        antes,
        alCerrar,
        filas: [],
        circulos: [
            { titulo: 'Color de fondo', opciones: GestorTemas.muestras(), actual: () => GestorTemas.temaGuardado(), alElegir: elegirTema },
            { titulo: 'Énfasis', opciones: GestorTemas.muestrasEnfasis(), actual: () => GestorTemas.enfasisGuardado(), alElegir: elegirEnfasis }
        ]
    };
}
const _VISTAS = { tarjeta: _configTarjeta, calendario: _configCalendario, tema: _configTema };
VistaPrevia.registrarVista('tarjeta', () => _configTarjeta());
VistaPrevia.registrarVista('calendario', () => _configCalendario());
VistaPrevia.registrarVista('tema', () => _configTema());
VistaPrevia.definirOrden(['tarjeta', 'calendario', 'tema']);
function abrir(vista = 'tema', alAbrir = {}) {
    if (!VistaPrevia.activa())
        VistaPrevia.abrir(_VISTAS[vista](alAbrir));
}
EventosApp.on('tarjeta:personalizar', (datos) => {
    if (document.querySelector('.modal.show') || document.body.classList.contains('config-onboarding'))
        return;
    const vista = { estado: 'tarjeta', calendario: 'calendario', tema: 'tema' }[datos?.tarjeta];
    if (vista)
        abrir((vista));
});
function bindEventos() {
    VistaPrevia.bindEventos();
    $('theme-toggle-modal')?.addEventListener('click', () => abrir('tema', {
        antes: () => GestorModales.cerrar('modal-selector-perfiles', null, { sinHistorial: true }),
        alCerrar: () => GestorModales.abrir('modal-selector-perfiles', null, { sinHistorial: true })
    }));
    $('theme-toggle-config')?.addEventListener('click', () => alternarTema());
}
export const Personalizacion = { abrir, alternarTema, bindEventos };
