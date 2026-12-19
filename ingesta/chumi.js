const axios = require('axios');
const cheerio = require('cheerio');
const { extraerTecnologias } = require('./catalogos/tecnologias');
const { extraerHabilidadesBlandas } = require('./catalogos/habilidades-blandas');
const { fechaPublicadaEnChile } = require('./fecha-publicacion');
const { extraerExperiencia } = require('./experiencia');

const LISTADO_CHILE = 'https://chumi-it.com/empleos/chile';
const ORIGEN_CHUMI = new URL(LISTADO_CHILE).origin;
// Identifica las peticiones con un navegador común, como hacía la versión anterior.
const ENCABEZADOS_NAVEGADOR = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36',
    'Accept-Language': 'es-CL,es;q=0.9'
};
const esperar = (ms) => new Promise(resolve => setTimeout(resolve, ms));

function obtenerEnlaces(html) {
    const $ = cheerio.load(html);
    const listado = $('main section#vacantes');
    const enlaces = listado.find('li > a[href]');
    if (!enlaces.length) {
        throw new Error('El listado de Chile no contiene el formato esperado.');
    }
    const restantes = listado.find('details');
    if (restantes.length) {
        const cantidad = restantes.find('summary').text().match(/\b(\d+)\s+vacantes? restantes?/i);
        if (!cantidad || Number(cantidad[1]) !== restantes.find('li > a[href]').length) {
            throw new Error('El listado de Chile no contiene todas las vacantes anunciadas.');
        }
    }

    const propias = new Set();
    enlaces.each((_, elemento) => {
        const url = new URL($(elemento).attr('href'), LISTADO_CHILE);
        if (url.origin === ORIGEN_CHUMI && /^\/trabajos\/[^/]+\/?$/.test(url.pathname)) {
            propias.add(ORIGEN_CHUMI + url.pathname.replace(/\/$/, ''));
        }
    });
    return propias;
}

async function obtenerDetalleOferta(url) {
    const respuesta = await axios.get(url, {
        headers: ENCABEZADOS_NAVEGADOR,
        timeout: 15000,
        validateStatus: status => status === 200 || status === 410
    });
    if (respuesta.status === 410) return { cerrada: true };

    const $ = cheerio.load(respuesta.data);
    const publicacion = $('script[type="application/ld+json"]').toArray()
        .map(elemento => JSON.parse($(elemento).text()))
        .find(datos => datos?.['@type'] === 'JobPosting');

    if (!publicacion?.title || typeof publicacion.description !== 'string') {
        throw new Error('La ficha no contiene los datos esperados de JobPosting.');
    }
    if (Date.parse(publicacion.validThrough) <= Date.now()) return { cerrada: true };

    const descripcion = cheerio.load(publicacion.description, null, false).text();
    const texto = publicacion.title + ' ' + descripcion;
    const tecnologias = extraerTecnologias(texto);
    return {
        titulo: publicacion.title,
        empresa: publicacion.hiringOrganization?.name,
        tecnologias,
        habilidadesBlandas: extraerHabilidadesBlandas(descripcion),
        fechaPublicacion: fechaPublicadaEnChile(publicacion.datePosted),
        experiencia: extraerExperiencia(publicacion.description)
    };
}

async function descargarListadoChumi() {
    const respuesta = await axios.get(LISTADO_CHILE, { headers: ENCABEZADOS_NAVEGADOR, timeout: 15000 });
    return obtenerEnlaces(respuesta.data);
}

async function ejecutarPipeline(pool) {
    const enlaces = await descargarListadoChumi();
    console.log(`Chumi: ${enlaces.size} fichas propias en el listado público de Chile.`);

    let fallos = 0;
    for (const enlace of enlaces) {
        await esperar(1500);
        try {
            const oferta = await obtenerDetalleOferta(enlace);
            if (oferta.cerrada) {
                await pool.query(
                    "UPDATE ofertas_laborales SET estado = 'cerrada' WHERE url = $1 AND portal = 'Chumi'",
                    [enlace]
                );
            } else if (oferta.tecnologias.length) {
                await pool.query(`
                    INSERT INTO ofertas_laborales (titulo, url, tecnologias_requeridas, habilidades_blandas, fecha_publicacion, experiencia_min_anios, experiencia_max_anios, estado, portal)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, 'abierta', 'Chumi')
                    ON CONFLICT (url) DO UPDATE
                    SET titulo = EXCLUDED.titulo,
                        tecnologias_requeridas = EXCLUDED.tecnologias_requeridas,
                        habilidades_blandas = EXCLUDED.habilidades_blandas,
                        fecha_publicacion = COALESCE(EXCLUDED.fecha_publicacion, ofertas_laborales.fecha_publicacion),
                        experiencia_min_anios = EXCLUDED.experiencia_min_anios,
                        experiencia_max_anios = EXCLUDED.experiencia_max_anios,
                        estado = 'abierta',
                        fecha_extraccion = CURRENT_TIMESTAMP
                    WHERE ofertas_laborales.portal = 'Chumi'
                `, [oferta.titulo, enlace, oferta.tecnologias, oferta.habilidadesBlandas, oferta.fechaPublicacion,
                    oferta.experiencia.minimo, oferta.experiencia.maximo]);
            }
        } catch (error) {
            fallos++;
            console.error(`Chumi: error al procesar ${enlace}: ${error.message}`);
        }
    }
    if (fallos) throw new Error(`Chumi: ${fallos} fichas no se pudieron procesar.`);

    const cerradas = await pool.query(`
        UPDATE ofertas_laborales
        SET estado = 'cerrada'
        WHERE portal = 'Chumi' AND estado = 'abierta'
            AND NOT (url = ANY($1::text[]))
    `, [[...enlaces]]);
    console.log(`Chumi: ${cerradas.rowCount} ofertas cerradas por ausencia del listado.`);
}

if (require.main === module) {
    const pool = require('./database');
    ejecutarPipeline(pool)
        .catch(error => {
            console.error(error.message);
            process.exitCode = 1;
        })
        .finally(() => pool.end());
}

module.exports = { descargarListadoChumi, obtenerDetalleOferta, ejecutarPipeline };
