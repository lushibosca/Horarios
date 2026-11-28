let _manejador = () => location.reload();
function solicitar() { return _manejador(); }
function definirManejador(fn) { _manejador = fn; }
export const Recarga = { solicitar, definirManejador };
