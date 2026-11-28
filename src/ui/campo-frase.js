import { $, alternarVisibilidadClave } from '../core/dom.js';
import { FraseCifrado } from '../services/frase-cifrado.js';
import { mostrarToast } from './toast.js';
import { Controles } from './controles.js';
export class CampoFrase {
    constructor(ids, alCambiar = () => { }) {
        this.ids = ids;
        this.alCambiar = alCambiar;
    }
    vincular() {
        const { input, ojo, generar, recordar } = this.ids;
        $(input)?.addEventListener('input', () => this.alCambiar());
        if (ojo)
            $(ojo)?.addEventListener('click', () => this.alternarVisible());
        if (generar)
            $(generar)?.addEventListener('click', () => this.generar());
        if (recordar)
            $(recordar)?.addEventListener('click', () => { Controles.alternarBtnActivo(recordar); this.alCambiar(); });
    }
    cargar() {
        const campo = $(this.ids.input);
        const actual = FraseCifrado.actual();
        if (campo) {
            campo.value = actual;
            campo.type = 'password';
        }
        if (this.ids.recordar)
            Controles.setBtnActivo(this.ids.recordar, actual ? FraseCifrado.recordada() : true);
        this.alCambiar();
    }
    alternarVisible() {
        alternarVisibilidadClave($(this.ids.input));
    }
    generar() {
        const campo = $(this.ids.input);
        if (!campo)
            return;
        campo.value = FraseCifrado.generar();
        campo.type = 'text';
        this.alCambiar();
        mostrarToast('Frase generada: anotala en un lugar seguro. Sin ella no se puede recuperar lo cifrado', 'info', 7000);
    }
    valor() {
        return $(this.ids.input)?.value ?? '';
    }
    recordar() {
        return this.ids.recordar ? Controles.esBtnActivo(this.ids.recordar) : FraseCifrado.recordada();
    }
    cambio() {
        const frase = FraseCifrado.evaluar(this.valor()).frase;
        return frase !== FraseCifrado.actual() || (frase !== '' && this.recordar() !== FraseCifrado.recordada());
    }
    confirmar({ avisar = true } = {}) {
        const frase = this.valor();
        if (!frase.trim()) {
            FraseCifrado.olvidar();
            return true;
        }
        const evaluada = FraseCifrado.evaluar(frase);
        if (!evaluada.ok) {
            if (avisar)
                mostrarToast(evaluada.motivo, 'error');
            return false;
        }
        if (!FraseCifrado.guardar(frase, this.recordar()) && avisar)
            mostrarToast('No se pudo guardar la frase en este navegador', 'warning');
        if (evaluada.debil && avisar)
            mostrarToast(evaluada.motivo, 'warning', 5000);
        return true;
    }
}
