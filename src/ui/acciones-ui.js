const _acciones = {
    actualizarUI: () => { },
    actualizarEstadoBotonTimerMain: () => { },
    verificarBloqueoCredito: () => { },
    cambiarConFundido: (fn) => fn(),
};
function registrar(handlers) {
    Object.assign(_acciones, handlers);
}
export const AccionesUI = {
    registrar,
    actualizarUI: (...args) => _acciones.actualizarUI(...args),
    actualizarEstadoBotonTimerMain: (sinAnimarTitulo) => _acciones.actualizarEstadoBotonTimerMain(sinAnimarTitulo),
    verificarBloqueoCredito: () => _acciones.verificarBloqueoCredito(),
    cambiarConFundido: (fn) => _acciones.cambiarConFundido(fn),
};
