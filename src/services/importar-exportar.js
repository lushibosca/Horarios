import { Preferencias } from '../core/preferencias.js';
import { EstiloTarjeta, ESTILOS_TARJETA, DISPOSICIONES_LINEA, MOSAICOS_LINEA, DISPOSICIONES_ANILLO } from '../core/estilo-tarjeta.js';
import { STORAGE_KEYS, CARDS, DESDE_SIEMPRE, FONDO_CARD_POR_DEFECTO, ENFASIS_IDS } from '../core/constantes.js';
import { EstiloCalendario, ESTILOS_CALENDARIO, ESTILOS_CALENDARIO_ANTERIORES, esVarianteValida } from '../core/estilo-calendario.js';
import { PosicionHeader, posicionesPermitidas } from '../core/posicion-header.js';
import { FONDOS_SVG } from '../data/fondos.js';
import { Movimiento } from '../core/movimiento.js';
import { TiempoUtils } from '../core/tiempo-utils.js';
import { Almacenamiento } from '../core/almacenamiento.js';
import { EventosApp } from '../core/eventos.js';
import { Cambios } from './cambios.js';
import { TiposRegistro } from './tipos-registro.js';
import { SeguridadYUtils as S } from '../core/seguridad.js';
import { EstadoApp as D } from './estado-app.js';
import { ATAJOS_POR_DEFECTO, MAX_ATAJOS } from './atajos.js';
import { normalizarOrdenCards, leerLayout, columnasDesdeOrden, tamanosDeColumnas, esTamanosColumnasValidos, sumarTarjetasNuevas } from './orden-cards.js';
import { DiasHabiles } from './dias-habiles.js';
import { Objetivos } from './objetivos.js';
import { RespaldoCifrado } from './respaldo-cifrado.js';
import { FraseCifrado } from './frase-cifrado.js';
const CLAVE_TARJETAS_VISIBLES = 'tarjetasVisibles';
const MAX_ITEMS_LISTA_UI = 64;
const MAX_LARGO_ID_UI = 40;
const _esListaDeIds = (v) => Array.isArray(v) && v.length <= MAX_ITEMS_LISTA_UI && v.every(x => typeof x === 'string' && x.length > 0 && x.length <= MAX_LARGO_ID_UI);
const _esMapaDeBooleanos = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length <= MAX_ITEMS_LISTA_UI && Object.values(v).every(x => typeof x === 'boolean');
const _leer = (clave) => Almacenamiento.getObject(clave, null, true);
const _ordenActual = () => leerLayout(2, _leer).orden;
const _ordenMovilActual = () => leerLayout(1, _leer).orden;
const _orden3Actual = () => leerLayout(3, _leer).orden;
const _tamanosActuales = (modo) => { const { orden, tamanos } = leerLayout(modo, _leer); return tamanosDeColumnas(columnasDesdeOrden(orden, tamanos)); };
const _columnasActuales = () => _tamanosActuales(2);
const _columnas3Actuales = () => _tamanosActuales(3);
const _tamanosConNuevas = (ordenRespaldo, tamanos) => _esListaDeIds(ordenRespaldo) ? sumarTarjetasNuevas(ordenRespaldo, normalizarOrdenCards(ordenRespaldo), tamanos) : tamanos;
const _visiblesActuales = () => Object.fromEntries(CARDS.map(c => [c, Almacenamiento.getBoolean(STORAGE_KEYS.CARD_VISIBLE(c), true, true)]));
function _atajosActuales() {
    const guardado = Almacenamiento.getObject(STORAGE_KEYS.ATAJOS, null, true);
    return Array.isArray(guardado) ? guardado.filter(id => typeof id === 'string') : [...ATAJOS_POR_DEFECTO];
}
const _atajosSaneados = (lista) => [...new Set(lista)].slice(0, MAX_ATAJOS);
function _variantesCalendario() {
    const familias = [['aro', STORAGE_KEYS.ESTILO_CALENDARIO_VARIANTE_ARO, 'variante del calendario (Redondeado, Cuadrado y Cápsula)'],
        ['minimo', STORAGE_KEYS.ESTILO_CALENDARIO_VARIANTE_MINIMO, 'variante del calendario (Mínimo)']];
    return familias.map(([familia, clave, etiqueta]) => ({
        clave,
        etiqueta,
        esValido: (v) => esVarianteValida(familia, v),
        actual: () => EstiloCalendario.variantes()[familia],
        aplicar: (v) => EstiloCalendario.setVariante(familia, v),
    }));
}
const _avisarHint = () => EventosApp.emit('config:hint-integrado');
const _opcion = (pref, etiqueta, alAplicar = null) => ({
    clave: pref.clave,
    etiqueta,
    esValido: (v) => typeof v === 'boolean',
    actual: pref.get,
    aplicar: (v) => { pref.set(v); alAplicar?.(v); },
});
const _ordenDeTarjetas = (clave, etiqueta, actual, alAplicar = null) => ({
    clave,
    etiqueta,
    tarjetas: true,
    esValido: _esListaDeIds,
    actual,
    distinto: (v) => normalizarOrdenCards(v).join() !== actual().join(),
    aplicar: (v, data) => { Almacenamiento.setItem(clave, normalizarOrdenCards(v), true); alAplicar?.(data); },
});
const CONFIG_RESPALDO = [
    { ..._opcion(Preferencias.IGNORAR_TF, 'tiempo fuera', (v) => D.setIgnorarTiempoFuera(v)), actual: () => D.getIgnorarTiempoFuera() },
    _opcion(Preferencias.IGNORAR_LOGICA_CUBIERTO, 'banco de horas'),
    _opcion(Preferencias.IGNORAR_OBJETIVO_POR_REGISTRO, 'objetivo diario global'),
    {
        clave: STORAGE_KEYS.REDUCIR_ANIMACIONES,
        etiqueta: 'animaciones',
        esValido: (v) => ['auto', 'on', 'off'].includes(v),
        actual: () => Movimiento.modo(),
        aplicar: (v) => Movimiento.setModo(v),
    },
    _opcion(Preferencias.HINT_INTEGRADO, 'hint integrado', (v) => { EstiloTarjeta.desdeHintIntegrado(v); _avisarHint(); }),
    {
        clave: STORAGE_KEYS.ESTILO_TARJETA,
        etiqueta: 'estilo de la tarjeta de estado',
        esValido: (v) => ESTILOS_TARJETA.some(e => e.id === v),
        actual: EstiloTarjeta.actual,
        aplicar: (v) => { EstiloTarjeta.setEstilo(v); _avisarHint(); },
    },
    {
        clave: STORAGE_KEYS.LINEA_DISPOSICION,
        etiqueta: 'disposición de la línea de tiempo',
        esValido: (v) => DISPOSICIONES_LINEA.some(d => d.id === v),
        actual: EstiloTarjeta.disposicion,
        aplicar: (v) => { EstiloTarjeta.setDisposicion(v); _avisarHint(); },
    },
    {
        clave: STORAGE_KEYS.LINEA_MOSAICOS,
        etiqueta: 'posición de los mosaicos de la línea de tiempo',
        esValido: (v) => MOSAICOS_LINEA.some(m => m.id === v),
        actual: EstiloTarjeta.mosaicos,
        aplicar: (v) => { EstiloTarjeta.setMosaicos(v); _avisarHint(); },
    },
    {
        clave: STORAGE_KEYS.ANILLO_DISPOSICION,
        etiqueta: 'disposición del anillo',
        esValido: (v) => DISPOSICIONES_ANILLO.some(d => d.id === v),
        actual: EstiloTarjeta.anillo,
        aplicar: (v) => { EstiloTarjeta.setAnillo(v); _avisarHint(); },
    },
    _opcion(Preferencias.DESC_HITOS_NUMERO, 'nombre del hito en el número', _avisarHint),
    _opcion(Preferencias.CICLO_HINT_AUTO, 'ciclo automático del hint', _avisarHint),
    _opcion(Preferencias.FORMATO_CORTO_STATS, 'formato de tiempo corto', () => EventosApp.emit('config:formato-corto-stats')),
    {
        clave: STORAGE_KEYS.ESTILO_CALENDARIO,
        etiqueta: 'estilo del calendario',
        esValido: (v) => ESTILOS_CALENDARIO.some(e => e.id === v) || (typeof v === 'string' && Object.hasOwn(ESTILOS_CALENDARIO_ANTERIORES, v)),
        actual: EstiloCalendario.actual,
        distinto: (v) => (ESTILOS_CALENDARIO_ANTERIORES[v]?.[0] ?? v) !== EstiloCalendario.actual(),
        aplicar: (v) => EstiloCalendario.setEstilo(v),
    },
    ..._variantesCalendario(),
    {
        clave: STORAGE_KEYS.POSICION_HEADER,
        etiqueta: 'posición del encabezado (PC)',
        esValido: (v) => posicionesPermitidas(true).includes(v),
        actual: () => PosicionHeader.guardada(true),
        aplicar: (v) => PosicionHeader.fijar(true, v),
    },
    {
        clave: STORAGE_KEYS.POSICION_HEADER_MOVIL,
        etiqueta: 'posición del encabezado (móvil)',
        esValido: (v) => posicionesPermitidas(false).includes(v),
        actual: () => PosicionHeader.guardada(false),
        aplicar: (v) => PosicionHeader.fijar(false, v),
    },
    _opcion(Preferencias.HOVER_POPUP, 'popup del calendario (PC)'),
    _opcion(Preferencias.RUEDA_CALENDARIO, 'rueda del calendario (PC)', () => EventosApp.emit('config:rueda-calendario')),
    _opcion(Preferencias.PERSISTIR_TARJETAS, 'recordar estado de tarjetas'),
    {
        clave: STORAGE_KEYS.FONDO_CARD,
        etiqueta: 'fondo de la tarjeta de estado',
        esValido: (v) => v === 'ninguno' || FONDOS_SVG.some(f => f.id === v),
        actual: () => Almacenamiento.getItem(STORAGE_KEYS.FONDO_CARD, FONDO_CARD_POR_DEFECTO, true),
        aplicar: (v) => { Almacenamiento.setItem(STORAGE_KEYS.FONDO_CARD, v, true); EventosApp.emit('config:fondo-card'); },
    },
    {
        clave: STORAGE_KEYS.ENFASIS,
        etiqueta: 'énfasis de color',
        esValido: (v) => ENFASIS_IDS.includes(v),
        actual: () => { const v = Almacenamiento.getItem(STORAGE_KEYS.ENFASIS, 'predeterminado', true); return ENFASIS_IDS.includes(v) ? v : 'predeterminado'; },
        aplicar: (v) => { Almacenamiento.setItem(STORAGE_KEYS.ENFASIS, v, true); EventosApp.emit('config:enfasis'); },
    },
    {
        clave: STORAGE_KEYS.ATAJOS,
        etiqueta: 'atajos',
        esValido: _esListaDeIds,
        actual: _atajosActuales,
        distinto: (v) => _atajosSaneados(v).join() !== _atajosActuales().join(),
        aplicar: (v) => { Almacenamiento.setItem(STORAGE_KEYS.ATAJOS, _atajosSaneados(v), true); EventosApp.emit('config:atajos'); },
    },
    _ordenDeTarjetas(STORAGE_KEYS.ORDEN_CARDS, 'orden de tarjetas', _ordenActual, (data) => {
        if (!Array.isArray(data[STORAGE_KEYS.COLUMNAS_CARDS]))
            Almacenamiento.removeItem(STORAGE_KEYS.COLUMNAS_CARDS, true);
    }),
    _ordenDeTarjetas(STORAGE_KEYS.ORDEN_CARDS_MOVIL, 'orden de tarjetas (móvil)', _ordenMovilActual),
    _ordenDeTarjetas(STORAGE_KEYS.ORDEN_CARDS_3, 'orden de tarjetas (3 columnas)', _orden3Actual, (data) => {
        if (!Array.isArray(data[STORAGE_KEYS.COLUMNAS_CARDS_3]))
            Almacenamiento.removeItem(STORAGE_KEYS.COLUMNAS_CARDS_3, true);
    }),
    {
        clave: STORAGE_KEYS.COLUMNAS_CARDS,
        etiqueta: 'columnas de tarjetas',
        tarjetas: true,
        esValido: (v) => esTamanosColumnasValidos(v),
        actual: _columnasActuales,
        distinto: (v, data) => _tamanosConNuevas(data[STORAGE_KEYS.ORDEN_CARDS], v).join() !== _columnasActuales().join(),
        aplicar: (v, data) => Almacenamiento.setItem(STORAGE_KEYS.COLUMNAS_CARDS, _tamanosConNuevas(data[STORAGE_KEYS.ORDEN_CARDS], v), true),
    },
    {
        clave: STORAGE_KEYS.COLUMNAS_CARDS_3,
        etiqueta: 'columnas de tarjetas (3 columnas)',
        tarjetas: true,
        esValido: (v) => esTamanosColumnasValidos(v),
        actual: _columnas3Actuales,
        distinto: (v, data) => _tamanosConNuevas(data[STORAGE_KEYS.ORDEN_CARDS_3], v).join() !== _columnas3Actuales().join(),
        aplicar: (v, data) => Almacenamiento.setItem(STORAGE_KEYS.COLUMNAS_CARDS_3, _tamanosConNuevas(data[STORAGE_KEYS.ORDEN_CARDS_3], v), true),
    },
    {
        clave: CLAVE_TARJETAS_VISIBLES,
        etiqueta: 'tarjetas visibles',
        tarjetas: true,
        esValido: _esMapaDeBooleanos,
        actual: _visiblesActuales,
        distinto: (v) => {
            const actuales = _visiblesActuales();
            return CARDS.some(c => typeof v[c] === 'boolean' && v[c] !== actuales[c]);
        },
        aplicar: (v) => CARDS.forEach(c => {
            if (typeof v[c] === 'boolean')
                Almacenamiento.setItem(STORAGE_KEYS.CARD_VISIBLE(c), v[c], true);
        }),
    },
];
function obtenerConfigExportable() {
    return Object.fromEntries(CONFIG_RESPALDO.map(c => [c.clave, c.actual()]));
}
function validarCamposConfigImport(data) {
    if (!data || typeof data !== 'object')
        return false;
    return CONFIG_RESPALDO.every(c => data[c.clave] === undefined || c.esValido(data[c.clave]));
}
function aplicarConfigImportada(data, registrosParaRecalcular = null) {
    if (!data || typeof data !== 'object')
        return;
    const dias = S.sanitizarDiasHabiles(data.diasHabiles);
    if (dias)
        D.setDiasHabiles(dias);
    if (data.horasDiarias !== undefined && data.horasDiarias !== null) {
        const h = typeof data.horasDiarias === 'string' ? parseFloat(data.horasDiarias) : data.horasDiarias;
        if (Number.isFinite(h) && h >= 0 && h <= 24)
            D.setHorasDiarias(h);
    }
    const historialImportado = DiasHabiles.sanitizarHistorialDiasHabiles(data.historialDiasHabiles);
    D._setHistorialDiasHabilesRaw(historialImportado || [{ desde: DESDE_SIEMPRE, dias: D.diasHabiles() }]);
    D.setDiasHabiles(DiasHabiles.diasHabilesEnFecha(TiempoUtils.obtenerFechaHoy()));
    const aplicados = CONFIG_RESPALDO.filter(c => c.esValido(data[c.clave]));
    aplicados.forEach(c => c.aplicar(data[c.clave], data));
    if (aplicados.some(c => c.tarjetas))
        EventosApp.emit('config:tarjetas');
    if (Array.isArray(registrosParaRecalcular)) {
        registrosParaRecalcular.forEach(r => {
            if (TiposRegistro.esRegistroEspecial(r.entrada, r.salida))
                return;
            D._aplicarCalculoHoras(r, r.entrada, r.salida, r.tiempoFuera || null, r.credito || null);
        });
    }
}
function calcularCambiosConfigImport(data) {
    const cambios = [];
    if (!data || typeof data !== 'object')
        return cambios;
    if (Array.isArray(data.diasHabiles)) {
        const diasGist = [...data.diasHabiles].sort().join(',');
        const diasLocal = [...D.diasHabiles()].sort().join(',');
        if (diasGist !== diasLocal)
            cambios.push('días laborales');
    }
    if (data.horasDiarias != null && parseFloat(data.horasDiarias) !== D.horasDiarias()) {
        cambios.push(`horas diarias (${D.horasDiarias()}h → ${parseFloat(data.horasDiarias)}h)`);
    }
    CONFIG_RESPALDO.forEach(c => {
        const v = data[c.clave];
        if (c.esValido(v) && (c.distinto ? c.distinto(v, data) : v !== c.actual()))
            cambios.push(c.etiqueta);
    });
    return cambios;
}
function normalizarRegistrosImportados(rawList) {
    const validarHora = (h) => (typeof h === 'string' && TiempoUtils.validarHora(h)) ? h : null;
    const hoy = TiempoUtils.obtenerFechaHoy();
    const validos = rawList.filter(r => S.validarRegistroSeguro(r));
    const vigentes = validos.filter(r => r.fecha <= hoy || TiposRegistro.esRegistroEspecial(r.entrada, r.salida));
    const descartadosFuturos = validos.length - vigentes.length;
    if (descartadosFuturos > 0)
        D._notify().mostrarToast(`${TiempoUtils.contar(descartadosFuturos, 'registro')} normal${descartadosFuturos > 1 ? 'es' : ''} con fecha futura omitido${TiempoUtils.pluralizar(descartadosFuturos)}`, 'warning');
    const normalizados = vigentes.map(r => ({
        id: r.id,
        fecha: r.fecha,
        entrada: validarHora(r.entrada), salida: validarHora(r.salida), tiempoFuera: validarHora(r.tiempoFuera),
        horas: r.horas,
        minutos: r.minutos,
        total: r.total,
        credito: validarHora(r.credito),
        notas: S.normalizarNotas(r.notas),
        objetivoHoras: S.esObjetivoHorasValido(r.objetivoHoras) ? r.objetivoHoras : undefined,
        referenciaCompensatorio: (typeof r.referenciaCompensatorio === 'string' && TiempoUtils.validarFecha(r.referenciaCompensatorio))
            ? r.referenciaCompensatorio
            : undefined,
    }));
    const unicos = _sinDuplicados(normalizados);
    const descartadosDuplicados = normalizados.length - unicos.length;
    if (descartadosDuplicados > 0)
        D._notify().mostrarToast(`${TiempoUtils.contar(descartadosDuplicados, 'registro')} con fecha repetida omitido${TiempoUtils.pluralizar(descartadosDuplicados)}`, 'warning');
    unicos.forEach(r => {
        if (TiposRegistro.esRegistroEspecial(r.entrada, r.salida))
            return;
        D._aplicarCalculoHoras(r, r.entrada, r.salida, r.tiempoFuera || null, r.credito || null);
    });
    return unicos;
}
function _sinDuplicados(lista) {
    const porFecha = new Map();
    for (const r of lista) {
        const previo = porFecha.get(r.fecha);
        if (!previo || (!previo.salida && r.salida))
            porFecha.set(r.fecha, r);
    }
    const ids = new Set();
    return lista.filter(r => porFecha.get(r.fecha) === r).map(r => {
        const id = ids.has(r.id) ? S.generarIDSeguro() : r.id;
        ids.add(id);
        return id === r.id ? r : { ...r, id };
    });
}
async function armarRespaldo(registros, extra = {}) {
    return {
        registros, diasHabiles: D.diasHabiles(), horasDiarias: D.horasDiarias(), historialDiasHabiles: D.historialDiasHabiles(),
        ...obtenerConfigExportable(),
        fecha: TiempoUtils.fechaLocalISOFull(), version: S.SECURITY_LIMITS.SCHEMA_VERSION,
        hash: await S.calcularHashSHA256(registros), timestamp: Date.now(),
        ...extra
    };
}
async function textoRespaldo(data, frase = '', { sal = null } = {}) {
    if (!frase)
        return { texto: JSON.stringify(data, null, 2), cifrado: false };
    const sellado = await RespaldoCifrado.sellar(data, frase, { sal });
    if ('error' in sellado)
        return { error: sellado.error };
    return { texto: sellado.texto, cifrado: true };
}
const nombreArchivoRespaldo = (base, cifrado) => `${base}${cifrado ? '.cifrado' : ''}.json`;
async function exportarJSON(frase = '') {
    const data = await armarRespaldo(D.registros());
    try {
        const salida = await textoRespaldo(data, frase);
        if ('error' in salida) {
            D._notify().mostrarToast(salida.error, 'error');
            return;
        }
        const nombreSafe = D._notify().obtenerNombrePerfilSafe();
        const fechaHoy = TiempoUtils.fechaLocalISOFull().slice(0, 10);
        D._notify().descargarArchivo(salida.texto, nombreArchivoRespaldo(`Horarios_${nombreSafe}_${fechaHoy}`, salida.cifrado), 'application/json');
        D._notify().mostrarToast(salida.cifrado ? 'Datos exportados (archivo cifrado)' : 'Datos exportados', 'success');
        D._notify().cerrarTodosModales();
    }
    catch (e) {
        console.error(e);
        D._notify().mostrarToast('Error al exportar', 'error');
    }
}
const CLAVES_RAIZ_RESPALDO = ['registros', STORAGE_KEYS.DIAS_HABILES, STORAGE_KEYS.HORAS_DIARIAS, STORAGE_KEYS.HISTORIAL_DIAS_HABILES, ...CONFIG_RESPALDO.map(c => c.clave), 'fecha', 'version', 'hash', 'timestamp', 'rangoExportado'];
const _NOMBRE_ORIGEN = { archivo: 'archivo', gist: 'Gist', drive: 'respaldo de Drive' };
function errorEstructuraRespaldo(data, nombre = 'archivo') {
    if (!data || typeof data !== 'object' || Array.isArray(data))
        return `Estructura del ${nombre} inválida`;
    if (!Array.isArray(data.registros))
        return `${nombre[0].toUpperCase()}${nombre.slice(1)} inválido o corrupto`;
    if (Object.keys(data).some(k => !CLAVES_RAIZ_RESPALDO.includes(k)) || !validarCamposConfigImport(data))
        return `${nombre[0].toUpperCase()}${nombre.slice(1)} con estructura sospechosa`;
    if (data.registros.length > S.SECURITY_LIMITS.MAX_REGISTROS)
        return `Máximo ${S.SECURITY_LIMITS.MAX_REGISTROS} registros permitidos`;
    if (data.rangoExportado !== undefined &&
        (typeof data.rangoExportado !== 'string' || data.rangoExportado.length > 100 || !/^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑ\s\-:]+$/.test(data.rangoExportado))) {
        return 'Metadatos de rango inválidos';
    }
    return null;
}
async function _confirmarIntegridad(data, nombre) {
    const notify = D._notify();
    if (!data.hash)
        return notify.confirmarModal(`Este ${nombre} no tiene verificación de integridad. ¿Restaurar de todas formas?`, 'Restaurar', '#icon-upload');
    if (await S.calcularHashSHA256(data.registros) === data.hash)
        return true;
    notify.mostrarToast(`⚠️ El ${nombre} puede estar corrupto o modificado`, 'warning');
    return notify.confirmarModal('El hash de integridad no coincide. ¿Restaurar de todas formas?', 'Restaurar', '#icon-upload');
}
async function prepararRespaldo(data, origen = 'archivo') {
    const notify = D._notify();
    const nombre = _NOMBRE_ORIGEN[origen] || 'archivo';
    const error = errorEstructuraRespaldo(data, nombre);
    if (error) {
        notify.mostrarToast(error, 'error');
        return { error };
    }
    if (data.version && data.version > S.SECURITY_LIMITS.SCHEMA_VERSION) {
        notify.mostrarToast(`El ${nombre} es de una versión más nueva (v${data.version}). Algunos datos pueden no importarse correctamente.`, 'warning', 4000);
    }
    if (!(await _confirmarIntegridad(data, nombre)))
        return { error: 'Restauración cancelada' };
    const registros = normalizarRegistrosImportados(data.registros);
    if (registros.length === 0) {
        notify.mostrarToast('No se encontraron registros válidos', 'warning');
        return { error: 'No se encontraron registros válidos' };
    }
    return { registros };
}
const _completaAlLocal = (local, imp) => (!local.salida && imp.salida) || (!local.tiempoFuera && imp.tiempoFuera);
function calcularDiferencias(importados) {
    const locales = D.registros();
    const localesPorFecha = new Map(locales.map(r => [r.fecha, r]));
    const importadosPorFecha = new Map(importados.map(r => [r.fecha, r]));
    const enAmbos = importados.filter(r => localesPorFecha.has(r.fecha));
    return {
        soloImportados: importados.filter(r => !localesPorFecha.has(r.fecha)),
        enAmbos,
        soloLocal: locales.filter(r => !importadosPorFecha.has(r.fecha)),
        complementarios: enAmbos.filter(imp => _completaAlLocal(localesPorFecha.get(imp.fecha), imp))
    };
}
function calcularCombinacion(importados) {
    const { soloImportados, complementarios } = calcularDiferencias(importados);
    if (soloImportados.length === 0 && complementarios.length === 0)
        return { vacio: true };
    if (!D._hayEspacioParaRegistros(soloImportados.length)) {
        return { error: `Límite alcanzado. Solo se pueden agregar ${S.SECURITY_LIMITS.MAX_REGISTROS - D.registros().length} registros más` };
    }
    const compPorFecha = new Map(complementarios.map(c => [c.fecha, c]));
    const actualizados = D.registros().map(local => {
        const imp = compPorFecha.get(local.fecha);
        if (!imp)
            return local;
        const actualizado = { ...local };
        if (!actualizado.salida && imp.salida)
            actualizado.salida = imp.salida;
        if (!actualizado.tiempoFuera && imp.tiempoFuera)
            actualizado.tiempoFuera = imp.tiempoFuera;
        D._recalcularHorasSiValido(actualizado);
        return actualizado;
    });
    const p = (n, sustantivo, adjetivo) => `${n} ${sustantivo}${TiempoUtils.pluralizar(n)} ${adjetivo}${TiempoUtils.pluralizar(n)}`;
    const partes = [];
    if (soloImportados.length > 0)
        partes.push(p(soloImportados.length, 'día', 'nuevo'));
    if (complementarios.length > 0)
        partes.push(p(complementarios.length, 'registro', 'completado'));
    return { registros: [...actualizados, ...soloImportados], mensaje: `Combinado: ${partes.join(', ')}` };
}
async function restaurarRespaldo(data, importados, modo, opciones = {}) {
    const { etiqueta = 'con archivo local', cerrarImportar = true } = opciones;
    const notify = D._notify();
    if (modo === 'merge') {
        const c = calcularCombinacion(importados);
        if (c.vacio) {
            notify.mostrarToast('No hay días nuevos ni datos para completar', 'info');
            return { ok: false, vacio: true };
        }
        if (c.error || !c.registros) {
            notify.mostrarToast(c.error || 'No se pudo combinar', 'error');
            return { ok: false };
        }
        return { ok: await _guardarRegistrosImportados(c.registros, c.mensaje || 'Combinado', `combinar ${etiqueta}`, cerrarImportar) };
    }
    aplicarConfigImportada(data, importados);
    const n = importados.length;
    const mensaje = `Se reemplazaron los datos por ${n === 1 ? '1 registro' : `${n} registros`}`;
    return { ok: await _guardarRegistrosImportados(importados, mensaje, `reemplazar ${etiqueta}`, cerrarImportar) };
}
async function _abrirArchivo(contenido) {
    const notify = D._notify();
    const habiaFrase = FraseCifrado.disponible();
    let frase = habiaFrase ? FraseCifrado.actual() : '';
    const detalle = habiaFrase ? 'Reemplaza la frase guardada. Sin activar, se usa solo para este archivo.' : 'Sin activar, la frase se usa solo para este archivo.';
    let pedida = null;
    for (;;) {
        const abierto = await RespaldoCifrado.abrir(contenido, frase);
        if ('datos' in abierto) {
            if (abierto.cifrado && pedida?.recordar && !FraseCifrado.adoptar(pedida.frase, true))
                notify.mostrarToast('No se pudo guardar la frase en este navegador', 'warning');
            return abierto.datos;
        }
        if (abierto.codigo === 'formato') {
            notify.mostrarToast('Archivo JSON mal formado o que no es un respaldo', 'error');
            return null;
        }
        const motivo = abierto.codigo === 'sin-frase' ? 'Este archivo está cifrado. Escribí la frase con la que se exportó.'
            : abierto.codigo === 'frase' ? abierto.error
                : 'La frase no abre este archivo (o el archivo fue alterado). Probá con otra.';
        pedida = await notify.pedirFrase(motivo, { recordar: pedida?.recordar ?? !habiaFrase, detalle });
        if (pedida === null)
            return null;
        frase = pedida.frase;
    }
}
function importarDatos(file, modo = 'replace') {
    if (!file) {
        D._notify().mostrarToast('Seleccioná un archivo primero', 'error');
        return;
    }
    if (file.size > S.SECURITY_LIMITS.MAX_JSON_SIZE) {
        D._notify().mostrarToast('Archivo muy grande', 'error');
        return;
    }
    if (file.type !== 'application/json' && !/\.json$/i.test(file.name ?? '')) {
        D._notify().mostrarToast('Solo se permiten archivos JSON', 'error');
        return;
    }
    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const contenido = String(e.target?.result ?? '');
            if (!contenido || contenido.trim().length === 0) {
                D._notify().mostrarToast('Archivo vacío', 'error');
                return;
            }
            if (contenido.length > S.SECURITY_LIMITS.MAX_JSON_SIZE) {
                D._notify().mostrarToast('Contenido del archivo demasiado grande', 'error');
                return;
            }
            const data = await _abrirArchivo(contenido);
            if (!data)
                return;
            const preparado = await prepararRespaldo(data, 'archivo');
            if ('error' in preparado)
                return;
            await restaurarRespaldo(data, preparado.registros, modo === 'merge' ? 'merge' : 'replace');
        }
        catch (err) {
            console.error('Error en importación:', err);
            D._notify().mostrarToast(err instanceof SyntaxError ? 'Archivo JSON mal formado' : 'Error al procesar el archivo', 'error');
        }
    };
    reader.onerror = () => { D._notify().mostrarToast('Error al leer el archivo', 'error'); };
    reader.readAsText(file);
}
async function _guardarRegistrosImportados(registros, mensajeExito, descripcion, cerrarImportar) {
    D._setRegistros(registros);
    D.ordenarRegistros();
    Objetivos.migrarObjetivoHorasFaltante();
    D.sincronizarPushHoy();
    if (!(await Cambios.confirmar(descripcion)))
        return false;
    const notify = D._notify();
    notify.mostrarToast(mensajeExito, 'success');
    if (cerrarImportar)
        notify.cerrarImportar();
    notify.refrescarConfigSiVisible();
    return true;
}
export const ImportarExportar = {
    obtenerConfigExportable,
    validarCamposConfigImport,
    aplicarConfigImportada,
    calcularCambiosConfigImport,
    normalizarRegistrosImportados,
    armarRespaldo,
    exportarJSON,
    textoRespaldo,
    nombreArchivoRespaldo,
    errorEstructuraRespaldo,
    prepararRespaldo,
    calcularDiferencias,
    restaurarRespaldo,
    importarDatos
};
