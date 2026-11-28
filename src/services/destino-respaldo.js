import { ConfigSync } from './config-sync.js';
import { SincronizacionGist } from './sincronizacion-gist.js';
import { SincronizacionDrive } from './sincronizacion-drive.js';
const NOMBRES = Object.freeze({ local: 'Archivo local', gist: 'GitHub Gist', drive: 'Google Drive' });
function listo(destino) {
    if (destino === 'gist')
        return SincronizacionGist.listo();
    if (destino === 'drive')
        return SincronizacionDrive.listo();
    return true;
}
function principal() {
    const elegido = ConfigSync.getDestino();
    if (elegido)
        return elegido;
    const gist = listo('gist');
    const drive = listo('drive');
    if (gist && drive) {
        const fecha = (iso) => new Date(iso || 0).getTime() || 0;
        return fecha(SincronizacionDrive.getLastSync()) > fecha(SincronizacionGist.getLastSync()) ? 'drive' : 'gist';
    }
    return gist ? 'gist' : drive ? 'drive' : 'local';
}
function nubeActiva() {
    const destino = principal();
    return destino !== 'local' && listo(destino) ? destino : null;
}
function automaticaPendiente() {
    const destino = nubeActiva();
    const modo = ConfigSync.getAutoSync();
    if (!destino || modo === 0)
        return null;
    const tipo = modo === 1 ? 'bajar' : 'subir';
    if (!ConfigSync.dentroDelRangoHorario() || ConfigSync.superaLimite(tipo))
        return null;
    return { destino, tipo };
}
export const DestinoRespaldo = { NOMBRES, listo, principal, nubeActiva, automaticaPendiente };
