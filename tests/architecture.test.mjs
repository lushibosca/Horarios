import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function walkJs(dir) {
    let results = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            results = results.concat(walkJs(fullPath));
        } else if (entry.name.endsWith('.js')) {
            results.push(fullPath.split(path.sep).join('/'));
        }
    }
    return results.sort();
}

const srcFiles = walkJs('src');

function buildDependencyGraph() {
    const graph = {};
    const rawImports = {};
    for (const file of srcFiles) {
        const content = fs.readFileSync(file, 'utf8');
        const resolvedList = [];
        const rawList = [];
        const regex = /import\s+[\s\S]*?from\s+['"]([^'"]+)['"]/g;
        let match;
        while ((match = regex.exec(content)) !== null) {
            const spec = match[1];
            rawList.push(spec);
            const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(file), spec));
            resolvedList.push(resolved);
        }
        graph[file] = resolvedList;
        rawImports[file] = rawList;
    }
    return { graph, rawImports };
}

test('Arquitectura: Todos los imports relativos tienen extensión .js explícita y apuntan a archivos existentes', () => {
    const { graph, rawImports } = buildDependencyGraph();
    for (const file of srcFiles) {
        for (const spec of rawImports[file]) {
            assert.ok(spec.startsWith('.'), `${file}: el import "${spec}" debe ser relativo`);
            assert.ok(spec.endsWith('.js'), `${file}: el import "${spec}" debe incluir extensión .js para funcionar en el navegador`);
        }
        for (const target of graph[file]) {
            assert.ok(fs.existsSync(target), `${file}: el archivo importado "${target}" no existe`);
        }
    }
});

test('Arquitectura: Cero violaciones de capas (data <= core <= services <= ui <= main.js)', () => {
    const { graph } = buildDependencyGraph();
    const layerRank = {
        data: 0,
        core: 1,
        services: 2,
        ui: 3,
        'main.js': 4
    };
    const getLayer = (f) => f.split('/')[1];

    const violations = [];
    for (const [file, imports] of Object.entries(graph)) {
        const fromLayer = getLayer(file);
        for (const target of imports) {
            const toLayer = getLayer(target);
            if (layerRank[toLayer] > layerRank[fromLayer]) {
                violations.push(`${file} (${fromLayer}) -> ${target} (${toLayer})`);
            }
        }
    }
    assert.deepEqual(violations, [], `Se encontraron violaciones de capa:\n${violations.join('\n')}`);
});

test('Arquitectura: Grafo de módulos acíclico (cero dependencias circulares)', () => {
    const { graph } = buildDependencyGraph();
    const visited = new Set();
    const stack = [];
    const onStack = new Set();
    const cycles = [];

    function dfs(node) {
        visited.add(node);
        stack.push(node);
        onStack.add(node);
        for (const next of (graph[node] || [])) {
            if (!visited.has(next)) {
                dfs(next);
            } else if (onStack.has(next)) {
                const idx = stack.indexOf(next);
                cycles.push(stack.slice(idx).concat(next).join(' -> '));
            }
        }
        stack.pop();
        onStack.delete(node);
    }

    for (const file of srcFiles) {
        if (!visited.has(file)) dfs(file);
    }

    assert.deepEqual(cycles, [], `Se encontraron ciclos de dependencias:\n${cycles.join('\n')}`);
});

test('Service Worker (sw.js): Todos los módulos de src/ están en urlsToCache y todas las rutas existen', () => {
    const swContent = fs.readFileSync('sw.js', 'utf8');
    const match = swContent.match(/const\s+urlsToCache\s*=\s*\[([\s\S]*?)\];/);
    assert.ok(match, 'No se encontró urlsToCache en sw.js');

    const cachedPaths = [];
    const strRegex = /['"]([^'"]+)['"]/g;
    let m;
    while ((m = strRegex.exec(match[1])) !== null) {
        cachedPaths.push(m[1]);
    }

    for (const cached of cachedPaths) {
        if (cached === './') continue;
        const diskPath = cached.replace(/^\.\//, '');
        assert.ok(fs.existsSync(diskPath), `Ruta en sw.js urlsToCache no existe en disco: ${cached}`);
    }

    const cachedNormalized = new Set(cachedPaths.map(p => p.replace(/^\.\//, '')));
    const missingFromSw = srcFiles.filter(f => !cachedNormalized.has(f));
    assert.deepEqual(missingFromSw, [], `Módulos de src/ faltantes en sw.js urlsToCache:\n${missingFromSw.join('\n')}`);
});

test('Arquitectura CSS: Las capas de assets/styles/ se cargan en orden de cascada en index.html y están en sw.js', () => {
    const expectedCssOrder = [
        'assets/styles/tokens.css',
        'assets/styles/base.css',
        'assets/styles/tarjetas-vistas.css',
        'assets/styles/tarjeta-estilos.css',
        'assets/styles/modales-funciones.css',
        'assets/styles/responsivo-movimiento.css'
    ];

    const cssFilesOnDisk = fs.readdirSync('assets/styles')
        .filter(f => f.endsWith('.css'))
        .map(f => `assets/styles/${f}`)
        .sort();
    assert.deepEqual(cssFilesOnDisk, [...expectedCssOrder].sort(), 'Los archivos en assets/styles/ deben coincidir exactamente con las 5 capas definidas');

    const html = fs.readFileSync('index.html', 'utf8');
    const linkRegex = /<link\s+rel="stylesheet"\s+href="\.\/([^"]+)"/g;
    const htmlLinks = [];
    let m;
    while ((m = linkRegex.exec(html)) !== null) {
        htmlLinks.push(m[1]);
    }
    assert.deepEqual(htmlLinks, expectedCssOrder, 'index.html debe cargar las 5 hojas CSS en el orden exacto de cascada');

    const swContent = fs.readFileSync('sw.js', 'utf8');
    for (const cssPath of expectedCssOrder) {
        assert.ok(swContent.includes(`./${cssPath}`), `Falta ./${cssPath} en sw.js urlsToCache`);
    }
});


test('Versión: APP_VERSION de constantes.js coincide con el prefijo de CACHE_NAME en sw.js', () => {
    const constantes = fs.readFileSync('src/core/constantes.js', 'utf8');
    const version = constantes.match(/APP_VERSION\s*=\s*'([^']+)'/)?.[1];
    assert.ok(version, 'No se encontró APP_VERSION en src/core/constantes.js');
    const sw = fs.readFileSync('sw.js', 'utf8');
    const cache = sw.match(/CACHE_NAME\s*=\s*`\$\{CACHE_PREFIX\}([^`]+)`/)?.[1];
    assert.ok(cache, 'No se encontró CACHE_NAME en sw.js');
    assert.ok(cache.startsWith(`${version}.`), `CACHE_NAME "${cache}" debe empezar con "${version}."`);
});

test('Íconos: todo "#icon-..." / "#hito-..." usado en src/ e index.html existe en el sprite', () => {
    const html = fs.readFileSync('index.html', 'utf8');
    const definidos = new Set([...html.matchAll(/<(?:symbol|g) id="((?:icon|hito)-[\w-]+)"/g)].map(m => m[1]));
    const faltantes = [];
    for (const archivo of [...srcFiles, 'index.html']) {
        const contenido = fs.readFileSync(archivo, 'utf8');
        for (const m of contenido.matchAll(/#((?:icon|hito)-[\w-]+)/g)) {
            if (!definidos.has(m[1])) faltantes.push(`${archivo}: #${m[1]}`);
        }
    }
    // un ícono inexistente se renderiza vacío (el botón queda sin dibujo)
    assert.deepEqual([...new Set(faltantes)], [], 'Íconos usados que no están definidos en el sprite');
});

test('CSP: index.html no usa estilos en línea (style-src \'self\' los bloquea)', () => {
    const html = fs.readFileSync('index.html', 'utf8');
    assert.match(html, /style-src 'self'/, 'la política esperada es style-src \'self\'');
    const sinComentarios = html.replace(/<!--[\s\S]*?-->/g, '');
    assert.equal(/<style[\s>]/i.test(sinComentarios), false, 'hay un bloque <style> en index.html');
    const atributos = [...sinComentarios.matchAll(/\sstyle\s*=\s*"([^"]*)"/g)].map(m => m[1]);
    assert.deepEqual(atributos, [], 'hay atributos style="..." en index.html');
});

test('Capas: src/services no accede al DOM (document / $() / matchMedia / requestAnimationFrame)', () => {
    // Cualquier uso de document (también visibilityState, cookie, title…), las consultas de medios y esperar a un pintado son de la UI
    const reDom = /\bdocument\b|\bmatchMedia\b|getComputedStyle|requestAnimationFrame|(?<![\w.])\$\(/g;
    const violaciones = [];
    for (const file of srcFiles.filter(f => f.startsWith('src/services/'))) {
        const codigo = fs.readFileSync(file, 'utf8')
            .split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
        const usos = (codigo.match(reDom) || []).length;
        if (usos > 0) violaciones.push(`${file}: ${usos} usos`);
    }
    assert.deepEqual(violaciones, [], `Los servicios deben hablar con la UI vía notify/EventosApp/Formularios:\n${violaciones.join('\n')}`);
});

// tsc no lo detecta: en archivos JS con strict:false las propiedades de un objeto literal no se validan
function clavesDeObjetoExportado(content, inicio) {
    let i = inicio, depth = 1, nivel1 = '';
    while (depth && i < content.length) {
        const c = content[i];
        if ('{(['.includes(c)) { depth++; if (depth === 2) nivel1 += ' '; }
        else if ('})]'.includes(c)) depth--;
        else if (depth === 1) nivel1 += c;
        i++;
    }
    return new Set([...nivel1.matchAll(/(?:^|[,\n])\s*(?:async\s+)?(['"]?)([\w$]+)\1\s*(?=[:,\n]|\s*$)/g)].map(m => m[2]));
}

test('Módulos: cada Modulo.miembro y cada const { ... } = Modulo existen en el objeto exportado', () => {
    const archivos = [...srcFiles, ...fs.readdirSync('tests').filter(f => f.endsWith('.mjs')).map(f => `tests/${f}`)];   // solo archivos: tests/e2e es una carpeta
    const contenidos = Object.fromEntries(archivos.map(f => [f, fs.readFileSync(f, 'utf8')]));
    const exportados = {};
    for (const file of srcFiles) {
        for (const m of contenidos[file].matchAll(/export const (\w+) = (?:Object\.freeze\()?\{/g)) {
            exportados[m[1]] = { file, claves: clavesDeObjetoExportado(contenidos[file], m.index + m[0].length) };
        }
    }
    const problemas = [];
    for (const [file, content] of Object.entries(contenidos)) {
        for (const [nombre, { file: def, claves }] of Object.entries(exportados)) {
            if (file === def || !new RegExp(`import \\{[^}]*\\b${nombre}\\b[^}]*\\} from`).test(content)) continue;
            const aliases = [nombre, ...[...content.matchAll(new RegExp(`\\b${nombre} as (\\w+)`, 'g'))].map(m => m[1])];
            for (const alias of aliases) {
                for (const m of content.matchAll(new RegExp(`(?<![\\w$])${alias}\\.([\\w$]+)`, 'g'))) {
                    if (!claves.has(m[1])) problemas.push(`${file}: ${alias}.${m[1]}`);
                }
                for (const m of content.matchAll(new RegExp(`const \\{([^}]*)\\} = ${alias};`, 'g'))) {
                    for (const parte of m[1].split(',')) {
                        const clave = parte.trim().split(':')[0].trim();
                        if (clave && !claves.has(clave)) problemas.push(`${file}: { ${clave} } = ${alias}`);
                    }
                }
            }
        }
    }
    assert.deepEqual(problemas, [], `Miembros inexistentes:\n${problemas.join('\n')}`);
});

test('HTML seguro: innerHTML, outerHTML= e insertAdjacentHTML solo dentro de core/html.js (montar)', () => {
    const SINK = /\.(innerHTML|outerHTML)\s*=(?!=)|insertAdjacentHTML\s*\(|\binnerHTML\s*:/;
    const violaciones = srcFiles
        .filter(f => f !== 'src/core/html.js')
        .flatMap(f => fs.readFileSync(f, 'utf8').split('\n')
            .map((l, i) => [l, i + 1])
            .filter(([l]) => SINK.test(l) && !l.trim().startsWith('//') && !l.trim().startsWith('*'))
            .map(([, n]) => `${f}:${n}`));
    assert.deepEqual(violaciones, [], 'Usá montar(el, html`...`) o replaceChildren() para limpiar');
});

test('CSP: index.html exige Trusted Types con la única política de core/html.js', () => {
    const htmlIndex = fs.readFileSync('index.html', 'utf8');
    const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(htmlIndex)?.[1] ?? '';
    assert.match(csp, /require-trusted-types-for 'script'/);
    assert.match(csp, /trusted-types horarios;/);
    assert.match(fs.readFileSync('src/core/html.js', 'utf8'), /createPolicy\?\.\('horarios'/);
});

test('tema-inicial.js: sus listas de temas, énfasis y posiciones del encabezado coinciden con las de los módulos', async () => {
    const codigo = fs.readFileSync('src/core/tema-inicial.js', 'utf8');
    const lista = (nombre) => JSON.parse(new RegExp(`var ${nombre} = (\\[[^\\]]*\\]);`).exec(codigo)[1].replace(/'/g, '"'));
    const temasModulo = JSON.parse(/const TEMAS = (\[[^\]]*\]);/.exec(fs.readFileSync('src/ui/gestor-temas.js', 'utf8'))[1].replace(/'/g, '"'));
    const { POSICIONES_HEADER } = await import('../src/core/posicion-header.js');
    assert.deepEqual(lista('TEMAS_VALIDOS'), temasModulo);
    const { ENFASIS_IDS } = await import('../src/core/constantes.js');
    assert.deepEqual(lista('ENFASIS_VALIDOS'), ENFASIS_IDS);
    assert.deepEqual(lista('POSICIONES_HEADER_VALIDAS'), POSICIONES_HEADER.map(p => p.id));
});

test('tema-inicial.js: el estilo de calendario de por defecto (sin atributos guardados) es el mismo que el de EstiloCalendario', async () => {
    const codigo = fs.readFileSync('src/core/tema-inicial.js', 'utf8');
    const porDefecto = /if \(!validos\) partes = \['([a-z-]+)', '([a-z-]+)', '([a-z-]+)'\];/.exec(codigo)?.slice(1);
    const { ESTILOS_CALENDARIO, VARIANTES_CALENDARIO, siguienteEstilo } = await import('../src/core/estilo-calendario.js');
    const estilo = siguienteEstilo(ESTILOS_CALENDARIO[ESTILOS_CALENDARIO.length - 1].id);   // el que sigue al último es el primero, el de por defecto
    const familia = ESTILOS_CALENDARIO.find(e => e.id === estilo)?.familia ?? '';
    assert.deepEqual(porDefecto, [estilo, familia, VARIANTES_CALENDARIO[familia][0].id]);
});

test('Servicios de la cuenta: el CSP de index.html deja conectarse a los Workers configurados, y sus datos solo están en core/servicios.js', async () => {
    const { SERVICIOS } = await import('../src/core/servicios.js');
    const html = fs.readFileSync('index.html', 'utf8');
    const connectSrc = (/connect-src([^;]*);/.exec(html)?.[1] ?? '').trim().split(/\s+/);
    for (const url of [SERVICIOS.worker.produccion, SERVICIOS.worker.pruebas]) {
        assert.ok(connectSrc.includes(new URL(url).origin), `el connect-src de index.html no incluye ${new URL(url).origin}`);
    }
    // si se cambia de cuenta, alcanza con tocar servicios.js (y el CSP): ningún otro módulo repite estos valores
    const valores = [SERVICIOS.worker.produccion, SERVICIOS.worker.pruebas, SERVICIOS.worker.claveApp, SERVICIOS.worker.vapidPublica, SERVICIOS.google.clientId].filter(Boolean);
    const archivos = fs.readdirSync('src', { recursive: true }).map(String).filter(f => f.endsWith('.js') && f !== 'core/servicios.js');
    const repetidos = archivos.filter(f => { const codigo = fs.readFileSync(`src/${f}`, 'utf8'); return valores.some(v => codigo.includes(v)); });
    assert.deepEqual(repetidos, [], 'estos módulos repiten un dato de la cuenta: tomalo de core/servicios.js');
});

test('Service Worker (sw.js): todo recurso local que pide la app (index.html, url() de los CSS, íconos y fuentes) está precacheado', () => {
    const sw = fs.readFileSync('sw.js', 'utf8');
    const precache = new Set([...sw.split('];')[0].matchAll(/'\.\/([^']+)'/g)].map(m => m[1]));
    const pedidos = new Map();   // ruta → quién la pide
    const anotar = (ruta, origen) => { if (!pedidos.has(ruta)) pedidos.set(ruta, origen); };

    const html = fs.readFileSync('index.html', 'utf8');
    for (const m of html.matchAll(/(?:href|src)="\.\/([^"#?]+)"/g)) anotar(m[1], 'index.html');
    for (const css of fs.readdirSync('assets/styles').filter(f => f.endsWith('.css'))) {
        const ruta = `assets/styles/${css}`;
        for (const m of fs.readFileSync(ruta, 'utf8').matchAll(/url\(\s*['"]?([^'")]+)/g)) {
            if (/^(data:|#|https?:)/.test(m[1])) continue;
            anotar(path.posix.normalize(path.posix.join('assets/styles', m[1])), ruta);
        }
    }
    for (const archivo of [...srcFiles, 'sw.js']) {
        for (const m of fs.readFileSync(archivo, 'utf8').matchAll(/['"`]\.\/(assets\/[^'"`?#]+)/g)) anotar(m[1], archivo);
    }

    const faltan = [...pedidos].filter(([ruta]) => !precache.has(ruta)).map(([ruta, origen]) => `${ruta} (lo pide ${origen})`);
    assert.deepEqual(faltan, [], 'Agregalos a urlsToCache en sw.js para que funcionen sin conexión');
    assert.ok(pedidos.size >= 10, 'el test encontró los recursos (si no, revisar las expresiones)');
});

test('Ids: todo id que el código busca existe en index.html o lo crea el propio código', () => {
    const html = fs.readFileSync('index.html', 'utf8');
    const fuentes = srcFiles.map(f => [f, fs.readFileSync(f, 'utf8')]);
    const codigo = fuentes.map(([, t]) => t).join('\n');

    const conocidos = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
    // Los que crea el código: id="..." en plantillas html`...`, el.id = '...' y { id: '...' } en createElement
    for (const m of codigo.matchAll(/\bid="([\w-]+)"|\.id\s*=\s*'([\w-]+)'|\bid:\s*'([\w-]+)'/g)) conocidos.add(m[1] ?? m[2] ?? m[3]);

    const buscados = [];
    for (const [archivo, texto] of fuentes) {
        const anotar = (id) => buscados.push({ id, archivo });
        for (const m of texto.matchAll(/(?:\$|getElementById)\('([\w-]+)'\)/g)) anotar(m[1]);
        for (const m of texto.matchAll(/querySelector(?:All)?\('([^']+)'\)/g)) for (const s of m[1].matchAll(/#([a-zA-Z][\w-]*)/g)) anotar(s[1]);
        for (const bloque of texto.matchAll(/alClic\(\{([\s\S]*?)\n\s*\}\);/g)) for (const k of bloque[1].matchAll(/^\s*'([\w-]+)':/gm)) anotar(k[1]);
        for (const m of texto.matchAll(/(?<!classList\.\w+\()'(modal-[a-z][a-z-]*)'/g)) anotar(m[1]);   // 'modal-open' y similares son clases, no ids
    }
    assert.ok(buscados.length > 300, `Se detectaron pocos ids (${buscados.length}): ¿cambió la forma de buscarlos?`);
    const faltantes = [...new Set(buscados.filter(b => !conocidos.has(b.id)).map(b => `${b.archivo}: ${b.id}`))];
    assert.deepEqual(faltantes, [], `Ids que no existen:\n${faltantes.join('\n')}`);
});

test('Errores: los servicios no lanzan por errores esperados, devuelven { error } (solo el cliente de red lanza)', () => {
    const conThrow = srcFiles
        .filter(a => a.startsWith('src/services/') && !['src/services/sincronizacion-gist.js', 'src/services/sincronizacion-drive.js'].includes(a))
        .filter(a => /\bthrow\b/.test(fs.readFileSync(a, 'utf8')));
    assert.deepEqual(conThrow, []);
});

test('gestor-temas.js: las muestras de cada tema (fondo y acento) coinciden con los tokens de tokens.css', async () => {
    const css = fs.readFileSync('assets/styles/tokens.css', 'utf8');
    const bloque = (selector) => {
        const i = css.indexOf(selector);
        assert.notEqual(i, -1, `tokens.css: no está el bloque ${selector}`);
        return css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i));
    };
    const valor = (cuerpo, variable) => new RegExp(`${variable}:\\s*([^;]+);`).exec(cuerpo)?.[1].trim();
    const raiz = bloque(':root {');
    const bloques = {
        light: raiz,
        dark: bloque('html.dark-mode body,'),
        ...Object.fromEntries(['medianoche', 'pink', 'green', 'blue', 'lilac', 'crema'].map(t => [t, bloque(`html[data-theme="${t}"] body,`)]))
    };
    const temasModulo = JSON.parse(/const TEMAS = (\[[^\]]*\]);/.exec(fs.readFileSync('src/ui/gestor-temas.js', 'utf8'))[1].replace(/'/g, '"'));
    const { GestorTemas } = await import('../src/ui/gestor-temas.js');
    assert.deepEqual(Object.keys(GestorTemas.MUESTRAS).sort(), [...temasModulo].sort());
    for (const tema of temasModulo) {
        const cuerpo = bloques[tema];
        const activo = valor(cuerpo, '--c-active');
        const acento = !activo || activo === 'var(--c-blue)' ? valor(raiz, '--c-blue') : activo;   // sin acento propio vale el azul de la raíz
        assert.equal(GestorTemas.MUESTRAS[tema].fondo, valor(cuerpo, '--bg-body'), `fondo de ${tema}`);
        assert.equal(GestorTemas.MUESTRAS[tema].acento, acento, `acento de ${tema}`);
    }
});

test('gestor-temas.js: las muestras de cada énfasis coinciden con el --c-enfasis de tokens.css, y el bloque claro define lo mismo que el oscuro', async () => {
    const css = fs.readFileSync('assets/styles/tokens.css', 'utf8');
    const bloque = (selector) => {
        const i = css.indexOf(selector);
        assert.notEqual(i, -1, `tokens.css: no está el bloque ${selector}`);
        return css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i));
    };
    const valor = (cuerpo, variable) => new RegExp(`${variable}:\\s*([^;]+);`).exec(cuerpo)?.[1].trim();
    const { GestorTemas } = await import('../src/ui/gestor-temas.js');
    const { predeterminado, ...propios } = GestorTemas.MUESTRAS_ENFASIS;
    assert.equal(predeterminado.acento, valor(bloque(':root {'), '--c-blue'));
    for (const [id, muestra] of Object.entries(propios)) {
        const oscuro = bloque(`html[data-enfasis="${id}"] body,`);
        const claro = bloque(`html[data-enfasis="${id}"]:not(.dark-mode):not([data-theme="medianoche"]) body,`);
        assert.equal(muestra.acento, valor(oscuro, '--c-enfasis'), `acento de ${id}`);
        const variables = (cuerpo) => [...cuerpo.matchAll(/(--[\w-]+):/g)].map(m => m[1]).sort();
        assert.deepEqual(variables(claro), variables(oscuro), `${id}: el bloque claro define las mismas variables que el oscuro`);
    }
});

// Directiva de CLAUDE.md: las animaciones nuevas usan solo `transform` y `opacity` (van al compositor y no repintan).
// Lo anterior a la regla queda anotado acá abajo: el test falla si aparece algo nuevo, y también si una excepción deja de hacer falta
// (así la lista solo se achica). La excepción de la regla, el alto de los contenedores, se anima desde JS (Animaciones._animarAlturaCambio)
// o con grid-template-rows en los desplegables (.collapsible, --transition-collapse).
const KEYFRAMES_HEREDADOS = ['ajuste-flash', 'brillo-linea', 'campo-flash', 'campo-flash-color', 'toastBarraIndeterminada'];
// Transiciones que animan algo que repinta o recalcula el diseño, una por regla: "hoja selector: propiedades". Las variables (var(--…)) se resuelven,
// así una transición guardada en una variable también cuenta (ej. --cal-dia-transicion).
const TRANSICIONES_HEREDADAS = [
    'base.css .ayuda-indice-item: filter',
    'base.css .toast-progreso::-webkit-progress-value: width',
    'base.css body: padding-bottom',
    'base.css html.recarga-animando .mutacion-saliente: filter',
    'modales-funciones.css .vista-previa-circulo: box-shadow',
    'responsivo-movimiento.css .calendario-dia:not(.vacio, .dia-sin-registro): box-shadow, padding, border-width, filter',
    'tarjetas-vistas.css #botones-historico: padding, margin',
    'tarjetas-vistas.css .calendario-dia: box-shadow, padding, border-width',
    'tarjetas-vistas.css .calendario-dia::before: width, height, bottom',
    'tarjetas-vistas.css .calendario-nav button: filter',
    'tarjetas-vistas.css .linea-banda: left, width',
    'tarjetas-vistas.css .linea-etiqueta: left',
    'tarjetas-vistas.css .linea-etiqueta: left, filter',
    'tarjetas-vistas.css .linea-etiqueta::after: left, right',
    'tarjetas-vistas.css .linea-tick: left',
    'tarjetas-vistas.css .linea-tick: left, filter',
    'tarjetas-vistas.css .progress-fill: width',
    'tarjetas-vistas.css .progress-pista: margin',
    'tarjetas-vistas.css .progress-punto: left',
    'tarjetas-vistas.css .stats-card.conteo-inicial .progress-fill: width',
    'tarjetas-vistas.css .stats-card.conteo-inicial .progress-punto: left',
    'tarjetas-vistas.css .stats-card: box-shadow, height',
];

/** Las variables CSS de todas las hojas (nombre → valor), para resolver lo que una transición toma de ellas. */
function _variablesCss(hojas) {
    const vars = new Map();
    for (const css of hojas) for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)) if (!vars.has(m[1])) vars.set(m[1], m[2]);
    return vars;
}

/** El valor con las var(--…) reemplazadas por su contenido (varias pasadas: una variable puede usar otra). */
function _resolverVariables(valor, vars) {
    let r = valor;
    for (let i = 0; i < 5 && /var\(--/.test(r); i++) r = r.replace(/var\((--[\w-]+)(?:\s*,[^)]*)?\)/g, (_, n) => vars.get(n) ?? '');
    return r;
}

/** El selector de la regla donde está la declaración que empieza en `pos`. */
function _selectorEn(css, pos) {
    const abre = css.lastIndexOf('{', pos);
    const antes = Math.max(css.lastIndexOf('}', abre), css.lastIndexOf('{', abre - 1), css.lastIndexOf(';', abre));
    return css.slice(antes + 1, abre).replace(/\s+/g, ' ').trim();
}

test('Animaciones (CSS): los @keyframes nuevos animan solo transform y opacity, y no se agregan transiciones de propiedades que repintan o recalculan el diseño', () => {
    const DIR = 'assets/styles';
    // `scale`, `translate` y `rotate` son las formas sueltas de transform: también van al compositor
    const PERMITIDAS_KEYFRAMES = new Set(['transform', 'opacity', 'scale', 'translate', 'rotate', 'transform-origin', 'animation-timing-function']);
    // Repintan (posición, tamaño, filtros, sombras, contornos, fondo) o recalculan el diseño (márgenes, rellenos, bordes, tipografía).
    // grid-template-rows no está: es el alto de los desplegables, la excepción de la regla.
    const PROHIBIDAS = /(?<![\w-])(top|left|right|bottom|inset|width|height|filter|box-shadow|outline(?:-[a-z]+)?|background-position|padding(?:-[a-z]+)?|margin(?:-[a-z]+)?|border(?:-[a-z]+)?-width|font-size|letter-spacing)(?![\w-])/g;

    const hojas = fs.readdirSync(DIR).filter(f => f.endsWith('.css')).sort()
        .map(hoja => ({ hoja, css: fs.readFileSync(`${DIR}/${hoja}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '') }));
    const vars = _variablesCss(hojas.map(h => h.css));

    const conOtrasPropiedades = [];
    const transiciones = [];
    for (const { hoja, css } of hojas) {
        for (const k of css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)) {
            const otras = [...new Set([...k[2].matchAll(/([a-z-]+)\s*:/g)].map(m => m[1]))].filter(p => !PERMITIDAS_KEYFRAMES.has(p));
            if (otras.length) conOtrasPropiedades.push(k[1]);
        }
        for (const t of css.matchAll(/(?<![\w-])transition(?:-property)?\s*:\s*([^;}]+)/g)) {
            const props = [...new Set([..._resolverVariables(t[1], vars).matchAll(PROHIBIDAS)].map(m => m[1]))];
            if (props.length) transiciones.push(`${hoja} ${_selectorEn(css, t.index ?? 0)}: ${props.join(', ')}`);
        }
    }

    assert.deepEqual([...new Set(conOtrasPropiedades)].sort(), KEYFRAMES_HEREDADOS,
        'Un @keyframes nuevo anima algo que no es transform/opacity (usá una capa temporal que se mueva o se escale), o uno heredado ya se corrigió: en ese caso quitalo de KEYFRAMES_HEREDADOS');
    assert.deepEqual(transiciones.sort(), [...TRANSICIONES_HEREDADAS].sort(),
        'Cambió la lista de transiciones que animan propiedades que repintan o recalculan el diseño: si agregaste una, usá transform/opacity; si corregiste una, quitala de TRANSICIONES_HEREDADAS');
});

test('Tokens (CSS): toda var(--x) que usan las hojas está definida en alguna hoja o la fija el JS', () => {
    const DIR = 'assets/styles';
    const definidas = new Set();
    const usadas = new Map();   // variable → hoja
    for (const hoja of fs.readdirSync(DIR).filter(f => f.endsWith('.css'))) {
        const css = fs.readFileSync(`${DIR}/${hoja}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
        for (const m of css.matchAll(/(--[\w-]+)\s*:/g)) definidas.add(m[1]);
        for (const m of css.matchAll(/var\(\s*(--[\w-]+)/g)) if (!usadas.has(m[1])) usadas.set(m[1], hoja);
    }
    // Las que se fijan desde el JS (style.setProperty('--x', …) o un objeto de estilos) aparecen como texto en src/
    const js = srcFiles.map(f => fs.readFileSync(f, 'utf8')).join('\n');
    for (const m of js.matchAll(/['"`](--[\w-]+)['"`]/g)) definidas.add(m[1]);
    const sinDefinir = [...usadas].filter(([v]) => !definidas.has(v)).map(([v, hoja]) => `${v} (${hoja})`);
    assert.deepEqual(sinDefinir, [], 'Variables usadas que nadie define (solo funciona su valor por defecto): definilas en tokens.css o quitá el var()');
});

test('UI: mostrar u ocultar se hace con .hidden, no con style.display (salvo los helpers genéricos de animación)', () => {
    // animaciones.js oculta el elemento real mientras anima su fantasma; tema-inicial.js oculta la página antes del primer pintado
    const PERMITIDOS = new Set(['src/ui/animaciones.js', 'src/core/tema-inicial.js']);
    const usos = srcFiles.filter(f => !PERMITIDOS.has(f))
        .flatMap(f => fs.readFileSync(f, 'utf8').split('\n')
            .map((l, i) => (/\.style\.display\s*=(?!=)/.test(l) ? `${f}:${i + 1}` : null)).filter(Boolean));
    assert.deepEqual(usos, [], 'Usá classList.toggle(\'hidden\', …) en lugar de style.display');
});

test('Cortes de ancho: los de CORTES_LAYOUT que no son solo del JS aparecen tal cual en algún @media de las hojas', async () => {
    const { CORTES_LAYOUT } = await import('../src/core/constantes.js');
    const css = fs.readdirSync('assets/styles').filter(f => f.endsWith('.css'))
        .map(f => fs.readFileSync(`assets/styles/${f}`, 'utf8')).join('\n');
    const consultas = new Set([...css.matchAll(/@media[^{]*?(\([^)]*\))/g)].map(m => m[1].replace(/\s+/g, ' ')));
    const faltan = Object.entries(CORTES_LAYOUT).filter(([k, v]) => k !== 'ANCHO' && !consultas.has(v)).map(([k, v]) => `${k} ${v}`);
    assert.deepEqual(faltan, [], 'Un corte del JS no coincide con el de las hojas: cambialo en los dos lados');
});

test('Tokens (CSS): fuera de tokens.css no hay tamaños de letra en rem/px, pesos numéricos ni sombras con color literal', () => {
    const DIR = 'assets/styles';
    const problemas = [];
    for (const hoja of fs.readdirSync(DIR).filter(f => f.endsWith('.css') && f !== 'tokens.css')) {
        const css = fs.readFileSync(`${DIR}/${hoja}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
        // clamp(), min() y em siguen permitidos: son tamaños fluidos o relativos al texto que acompañan
        for (const m of css.matchAll(/font-size\s*:\s*([\d.]+(?:rem|px))\s*[;}]/g)) problemas.push(`${hoja}: font-size ${m[1]} (usá --text-*)`);
        for (const m of css.matchAll(/font-weight\s*:\s*(\d{3})\b/g)) problemas.push(`${hoja}: font-weight ${m[1]} (usá --fw-*)`);
        for (const m of css.matchAll(/box-shadow\s*:\s*([^;}]*(?:rgba?\(|#[0-9a-f]{3,8}\b)[^;}]*)/gi)) problemas.push(`${hoja}: box-shadow ${m[1].trim()} (usá --shadow-*)`);
    }
    assert.deepEqual(problemas, [], 'Valores que deberían salir de tokens.css');
});

// noUnusedLocals no marca lo que empieza con «_» (acá, lo interno de cada módulo): un import así que ya no se usa pasaría sin aviso
test('Imports: todo nombre importado se usa en el módulo', () => {
    const errores = [];
    for (const file of srcFiles) {
        const content = fs.readFileSync(file, 'utf8');
        const cuerpo = content.replace(/^import\s[\s\S]*?from\s+['"][^'"]+['"];?/gm, '');
        for (const m of content.matchAll(/^import\s*\{([^}]*)\}\s*from/gm)) {
            for (const parte of m[1].split(',')) {
                const nombre = parte.trim().split(/\s+as\s+/).pop()?.trim();
                if (!nombre) continue;
                // cuenta el nombre suelto o tras un spread (...X), no como propiedad de otro objeto (a.X)
                const uso = new RegExp(`(?<![\\w$])(?<![^.]\\.)${nombre.replace(/\$/g, '\\$')}(?![\\w$])`);
                if (!uso.test(cuerpo)) errores.push(`${file}: ${nombre}`);
            }
        }
    }
    assert.deepEqual(errores, [], `Imports sin usar:\n${errores.join('\n')}`);
});
