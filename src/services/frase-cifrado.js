import { APP_STORAGE_PREFIX } from '../core/constantes.js';
import { Secretos } from '../core/secretos.js';
import { EventosApp } from '../core/eventos.js';
import { normalizarFrase, evaluarFrase, generarFrase, olvidarClave } from '../core/cifrado.js';
const CLAVE = `${APP_STORAGE_PREFIX}fraseCifrado`;
const actual = () => normalizarFrase(Secretos.leer(CLAVE));
const disponible = () => evaluarFrase(actual()).ok;
const recordada = () => Secretos.esRecordado(CLAVE);
const guardar = (frase, recordar = false) => {
    if (normalizarFrase(frase) !== actual())
        olvidarClave();
    return Secretos.guardar(CLAVE, normalizarFrase(frase), recordar);
};
const olvidar = () => { olvidarClave(); Secretos.olvidar(CLAVE); };
const adoptar = (frase, recordar) => {
    const ok = guardar(frase, recordar);
    EventosApp.emit('respaldo:frase');
    return ok;
};
const generar = () => generarFrase((n) => globalThis.crypto.getRandomValues(new Uint8Array(n)));
export const FraseCifrado = { actual, disponible, recordada, guardar, adoptar, olvidar, generar, evaluar: evaluarFrase };
