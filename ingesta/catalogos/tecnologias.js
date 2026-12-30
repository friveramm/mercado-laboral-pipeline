const DICCIONARIO_TECNOLOGIAS = [
    // Lenguajes Core
    'node.js', 'python', 'c++', 'c#', 'java', 'javascript', 'typescript',
    'ruby', 'php', 'go', 'rust', 'r', 'dart', 'swift', 'kotlin', 'scala',

    // Bases de Datos & Caché
    'sql', 'postgresql', 'mysql', 'mongodb', 'oracle', 'redis', 'elasticsearch',
    'sql server', 'pl/sql', 'dynamodb', 'rabbitmq',

    // Cloud Computing
    'azure', 'aws', 'gcp', 'bigquery', 'aws lambda', 's3', 'ec2', 'eks', 'gke',

    // Data Analytics, Engineering & IA
    'sas', 'pandas', 'looker', 'power bi', 'tableau', 'spark', 'hadoop',
    'snowflake', 'databricks', 'airflow', 'dbt', 'kafka', 'pyspark', 'excel',
    'machine learning', 'deep learning', 'tensorflow', 'pytorch', 'llm', 'openai', 'scikit-learn',

    // Frameworks & Librerías Web
    'react', 'angular', 'vue', 'next.js', 'django', 'spring', 'spring boot', 'rails', 'laravel', 'graphql',
    '.net', 'asp.net', 'sqlalchemy', 'nestjs', 'express.js', 'fastapi', 'flask',
    'nuxt', 'html5', 'css3', 'bootstrap',

    // DevOps, CI/CD & Infraestructura
    'docker', 'kubernetes', 'linux', 'ubuntu', 'terraform', 'jenkins', 'ansible',
    'git', 'github', 'gitlab', 'github actions', 'gitlab ci', 'azure devops', 'prometheus', 'grafana',
    'docker compose', 'helm', 'openshift', 'cloudformation', 'opentelemetry', 'sonarqube',

    // Ciberseguridad (Blue Team / SecOps)
    'iso 27001', 'nist', 'firewall', 'fortinet', 'cisco', 'owasp', 'siem',
    'soc', 'pentesting', 'kali', 'splunk', 'wireshark', 'mitre', 'iam', 'devsecops',

    // Testing & Mobile
    'selenium', 'playwright', 'cypress', 'jest', 'junit', 'postman',
    'flutter', 'react native', 'android', 'ios', 'jetpack compose',

    // Plataformas empresariales y herramientas de trabajo
    'sap', 'salesforce', 'jira', 'confluence', 'figma', 'microsoft 365', 'sharepoint',
    'power platform', 'power apps', 'power automate',

    // Inteligencia Artificial & LLMs
    'ia', 'chatgpt', 'gpt', 'claude', 'anthropic', 'rag', 'gemini',
    'langchain', 'langgraph', 'github copilot', 'n8n'
];

const ALIAS_TECNOLOGIAS = {
    ia: ['ai'],
    'node.js': ['node', 'nodejs', 'node js'],
    go: ['golang'],
    gcp: ['google cloud', 'google cloud platform'],
    aws: ['amazon web services'],
    vue: ['vue.js', 'vuejs'],
    '.net': ['dotnet'],
    'spring boot': ['springboot']
};

const patrones = DICCIONARIO_TECNOLOGIAS.map(tecnologia => {
    const variantes = [tecnologia, ...(ALIAS_TECNOLOGIAS[tecnologia] ?? [])];
    const alternativas = variantes.map(variante => variante.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    return [tecnologia, new RegExp(`(^|[^\\p{L}\\p{N}_])(?:${alternativas.join('|')})(?=$|[^\\p{L}\\p{N}_])`, 'iu')];
});

function extraerTecnologias(texto) {
    return patrones
        .filter(([, patron]) => patron.test(texto))
        .map(([tecnologia]) => tecnologia);
}

module.exports = { extraerTecnologias };
