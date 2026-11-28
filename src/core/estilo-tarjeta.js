import { STORAGE_KEYS } from './constantes.js';
import { Almacenamiento } from './almacenamiento.js';
import { Preferencias } from './preferencias.js';
import { catalogoCiclico, opcionGuardada } from './catalogo.js';
export const ESTILOS_TARJETA = Object.freeze([
    { id: 'clasica', label: 'Clásica' },
    { id: 'linea', label: 'Línea de tiempo' },
    { id: 'filas', label: 'Lista de filas' },
    { id: 'anillo', label: 'Anillo' },
    { id: 'hitos', label: 'Barra con hitos' }
]);
const ESTILOS_PROPIOS = Object.freeze(['linea', 'filas', 'anillo']);
export const DISPOSICIONES_LINEA = Object.freeze([
    { id: 'arriba', label: 'Arriba' },
    { id: 'izquierda', label: 'Tiempo a la izquierda' },
    { id: 'derecha', label: 'Tiempo a la derecha' },
    { id: 'mosaicos-izquierda', label: 'Mosaicos a la izquierda' },
    { id: 'mosaicos-derecha', label: 'Mosaicos a la derecha' }
]);
export const MOSAICOS_LINEA = Object.freeze([
    { id: 'abajo', label: 'Horizontal' },
    { id: 'derecha', label: 'Vertical' }
]);
export const DISPOSICIONES_ANILLO = Object.freeze([
    { id: 'izquierda', label: 'Anillo a la izquierda' },
    { id: 'derecha', label: 'Anillo a la derecha' },
    { id: 'arriba-izquierda', label: 'Fila arriba, anillo izq.' },
    { id: 'arriba-derecha', label: 'Fila arriba, anillo der.' },
    { id: 'intercambiado-izquierda', label: 'Intercambio, anillo izq.' },
    { id: 'intercambiado-derecha', label: 'Intercambio, anillo der.' }
]);
const MOSAICOS_PREDETERMINADO = 'derecha';
const _estilos = catalogoCiclico(ESTILOS_TARJETA);
const _disposiciones = catalogoCiclico(DISPOSICIONES_LINEA);
const _posMosaicos = catalogoCiclico(MOSAICOS_LINEA, { porDefecto: MOSAICOS_PREDETERMINADO });
const _anillos = catalogoCiclico(DISPOSICIONES_ANILLO);
export const siguienteEstilo = _estilos.siguiente;
export const etiquetaEstilo = _estilos.etiqueta;
export const siguienteDisposicion = _disposiciones.siguiente;
export const etiquetaDisposicion = _disposiciones.etiqueta;
export const siguienteMosaicos = _posMosaicos.siguiente;
export const etiquetaMosaicos = _posMosaicos.etiqueta;
export const siguienteAnillo = _anillos.siguiente;
export const etiquetaAnillo = _anillos.etiqueta;
export const esEstiloPropio = id => ESTILOS_PROPIOS.includes(id);
const _estiloGuardado = opcionGuardada(STORAGE_KEYS.ESTILO_TARJETA, _estilos, () => {
    const hintGuardado = Almacenamiento.getItem(STORAGE_KEYS.HINT_INTEGRADO, null);
    return hintGuardado !== null && !Preferencias.HINT_INTEGRADO.get() ? 'clasica' : 'hitos';
});
const _disposicionGuardada = opcionGuardada(STORAGE_KEYS.LINEA_DISPOSICION, _disposiciones);
const _mosaicosGuardados = opcionGuardada(STORAGE_KEYS.LINEA_MOSAICOS, _posMosaicos);
const _anilloGuardado = opcionGuardada(STORAGE_KEYS.ANILLO_DISPOSICION, _anillos);
const _GUARDADAS = [_estiloGuardado, _disposicionGuardada, _mosaicosGuardados, _anilloGuardado];
const actual = () => _estiloGuardado.get();
const disposicion = () => _disposicionGuardada.get();
const mosaicos = () => _mosaicosGuardados.get();
const anillo = () => _anilloGuardado.get();
function _aplicar() {
    if (typeof document === 'undefined')
        return;
    document.documentElement.setAttribute('data-estilo-tarjeta', actual());
    document.documentElement.setAttribute('data-disposicion-linea', disposicion());
    document.documentElement.setAttribute('data-mosaicos-linea', mosaicos());
    document.documentElement.setAttribute('data-disposicion-anillo', anillo());
}
function _fijar(opcion, id) {
    if (opcion.set(id))
        _aplicar();
}
const setEstilo = id => _fijar(_estiloGuardado, id);
const setDisposicion = id => _fijar(_disposicionGuardada, id);
const setMosaicos = id => _fijar(_mosaicosGuardados, id);
const setAnillo = id => _fijar(_anilloGuardado, id);
function init() {
    _aplicar();
}
function siguiente() {
    setEstilo(siguienteEstilo(actual()));
}
function releer() {
    _GUARDADAS.forEach(o => o.olvidar());
    _aplicar();
}
function desdeHintIntegrado(activo) {
    setEstilo(activo ? 'hitos' : 'clasica');
}
export const EstiloTarjeta = {
    init, actual, setEstilo, siguiente, releer, desdeHintIntegrado, disposicion, setDisposicion,
    siguienteDisposicion: () => setDisposicion(siguienteDisposicion(disposicion())),
    etiquetaDisposicion: () => etiquetaDisposicion(disposicion()),
    mosaicos, setMosaicos,
    siguienteMosaicos: () => setMosaicos(siguienteMosaicos(mosaicos())),
    etiquetaMosaicos: () => etiquetaMosaicos(mosaicos()),
    anillo, setAnillo,
    siguienteAnillo: () => setAnillo(siguienteAnillo(anillo())),
    etiquetaAnillo: () => etiquetaAnillo(anillo()),
    etiqueta: () => etiquetaEstilo(actual()),
    hintIntegrado: () => actual() === 'hitos',
    propio: () => esEstiloPropio(actual())
};
