import { $, setColapsable, alClic } from '../core/dom.js';
import { TiempoUtils } from '../core/tiempo-utils.js';
import { GestorModales } from './gestor-modales.js';
import { Descarga } from './descarga.js';
import { Controles } from './controles.js';
import { SeguridadYUtils as S } from '../core/seguridad.js';
import { EstadoApp } from '../services/estado-app.js';
import { ImportarExportar } from '../services/importar-exportar.js';
import { setIconoBtn } from './boton-fichar.js';
import { mostrarToast } from './toast.js';
import { FraseCifrado } from '../services/frase-cifrado.js';
const ESPERA_MODAL_MS = 50;
const { descargarArchivo, obtenerNombrePerfilSafe } = Descarga;
const { setBtnActivo, setBtnDisabled } = Controles;
const { abrirConPadre, cerrarConPadre } = GestorModales;
const _cifrarExportacion = () => Controles.esBtnActivo('btn-toggle-export-cifrar');
function _prepararCifrado() {
    const hayFrase = FraseCifrado.disponible();
    setBtnActivo('btn-toggle-export-cifrar', hayFrase);
    setBtnDisabled('btn-toggle-export-cifrar', !hayFrase);
    const desc = $('export-cifrar-desc');
    if (desc)
        desc.textContent = hayFrase ? 'Para restaurarlo hace falta la frase de cifrado.' : 'Primero cargá una frase en Respaldo y sincronización → Cifrado.';
}
const _fraseParaExportar = () => (_cifrarExportacion() && FraseCifrado.disponible() ? FraseCifrado.actual() : '');
function _actualizarBotonVolver(id, desdeLista) {
    const btn = $(id);
    if (!btn)
        return;
    if (btn.lastChild)
        btn.lastChild.textContent = desdeLista ? ' Cerrar' : ' Volver';
    setIconoBtn(btn, desdeLista ? '#icon-cancelar' : '#icon-undo');
}
function mostrarImportar(desdeLista = false) {
    abrirConPadre('modal-importar', () => {
        $('file-import').value = '';
        const nombreEl = $('nombre-archivo-seleccionado');
        if (nombreEl) {
            nombreEl.classList.add('hidden');
            nombreEl.textContent = '';
        }
        const btnCombinar = $('btn-combinar');
        const btnReemplazar = $('btn-reemplazar');
        if (btnCombinar) {
            btnCombinar.disabled = true;
        }
        if (btnReemplazar) {
            btnReemplazar.disabled = true;
        }
        _actualizarBotonVolver('btn-volver-importar', desdeLista);
        setTimeout(() => $('file-import').click(), ESPERA_MODAL_MS);
    });
}
function cerrarImportar() {
    $('file-import').value = '';
    cerrarConPadre('modal-importar');
}
function mostrarExportar(desdeLista = false) {
    abrirConPadre('modal-exportar', () => {
        const tipoSelect = $('tipo-exportacion');
        if (tipoSelect)
            tipoSelect.value = 'todo';
        setColapsable($('campos-rango-exportar'), false, { animar: false });
        $('export-fecha-desde').value = '';
        $('export-fecha-hasta').value = '';
        _prepararCifrado();
        _actualizarBotonVolver('btn-volver-exportar', desdeLista);
    });
}
function cerrarExportar() {
    cerrarConPadre('modal-exportar');
}
function toggleCamposRangoExport() {
    const tipo = $('tipo-exportacion').value;
    setColapsable($('campos-rango-exportar'), tipo === 'rango');
}
async function ejecutarExportacion() {
    const tipo = $('tipo-exportacion').value;
    const btn = ($('btn-exportar-descargar'));
    const frase = _fraseParaExportar();
    btn.disabled = true;
    try {
        if (tipo === 'todo') {
            ImportarExportar.exportarJSON(frase);
            cerrarExportar();
        }
        else if (tipo === 'mes-actual') {
            const mesActual = TiempoUtils.claveMes(TiempoUtils.obtenerFechaHoy());
            await exportarRango(mesActual, mesActual, true, frase);
        }
        else if (tipo === 'rango') {
            const desde = S.limpiarTexto($('export-fecha-desde').value, 10);
            const hasta = S.limpiarTexto($('export-fecha-hasta').value, 10);
            if (!desde || !hasta) {
                mostrarToast('Completá ambas fechas', 'error');
                btn.disabled = false;
                return;
            }
            if (!TiempoUtils.validarFecha(desde) || !TiempoUtils.validarFecha(hasta)) {
                mostrarToast('Fechas inválidas', 'error');
                btn.disabled = false;
                return;
            }
            if (desde > hasta) {
                mostrarToast('La fecha inicial debe ser anterior a la final', 'error');
                btn.disabled = false;
                return;
            }
            await exportarRango(desde, hasta, false, frase);
        }
    }
    catch (error) {
        console.error('Error en exportación:', error);
        mostrarToast('Error al exportar', 'error');
    }
    finally {
        btn.disabled = false;
    }
}
function _filtrarRegistrosRango(desde, hasta, esMes) {
    if (esMes) {
        return EstadoApp.registros().filter(r => TiempoUtils.esDeClaveMes(r.fecha, desde));
    }
    return EstadoApp.registros().filter(r => r.fecha >= desde && r.fecha <= hasta);
}
async function exportarRango(desde, hasta, esMes = false, frase = '') {
    const registrosFiltrados = _filtrarRegistrosRango(desde, hasta, esMes);
    if (registrosFiltrados.length === 0) {
        mostrarToast('No hay registros en ese rango', 'warning');
        return;
    }
    const fechaLocal = TiempoUtils.fechaLocalISOFull();
    const fechaHoy = fechaLocal.substring(0, 10);
    const data = await ImportarExportar.armarRespaldo(registrosFiltrados, {
        rangoExportado: S.limpiarTexto(esMes ? `Mes ${desde}` : `${desde} a ${hasta}`, 100)
    });
    try {
        const salida = await ImportarExportar.textoRespaldo(data, frase);
        if ('error' in salida) {
            mostrarToast(salida.error, 'error');
            return;
        }
        const sufijo = esMes ? `_${desde}` : `_${desde}_${hasta}`;
        descargarArchivo(salida.texto, ImportarExportar.nombreArchivoRespaldo(`Horarios_${obtenerNombrePerfilSafe()}${sufijo}_${fechaHoy}`, salida.cifrado), 'application/json');
        mostrarToast(`Exportados ${registrosFiltrados.length} registros${esMes ? ' del mes' : ''}${salida.cifrado ? ' (archivo cifrado)' : ''}`, 'success');
        cerrarExportar();
    }
    catch (e) {
        console.error(e);
        mostrarToast('Error al exportar', 'error');
    }
}
function bindEventos() {
    alClic({
        'btn-toggle-export-cifrar': () => setBtnActivo('btn-toggle-export-cifrar', !_cifrarExportacion()),
        'btn-exportar-descargar': () => ejecutarExportacion(),
        'btn-volver-exportar': () => cerrarExportar(),
        'btn-seleccionar-archivo': () => $('file-import').click(),
        'btn-combinar': () => ImportarExportar.importarDatos($('file-import').files?.[0], 'merge'),
        'btn-reemplazar': () => ImportarExportar.importarDatos($('file-import').files?.[0], 'replace'),
        'btn-volver-importar': () => cerrarImportar(),
    });
}
export const RespaldoLocal = {
    bindEventos,
    mostrarImportar,
    cerrarImportar,
    mostrarExportar,
    cerrarExportar,
    ejecutarExportacion,
    toggleCamposRangoExport
};
