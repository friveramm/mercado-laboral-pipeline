const cheerio = require('cheerio');

const cantidad = String.raw`(?<minimo>\d{1,2}(?:[.,][05])?)(?:\s*(?:a|y|to|[-–—])\s*(?<maximo>\d{1,2}(?:[.,][05])?))?`;
const anios = String.raw`(?:años?|years?|yrs?)(?![\p{L}])`;
const prefijo = String.raw`(?:experiencia(?:\s+(?:laboral|profesional|practica|comprobable|general|requerida|minima|de trabajo)){0,3}[,:]?\s*(?:(?:de|entre|al menos|minimo de|minimo)\s+){0,3}|experience\s+(?:of|of at least|of a minimum of)\s+)`;
const patrones = [
    new RegExp(String.raw`\b${prefijo}\s*\+?\s*${cantidad}\s*\+?\s*${anios}`, 'giu'),
    new RegExp(String.raw`(?<![\p{L}\d.,/+-])\+?\s*${cantidad}\s*\+?\s*[- ]?\s*${anios}\s+(?:de\s+experiencia|of\s+(?:[\p{L}-]+\s+){0,5}experience|(?:of\s+)?experience)\b`, 'giu'),
    new RegExp(String.raw`\b(?:(?:minimo(?: de)?|al menos|mas de|at least|minimum(?: of)?)\s+)?${cantidad}\s*\+?\s*${anios}\s+(?:desarrollando|trabajando|liderando|implementando|desempenando|en (?:el cargo|roles|desarrollo)|working|developing|as an?\b)`, 'giu')
];

const mencionOptativa = /\b(?:deseable|idealmente|nice to have|preferred|preferably|bonus):?(?:\s+[\p{L}]+){0,5}$/iu;
const antiguedadEmpresa = /\b(?:llevamos|contamos con|tenemos|fundada hace|fundado hace|nuestra empresa|we have|our company|founded|has been in business for):?(?:\s+[\p{L}]+){0,8}$/iu;

function extraerExperiencia(textoHtml) {
    const html = textoHtml.replace(/<\/(?:p|li|div|h[1-6])\s*>|<br\b[^>]*>/gi, '\n');
    const texto = cheerio.load(html, null, false).text()
        .toLowerCase().normalize('NFD').replace(/[\u0300-\u0302\u0304-\u036f]/g, '').normalize('NFC');
    const encontrados = [];

    for (const linea of texto.split(/\n|[;!?]|\.(?!\d)/)) {
        for (const patron of patrones) {
            for (const coincidencia of linea.matchAll(patron)) {
                const anterior = linea.slice(0, coincidencia.index).trimEnd();
                if (mencionOptativa.test(anterior) || antiguedadEmpresa.test(anterior)) continue;

                const minimo = Number(coincidencia.groups.minimo.replace(',', '.'));
                const maximo = coincidencia.groups.maximo === undefined
                    ? null : Number(coincidencia.groups.maximo.replace(',', '.'));
                if (minimo > 40 || (maximo !== null && (maximo < minimo || maximo > 40))) continue;
                encontrados.push({ minimo, maximo });
            }
        }
    }

    if (!encontrados.length) {
        return /\b(?:sin experiencia (?:previa|requerida|laboral)|no se requiere experiencia|no (?:prior |previous )?experience (?:is )?(?:required|necessary))\b/u.test(texto)
            ? { minimo: 0, maximo: null } : { minimo: null, maximo: null };
    }
    // El mayor mínimo detectado resume avisos que enumeran varios requisitos.
    return encontrados.reduce((elegido, candidato) =>
        candidato.minimo > elegido.minimo ||
        (candidato.minimo === elegido.minimo && candidato.maximo !== null && elegido.maximo === null)
            ? candidato : elegido
    );
}

module.exports = { extraerExperiencia };
