const axios = require('axios');

const cheerio = require('cheerio');
const { extraerTecnologias } = require('./catalogos/tecnologias');
const { extraerHabilidadesBlandas } = require('./catalogos/habilidades-blandas');
const { fechaPublicadaEnChile } = require('./fecha-publicacion');
const { extraerExperiencia } = require('./experiencia');

// Pausa la ejecución para respetar los límites de la API
const esperar = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const categorias = [
    'programming',
    'machine-learning-ai',
    'data-science-analytics',
    'sysadmin-devops-qa',
    'mobile-developer',
    'cybersecurity',
    'innovation-agile',
    'design-ux',
    'technical-support',
    'operaciones-management',
    'hardware-electronics'
];
const TAMANO_PAGINA = 100;

async function descargarOfertas({ incluirEmpresa = false } = {}) {
    const observadas = new Set();
    const ofertas = new Map();
    const expansiones = ['tags', 'location_tenants'];
    if (incluirEmpresa) expansiones.push('company');

    for (const categoria of categorias) {
        const url = `https://www.getonbrd.com/api/v0/categories/${categoria}/jobs`;
        let totalPaginas;
        const vistasEnCategoria = new Set();

        for (let pagina = 1; pagina <= (totalPaginas ?? 1); pagina++) {
            const { data } = await axios.get(url, {
                params: { page: pagina, per_page: TAMANO_PAGINA, 'expand[]': expansiones },
                timeout: 15000
            });
            const total = data?.meta?.total_pages;
            const trabajos = data?.data;
            if (!Number.isInteger(total) || total < 0 || data.meta.page !== pagina ||
                data.meta.per_page !== TAMANO_PAGINA || !Array.isArray(trabajos) ||
                (totalPaginas !== undefined && total !== totalPaginas) ||
                (pagina < total && trabajos.length !== TAMANO_PAGINA) ||
                (total > 0 && !trabajos.length) || (total === 0 && trabajos.length)) {
                throw new Error(`GetOnBoard: paginación inesperada en ${categoria}, página ${pagina}.`);
            }
            totalPaginas = total;

            for (const trabajo of trabajos) {
                const atributos = trabajo.attributes;
                const enlace = trabajo.links?.public_url;
                if (!atributos || !Array.isArray(atributos.countries) ||
                    typeof enlace !== 'string' || !enlace || vistasEnCategoria.has(enlace)) {
                    throw new Error(`GetOnBoard: oferta inválida o repetida en ${categoria}, página ${pagina}.`);
                }
                vistasEnCategoria.add(enlace);
                const paises = atributos.location_tenants?.data;
                if (!Array.isArray(paises)) {
                    throw new Error(`GetOnBoard: faltan las ubicaciones en ${categoria}, página ${pagina}.`);
                }
                const incluyeChile = atributos.countries.some(pais => pais.toUpperCase() === 'CHILE') ||
                    paises.some(pais => pais.type === 'country' && pais.id === 'chile');
                if (!incluyeChile) continue;
                observadas.add(enlace);

                const tags = (atributos.tags?.data || []).map(tag => {
                    if (tag.attributes?.name) return tag.attributes.name;
                    if (typeof tag.id === 'string' && isNaN(tag.id)) return tag.id.replace(/-/g, ' ');
                    return '';
                });
                const descripcion = [
                    atributos.description, atributos.projects, atributos.functions, atributos.desirable
                ].filter(Boolean).join(' ');
                const texto = cheerio.load(descripcion, null, false).text();
                const tecnologias = extraerTecnologias([atributos.title, texto, ...tags].join(' '));
                if (tecnologias.length || incluirEmpresa) {
                    ofertas.set(enlace, {
                        titulo: atributos.title,
                        empresa: atributos.company?.data?.attributes?.name,
                        tecnologias,
                        habilidadesBlandas: extraerHabilidadesBlandas([texto, ...tags].join(' ')),
                        fechaPublicacion: fechaPublicadaEnChile(atributos.published_at),
                        experiencia: extraerExperiencia(
                            [atributos.description, atributos.projects, atributos.functions].filter(Boolean).join('\n')
                        )
                    });
                }
            }

            await esperar(2000);
        }
        console.log(`GetOnBoard: ${categoria}, ${vistasEnCategoria.size} ofertas en ${totalPaginas} páginas.`);
    }

    if (!observadas.size) throw new Error('GetOnBoard: la descarga completa no contiene ofertas de Chile.');
    return { observadas, ofertas };
}

async function ejecutarPipelineGetOnBoard(pool) {
    const client = await pool.connect();
    try {
        const { rows: [bloqueo] } = await client.query(
            "SELECT pg_try_advisory_lock(hashtext('mercado-laboral-pipeline:GetOnBoard')) AS adquirido"
        );
        if (!bloqueo.adquirido) throw new Error('GetOnBoard: ya hay una ingesta en ejecución.');

        const { observadas, ofertas } = await descargarOfertas();
        await client.query('BEGIN');
        try {
            for (const [url, oferta] of ofertas) {
                await client.query(`
                    INSERT INTO ofertas_laborales (titulo, url, tecnologias_requeridas, habilidades_blandas, fecha_publicacion, experiencia_min_anios, experiencia_max_anios, estado, portal)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, 'abierta', 'GetOnBoard')
                    ON CONFLICT (url) DO UPDATE
                    SET titulo = EXCLUDED.titulo,
                        tecnologias_requeridas = EXCLUDED.tecnologias_requeridas,
                        habilidades_blandas = EXCLUDED.habilidades_blandas,
                        fecha_publicacion = COALESCE(EXCLUDED.fecha_publicacion, ofertas_laborales.fecha_publicacion),
                        experiencia_min_anios = EXCLUDED.experiencia_min_anios,
                        experiencia_max_anios = EXCLUDED.experiencia_max_anios,
                        estado = 'abierta',
                        fecha_extraccion = CURRENT_TIMESTAMP
                    WHERE ofertas_laborales.portal = 'GetOnBoard'
                `, [oferta.titulo, url, oferta.tecnologias, oferta.habilidadesBlandas, oferta.fechaPublicacion,
                    oferta.experiencia.minimo, oferta.experiencia.maximo]);
            }
            const cerradas = await client.query(`
                UPDATE ofertas_laborales
                SET estado = 'cerrada'
                WHERE portal = 'GetOnBoard' AND estado = 'abierta'
                    AND NOT (url = ANY($1::text[]))
            `, [[...observadas]]);
            await client.query('COMMIT');
            console.log(`GetOnBoard: ${ofertas.size} ofertas procesadas, ${cerradas.rowCount} cerradas.`);
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
    } finally {
        // El cierre de la sesión libera el bloqueo de esta fuente.
        client.release(true);
    }
}

if (require.main === module) {
    const pool = require('./database');
    ejecutarPipelineGetOnBoard(pool)
        .catch(error => {
            console.error(error.message);
            process.exitCode = 1;
        })
        .finally(() => pool.end());
}

module.exports = { descargarOfertas, ejecutarPipelineGetOnBoard };
