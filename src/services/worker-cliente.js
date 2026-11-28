import { SERVICIOS } from '../core/servicios.js';
const _esLocal = ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname ?? '');
const WORKER_URL = _esLocal ? SERVICIOS.worker.pruebas : SERVICIOS.worker.produccion;
const WORKER_OAUTH_URL = WORKER_URL;
function cabeceras() {
    return { 'Content-Type': 'application/json', 'X-App-Secret': SERVICIOS.worker.claveApp };
}
function post(path, payload, keepalive = false, base = WORKER_URL) {
    return fetch(`${base}${path}`, {
        method: 'POST',
        headers: cabeceras(),
        body: JSON.stringify(payload),
        keepalive: !!keepalive
    });
}
function postOAuth(path, payload) { return post(path, payload, false, WORKER_OAUTH_URL); }
export const WorkerCliente = { WORKER_URL, WORKER_OAUTH_URL, cabeceras, post, postOAuth };
