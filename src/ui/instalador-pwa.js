import { $, esPWAInstalada } from '../core/dom.js';
import { AvisoActualizacion } from './aviso-actualizacion.js';
import { urlScriptConfiable } from '../core/html.js';
import { IconosAnimados } from './iconos-animados.js';
import { mostrarToast } from './toast.js';
let deferredPrompt = null;
const btnInstall = $('btn-install');
const ETIQUETA_VISIBLE_MS = 2000;
let _timerEtiqueta = null;
function _ocultarEtiqueta() {
    if (_timerEtiqueta !== null)
        clearTimeout(_timerEtiqueta);
    _timerEtiqueta = null;
    btnInstall?.classList.remove('con-etiqueta');
}
function _mostrarEtiqueta() {
    if (!btnInstall)
        return;
    _ocultarEtiqueta();
    btnInstall.classList.add('con-etiqueta');
    IconosAnimados.rebotarFlecha(btnInstall);
    _timerEtiqueta = setTimeout(_ocultarEtiqueta, ETIQUETA_VISIBLE_MS);
}
function init() {
    if (esPWAInstalada()) {
        btnInstall?.classList.add('hidden');
        return;
    }
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        if (btnInstall) {
            btnInstall.classList.remove('hidden');
            _mostrarEtiqueta();
        }
    });
    window.addEventListener('appinstalled', () => {
        _ocultarEtiqueta();
        btnInstall?.classList.add('hidden');
        deferredPrompt = null;
        mostrarToast('¡App instalada con éxito!', 'success');
    });
}
async function instalarApp() {
    if (!deferredPrompt)
        return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
}
function bindEventos() {
    $('btn-install')?.addEventListener('click', () => { _ocultarEtiqueta(); instalarApp(); });
    ['pointerenter', 'focus'].forEach(ev => $('btn-install')?.addEventListener(ev, _ocultarEtiqueta));
}
const BUSQUEDA_MIN_MS = 60 * 1000;
const BUSQUEDA_PERIODICA_MS = 15 * 60 * 1000;
let _actualizando = false;
function registrarServiceWorker() {
    if (!('serviceWorker' in navigator))
        return;
    navigator.serviceWorker.addEventListener('message', (e) => {
        if (!_actualizando)
            return;
        const datos = e.data;
        if (datos?.tipo === 'sw-progreso')
            AvisoActualizacion.progreso(datos.progreso);
        else if (datos?.tipo === 'sw-error')
            AvisoActualizacion.error();
    });
    const _seguirVersionNueva = (registration, worker, avisar) => {
        if (avisar) {
            _actualizando = true;
            AvisoActualizacion.iniciar();
        }
        const pedirDescarga = () => worker.postMessage({ tipo: 'sw-descargar' });
        if (worker.state === 'installed')
            pedirDescarga();
        worker.addEventListener('statechange', () => {
            if (worker.state === 'installed')
                pedirDescarga();
            if (!avisar)
                return;
            if (worker.state === 'activated') {
                _actualizando = false;
                AvisoActualizacion.listo();
            }
            else if (worker.state === 'redundant' && !registration.installing && !registration.waiting) {
                _actualizando = false;
                AvisoActualizacion.error();
            }
        });
    };
    const _registrar = () => {
        navigator.serviceWorker.register(urlScriptConfiable('./sw.js'))
            .then(registration => {
            registration.addEventListener('updatefound', () => {
                const nuevo = registration.installing;
                if (!nuevo)
                    return;
                _seguirVersionNueva(registration, nuevo, !!registration.active);
            });
            if (registration.waiting)
                _seguirVersionNueva(registration, registration.waiting, !!registration.active);
            _buscarActualizacionAlVolver(registration);
        })
            .catch(err => console.error('❌ Error SW:', err));
    };
    if (navigator.serviceWorker.controller || document.readyState === 'complete') {
        _registrar();
    }
    else {
        window.addEventListener('load', _registrar);
    }
}
function _buscarActualizacionAlVolver(registration) {
    let ultima = Date.now();
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible' || Date.now() - ultima < BUSQUEDA_MIN_MS)
            return;
        ultima = Date.now();
        registration.update().catch(() => { });
    });
    setInterval(() => {
        if (document.visibilityState !== 'visible')
            return;
        ultima = Date.now();
        registration.update().catch(() => { });
    }, BUSQUEDA_PERIODICA_MS);
}
export const InstaladorPWA = {
    bindEventos,
    registrarServiceWorker,
    init
};
