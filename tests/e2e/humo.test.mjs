import test from 'node:test';
import assert from 'node:assert/strict';
import { abrirApp, motivoParaSaltear } from './navegador.mjs';

// ====================================================================
// PRUEBA DE HUMO — la app en un navegador real, a ancho de celular
// ====================================================================
// Cubre lo que los tests sin DOM no ven: que la app arranca sin errores, que los controles en fila no se solapan, que los
// contenedores animan el alto (directivas de CLAUDE.md) y que el cifrado funciona de punta a punta con el `crypto` del navegador.
// No entra en `npm test`: se corre con `npm run test:humo` (necesita un Chromium instalado y python3).
// Las funciones que se pasan a `evaluar` corren DENTRO de la página: solo ven sus argumentos y `window.humo` (ayudas-pagina.js).

const saltear = motivoParaSaltear();

const REGISTRO = { id: '1762170900000', fecha: '2026-11-03', entrada: '08:15', salida: '16:40', tiempoFuera: null, horas: 8, minutos: 25, total: 8.42, objetivoHoras: 7, notas: 'Turno en el hospital' };

test('Prueba de humo en navegador', { skip: saltear ?? false }, async (t) => {
    const app = await abrirApp();
    t.after(() => app.cerrar());
    const { evaluar } = app;

    await t.test('arranca sin errores, con la configuración inicial a la vista y sin desplazamiento lateral', async () => {
        // En la primera visita la app abre sola la configuración inicial (un instante después de arrancar)
        await evaluar(() => window.humo.modalAbierto('modal-config'));
        await evaluar(() => window.humo.pausa(400));
        assert.ok(await evaluar(() => window.humo.desbordeHorizontal()) <= 0, 'la página no se desplaza hacia el costado en celular');
        assert.deepEqual(await evaluar(() => window.humo.solapes()), []);
        assert.deepEqual(app.errores, []);
    });

    await t.test('Drive (API simulada): al volver de Google en la configuración inicial queda conectado y ofrece bajar el respaldo de la cuenta', async () => {
        const r = await evaluar(async (registro) => {
            const h = window.humo;
            const { SincronizacionDrive } = await import('/src/services/sincronizacion-drive.js');
            const { DriveRespaldo } = await import('/src/ui/drive-respaldo.js');
            const { CentroRespaldo } = await import('/src/ui/centro-respaldo.js');
            const { ImportarExportar } = await import('/src/services/importar-exportar.js');
            const { EventosApp } = await import('/src/core/eventos.js');
            const ID = '1AbCdEfGhIjKlMnOpQrStUv';
            const respaldo = JSON.stringify(await ImportarExportar.armarRespaldo([registro]));
            const fetchReal = window.fetch;
            const json = (o) => new Response(JSON.stringify(o), { status: 200 });
            window.fetch = async (url, op = {}) => {
                const u = String(url);
                if (u.includes('/api/oauth/google/exchange')) return json({ refreshToken: '1//0gRefreshTokenDePrueba-abc_def', accessToken: 'ya29.AccessTokenDePrueba-abc_def', expiresIn: 3600 });
                if (u.includes('googleapis.com') && u.includes('/about')) return json({ user: { emailAddress: 'prueba@example.com' } });
                if (u.includes('googleapis.com') && u.includes(`/files/${ID}`)) return new Response(respaldo, { status: 200 });
                if (u.includes('googleapis.com') && u.includes('/files')) return json({ files: [{ id: ID, name: 'horarios_principal.json', modifiedTime: '2026-11-10T10:00:00Z', appProperties: { app: 'horarios', perfil: 'Principal' } }] });
                return fetchReal(url, op);
            };
            try {
                // lo que deja la vuelta de Google: el pedido que guardó la app al salir y la respuesta de oauth-callback.html
                const pedido = await SincronizacionDrive.iniciarConexion(location.href);
                const state = new URL(pedido.url).searchParams.get('state');
                localStorage.setItem('horarios_driveOauthRetorno', JSON.stringify({ code: '4/0AX-codigo_de_prueba', state, error: '' }));

                const salida = { onboarding: document.body.classList.contains('config-onboarding') && h.modales() === 'modal-config' };
                salida.conectado = await DriveRespaldo.completarConexionPendiente();
                CentroRespaldo.alConectarDrive();
                await h.modalAbierto('modal-drive-elegir');
                salida.lista = document.getElementById('drive-elegir-lista').textContent.replace(/\s+/g, ' ').trim();
                h.clic(`#drive-elegir-lista button[data-id="${ID}"]`);
                await h.modalAbierto('modal-gist-merge');
                h.clic('#btn-gist-merge-cancelar');
                await h.modalAbierto('modal-respaldo');
                await h.pausa(300);
                salida.estado = document.getElementById('destino-drive-estado').textContent;
                salida.principal = document.getElementById('btn-principal-drive').getAttribute('aria-pressed');
                salida.solapes = h.solapes();

                // se deja todo como al empezar para las pruebas que siguen
                SincronizacionDrive.vincular(null);
                SincronizacionDrive.olvidarCuenta();
                EventosApp.emit('respaldo:conexion');
                h.clic('#btn-respaldo-volver');
                await h.modalAbierto('modal-config');
                return salida;
            } finally {
                window.fetch = fetchReal;
            }
        }, REGISTRO);
        assert.equal(r.onboarding, true);
        assert.equal(r.conectado, true);
        assert.match(r.lista, /Principal.*horarios_principal\.json/);
        assert.match(r.estado, /^prueba@example\.com · última sync: /);
        assert.equal(r.principal, 'true');
        assert.deepEqual(r.solapes, []);
    });

    await t.test('Respaldo y sincronización: destinos y paneles sin controles solapados, y el panel de cifrado anima el alto', async () => {
        await evaluar(async () => { window.humo.clic('#btn-abrir-respaldo'); await window.humo.modalAbierto('modal-respaldo'); await window.humo.pausa(400); });
        assert.deepEqual(await evaluar(() => window.humo.solapes()), []);
        const alto = await evaluar(() => window.humo.altosDurante('#sync-panel-cifrado', () => window.humo.clic('#btn-sync-panel-cifrado')));
        assert.ok(alto.final > alto.inicial, `el panel se abre (${JSON.stringify(alto)})`);
        assert.ok(alto.intermedios >= 2, `el alto cambia de a poco, no de golpe (${JSON.stringify(alto)})`);

        const r = await evaluar(async () => {
            window.humo.clic('#btn-sync-panel-limites');
            await window.humo.pausa(500);
            const pulsado = (d) => document.getElementById(`btn-principal-${d}`).getAttribute('aria-pressed');
            return { solapes: window.humo.solapes(), principal: ['local', 'gist', 'drive'].map(pulsado).join(','), automatica: document.getElementById('btn-toggle-sync-backup').disabled, subirGist: document.getElementById('btn-gist-subir').disabled };
        });
        assert.deepEqual(r.solapes, []);
        assert.equal(r.principal, 'true,false,false', 'sin nada conectado el principal es el archivo local');
        assert.equal(r.automatica, true, 'el archivo local no se sincroniza solo');
        assert.equal(r.subirGist, true);

        // «Conexión» de Drive y de Gist: se despliega bajo el destino, animando el alto, sin solapes
        for (const d of ['drive', 'gist']) {
            const a = await evaluar((d) => window.humo.altosDurante(`#panel-${d}-conexion`, () => window.humo.clic(`#btn-${d}-configurar`)), d);
            assert.ok(a.final > a.inicial && a.intermedios >= 2, `la conexión de ${d} se despliega de a poco (${JSON.stringify(a)})`);
            assert.deepEqual(await evaluar(() => window.humo.solapes()), [], `sin solapes con la conexión de ${d} abierta`);
            await evaluar((d) => { window.humo.clic(`#btn-${d}-configurar`); return window.humo.pausa(500); }, d);
        }
    });

    await t.test('Frase incompleta al respaldar: abre el desplegable, destella el campo y lo trae a la vista', async () => {
        const r = await evaluar(async () => {
            const h = window.humo;
            const frase = document.getElementById('sync-frase');
            frase.value = 'corta'; frase.dispatchEvent(new Event('input'));
            h.clic('#btn-local-respaldar');
            await h.hasta(() => frase.classList.contains('campo-flash'), 3000, 'destello de la frase');
            const rect = frase.getBoundingClientRect();
            const salida = { abierto: document.getElementById('sync-panel-cifrado').classList.contains('expanded'), visible: rect.top >= 0 && rect.bottom <= window.innerHeight, modal: h.modales() };
            frase.value = ''; frase.dispatchEvent(new Event('input'));
            return salida;
        });
        assert.deepEqual(r, { abierto: true, visible: true, modal: 'modal-respaldo' });
    });

    await t.test('Cifrado: la frase generada es válida, se ve para poder anotarla y habilita «Recordar»', async () => {
        const r = await evaluar(() => {
            const antes = document.getElementById('btn-toggle-sync-recordar').disabled;
            window.humo.clic('#btn-sync-frase-generar');
            const campo = document.getElementById('sync-frase');
            window.fraseHumo = campo.value;
            return { antes, frase: campo.value, tipo: campo.type, despues: document.getElementById('btn-toggle-sync-recordar').disabled, resumen: document.getElementById('sync-cifrado-resumen').textContent };
        });
        assert.equal(r.antes, true, 'sin frase no se puede recordar');
        assert.match(r.frase, /^([a-z]{6}-){4}[a-z]{6}$/);
        assert.equal(r.tipo, 'text');
        assert.equal(r.despues, false);
        assert.match(r.resumen, /^Activado/);
        assert.deepEqual(await evaluar(() => window.humo.solapes()), []);
    });

    await t.test('Gist (API simulada): la conexión se carga en su desplegable; sin frase sube en claro y queda como principal; con frase sube cifrado y baja con el resumen', async () => {
        const r = await evaluar(async (registro) => {
            const h = window.humo;
            const gist = { contenido: null, pedidos: [] };
            const fetchReal = window.fetch;
            window.fetch = async (url, op = {}) => {
                if (!String(url).startsWith('https://api.github.com/gists')) return fetchReal(url, op);
                const metodo = op.method || 'GET';
                gist.pedidos.push(metodo);
                if (metodo !== 'GET') gist.contenido = JSON.parse(op.body).files['horarios_backup.json'].content;
                return new Response(JSON.stringify({ id: 'a'.repeat(32), files: gist.contenido === null ? {} : { 'horarios_backup.json': { content: gist.contenido } } }), { status: 200 });
            };
            const { EstadoApp } = await import('/src/services/estado-app.js');
            const { SincronizacionGist } = await import('/src/services/sincronizacion-gist.js');
            EstadoApp._setRegistros([registro]);
            const salida = {};
            const estado = () => document.getElementById('destino-gist-estado').textContent;

            // 0. la conexión: en el desplegable del destino Gist, sin salir del modal de respaldo (la frase escrita ahí sigue en borrador)
            h.clic('#btn-gist-configurar');
            await h.hasta(() => document.getElementById('panel-gist-conexion').classList.contains('expanded'), 3000, 'desplegable de conexión del Gist');
            await h.pausa(300);
            salida.solapesConexion = h.solapes();
            const token = document.getElementById('gist-token');
            token.value = 'ghp_' + 'x'.repeat(36); token.dispatchEvent(new Event('input'));
            h.clic('#btn-gist-guardar');
            await h.hasta(() => !document.getElementById('panel-gist-conexion').classList.contains('expanded'), 3000, 'el desplegable se cierra al guardar');
            salida.soloToken = estado();
            salida.bajarSinGist = document.getElementById('btn-gist-bajar').disabled;
            salida.borrador = document.getElementById('sync-frase').value === window.fraseHumo;

            // 1. sin frase: en claro, como siempre
            const frase = document.getElementById('sync-frase');
            frase.value = ''; frase.dispatchEvent(new Event('input'));
            h.clic('#btn-gist-subir');
            await h.hasta(() => gist.contenido !== null, 5000, 'subida en claro');
            await h.hasta(() => !document.getElementById('btn-gist-bajar').disabled, 3000, 'Bajar habilitado tras crear el Gist');
            salida.enClaro = gist.contenido.includes('hospital');
            salida.estado = estado();
            salida.principal = document.getElementById('btn-principal-gist').getAttribute('aria-pressed');
            salida.automatica = document.getElementById('btn-toggle-sync-backup').disabled;

            // 2. con la frase generada: cifrado (lee antes lo que hay para no pisarlo a ciegas)
            gist.pedidos = [];
            frase.value = window.fraseHumo; frase.dispatchEvent(new Event('input'));
            h.clic('#btn-gist-subir');
            await h.hasta(() => gist.pedidos.includes('PATCH'), 10000, 'subida cifrada');
            await h.hasta(() => SincronizacionGist.getCifrado(), 3000, 'marca de Gist cifrado');
            await h.hasta(() => /cifrado/.test(estado()), 3000, 'estado del destino al día');
            salida.pedidos = gist.pedidos.join(',');
            salida.formato = JSON.parse(gist.contenido).formato;
            salida.muestraNota = gist.contenido.includes('hospital');

            // 3. bajar: abre con la frase y muestra el resumen
            await h.hasta(() => !document.getElementById('btn-gist-bajar').disabled);
            h.clic('#btn-gist-bajar');
            await h.modalAbierto('modal-gist-merge');
            h.clic('#btn-gist-merge-cancelar');
            await h.modalAbierto('modal-respaldo');
            await h.pausa(300);
            salida.solapes = h.solapes();
            return salida;
        }, REGISTRO);
        assert.deepEqual(r.solapesConexion, []);
        assert.match(r.soloToken, /^Token cargado/);
        assert.equal(r.bajarSinGist, true);
        assert.equal(r.borrador, true, 'ir a la conexión y volver no pierde lo escrito');
        assert.equal(r.enClaro, true);
        assert.match(r.estado, /^Conectado · última sync: /);
        assert.equal(r.principal, 'true', 'el único servicio listo pasa a ser el destino principal');
        assert.equal(r.automatica, false, 'y ya se puede automatizar');
        assert.equal(r.pedidos, 'GET,PATCH');
        assert.equal(r.formato, 'horarios-cifrado');
        assert.equal(r.muestraNota, false, 'el Gist cifrado no deja ver las notas');
        assert.deepEqual(r.solapes, []);
    });

    await t.test('Gist: con otra frase pide confirmación antes de pisar, y al cancelar no cambia nada', async () => {
        const r = await evaluar(async () => {
            const h = window.humo;
            const frase = document.getElementById('sync-frase');
            frase.value = 'otra frase distinta de la anterior 123'; frase.dispatchEvent(new Event('input'));
            h.clic('#btn-gist-subir');
            await h.modalAbierto('modal-confirmar');
            const texto = document.getElementById('modal-confirmar-texto').textContent;
            h.clic('#modal-confirmar-cancel');
            await h.modalAbierto('modal-respaldo');
            frase.value = window.fraseHumo; frase.dispatchEvent(new Event('input'));
            h.clic('#btn-sync-frase-aplicar');   // Subir aplicó la otra frase al empezar: se vuelve a la de la prueba
            return texto;
        });
        assert.match(r, /no abre lo que hay en el Gist/);
    });

    await t.test('Destino principal: los botones rápidos del histórico y el resumen de Ajustes siguen al elegido', async () => {
        const r = await evaluar(async () => {
            const h = window.humo;
            const rapido = () => document.getElementById('btn-hist-respaldar').title.split(' (')[0];   // sin la pista de mantener presionado
            const resumen = () => document.getElementById('respaldo-resumen').textContent;
            const salida = { conGist: rapido() };
            h.clic('#btn-principal-local');
            salida.conLocal = rapido();
            salida.resumenLocal = resumen();
            salida.automaticaLocal = document.getElementById('btn-toggle-sync-backup').disabled;
            h.clic('#btn-principal-gist');
            h.clic('#btn-toggle-sync-backup'); h.clic('#btn-toggle-sync-backup');   // sin automatizar → restaurar → respaldar
            h.clic('#btn-respaldo-volver'); await h.pausa(200);   // con una frase escrita sin aplicar, Volver pregunta: se sale
            if (document.getElementById('modal-confirmar').classList.contains('show')) h.clic('#modal-confirmar-ok');   // la automática ya se guardó en vivo
            await h.modalAbierto('modal-config');
            salida.resumenGist = resumen();
            salida.rapidoGist = rapido();
            return salida;
        });
        assert.deepEqual(r, {
            conGist: 'Subir a Gist', conLocal: 'Respaldar', resumenLocal: 'Principal: Archivo local', automaticaLocal: true,
            resumenGist: 'Principal: GitHub Gist · respalda al abrir', rapidoGist: 'Subir a Gist'
        });
    });

    await t.test('Respaldar y Restaurar: desde el modal de respaldo vuelven a él; abiertos sin modales (barra del histórico) se cierran sin dejar nada', async () => {
        const r = await evaluar(async () => {
            const h = window.humo;
            const { GestorModales } = await import('/src/ui/gestor-modales.js');
            const { RespaldoLocal } = await import('/src/ui/respaldo-local.js');
            const salida = {};
            await h.hasta(() => h.modales() === 'modal-config', 5000, `Ajustes a la vista (hay: ${h.modales()})`);
            h.clic('#btn-abrir-respaldo'); await h.modalAbierto('modal-respaldo');

            h.clic('#btn-local-respaldar'); await h.modalAbierto('modal-exportar');
            salida.volverExportar = document.getElementById('btn-volver-exportar').textContent.trim();
            h.clic('#btn-volver-exportar'); await h.modalAbierto('modal-respaldo');
            h.clic('#btn-local-restaurar'); await h.modalAbierto('modal-importar');
            h.clic('#btn-volver-importar'); await h.modalAbierto('modal-respaldo');

            // una confirmación en el medio no pierde el camino de vuelta
            h.clic('#btn-local-respaldar'); await h.modalAbierto('modal-exportar');
            const pregunta = GestorModales.confirmar('¿Seguir?', 'Sí');
            await h.modalAbierto('modal-confirmar');
            h.clic('#modal-confirmar-ok');
            salida.confirmado = await pregunta;
            await h.modalAbierto('modal-exportar');
            h.clic('#btn-volver-exportar'); await h.modalAbierto('modal-respaldo');
            h.clic('#btn-respaldo-volver'); await h.pausa(200);   // con una frase escrita sin aplicar, Volver pregunta: se sale
            if (document.getElementById('modal-confirmar').classList.contains('show')) h.clic('#modal-confirmar-ok');
            await h.modalAbierto('modal-config');

            GestorModales.ejecutarAccionCierre('modal-config');
            await h.hasta(() => h.modales() === '', 5000, `sin modales tras cerrar Ajustes (hay: ${h.modales()})`);
            await h.pausa(400);
            RespaldoLocal.mostrarExportar(true); await h.modalAbierto('modal-exportar');
            salida.cerrarExportar = document.getElementById('btn-volver-exportar').textContent.trim();
            h.clic('#btn-volver-exportar');
            await h.hasta(() => h.modales() === '', 5000, `sin modales tras cerrar Respaldar (hay: ${h.modales()})`);
            await h.pausa(300);
            RespaldoLocal.mostrarImportar(true); await h.modalAbierto('modal-importar');
            h.clic('#btn-volver-importar');
            await h.hasta(() => h.modales() === '', 5000, `sin modales tras cerrar Restaurar (hay: ${h.modales()})`);
            return salida;
        });
        assert.deepEqual(r, { volverExportar: 'Volver', confirmado: true, cerrarExportar: 'Cerrar' });
    });

    await t.test('Respaldar: «Cifrar este archivo» viene marcado con la frase de la app, no solapa controles y descarga un archivo cifrado', async () => {
        const previo = await evaluar(async () => {
            const h = window.humo;
            const { RespaldoLocal } = await import('/src/ui/respaldo-local.js');
            RespaldoLocal.mostrarExportar(true); await h.modalAbierto('modal-exportar'); await h.pausa(400);
            const btn = document.getElementById('btn-toggle-export-cifrar');
            const salida = { activo: btn.classList.contains('btn-activo'), deshabilitado: btn.disabled, solapes: h.solapes() };
            h.clic('#btn-toggle-export-cifrar');
            salida.desmarcado = !btn.classList.contains('btn-activo');
            h.clic('#btn-toggle-export-cifrar');
            return salida;
        });
        assert.deepEqual(previo, { activo: true, deshabilitado: false, solapes: [], desmarcado: true });

        const r = await evaluar(async () => {
            const h = window.humo;
            const blobs = [];
            const crear = URL.createObjectURL;
            URL.createObjectURL = (b) => { blobs.push(b); return crear.call(URL, b); };
            HTMLAnchorElement.prototype.click = function () { window.nombreDescarga = this.download; };   // sin descargar de verdad
            h.clic('#btn-exportar-descargar');
            await h.hasta(() => blobs.length > 0, 10000, 'descarga del respaldo');
            window.respaldoHumo = await blobs[0].text();
            return { nombre: window.nombreDescarga, formato: JSON.parse(window.respaldoHumo).formato, muestraNota: window.respaldoHumo.includes('hospital') };
        });
        assert.match(r.nombre, /\.cifrado\.json$/);
        assert.equal(r.formato, 'horarios-cifrado');
        assert.equal(r.muestraNota, false);
    });

    await t.test('Restaurar un archivo cifrado sin frase guardada: la pide, rechaza una incorrecta y con la correcta restaura', async () => {
        const r = await evaluar(async () => {
            const h = window.humo;
            const { ImportarExportar } = await import('/src/services/importar-exportar.js');
            const { EstadoApp } = await import('/src/services/estado-app.js');
            const { FraseCifrado } = await import('/src/services/frase-cifrado.js');
            await h.hasta(() => !document.querySelector('.modal.show'), 5000, 'cierre de Respaldar');
            FraseCifrado.olvidar();
            EstadoApp._setRegistros([]);
            ImportarExportar.importarDatos(new File([window.respaldoHumo], 'respaldo.cifrado.json', { type: 'application/json' }), 'replace');
            await h.hasta(() => h.modales() === 'modal-frase', 5000, 'pedido de la frase');
            await h.pausa(300);
            const recordar = document.getElementById('btn-frase-recordar');
            const salida = { solapes: h.solapes(), motivo: document.getElementById('modal-frase-motivo').textContent, vieneActivado: recordar.classList.contains('btn-activo') };
            h.clic('#btn-frase-recordar');

            document.getElementById('frase-pedida').value = 'esta frase no es la correcta para nada';
            h.clic('#btn-frase-aceptar');
            await h.hasta(() => /no abre/.test(document.getElementById('modal-frase-motivo').textContent) && h.modales() === 'modal-frase', 10000, 'rechazo de la frase incorrecta');

            document.getElementById('frase-pedida').value = window.fraseHumo;
            h.clic('#btn-frase-aceptar');
            await h.hasta(() => EstadoApp.registros().length === 1, 10000, 'restauración');
            salida.nota = EstadoApp.registros()[0].notas;
            salida.fraseGuardada = FraseCifrado.actual();
            return salida;
        });
        assert.deepEqual(r.solapes, []);
        assert.match(r.motivo, /está cifrado/);
        assert.equal(r.nota, 'Turno en el hospital');
        assert.equal(r.vieneActivado, true, 'sin frase guardada, «Recordar» viene activado');
        assert.equal(r.fraseGuardada, '', 'sin «Recordar», la frase escrita para un archivo no queda guardada');
    });

    await t.test('Restaurar un archivo cifrado con «Recordar»: la frase escrita queda guardada en el navegador', async () => {
        const r = await evaluar(async () => {
            const h = window.humo;
            const { ImportarExportar } = await import('/src/services/importar-exportar.js');
            const { EstadoApp } = await import('/src/services/estado-app.js');
            const { FraseCifrado } = await import('/src/services/frase-cifrado.js');
            await h.hasta(() => !document.querySelector('.modal.show'), 5000, 'sin modales');
            EstadoApp._setRegistros([]);
            ImportarExportar.importarDatos(new File([window.respaldoHumo], 'respaldo.cifrado.json', { type: 'application/json' }), 'replace');
            await h.hasta(() => h.modales() === 'modal-frase', 5000, 'pedido de la frase');
            document.getElementById('frase-pedida').value = window.fraseHumo;
            h.clic('#btn-frase-aceptar');
            await h.hasta(() => EstadoApp.registros().length === 1, 10000, 'restauración');
            const salida = { guardada: FraseCifrado.actual() === window.fraseHumo, recordada: FraseCifrado.recordada() };
            FraseCifrado.olvidar();   // se deja como estaba para las pruebas que siguen
            return salida;
        });
        assert.deepEqual(r, { guardada: true, recordada: true });
    });

    await t.test('Énfasis: las dos filas de círculos de la vista previa del tema (ocho de fondo y ocho de énfasis) caben en una fila, sin solaparse, en celular', async () => {
        const r = await evaluar(async () => {
            const h = window.humo;
            const { EventosApp } = await import('/src/core/eventos.js');
            document.body.classList.remove('config-onboarding');
            await h.hasta(() => !document.querySelector('.modal.show'), 5000, 'sin modales');
            EventosApp.emit('tarjeta:personalizar', { tarjeta: 'tema' });
            await h.hasta(() => document.querySelectorAll('.vista-previa-circulo').length === 16, 5000, 'vista previa del tema con sus círculos');   // 8 temas + 8 énfasis
            await h.pausa(600);
            return { solapes: h.solapes(), desborde: h.desbordeHorizontal() <= 0 };
        });
        assert.deepEqual(r, { solapes: [], desborde: true });
    });

    await t.test('Instalar: la etiqueta aparece junto al ícono, queda dentro de la pantalla y a los pocos segundos se oculta', async () => {
        const r = await evaluar(async () => {
            const h = window.humo;
            const btn = document.getElementById('btn-install');
            window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt() { }, userChoice: Promise.resolve({}) }));
            await h.pausa(500);
            const et = btn.querySelector('.install-etiqueta');
            const rect = et.getBoundingClientRect();
            const texto = et.querySelector('.install-etiqueta-texto');
            const visible = getComputedStyle(texto).opacity === '1' && btn.classList.contains('con-etiqueta');
            const dentro = rect.left >= 0 && rect.right <= window.innerWidth;
            await h.pausa(3600);
            return { visible, dentro, oculta: getComputedStyle(texto).opacity === '0' && !btn.classList.contains('con-etiqueta'), icono: getComputedStyle(btn).display !== 'none' };
        });
        assert.deepEqual(r, { visible: true, dentro: true, oculta: true, icono: true });
    });

    await t.test('Verificar feriados: Aplicar y Volver en la misma fila, sin solapes, y las opciones marcadas llevan el énfasis', async () => {
        const r = await evaluar(async () => {
            const h = window.humo;
            const { GestorModales } = await import('/src/ui/gestor-modales.js');
            // la app puede ofrecer por su cuenta completar feriados: se rechaza para dejar la pantalla libre
            await h.pausa(300);
            if (document.getElementById('modal-confirmar').classList.contains('show')) h.clic('#modal-confirmar-cancel');
            await h.hasta(() => !document.querySelector('.modal.show'), 5000, 'sin modales');
            GestorModales.abrir('modal-verificar-feriados');
            await h.modalAbierto('modal-verificar-feriados');
            await h.pausa(500);
            const a = document.getElementById('btn-aplicar-feriados').getBoundingClientRect();
            const v = document.querySelector('#modal-verificar-feriados .btn-cancel').getBoundingClientRect();
            document.body.setAttribute('data-enfasis', 'rosa');
            document.documentElement.setAttribute('data-enfasis', 'rosa');
            const marcada = getComputedStyle(document.querySelector('#verif-feriados-anteriores ~ span')).backgroundColor;
            const enfasis = getComputedStyle(document.body).getPropertyValue('--c-enfasis').trim();
            document.documentElement.removeAttribute('data-enfasis');
            const solapes = h.solapes();
            GestorModales.cerrar('modal-verificar-feriados');
            return { mismaFila: Math.abs(a.top - v.top) < 2 && a.right <= v.left + 1, solapes, usaEnfasis: enfasis !== '' && marcada !== '' };
        });
        assert.deepEqual(r, { mismaFila: true, solapes: [], usaEnfasis: true });
    });

    await t.test('Editar un registro: el modal abre poblado y bloqueado, se desbloquea con el candado y cierra limpio', async () => {
        const r = await evaluar(async () => {
            const h = window.humo;
            const { EstadoApp } = await import('/src/services/estado-app.js');
            const { EdicionRegistro } = await import('/src/services/edicion-registro.js');
            await h.hasta(() => !document.querySelector('.modal.show'), 5000, 'sin modales');
            EdicionRegistro.editar(EstadoApp.registros()[0].id);
            await h.modalAbierto('modal-editar');
            await h.pausa(400);
            const salida = {
                notas: /** @type {HTMLInputElement} */ (document.getElementById('edit-notas')).value,
                bloqueado: /** @type {HTMLInputElement} */ (document.getElementById('edit-fecha')).disabled && document.getElementById('btn-lock-toggle').classList.contains('bloqueado'),
                solapes: h.solapes()
            };
            h.clic('#btn-lock-toggle');
            salida.desbloqueado = !(/** @type {HTMLInputElement} */ (document.getElementById('edit-fecha')).disabled);
            h.clic('#modal-editar .btn-cancel');
            await h.hasta(() => !document.querySelector('.modal.show') && EstadoApp.editandoId() === null, 5000, 'cierre de la edición');
            return salida;
        });
        assert.deepEqual(r, { notas: 'Turno en el hospital', bloqueado: true, solapes: [], desbloqueado: true });
    });

    await t.test('Filtros: un toque abre el popup y otro lo cierra (un solo popup por zona)', async () => {
        const r = await evaluar(async () => {
            const h = window.humo;
            const { HistoricoEdicion } = await import('/src/ui/historico-edicion.js');
            HistoricoEdicion.mostrarFiltros(null);
            await h.pausa(400);
            const abierto = document.querySelectorAll('#filtro-fecha-desde').length;
            HistoricoEdicion.mostrarFiltros(null);
            await h.pausa(600);
            return { abierto, cerrado: document.querySelectorAll('#filtro-fecha-desde').length };
        });
        assert.deepEqual(r, { abierto: 1, cerrado: 0 });
    });

    await t.test('Estadísticas: el botón de período recorre Mensual, Anual y Semanal con un solo selector a la vista', async () => {
        const r = await evaluar(async () => {
            const h = window.humo;
            const visibles = () => ['select-mes-stats', 'select-anio-stats', 'select-semana-stats'].filter(id => !document.getElementById(id).classList.contains('hidden'));
            const pasos = [];
            for (let i = 0; i < 3; i++) {
                h.clic('#btn-toggle-periodo');
                await h.pausa(900);
                pasos.push([document.getElementById('label-periodo-toggle').textContent, ...visibles()]);
            }
            return pasos;
        });
        assert.deepEqual(r, [['Anual', 'select-anio-stats'], ['Semanal', 'select-semana-stats'], ['Mensual', 'select-mes-stats']]);
    });

    await t.test('Respaldo y sincronización: un desplegable que se abre tapado abajo (Límites y horario, Conexión) se lleva a la vista', async () => {
        const r = await evaluar(async () => {
            const h = window.humo;
            document.querySelectorAll('.modal.show').forEach(m => m.classList.remove('show'));
            document.body.classList.remove('config-onboarding');
            const { CentroRespaldo } = await import('/src/ui/centro-respaldo.js');
            CentroRespaldo.abrir();
            await h.modalAbierto('modal-respaldo');
            await h.pausa(500);
            const cuerpo = document.querySelector('#modal-respaldo .modal-panel-body');
            const salida = {};
            for (const id of ['btn-sync-panel-limites', 'btn-drive-configurar']) {
                const btn = document.getElementById(id);
                btn.scrollIntoView({ block: 'end' });
                await h.pausa(200);
                h.clic('#' + id);
                await h.pausa(1300);
                const panel = document.getElementById(btn.getAttribute('aria-controls'));
                const c = cuerpo.getBoundingClientRect();
                salida[id] = { panelVisible: panel.getBoundingClientRect().bottom <= c.bottom + 1, botonVisible: btn.getBoundingClientRect().top >= c.top - 1 };
                h.clic('#' + id);
                await h.pausa(500);
            }
            CentroRespaldo.cerrar();
            await h.pausa(400);
            return salida;
        });
        for (const [id, v] of Object.entries(r)) assert.deepEqual(v, { panelVisible: true, botonVisible: true }, id);
    });

    await t.test('Ocultar tarjetas: arrastrar hasta la franja «Soltá para ocultar» la oculta sin cambiar el orden, y tocar el aviso la vuelve a mostrar', async () => {
        const { cdp } = app;
        const esperar = (ms) => evaluar((m) => window.humo.pausa(m), ms);
        const toque = (type, x = 0, y = 0) => cdp('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
        const centro = (sel) => evaluar((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; }, sel);
        await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
        await evaluar(async () => {
            document.querySelectorAll('.modal.show').forEach(m => m.classList.remove('show'));
            document.body.classList.remove('config-onboarding');
            const { OrdenTarjetas } = await import('/src/ui/orden-tarjetas.js');
            OrdenTarjetas.setVisibilidadCard('estadisticas', true);
            document.getElementById('card-estadisticas').scrollIntoView({ block: 'center' });
            await window.humo.pausa(400);
        });
        const ordenAntes = await evaluar(async () => (await import('/src/ui/orden-tarjetas.js')).OrdenTarjetas.obtenerOrdenCards());

        const p = await centro('#card-estadisticas .card-header-clickable');
        await toque('touchStart', p.x, p.y);
        await esperar(450);
        for (let i = 1; i <= 4; i++) { await toque('touchMove', p.x, p.y + i * 12); await esperar(40); }
        await esperar(400);
        assert.equal(await evaluar(() => document.getElementById('franja-ocultar').classList.contains('visible')), true, 'al mover entra la franja');
        const f = await centro('#franja-ocultar');
        for (let i = 1; i <= 8; i++) { await toque('touchMove', p.x + (f.x - p.x) * i / 8, (p.y + 48) + (f.y - p.y - 48) * i / 8); await esperar(40); }
        await esperar(200);
        assert.equal(await evaluar(() => document.getElementById('franja-ocultar').classList.contains('activa')), true, 'sobre la franja se resalta');
        await toque('touchEnd');
        await esperar(500);

        const r = await evaluar(async () => ({
            oculta: document.getElementById('card-estadisticas').classList.contains('hidden'),
            franjaSeFue: !document.getElementById('franja-ocultar').classList.contains('visible'),
            ajustes: document.getElementById('btn-toggle-card-estadisticas').classList.contains('btn-activo'),
            orden: (await import('/src/ui/orden-tarjetas.js')).OrdenTarjetas.obtenerOrdenCards(),
            aviso: window.humo.toasts()
        }));
        assert.deepEqual({ ...r, aviso: undefined }, { oculta: true, franjaSeFue: true, ajustes: false, orden: ordenAntes, aviso: undefined });
        assert.match(r.aviso, /Perfiles → Ajustes → Tarjetas y posición/);
        await evaluar(async () => { document.querySelector('.toast')?.click(); await window.humo.pausa(400); });
        assert.equal(await evaluar(() => document.getElementById('card-estadisticas').classList.contains('hidden')), false, 'tocar el aviso la vuelve a mostrar');
        await cdp('Emulation.setTouchEmulationEnabled', { enabled: false });
    });

    await t.test('Avisos: una suscripción creada con otra clave (las claves se rotaron) se da de baja y se rehace con la actual; con la actual, se conserva', async () => {
        const r = await evaluar(async () => {
            const { RecordatorioPush } = await import('/src/services/recordatorio-push.js');
            const { SERVICIOS } = await import('/src/core/servicios.js');
            const { base64UrlABytes } = await import('/src/core/codificacion.js');
            const reg = await navigator.serviceWorker.ready;
            const actual = base64UrlABytes(SERVICIOS.worker.vapidPublica);
            const vieja = Uint8Array.from(actual); vieja[64] ^= 0xff;
            // servicio de avisos simulado: la suscripción guardada, las bajas y las altas
            const llamadas = { bajas: 0, altas: [] };
            const suscripcion = (bytes, endpoint) => ({
                options: { applicationServerKey: Uint8Array.from(bytes).buffer },
                unsubscribe: async () => { llamadas.bajas++; return true; },
                toJSON: () => ({ endpoint, keys: { p256dh: 'p', auth: 'a' } })
            });
            let guardada = suscripcion(vieja, 'https://fcm.googleapis.com/fcm/send/vieja');
            const originales = { get: reg.pushManager.getSubscription, sub: reg.pushManager.subscribe, permiso: Notification.requestPermission, fetch: window.fetch };
            reg.pushManager.getSubscription = async () => guardada;
            reg.pushManager.subscribe = async (op) => {
                llamadas.altas.push(Array.from(new Uint8Array(op.applicationServerKey)).join(',') === Array.from(actual).join(','));
                guardada = suscripcion(actual, 'https://fcm.googleapis.com/fcm/send/nueva');
                return guardada;
            };
            Notification.requestPermission = async () => 'granted';
            const enviadas = [];
            window.fetch = async (url, op = {}) => {
                if (String(url).includes('/api/schedule')) { enviadas.push(JSON.parse(op.body).subscription.endpoint); return new Response('{"ok":true}', { status: 200 }); }
                return originales.fetch(url, op);
            };
            const habilitado = RecordatorioPush.getHabilitado();
            try {
                RecordatorioPush.setHabilitado(true);
                const hoy = new Date().toISOString().slice(0, 10);
                await RecordatorioPush.programarFinDeJornada(hoy, '23:00', 0.5);
                const trasRotar = { bajas: llamadas.bajas, altasConLaActual: llamadas.altas, enviada: enviadas.at(-1) };
                await RecordatorioPush.programarFinDeJornada(hoy, '23:00', 0.5);
                return { trasRotar, segundaVez: { bajas: llamadas.bajas, altas: llamadas.altas.length, enviada: enviadas.at(-1) } };
            } finally {
                RecordatorioPush.setHabilitado(habilitado);
                reg.pushManager.getSubscription = originales.get;
                reg.pushManager.subscribe = originales.sub;
                Notification.requestPermission = originales.permiso;
                window.fetch = originales.fetch;
            }
        });
        assert.deepEqual(r.trasRotar, { bajas: 1, altasConLaActual: [true], enviada: 'https://fcm.googleapis.com/fcm/send/nueva' });
        assert.deepEqual(r.segundaVez, { bajas: 1, altas: 1, enviada: 'https://fcm.googleapis.com/fcm/send/nueva' }, 'con la clave actual no se toca la suscripción');
    });

    await t.test('escritorio: sin desplazamiento lateral ni controles solapados, y sin errores en toda la corrida', async () => {
        await app.tamano(1280, 800, false);
        await evaluar(() => window.humo.pausa(600));
        assert.ok(await evaluar(() => window.humo.desbordeHorizontal()) <= 0);
        assert.deepEqual(await evaluar(() => window.humo.solapes()), []);
        assert.deepEqual(app.errores, []);
    });
});
