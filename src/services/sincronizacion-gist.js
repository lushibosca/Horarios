import { STORAGE_KEYS } from '../core/constantes.js';
import { Almacenamiento } from '../core/almacenamiento.js';
import { GestorPerfiles } from './gestor-perfiles.js';
import { SeguridadYUtils as S } from '../core/seguridad.js';
import { ConfigSync } from './config-sync.js';
const GIST_FILENAME = 'horarios_backup.json';
const GIST_ID_REGEX = /^[a-f0-9]{20,40}$/i;
const TOKEN_REGEX = /^[A-Za-z0-9_]{20,255}$/;
function esGistIdValido(id) { return typeof id === 'string' && GIST_ID_REGEX.test(id.trim()); }
function esTokenValido(token) { return typeof token === 'string' && TOKEN_REGEX.test(token.trim()); }
const { formatLastSync } = ConfigSync;
const _conPerfil = GestorPerfiles.modificarPerfilActual;
const { getLastSync, getCifrado, setCifrado } = ConfigSync.camposNubePerfil('gist');
function getToken() { return Almacenamiento.getItem(STORAGE_KEYS.GIST_TOKEN, ''); }
function getGistId() { return GestorPerfiles.obtenerDatosPerfil()?.gistId || ''; }
function saveCredentials(token, gistId) {
    if (token && !esTokenValido(token))
        return false;
    if (token)
        Almacenamiento.setItem(STORAGE_KEYS.GIST_TOKEN, token.trim());
    else
        Almacenamiento.removeItem(STORAGE_KEYS.GIST_TOKEN);
    _conPerfil(perfil => {
        const anterior = perfil.gistId || '';
        if (gistId && esGistIdValido(gistId))
            perfil.gistId = gistId.trim();
        else if (gistId === '')
            delete perfil.gistId;
        if ((perfil.gistId || '') !== anterior)
            delete perfil.gistCifrado;
    });
    return true;
}
function saveLastSync(gistId) {
    const ahoraISO = new Date().toISOString();
    _conPerfil(perfil => {
        perfil.gistLastSync = ahoraISO;
        if (gistId && esGistIdValido(gistId) && perfil.gistId !== gistId.trim()) {
            perfil.gistId = gistId.trim();
            delete perfil.gistCifrado;
        }
    });
}
async function _gistFetch(url, options = {}) {
    const token = getToken();
    const response = await fetch(url, {
        ...options,
        headers: {
            'Authorization': `Bearer ${token}`,
            'X-GitHub-Api-Version': '2022-11-28',
            ...options.headers
        }
    });
    if (!response.ok)
        throw new Error((await response.json().catch(() => ({}))).message || `Error ${response.status}`);
    return response.json();
}
async function subir(contenido) {
    const token = getToken();
    if (!token)
        throw new Error('Falta el token de GitHub');
    const gistId = getGistId();
    const gistIdValido = esGistIdValido(gistId);
    const url = gistIdValido ? `https://api.github.com/gists/${gistId}` : 'https://api.github.com/gists';
    const method = gistIdValido ? 'PATCH' : 'POST';
    const result = await _gistFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: 'Horarios PWA - Backup automático', public: false, files: { [GIST_FILENAME]: { content: contenido } } })
    });
    saveLastSync(result.id);
    return result.id;
}
async function _leerArchivo() {
    const token = getToken();
    const gistId = getGistId();
    if (!token)
        throw new Error('Falta el token de GitHub');
    if (!gistId || !esGistIdValido(gistId))
        throw new Error('Gist ID inválido — dejá el campo vacío y subí primero para crear uno');
    const respuesta = await _gistFetch(`https://api.github.com/gists/${gistId}`);
    const file = respuesta?.files?.[GIST_FILENAME];
    if (!file || typeof file.content !== 'string')
        return null;
    if (file.truncated)
        throw new Error('El respaldo del Gist es demasiado grande para descargarlo');
    if (file.content.length > S.SECURITY_LIMITS.MAX_JSON_SIZE)
        throw new Error('El respaldo del Gist es demasiado grande');
    return (file.content);
}
async function leerActual() {
    if (!esGistIdValido(getGistId()))
        return null;
    return _leerArchivo();
}
async function bajar() {
    const contenido = await _leerArchivo();
    if (contenido === null)
        throw new Error(`Archivo ${GIST_FILENAME} no encontrado en el Gist`);
    saveLastSync(getGistId());
    return contenido;
}
function conectado() { return !!getToken(); }
function olvidarToken() { Almacenamiento.removeItem(STORAGE_KEYS.GIST_TOKEN); }
function listo() { return !!getToken() && esGistIdValido(getGistId()); }
export const SincronizacionGist = { getToken, getGistId, getLastSync, getCifrado, setCifrado, leerActual, formatLastSync, saveCredentials, esGistIdValido, esTokenValido, conectado, olvidarToken, listo, subir, bajar };
