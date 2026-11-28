export function partesDuracion(minutos) {
    const total = Math.max(0, Math.round(minutos));
    return { horas: Math.floor(total / 60), minutos: total % 60 };
}
export function duracionCompacta(minutos) {
    const { horas, minutos: m } = partesDuracion(minutos);
    if (horas === 0)
        return `${m} min`;
    return m === 0 ? `${horas} h` : `${horas} h ${m} min`;
}
export function duracionConSigno(minutos) {
    return `${minutos < 0 ? '−' : '+'}${duracionCompacta(Math.abs(minutos))}`;
}
export function hitosOrdenados(linea) {
    const hitos = [{ tipo: 'entrada', rel: 0 }];
    if (linea.cerrado) {
        hitos.push({ tipo: 'salida', rel: linea.salidaRel });
        return hitos;
    }
    hitos.push({ tipo: 'ahora', rel: linea.ahoraRel }, { tipo: 'salida', rel: linea.salidaRel });
    if (linea.hayBanda && linea.bufferRel !== null)
        hitos.push({ tipo: 'banco', rel: linea.bufferRel });
    const prioridad = { entrada: 0, ahora: 1, salida: 2, banco: 3 };
    return hitos.sort((a, b) => a.rel - b.rel || prioridad[a.tipo] - prioridad[b.tipo]);
}
export function horaCorta(minutos) {
    const { horas, minutos: m } = partesDuracion(minutos);
    return horas === 0 && m === 0 ? '—' : `${horas}:${String(m).padStart(2, '0')}`;
}
export function resumenesDeMedida() {
    const banco = { minutos: -15, positivo: false, texto: '−15 min' };
    const balance = { etiqueta: 'Faltan', texto: '8 h 5 min', tono: 'neutro', detalle: 'Te podés ir' };
    const dias = Array.from({ length: 7 }, (_, i) => ({
        fecha: '', sigla: 'lun', inicial: 'L', hoy: i === 0, estado: 'cerrado', color: 'green',
        totalMin: 485, objetivoMin: 480, fraccion: 1, emoji: '🏖️', etiqueta: 'Vacaciones'
    }));
    return [
        {
            tipo: 'registro', cerrado: false, color: 'blue', progreso: 50, mensaje: '',
            trabajadoMin: 485, trabajado: partesDuracion(485), entrada: '00:00', salida: '', salidaEstimada: '00:00', salidaBanco: '00:00',
            linea: { cerrado: false, ahoraRel: 60, salidaRel: 480, bufferRel: 420, hayBanda: true },
            balance, banco, tiempoFuera: { minutos: 5, corriendo: false, texto: '5 min' }
        },
        { tipo: 'espera', emoji: '🎒', mensaje: 'Pendiente…', banco },
        { tipo: 'especial', emoji: '🏖️', etiqueta: 'Vacaciones', descripcion: '¡Vacaciones!', color: 'orange' },
        {
            tipo: 'semana', abierta: true, color: 'blue', mensaje: '', progreso: 50,
            trabajadoMin: 2405, trabajado: partesDuracion(2405), objetivoMin: 2400, balance, banco, dias
        }
    ];
}
