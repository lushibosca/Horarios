import { $, alternarVisibilidadClave } from '../core/dom.js';
import { GestorModales } from './gestor-modales.js';
import { Controles } from './controles.js';
const ID_MODAL = 'modal-frase';
const ESPERA_FOCO_MS = 150;
function pedir(motivo, { recordar, detalle }) {
    const campo = $('frase-pedida');
    const btnOk = $('btn-frase-aceptar');
    const btnCancel = $('btn-frase-cancelar');
    const btnRecordar = $('btn-frase-recordar');
    if (!campo || !btnOk || !btnCancel || !btnRecordar)
        return Promise.resolve(null);
    return GestorModales.preguntar(ID_MODAL, (responder) => {
        const elMotivo = $('modal-frase-motivo');
        if (elMotivo)
            elMotivo.textContent = motivo;
        campo.value = '';
        campo.type = 'password';
        const elDetalle = $('frase-recordar-desc');
        if (elDetalle)
            elDetalle.textContent = detalle;
        const marcar = (v) => {
            Controles.setBtnActivo(btnRecordar, v);
            btnRecordar.setAttribute('aria-pressed', String(v));
        };
        marcar(recordar);
        const alternarRecordar = () => marcar(!Controles.esBtnActivo(btnRecordar));
        const aceptar = () => { if (campo.value.trim())
            responder({ frase: campo.value, recordar: Controles.esBtnActivo(btnRecordar) }); };
        const cancelar = () => responder(null);
        const alTeclear = (e) => { if (e.key === 'Enter')
            aceptar(); };
        btnOk.addEventListener('click', aceptar);
        btnCancel.addEventListener('click', cancelar);
        campo.addEventListener('keydown', alTeclear);
        btnRecordar.addEventListener('click', alternarRecordar);
        setTimeout(() => campo.focus(), ESPERA_FOCO_MS);
        return () => {
            btnOk.removeEventListener('click', aceptar);
            btnCancel.removeEventListener('click', cancelar);
            campo.removeEventListener('keydown', alTeclear);
            btnRecordar.removeEventListener('click', alternarRecordar);
            campo.value = '';
        };
    }, null);
}
function bindEventos() {
    GestorModales.registrarAccionVolver(ID_MODAL, () => $('btn-frase-cancelar')?.click());
    $('btn-frase-pedida-ver')?.addEventListener('click', () => alternarVisibilidadClave($('frase-pedida')));
}
export const FraseModal = { pedir, bindEventos };
