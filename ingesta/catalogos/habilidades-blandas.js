const HABILIDADES_BLANDAS = {
    'comunicación': [
        'comunicacion efectiva', 'comunicacion clara', 'comunicacion oral y escrita',
        'comunicacion verbal y escrita', 'habilidades de comunicacion', 'buena comunicacion',
        'excelente comunicacion', 'communication skills', 'effective communication',
        'clear communication', 'written and verbal communication', 'verbal and written communication'
    ],
    'trabajo en equipo': [
        'trabajo en equipo', 'trabajar en equipo', 'trabajo colaborativo',
        'capacidad de colaboracion', 'teamwork', 'team player', 'work collaboratively',
        'collaboration skills', 'collaborative mindset'
    ],
    'resolución de problemas': [
        'resolucion de problemas', 'resolver problemas', 'problem solving',
        'problem solver'
    ],
    'pensamiento analítico': [
        'pensamiento analitico', 'capacidad analitica', 'habilidades analiticas',
        'analytical thinking', 'analytical skills', 'analytical mindset'
    ],
    'liderazgo': [
        'liderazgo', 'liderar equipos', 'leadership skills', 'team leadership',
        'lead a team', 'leading teams'
    ],
    'proactividad': ['proactividad', 'actitud proactiva', 'persona proactiva', 'ser proactivo', 'proactive mindset', 'proactive attitude', 'proactive approach', 'proactivo', 'proactiva'],
    'autonomía': ['autonomia', 'trabajar de forma autonoma', 'trabajar de manera autonoma', 'work independently', 'work autonomously', 'self starter'],
    'adaptabilidad': ['adaptabilidad', 'adaptacion al cambio', 'adaptarse a cambios', 'capacidad de adaptacion', 'adaptability', 'adapt to change'],
    'atención al detalle': ['atencion al detalle', 'atencion a los detalles', 'attention to detail', 'detail oriented'],
    'organización y gestión del tiempo': [
        'gestion del tiempo', 'manejo del tiempo', 'capacidad de organizacion',
        'habilidades organizativas', 'habilidades de organizacion', 'time management', 'organizational skills'
    ],
    'aprendizaje continuo': ['aprendizaje continuo', 'capacidad de aprendizaje', 'disposicion para aprender', 'continuous learning', 'willingness to learn', 'eagerness to learn'],
    'orientación a resultados': ['orientacion a resultados', 'orientacion al logro', 'orientado a resultados', 'orientada a resultados', 'results oriented', 'results driven'],
    'orientación al cliente': ['orientacion al cliente', 'foco en el cliente', 'vocacion de servicio', 'customer oriented', 'customer focused', 'customer centric', 'service mindset'],
    'pensamiento crítico': ['pensamiento critico', 'critical thinking'],
    'empatía': ['empatia', 'empathy'],
    'negociación': ['habilidades de negociacion', 'capacidad de negociacion', 'negotiation skills', 'ability to negotiate'],
    'gestión de partes interesadas': ['gestion de stakeholders', 'manejo de stakeholders', 'gestion de partes interesadas', 'stakeholder management'],
    'creatividad': ['creatividad', 'pensamiento creativo', 'creative thinking', 'creativity'],
    'mentoría': ['mentoria', 'mentorizar', 'habilidades de mentoring', 'mentor junior', 'mentoring junior', 'mentor team members']
};

const patrones = Object.entries(HABILIDADES_BLANDAS).map(([habilidad, variantes]) => [
    habilidad,
    new RegExp(`(^|[^a-z0-9])(?:${variantes.join('|')})(?=$|[^a-z0-9])`)
]);

function extraerHabilidadesBlandas(texto) {
    const normalizado = texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
        .replace(/[\s\p{Dash_Punctuation}]+/gu, ' ');
    return patrones.filter(([, patron]) => patron.test(normalizado)).map(([habilidad]) => habilidad);
}

module.exports = { extraerHabilidadesBlandas };
