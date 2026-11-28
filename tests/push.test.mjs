import test from 'node:test';
import assert from 'node:assert/strict';
import { RecordatorioPush } from '../src/services/recordatorio-push.js';
import { SERVICIOS } from '../src/core/servicios.js';
import { base64UrlABytes } from '../src/core/codificacion.js';

// Rotación de las claves de avisos (docs/PROPUESTA-ROTACION-VAPID.md): una suscripción creada con otra clave pública ya no sirve y se rehace
const { mismaClaveVapid } = RecordatorioPush;
const actual = base64UrlABytes(SERVICIOS.worker.vapidPublica);
const suscripcionCon = (bytes) => ({ options: { applicationServerKey: Uint8Array.from(bytes).buffer } });

test('avisos: la clave pública configurada es un punto P-256 sin comprimir (65 bytes, empieza con 4)', () => {
    assert.equal(actual.length, 65);
    assert.equal(actual[0], 4);
});

test('avisos: una suscripción creada con la clave actual se conserva', () => {
    assert.equal(mismaClaveVapid(suscripcionCon(actual), actual), true);
});

test('avisos: una suscripción creada con otra clave (las claves se rotaron) se rehace', () => {
    const otra = Uint8Array.from(actual);
    otra[64] ^= 0xff;
    assert.equal(mismaClaveVapid(suscripcionCon(otra), actual), false);
    assert.equal(mismaClaveVapid(suscripcionCon(actual.slice(0, 64)), actual), false, 'un largo distinto tampoco es la misma clave');
});

test('avisos: sin el dato de la clave (navegadores viejos) la suscripción se conserva, como antes', () => {
    assert.equal(mismaClaveVapid({ options: { applicationServerKey: null } }, actual), true);
    assert.equal(mismaClaveVapid({ options: {} }, actual), true);
    assert.equal(mismaClaveVapid({}, actual), true);
});
