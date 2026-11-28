import { SincronizacionDrive } from '../services/sincronizacion-drive.js';
import { SyncNube } from './sync-nube.js';
export const DriveSync = SyncNube.registrar({
    servicio: SincronizacionDrive,
    origen: 'drive',
    modalId: 'modal-respaldo',
    btnSubir: 'btn-drive-subir',
    btnBajar: 'btn-drive-bajar',
    el: 'el respaldo de Drive',
    este: 'Este respaldo de Drive',
    en: 'en Drive',
    etiqueta: 'con Drive',
    ajustes: 'Ajustes → Respaldo y sincronización',
    riesgoEnClaro: 'se sube sin cifrar a tu Drive.',
    avisoHistorial: 'Drive puede conservar las versiones anteriores del archivo (en claro) en su historial de revisiones por unos 30 días',
});
