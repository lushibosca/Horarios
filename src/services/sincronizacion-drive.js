import { STORAGE_KEYS } from '../core/constantes.js';
import { Almacenamiento } from '../core/almacenamiento.js';
import { SeguridadYUtils as S } from '../core/seguridad.js';
import { GestorPerfiles } from './gestor-perfiles.js';
import { ConfigSync } from './config-sync.js';
import { OAuthPKCE } from './oauth-pkce.js';
import { WorkerCliente } from './worker-cliente.js';
import { SERVICIOS } from '../core/servicios.js';
const GOOGLE_CLIENT_ID = SERVICIOS.google.clientId;
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const API = 'https://www.googleapis.com/drive/v3';
const API_SUBIDA = 'https://www.googleapis.com/upload/drive/v3';
const RUTA_RETORNO = 'oauth-callback.html';
const FILE_ID_REGEX = /^[a-zA-Z0-9_-]{10,100}$/;
const TOKEN_GOOGLE_REGEX = /^[\w./~+-]{10,2048}$/;
const PENDIENTE_TTL_MS = 10 * 60 * 1000;
const MARGEN_VENCIMIENTO_MS = 60 * 1000;
const MAX_NOMBRE_PERFIL = 60;
const { formatLastSync } = ConfigSync;
const _conPerfil = GestorPerfiles.modificarPerfilActual;
const { getLastSync, getCifrado, setCifrado, marcarSincronizado: _marcarSincronizado } = ConfigSync.camposNubePerfil('drive');
function disponible() { return GOOGLE_CLIENT_ID !== ''; }
function esFileIdValido(id) { return typeof id === 'string' && FILE_ID_REGEX.test(id); }
function _esTokenGoogle(t) { return typeof t === 'string' && TOKEN_GOOGLE_REGEX.test(t); }
function getRefreshToken() { return Almacenamiento.getItem(STORAGE_KEYS.DRIVE_REFRESH_TOKEN, ''); }
function getCuenta() { return Almacenamiento.getItem(STORAGE_KEYS.DRIVE_CUENTA, ''); }
function conectado() { return _esTokenGoogle(getRefreshToken()); }
function getFileId() { return GestorPerfiles.obtenerDatosPerfil()?.driveFileId || ''; }
function getArchivoNombre() { return GestorPerfiles.obtenerDatosPerfil()?.driveArchivoNombre || ''; }
function listo() { return conectado() && esFileIdValido(getFileId()); }
function vincular(archivo) {
    if (archivo && !esFileIdValido(archivo.id))
        return false;
    _conPerfil(perfil => {
        const anterior = perfil.driveFileId || '';
        if (archivo) {
            perfil.driveFileId = archivo.id;
            if (archivo.nombre)
                perfil.driveArchivoNombre = String(archivo.nombre).slice(0, 200);
        }
        else {
            delete perfil.driveFileId;
            delete perfil.driveArchivoNombre;
        }
        if ((perfil.driveFileId || '') !== anterior)
            delete perfil.driveCifrado;
    });
    return true;
}
function redirectUri(base) { return new URL(RUTA_RETORNO, base).href; }
async function iniciarConexion(base, { cripto = globalThis.crypto, clientId = GOOGLE_CLIENT_ID } = {}) {
    if (!clientId)
        return { error: 'Google Drive todavía no está disponible en esta versión' };
    const { state, verificador, desafio } = await OAuthPKCE.nuevoPedido(cripto);
    const uri = redirectUri(base);
    if (!Almacenamiento.setItem(STORAGE_KEYS.DRIVE_OAUTH_PENDIENTE, { state, verificador, redirectUri: uri, t: Date.now() })) {
        return { error: 'No se pudo guardar el pedido de autorización' };
    }
    const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: uri,
        response_type: 'code',
        scope: SCOPE,
        code_challenge: desafio,
        code_challenge_method: 'S256',
        state,
        access_type: 'offline',
        prompt: 'consent',
    });
    return { url: `${AUTH_URL}?${params}` };
}
function hayRetornoPendiente() { return Almacenamiento.getItem(STORAGE_KEYS.DRIVE_OAUTH_RETORNO) !== null; }
function tomarRetorno(ahora = Date.now()) {
    const retorno = Almacenamiento.getObject(STORAGE_KEYS.DRIVE_OAUTH_RETORNO);
    const pendiente = Almacenamiento.getObject(STORAGE_KEYS.DRIVE_OAUTH_PENDIENTE);
    Almacenamiento.removeItem(STORAGE_KEYS.DRIVE_OAUTH_RETORNO);
    Almacenamiento.removeItem(STORAGE_KEYS.DRIVE_OAUTH_PENDIENTE);
    if (!retorno || typeof retorno !== 'object')
        return { error: 'No hay una conexión en curso' };
    if (!pendiente || typeof pendiente !== 'object' || typeof pendiente.t !== 'number' || ahora - pendiente.t > PENDIENTE_TTL_MS || ahora < pendiente.t) {
        return { error: 'La autorización tardó demasiado: volvé a conectar' };
    }
    if (typeof retorno.state !== 'string' || retorno.state !== pendiente.state)
        return { error: 'La respuesta de Google no corresponde a este pedido' };
    if (retorno.error)
        return retorno.error === 'access_denied' ? { error: 'Se canceló la conexión con Google Drive', cancelado: true } : { error: 'Google no autorizó la conexión' };
    if (!_esTokenGoogle(retorno.code) || !OAuthPKCE.esVerificadorValido(pendiente.verificador) || typeof pendiente.redirectUri !== 'string') {
        return { error: 'La respuesta de Google no es válida' };
    }
    return { code: retorno.code, verificador: pendiente.verificador, redirectUri: pendiente.redirectUri };
}
let _acceso = { token: '', vence: 0 };
let _renovando = null;
function _guardarAcceso(token, expiresIn) {
    const segundos = Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 3600;
    _acceso = { token, vence: Date.now() + segundos * 1000 };
}
async function _respuestaWorker(res, { olvidarSiReconectar = true } = {}) {
    const cuerpo = await res.json().catch(() => ({}));
    if (res.ok)
        return cuerpo;
    if (cuerpo?.codigo === 'reconectar') {
        if (!olvidarSiReconectar)
            throw new Error('Google no aceptó la autorización (venció o ya se usó): volvé a conectar');
        olvidarCuenta();
        throw new Error('Google Drive se desconectó: volvé a conectarlo desde Ajustes → Google Drive');
    }
    throw new Error(res.status === 429 ? 'Demasiados pedidos: probá en un momento' : (cuerpo?.error || `Error ${res.status}`));
}
async function completarConexion() {
    if (!hayRetornoPendiente())
        return { ninguno: true };
    const retorno = tomarRetorno();
    if ('error' in retorno)
        return retorno;
    try {
        const datos = await _respuestaWorker(await WorkerCliente.postOAuth('/api/oauth/google/exchange', {
            code: retorno.code, codeVerifier: retorno.verificador, redirectUri: retorno.redirectUri
        }), { olvidarSiReconectar: false });
        if (!_esTokenGoogle(datos?.refreshToken) || !_esTokenGoogle(datos?.accessToken))
            return { error: 'Google no devolvió un permiso permanente: volvé a conectar' };
        const anterior = { token: getRefreshToken(), cuenta: getCuenta() };
        Almacenamiento.setItem(STORAGE_KEYS.DRIVE_REFRESH_TOKEN, datos.refreshToken);
        _guardarAcceso(datos.accessToken, datos.expiresIn);
        const cuenta = await _leerCuenta().catch(() => '');
        if (_esTokenGoogle(anterior.token) && anterior.cuenta && cuenta && anterior.cuenta !== cuenta) {
            WorkerCliente.postOAuth('/api/oauth/google/revoke', { token: anterior.token }).catch(() => { });
        }
        if (cuenta)
            Almacenamiento.setItem(STORAGE_KEYS.DRIVE_CUENTA, cuenta);
        else
            Almacenamiento.removeItem(STORAGE_KEYS.DRIVE_CUENTA);
        return { ok: true, cuenta };
    }
    catch (e) {
        return { error: e instanceof Error ? e.message : 'No se pudo conectar con Google Drive' };
    }
}
async function _tokenAcceso() {
    if (_acceso.token && _acceso.vence - MARGEN_VENCIMIENTO_MS > Date.now())
        return _acceso.token;
    if (_renovando)
        return _renovando;
    const refreshToken = getRefreshToken();
    if (!_esTokenGoogle(refreshToken))
        throw new Error('Google Drive no está conectado');
    _renovando = (async () => {
        try {
            const datos = await _respuestaWorker(await WorkerCliente.postOAuth('/api/oauth/google/refresh', { refreshToken }));
            if (!_esTokenGoogle(datos?.accessToken))
                throw new Error('Google no renovó el permiso');
            _guardarAcceso(datos.accessToken, datos.expiresIn);
            return datos.accessToken;
        }
        finally {
            _renovando = null;
        }
    })();
    return _renovando;
}
function olvidarCuenta() {
    Almacenamiento.removeItem(STORAGE_KEYS.DRIVE_REFRESH_TOKEN);
    Almacenamiento.removeItem(STORAGE_KEYS.DRIVE_CUENTA);
    _acceso = { token: '', vence: 0 };
}
async function desconectar() {
    const refreshToken = getRefreshToken();
    olvidarCuenta();
    if (!_esTokenGoogle(refreshToken))
        return { revocado: false };
    try {
        const res = await WorkerCliente.postOAuth('/api/oauth/google/revoke', { token: refreshToken });
        return { revocado: res.ok };
    }
    catch {
        return { revocado: false };
    }
}
class ErrorDrive extends Error {
    constructor(mensaje, status) { super(mensaje); this.status = status; }
}
async function _driveFetch(url, opciones = {}, reintento = true) {
    const token = await _tokenAcceso();
    const res = await fetch(url, { ...opciones, headers: { ...opciones.headers, Authorization: `Bearer ${token}` } });
    if (res.status === 401 && reintento) {
        _acceso = { token: '', vence: 0 };
        return _driveFetch(url, opciones, false);
    }
    if (!res.ok) {
        const cuerpo = await res.json().catch(() => ({}));
        const mensaje = res.status === 404 ? 'No se encontró el respaldo en Drive'
            : res.status === 403 ? (cuerpo?.error?.message || 'Google Drive rechazó el pedido')
                : (cuerpo?.error?.message || `Error ${res.status}`);
        throw new ErrorDrive(mensaje, res.status);
    }
    return res;
}
async function _leerCuenta() {
    const res = await _driveFetch(`${API}/about?fields=user(emailAddress)`);
    const datos = await res.json();
    const correo = datos?.user?.emailAddress;
    return typeof correo === 'string' && correo.length <= 320 ? correo : '';
}
async function _textoAcotado(res, max = S.SECURITY_LIMITS.MAX_JSON_SIZE) {
    const declarado = Number(res.headers.get('Content-Length'));
    if (Number.isFinite(declarado) && declarado > max)
        throw new Error('El respaldo de Drive es demasiado grande');
    const lector = res.body?.getReader();
    if (!lector) {
        const texto = await res.text();
        if (texto.length > max)
            throw new Error('El respaldo de Drive es demasiado grande');
        return texto;
    }
    const decodificador = new TextDecoder();
    let texto = '';
    let bytes = 0;
    for (;;) {
        const { done, value } = await lector.read();
        if (done)
            break;
        bytes += value.byteLength;
        if (bytes > max) {
            await lector.cancel().catch(() => { });
            throw new Error('El respaldo de Drive es demasiado grande');
        }
        texto += decodificador.decode(value, { stream: true });
    }
    return texto + decodificador.decode();
}
async function listarRespaldos() {
    const params = new URLSearchParams({
        q: "appProperties has { key='app' and value='horarios' } and trashed = false",
        fields: 'files(id,name,modifiedTime,appProperties)',
        orderBy: 'modifiedTime desc',
        pageSize: '50',
        spaces: 'drive',
    });
    const res = await _driveFetch(`${API}/files?${params}`);
    const datos = await res.json();
    const archivos = Array.isArray(datos?.files) ? datos.files : [];
    return archivos
        .filter(f => esFileIdValido(f?.id))
        .map(f => ({
        id: f.id,
        nombre: typeof f.name === 'string' ? f.name.slice(0, 200) : '',
        perfil: typeof f.appProperties?.perfil === 'string' ? f.appProperties.perfil.slice(0, MAX_NOMBRE_PERFIL) : '',
        modificado: typeof f.modifiedTime === 'string' ? f.modifiedTime : ''
    }));
}
function nombreArchivo(nombrePerfil) {
    const saneado = String(nombrePerfil || 'perfil')
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'perfil';
    return `horarios_${saneado}.json`;
}
async function _crearArchivo(contenido) {
    const nombrePerfil = GestorPerfiles.obtenerDatosPerfil()?.nombre || 'Perfil';
    const metadatos = {
        name: nombreArchivo(nombrePerfil),
        mimeType: 'application/json',
        description: 'Respaldo de Horarios. No lo edites a mano: la app comprueba su integridad al bajarlo.',
        appProperties: { app: 'horarios', perfil: String(nombrePerfil).slice(0, MAX_NOMBRE_PERFIL) }
    };
    const limite = `horarios-${OAuthPKCE.aleatorio(12)}`;
    const cuerpo = `--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadatos)}\r\n`
        + `--${limite}\r\nContent-Type: application/json\r\n\r\n${contenido}\r\n--${limite}--`;
    const res = await _driveFetch(`${API_SUBIDA}/files?uploadType=multipart&fields=id,name`, {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${limite}` },
        body: cuerpo
    });
    const datos = await res.json();
    if (!esFileIdValido(datos?.id))
        throw new Error('Drive no devolvió el archivo creado');
    vincular({ id: datos.id, nombre: datos.name || metadatos.name });
    return datos.id;
}
async function subir(contenido) {
    const fileId = getFileId();
    let id = '';
    if (esFileIdValido(fileId)) {
        try {
            await _driveFetch(`${API_SUBIDA}/files/${fileId}?uploadType=media&fields=id`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: contenido
            });
            id = fileId;
        }
        catch (e) {
            if (!(e instanceof ErrorDrive && e.status === 404))
                throw e;
            vincular(null);
        }
    }
    if (!id)
        id = await _crearArchivo(contenido);
    _marcarSincronizado();
    return id;
}
async function leerActual() {
    const fileId = getFileId();
    if (!esFileIdValido(fileId))
        return null;
    try {
        return await _textoAcotado(await _driveFetch(`${API}/files/${fileId}?alt=media`));
    }
    catch (e) {
        if (e instanceof ErrorDrive && e.status === 404)
            return null;
        throw e;
    }
}
async function bajar() {
    if (!esFileIdValido(getFileId()))
        throw new Error('Este perfil no tiene un respaldo de Drive vinculado');
    const texto = await leerActual();
    if (texto === null) {
        vincular(null);
        throw new Error('El respaldo vinculado ya no está en Drive: elegí otro o subí uno nuevo');
    }
    _marcarSincronizado();
    return texto;
}
export const SincronizacionDrive = {
    disponible, esFileIdValido, getRefreshToken, getCuenta, conectado, getFileId, getArchivoNombre, getLastSync, formatLastSync, listo, getCifrado, setCifrado, vincular,
    redirectUri, iniciarConexion, hayRetornoPendiente, tomarRetorno, completarConexion, olvidarCuenta, desconectar,
    listarRespaldos, nombreArchivo, subir, leerActual, bajar
};
