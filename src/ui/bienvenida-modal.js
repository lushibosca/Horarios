import { STORAGE_KEYS } from '../core/constantes.js';
import { TiempoUtils } from '../core/tiempo-utils.js';
import { Almacenamiento } from '../core/almacenamiento.js';
import { Configuracion } from './configuracion.js';
import { EstadoApp } from '../services/estado-app.js';
function chequearYMostrar() {
    const nada = Promise.resolve();
    const yaVista = Almacenamiento.getBoolean(STORAGE_KEYS.BIENVENIDA_VISTA, false, true);
    if (yaVista)
        return { visible: nada, cerrada: nada };
    if (EstadoApp.registros().length > 0) {
        Almacenamiento.setItem(STORAGE_KEYS.BIENVENIDA_VISTA, true, true);
        return { visible: nada, cerrada: nada };
    }
    let cerrada = nada;
    const visible = TiempoUtils.esperar(1000).then(() => { cerrada = Configuracion.mostrarConfigOnboarding(); });
    return { visible, cerrada: visible.then(() => cerrada) };
}
export const BienvenidaModal = { chequearYMostrar };
