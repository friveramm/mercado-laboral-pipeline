const axios = require('axios');
const cheerio = require('cheerio');
const { descargarListadoChumi, obtenerDetalleOferta } = require('./chumi');
const { descargarOfertas } = require('./getonboard');
const { extraerTecnologias } = require('./catalogos/tecnologias');
const { extraerHabilidadesBlandas } = require('./catalogos/habilidades-blandas');
const { extraerExperiencia } = require('./experiencia');

const bolsas = [
    { plataforma: 'Greenhouse', identificador: 'chile', empresa: 'Checkr' },
    { plataforma: 'Greenhouse', identificador: 'topsort', empresa: 'Topsort' },
    { plataforma: 'Lever', identificador: 'fintual', empresa: 'Fintual' },
    { plataforma: 'Lever', identificador: 'xepelin', empresa: 'Xepelin' }
];

const rolesTI = /\b(?:engineer(?:ing)?|ingenier[oa]|developer|desarrollador(?:a)?|devops|data scientists?|data analysts?|tech lead|ciberseguridad|cybersecurity|qa|sysadmin|machine learning|software|soporte (?:ti|t[eé]cnico))\b/iu;

function normalizar(texto) {
    return (texto ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
        .replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim();
}

function claveOferta({ empresa, titulo }) {
    const nombre = normalizar(empresa).replace(/\s+(?:chile|spa|s a|sa|inc|llc)$/, '');
    const cargo = normalizar(titulo);
    return nombre && cargo ? JSON.stringify([nombre, cargo]) : null;
}

function normalizarGreenhouse(aviso) {
    const $ = cheerio.load(aviso.content ?? '', null, false);
    return {
        id: aviso.id,
        url: aviso.absolute_url,
        titulo: aviso.title,
        ubicacion: aviso.location?.name ?? '',
        descripcion: $.root().text()
    };
}

function normalizarLever(aviso) {
    const requisitos = (aviso.lists ?? []).map(lista => `<h3>${lista.text}</h3>${lista.content}`);
    return {
        id: aviso.id,
        url: aviso.hostedUrl,
        titulo: aviso.text,
        pais: aviso.country,
        ubicacion: (aviso.categories?.allLocations ?? [aviso.categories?.location]).join(' / '),
        descripcion: [aviso.description, ...requisitos, aviso.additional].filter(Boolean).join('\n')
    };
}

async function descargarBolsa(bolsa) {
    const greenhouse = bolsa.plataforma === 'Greenhouse';
    const ruta = greenhouse
        ? `https://boards-api.greenhouse.io/v1/boards/${bolsa.identificador}/jobs?content=true`
        : `https://api.lever.co/v0/postings/${bolsa.identificador}?mode=json`;
    const { data } = await axios.get(ruta, { timeout: 15000 });
    const avisos = greenhouse ? data?.jobs : data;
    if (!Array.isArray(avisos)) throw new Error(`${bolsa.empresa}: formato de listado inesperado.`);

    const ofertas = new Map();
    let elegiblesChile = 0;
    for (const aviso of avisos) {
        const oferta = greenhouse ? normalizarGreenhouse(aviso) : normalizarLever(aviso);
        if (!oferta.id || !oferta.url || typeof oferta.titulo !== 'string' || !oferta.titulo.trim()) {
            throw new Error(`${bolsa.empresa}: aviso sin identificador, enlace o título.`);
        }
        const ubicacion = normalizar(oferta.ubicacion);
        const incluyeChile = /\bchile\b/.test(ubicacion) ||
            (oferta.pais === 'CL' && !/\b(?:latam|america latina|latin america)\b/.test(ubicacion));
        if (!incluyeChile) continue;
        elegiblesChile++;
        if (!rolesTI.test(oferta.titulo)) continue;

        const texto = cheerio.load(oferta.descripcion, null, false).text();
        ofertas.set(oferta.id, {
            empresa: bolsa.empresa,
            titulo: oferta.titulo,
            url: oferta.url,
            tecnologias: extraerTecnologias(`${oferta.titulo} ${texto}`),
            habilidades: extraerHabilidadesBlandas(texto),
            experiencia: extraerExperiencia(oferta.descripcion)
        });
    }
    return { bolsa, recibidos: avisos.length, elegiblesChile, ofertas: [...ofertas.values()] };
}

async function descargarChumi() {
    const ofertas = [];
    for (const url of await descargarListadoChumi()) {
        const oferta = await obtenerDetalleOferta(url);
        if (!oferta.cerrada) ofertas.push({ ...oferta, url });
    }
    return ofertas;
}

async function ejecutarPiloto() {
    const [corporativas, chumi, getonboard] = await Promise.all([
        Promise.all(bolsas.map(descargarBolsa)),
        descargarChumi(),
        descargarOfertas({ incluirEmpresa: true })
    ]);
    const referencias = [
        ...chumi,
        ...[...getonboard.ofertas].map(([url, oferta]) => ({ ...oferta, url }))
    ];
    const referenciasPorClave = Map.groupBy(referencias, claveOferta);
    referenciasPorClave.delete(null);
    console.log(`Referencia abierta: ${chumi.length} Chumi y ${getonboard.ofertas.size} GetOnBoard.`);
    console.log(`Avisos de referencia sin empresa o título: ${referencias.filter(oferta => !claveOferta(oferta)).length}.`);
    console.table(corporativas.map(({ bolsa, recibidos, elegiblesChile, ofertas }) => ({
        bolsa: `${bolsa.plataforma} / ${bolsa.empresa}`,
        recibidos,
        chile: elegiblesChile,
        ti: ofertas.length,
        conTecnologias: ofertas.filter(oferta => oferta.tecnologias.length).length,
        conHabilidades: ofertas.filter(oferta => oferta.habilidades.length).length,
        conExperiencia: ofertas.filter(oferta => oferta.experiencia.minimo !== null).length,
        coincidencias: ofertas.filter(oferta => referenciasPorClave.has(claveOferta(oferta))).length,
        sinCoincidencia: ofertas.filter(oferta => !referenciasPorClave.has(claveOferta(oferta))).length
    })));

    const coincidencias = corporativas.flatMap(({ ofertas }) => ofertas.flatMap(oferta =>
        (referenciasPorClave.get(claveOferta(oferta)) ?? []).map(referencia => ({
            empresa: oferta.empresa,
            cargo: oferta.titulo,
            avisoCorporativo: oferta.url,
            avisoDeReferencia: referencia.url
        }))
    ));
    if (coincidencias.length) console.table(coincidencias);
}

ejecutarPiloto().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
