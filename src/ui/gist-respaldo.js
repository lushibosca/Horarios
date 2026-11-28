import { $, alClic, alternarVisibilidadClave } from '../core/dom.js';
import { EventosApp } from '../core/eventos.js';
import { SincronizacionGist } from '../services/sincronizacion-gist.js';
import { mostrarToast } from './toast.js';
function cargar() {
    const tokenInput = ($('gist-token'));
    const gistIdInput = ($('gist-id'));
    if (tokenInput && document.activeElement !== tokenInput) {
        tokenInput.value = SincronizacionGist.getToken();
        tokenInput.type = 'password';
    }
    if (gistIdInput && document.activeElement !== gistIdInput)
        gistIdInput.value = SincronizacionGist.getGistId();
}
function guardar() {
    const token = $('gist-token')?.value.trim() || '';
    const gistId = $('gist-id')?.value.trim() || '';
    if (token && !SincronizacionGist.esTokenValido(token)) {
        mostrarToast('El token de GitHub tiene caracteres no válidos', 'error');
        return false;
    }
    if (gistId && !SincronizacionGist.esGistIdValido(gistId)) {
        mostrarToast('Gist ID inválido', 'error');
        return false;
    }
    const huboCambios = token !== SincronizacionGist.getToken() || gistId !== SincronizacionGist.getGistId();
    SincronizacionGist.saveCredentials(token, gistId);
    mostrarToast(huboCambios ? 'Conexión guardada' : 'Sin cambios', huboCambios ? 'success' : 'info');
    EventosApp.emit('respaldo:conexion');
    return true;
}
function _abrirEnGitHub() {
    const gistId = ($('gist-id')?.value || SincronizacionGist.getGistId() || '').trim();
    const url = SincronizacionGist.esGistIdValido(gistId) ? `https://gist.github.com/${gistId}` : 'https://gist.github.com';
    window.open(url, '_blank', 'noopener,noreferrer');
}
function bindEventos() {
    alClic({
        'btn-toggle-token': () => alternarVisibilidadClave($('gist-token')),
        'btn-crear-token': () => window.open('https://github.com/settings/tokens/new?description=Horarios+sync&scopes=gist', '_blank', 'noopener,noreferrer'),
        'btn-gist-abrir': () => _abrirEnGitHub(),
    });
}
export const GistRespaldo = { bindEventos, cargar, guardar };
