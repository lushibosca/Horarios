import { $ } from '../core/dom.js';
import { BarraHitos } from './barra-hitos.js';
const _HITOS_POR_FASE = {
    entrada: ['linea-et-entrada', 'progress-punto-inicio'],
    salida: ['linea-et-salida', 'progress-punto'],
    salidaEstimada: ['linea-et-salida', 'linea-tick-salida'],
    banco: ['linea-et-buffer', 'linea-tick-buffer'],
};
let _enfocados = [];
function enfocar(tipo) {
    _enfocados.forEach(el => { el.classList.remove('foco'); BarraHitos.desplegarADerecha(el, false); });
    _enfocados = [];
    const pista = $('progress-bar')?.closest('.progress-pista');
    const ids = tipo ? _HITOS_POR_FASE[tipo] : undefined;
    pista?.classList.toggle('hay-foco', !!ids);
    if (!ids)
        return;
    ids.forEach(id => {
        const el = $(id);
        if (!el)
            return;
        el.classList.add('foco');
        BarraHitos.desplegarADerecha(el, true);
        _enfocados.push(el);
    });
}
let _enfocadosDia = [];
function enfocarDia(fecha, rango = null) {
    _enfocadosDia.forEach(el => el.classList.remove('foco'));
    _enfocadosDia = [];
    const fill = $('progress-bar');
    const pista = fill?.closest('.progress-pista');
    pista?.classList.toggle('hay-foco', !!fecha);
    fill?.classList.toggle('foco-tramo', !!(fecha && rango));
    if (!fecha)
        return;
    if (fill && rango) {
        fill.style.setProperty('--foco-desde', `${(rango.desde * 100).toFixed(3)}%`);
        fill.style.setProperty('--foco-hasta', `${(rango.hasta * 100).toFixed(3)}%`);
    }
    $('linea-semana')?.querySelectorAll(`[data-fecha="${CSS.escape(fecha)}"]`).forEach(el => {
        el.classList.add('foco');
        _enfocadosDia.push((el));
    });
}
export const FocoHitos = { enfocar, enfocarDia };
