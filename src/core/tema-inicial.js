if (window.top !== window.self) {
    document.documentElement.style.display = 'none';
    try {
        (window.top).location = window.self.location.href;
    }
    catch (e) { }
}
var TEMAS_VALIDOS = ['light', 'dark', 'medianoche', 'pink', 'green', 'blue', 'lilac', 'crema'];
var ENFASIS_VALIDOS = ['predeterminado', 'lima', 'naranja', 'neutro', 'violeta', 'azul', 'rosa', 'turquesa'];
var POSICIONES_HEADER_VALIDAS = ['top', 'bottom', 'left', 'right'];
(function () {
    try {
        var s = localStorage.getItem('horarios_temaOscuro');
        if (s === null)
            s = localStorage.getItem('temaOscuro');
        var html = document.documentElement;
        if (s === 'true')
            s = 'dark';
        else if (s === 'false')
            s = 'light';
        else if (s === null || TEMAS_VALIDOS.indexOf(s) === -1)
            s = 'dark';
        if (s === 'dark') {
            html.classList.add('dark-mode');
        }
        else if (s !== 'light') {
            html.setAttribute('data-theme', s);
        }
    }
    catch (e) { }
}());
(function () {
    try {
        var perfil = localStorage.getItem('horarios_perfilActivo') || 'default';
        var e = localStorage.getItem('horarios_enfasis_' + perfil);
        if (e === null)
            e = localStorage.getItem('horarios_enfasis');
        if (e !== null && e !== 'predeterminado' && ENFASIS_VALIDOS.indexOf(e) !== -1)
            document.documentElement.setAttribute('data-enfasis', e);
    }
    catch (err) { }
}());
(function () {
    try {
        var partes = (localStorage.getItem('horarios_calendarioAtributos') || '').split(' ');
        var validos = partes.length === 3 && partes.every(function (p) { return /^[a-z][a-z-]{0,29}$/.test(p); });
        if (!validos)
            partes = ['redondeado', 'aro', 'legacy'];
        document.documentElement.setAttribute('data-estilo-calendario', partes[0]);
        document.documentElement.setAttribute('data-familia-calendario', partes[1]);
        document.documentElement.setAttribute('data-variante-calendario', partes[2]);
    }
    catch (err) { }
}());
(function () {
    try {
        var escritorio = window.matchMedia('(min-width: 1024px)').matches;
        var p = localStorage.getItem(escritorio ? 'horarios_posicionHeader' : 'horarios_posicionHeaderMovil') || 'top';
        if (POSICIONES_HEADER_VALIDAS.indexOf(p) === -1 || (!escritorio && (p === 'left' || p === 'right')))
            p = 'top';
        document.documentElement.setAttribute('data-header-pos', p);
    }
    catch (err) { }
}());
(function () {
    try {
        var m = localStorage.getItem('horarios_reducirAnimaciones');
        if (m === null)
            m = localStorage.getItem('reducirAnimaciones');
        var reducir = m === 'on' || (m !== 'off' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        document.documentElement.setAttribute('data-motion', reducir ? 'reduce' : 'full');
    }
    catch (e) { }
}());
(function () {
    var html = document.documentElement;
    html.classList.add('cargando');
    setTimeout(function () { html.classList.remove('cargando'); }, 8000);
}());
