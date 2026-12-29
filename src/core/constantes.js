export const APP_NOMBRE = 'LUSHIBOSCA';
export const APP_VERSION = 'v261227';
export const APP_STORAGE_PREFIX = 'horarios_';
export const STORAGE_KEYS = Object.freeze({
    TEMA_OSCURO: 'temaOscuro',
    ENFASIS: 'enfasis',
    VISTA_ACTUAL: 'vistaActual',
    MODO_ESTADISTICAS: 'modoEstadisticas',
    HOVER_POPUP: 'hoverPopupCalendario',
    RUEDA_CALENDARIO: 'ruedaCalendario',
    REDUCIR_ANIMACIONES: 'reducirAnimaciones',
    FORMATO_CORTO_STATS: 'formatoCortoStats',
    ESTILO_CALENDARIO: 'estiloCalendario',
    ESTILO_CALENDARIO_VARIANTE_ARO: 'estiloCalendarioVarianteAro',
    ESTILO_CALENDARIO_VARIANTE_MINIMO: 'estiloCalendarioVarianteMinimo',
    CALENDARIO_ATRIBUTOS: 'calendarioAtributos',
    POSICION_HEADER: 'posicionHeader',
    POSICION_HEADER_MOVIL: 'posicionHeaderMovil',
    LINEA_MOSAICOS: 'lineaMosaicos',
    ANILLO_DISPOSICION: 'anilloDisposicion',
    LINEA_DISPOSICION: 'lineaDisposicion',
    ESTILO_TARJETA: 'estiloTarjeta',
    HINT_INTEGRADO: 'hintIntegrado',
    DESC_HITOS_NUMERO: 'descHitosNumero',
    CICLO_HINT_AUTO: 'cicloHintAuto',
    DIAS_HABILES: 'diasHabiles',
    HISTORIAL_DIAS_HABILES: 'historialDiasHabiles',
    HORAS_DIARIAS: 'horasDiarias',
    VISTA_HISTORICO_CAL: 'vistaHistoricoCalendario',
    IGNORAR_TF: 'ignorarTiempoFuera',
    IGNORAR_LOGICA_CUBIERTO: 'ignorarLogicaCubierto',
    IGNORAR_OBJETIVO_POR_REGISTRO: 'ignorarObjetivoPorRegistro',
    FONDO_CARD: 'fondoCard',
    PERSISTIR_TARJETAS: 'persistirTarjetas',
    ATAJOS: 'atajosRapidos',
    ORDEN_CARDS: 'ordenCards',
    ORDEN_CARDS_MOVIL: 'ordenCardsMovil',
    COLUMNAS_CARDS: 'columnasCards',
    ORDEN_CARDS_3: 'ordenCards3',
    COLUMNAS_CARDS_3: 'columnasCards3',
    FORMULARIO_EXPANDIDO: 'formularioExpandido',
    STATS_EXPANDIDO: 'statsExpandido',
    HISTORICO_EXPANDIDO: 'historicoExpandido',
    PERFIL_ACTIVO: 'perfilActivo',
    PERFILES: 'perfiles',
    HISTORY: 'history',
    GIST_TOKEN: 'gistToken',
    DRIVE_REFRESH_TOKEN: 'driveRefreshToken',
    DRIVE_CUENTA: 'driveCuenta',
    DRIVE_OAUTH_PENDIENTE: 'driveOauthPendiente',
    DRIVE_OAUTH_RETORNO: 'driveOauthRetorno',
    BIENVENIDA_VISTA: 'bienvenidaVista',
    FERIADOS_PROCESADOS: 'feriadosAR_procesados',
    PUSH_ANTICIPACION_MIN: 'pushAnticipacionMin',
    PUSH_USAR_BUFFER_SEMANAL: 'pushUsarBufferSemanal',
    PUSH_BUFFER_SOLO_ULTIMO_DIA: 'pushBufferSoloUltimoDia',
    PUSH_HABILITADO: 'pushHabilitado',
    PUSH_INFO_ACTIVA: 'pushInfoActiva',
    PUSH_AVISOS_RESTANTES: 'pushAvisosRestantes',
    PUSH_INSTALL_ID: 'pushInstallId',
    PUSH_OWNER_TOKEN: 'pushOwnerToken',
    STATS_ID: 'statsId',
    STATS_ULTIMO_PING: 'statsUltimoPing',
    STATS_HABILITADO: 'statsHabilitado',
    BREAK_TIME: (perfilId) => `breakStartTime_${perfilId}`,
    SYNC_LIMITE: (tipo) => `gistSyncLimite_${tipo}`,
    MES_EXPANDIDO: (clave) => `mes-${clave}-expandido`,
    ANIO_EXPANDIDO: (anioId) => `anio-${anioId}-expandido`,
    CARD_VISIBLE: (cual) => `cardVisible_${cual}`,
});
export const ENFASIS_IDS = ['predeterminado', 'lima', 'naranja', 'neutro', 'violeta', 'azul', 'rosa', 'turquesa'];
export const FONDO_CARD_POR_DEFECTO = 'golden-gate';
export const CLAVES_AJUSTES_INSTALACION = Object.freeze([
    STORAGE_KEYS.REDUCIR_ANIMACIONES,
    STORAGE_KEYS.FORMATO_CORTO_STATS,
    STORAGE_KEYS.ESTILO_CALENDARIO,
    STORAGE_KEYS.ESTILO_CALENDARIO_VARIANTE_ARO,
    STORAGE_KEYS.ESTILO_CALENDARIO_VARIANTE_MINIMO,
    STORAGE_KEYS.POSICION_HEADER,
    STORAGE_KEYS.POSICION_HEADER_MOVIL,
    STORAGE_KEYS.HOVER_POPUP,
    STORAGE_KEYS.RUEDA_CALENDARIO,
    STORAGE_KEYS.ESTILO_TARJETA,
    STORAGE_KEYS.HINT_INTEGRADO,
    STORAGE_KEYS.LINEA_DISPOSICION,
    STORAGE_KEYS.LINEA_MOSAICOS,
    STORAGE_KEYS.ANILLO_DISPOSICION,
    STORAGE_KEYS.DESC_HITOS_NUMERO,
    STORAGE_KEYS.CICLO_HINT_AUTO,
    STORAGE_KEYS.PERSISTIR_TARJETAS,
]);
export const CARDS = Object.freeze(['registrar', 'estadisticas', 'historico', 'atajos']);
export const CARDS_ORDEN = Object.freeze(['estado', ...CARDS]);
export const DIAS_HABILES_DEFAULT = Object.freeze([1, 2, 3, 4, 5]);
export const HORAS_DIARIAS_DEFAULT = 7;
export const DESDE_SIEMPRE = '0001-01-01';
export const TOAST_MS = Object.freeze({
    NORMAL: 3000,
    LARGO: 4000,
    AVISO: 5000,
});
export const DEMORA_HOVER_MS = 150;
export const DEMORA_ARRANQUE_MS = Object.freeze({
    AUTO_SYNC: 2000,
    AVISO_PUSH: 2000,
    REGISTRAR_USO: 3000,
    FERIADOS: 4000,
});
export const PAUSA_ENTRE_PREGUNTAS_MS = 500;
export const ESTADO_DIA = Object.freeze({
    ESPECIAL: 'especial',
    CERRADO: 'cerrado',
    ACTIVO: 'activo',
    SIN_SALIDA: 'sin-salida',
    SIN_REGISTRO: 'sin-registro',
    FUTURO: 'futuro',
});
export const CUMPLIMIENTO = Object.freeze({
    CUMPLIDO: 'cumplido',
    CUBIERTO: 'cubierto',
    FALTANTE: 'faltante',
});
export const EPS_HORAS = 1e-6;
export const MARGEN_HORAS = 0.01;
export const MINUTOS_DIA = 24 * 60;
export const MS_DIA = MINUTOS_DIA * 60 * 1000;
export const horasGte = (valor, objetivo) => (valor - objetivo) > -EPS_HORAS;
export const horasEq = (valor, objetivo) => Math.abs(valor - objetivo) < EPS_HORAS;
export const CORTES_LAYOUT = Object.freeze({
    ESCRITORIO: '(min-width: 1024px)',
    ANCHO: '(min-width: 1400px)',
    TABLETA: '(max-width: 767px)',
    MOVIL: '(max-width: 600px)',
});
