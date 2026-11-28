const CLAVE_RETORNO = 'horarios_driveOauthRetorno';
const params = new URLSearchParams(location.search);
history.replaceState(null, '', location.pathname);
const texto = (v, max) => (typeof v === 'string' && v.length <= max ? v : '');
const state = texto(params.get('state'), 128);
if (state) {
    try {
        localStorage.setItem(CLAVE_RETORNO, JSON.stringify({
            code: texto(params.get('code'), 2048),
            state,
            error: texto(params.get('error'), 100),
        }));
    }
    catch { }
}
location.replace('./');
