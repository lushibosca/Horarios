import { SincronizacionGist } from '../services/sincronizacion-gist.js';
import { SyncNube } from './sync-nube.js';
export const GistSync = SyncNube.registrar({
    servicio: SincronizacionGist,
    origen: 'gist',
    modalId: 'modal-respaldo',
    btnSubir: 'btn-gist-subir',
    btnBajar: 'btn-gist-bajar',
    el: 'el Gist',
    este: 'Este Gist',
    en: 'en Gist',
    etiqueta: 'con Gist',
    ajustes: 'Ajustes → Respaldo y sincronización',
    riesgoEnClaro: 'se sube sin cifrar y cualquiera con el enlace puede leerlo.',
    avisoHistorial: 'Las versiones anteriores del Gist siguen en claro en su historial: conviene crear un Gist nuevo y borrar el viejo',
});
