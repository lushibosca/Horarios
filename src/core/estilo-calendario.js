import { STORAGE_KEYS } from './constantes.js';
import { Almacenamiento } from './almacenamiento.js';
import { catalogoCiclico, opcionGuardada } from './catalogo.js';
export const ESTILOS_CALENDARIO = Object.freeze([
    { id: 'redondeado', label: 'Redondeado', familia: 'aro' },
    { id: 'cuadrado', label: 'Cuadrado', familia: 'aro' },
    { id: 'capsula', label: 'Cápsula', familia: 'aro' },
    { id: 'minimo', label: 'Mínimo', familia: 'minimo' }
]);
export const VARIANTES_CALENDARIO = Object.freeze({
    aro: Object.freeze([
        { id: 'legacy', label: 'Relleno' },
        { id: 'relleno-aro', label: 'Relleno con aro' },
        { id: 'aro-tinte', label: 'Aro con tinte' },
        { id: 'aro-grueso', label: 'Aro grueso' },
        { id: 'contorno-brillo', label: 'Contorno con brillo' }
    ]),
    minimo: Object.freeze([
        { id: 'subrayado', label: 'Subrayado' },
        { id: 'punto', label: 'Punto' }
    ])
});
export const ESTILOS_CALENDARIO_ANTERIORES = Object.freeze({
    'legacy': ['redondeado', 'legacy'],
    'relleno-aro': ['redondeado', 'relleno-aro'],
    'cuadrado-aro': ['cuadrado', 'relleno-aro'],
    'aro-tinte': ['redondeado', 'aro-tinte'],
    'aro-grueso': ['redondeado', 'aro-grueso'],
    'contorno-brillo': ['redondeado', 'contorno-brillo'],
    'subrayado': ['minimo', 'subrayado'],
    'punto': ['minimo', 'punto']
});
const CLAVES_VARIANTE = Object.freeze({ aro: STORAGE_KEYS.ESTILO_CALENDARIO_VARIANTE_ARO, minimo: STORAGE_KEYS.ESTILO_CALENDARIO_VARIANTE_MINIMO });
const CLAVE_VARIANTES_JUNTAS = 'estiloCalendarioVariantes';
const _estilos = catalogoCiclico(ESTILOS_CALENDARIO, { porDefecto: 'redondeado', desconocidoEsPorDefecto: true });
const _estiloGuardado = opcionGuardada(STORAGE_KEYS.ESTILO_CALENDARIO, _estilos);
const _variantes = Object.fromEntries(Object.entries(VARIANTES_CALENDARIO).map(([fam, lista]) => {
    const catalogo = catalogoCiclico(lista, { desconocidoEsPorDefecto: true });
    return [fam, { catalogo, guardada: opcionGuardada(CLAVES_VARIANTE[fam], catalogo) }];
}));
export const siguienteEstilo = _estilos.siguiente;
export const etiquetaEstilo = _estilos.etiqueta;
const familiaDe = (estilo) => ESTILOS_CALENDARIO.find(e => e.id === estilo)?.familia ?? 'aro';
const actual = () => _estiloGuardado.get();
const familia = () => familiaDe(actual());
const variante = () => _variantes[familia()].guardada.get();
const variantes = () => Object.fromEntries(Object.entries(_variantes).map(([fam, v]) => [fam, v.guardada.get()]));
export const esVarianteValida = (fam, id) => !!_variantes[fam]?.catalogo.esValido(id);
function _aplicar() {
    if (typeof document === 'undefined')
        return;
    const atributos = { estilo: actual(), familia: familia(), variante: variante() };
    const raiz = document.documentElement;
    raiz.setAttribute('data-estilo-calendario', atributos.estilo);
    raiz.setAttribute('data-familia-calendario', atributos.familia);
    raiz.setAttribute('data-variante-calendario', atributos.variante);
    Almacenamiento.setItem(STORAGE_KEYS.CALENDARIO_ATRIBUTOS, Object.values(atributos).join(' '));
}
const _fijarVariante = (fam, id) => _variantes[fam]?.guardada.set(id) ?? false;
function _migrarGuardado() {
    const juntas = Almacenamiento.getObject(CLAVE_VARIANTES_JUNTAS, null);
    if (juntas !== null) {
        if (typeof juntas === 'object')
            Object.entries(juntas).forEach(([fam, id]) => _fijarVariante(fam, id));
        Almacenamiento.removeItem(CLAVE_VARIANTES_JUNTAS);
    }
    const anterior = ESTILOS_CALENDARIO_ANTERIORES[Almacenamiento.getItem(STORAGE_KEYS.ESTILO_CALENDARIO, '') ?? ''];
    if (anterior) {
        _fijarVariante(familiaDe(anterior[0]), anterior[1]);
        _estiloGuardado.set(anterior[0]);
    }
}
function init() {
    _migrarGuardado();
    _aplicar();
}
function setEstilo(id) {
    const anterior = ESTILOS_CALENDARIO_ANTERIORES[id];
    if (anterior) {
        _fijarVariante(familiaDe(anterior[0]), anterior[1]);
        id = anterior[0];
    }
    if (_estiloGuardado.set(id) || anterior)
        _aplicar();
}
function setVariante(fam, id) {
    if (_fijarVariante(fam, id))
        _aplicar();
}
function siguiente() {
    setEstilo(siguienteEstilo(actual()));
}
function siguienteVariante() {
    const fam = familia();
    setVariante(fam, _variantes[fam].catalogo.siguiente(variante()));
}
function releer() {
    _estiloGuardado.olvidar();
    Object.values(_variantes).forEach(v => v.guardada.olvidar());
    _aplicar();
}
export const EstiloCalendario = {
    init, siguiente, actual, setEstilo, etiqueta: () => etiquetaEstilo(actual()), releer,
    familia, variante, variantes, setVariante, siguienteVariante,
    etiquetaVariante: () => _variantes[familia()].catalogo.etiqueta(variante())
};
