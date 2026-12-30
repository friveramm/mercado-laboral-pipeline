import re
import unicodedata


def normalizar_texto(texto):
    normalizado = unicodedata.normalize('NFKD', str(texto).casefold())
    return ''.join(letra for letra in normalizado if not unicodedata.combining(letra))


# Nombres distintos que designan una misma tecnología.
EQUIVALENCIAS_TECNOLOGIAS = {'ai': 'ia'}


def unificar_tecnologias(nombres):
    """Reemplaza los equivalentes y evita contar dos veces una tecnología por oferta."""
    if not isinstance(nombres, list):
        return nombres
    return list(dict.fromkeys(EQUIVALENCIAS_TECNOLOGIAS.get(nombre, nombre) for nombre in nombres))


# Las primeras reglas tienen prioridad cuando el título identifica más de un área.
REGLAS_ROLES = (
    ('Ciberseguridad', (
        'ciberseguridad', 'cybersecurity', 'cyber security', 'cyber audit', 'pentester',
        'soc', 'devsecops', 'ciso', 'waf', 'splunk', 'seguridad de la informacion',
        'seguridad informatica', 'seguridad de sistemas', 'seguridad cloud', 'cloud security',
        'accesos e identidades', 'gestion de identidades', 'identity and access', 'iam',
        'security engineer', 'security analyst', 'application security', 'information security',
    )),
    ('Finanzas, riesgos y cumplimiento', (
        'actuario', 'estudios actuariales', 'contabilidad', 'contable', 'tesoreria',
        'finanzas', 'financiero', 'financial analyst', 'inversiones', 'riesgo operacional',
        'riesgos tecnicos', 'control interno', 'cumplimiento', 'recaudacion y cobranza',
        'control de gestion', 'auditor ti', 'auditor it', 'control siniestros',
        'resilience manager', 'prevencion de riesgos',
    )),
    ('Análisis de negocio y procesos', (
        'business analyst', 'analista de negocio', 'analista de negocios',
        'analista funcional', 'procesos y funcional', 'analista de procesos',
        'gestor de procesos', 'ingeniero de procesos', 'jefe de procesos', 'procesos ti',
        'proyectos y procesos', 'process analyst',
    )),
    ('QA & Testing', (
        'qa', 'tester', 'qa automation', 'automatizador de pruebas', 'quality assurance',
        'selenium', 'testing', 'test engineer', 'analista de calidad', 'ingeniero de calidad',
    )),
    ('Automatización e integraciones', (
        'automation engineer', 'ingeniero de automatizacion', 'analista de automatizacion', 'operational automation',
        'especialista integracion', 'especialista de integracion', 'ingeniero de integracion',
        'arquitecto de integraciones', 'analista middleware', 'middleware engineer',
        'integration engineer', 'integration specialist',
    )),
    ('Mobile Development', ('mobile', 'movil', 'ios', 'android', 'flutter', 'react native', 'swift', 'kotlin')),
    ('Frontend & UX', (
        'front end', 'frontend', 'react', 'angular', 'vue', 'ui', 'ux',
        'disenador', 'disenadora', 'designer', 'desarrollo web', 'desarrollador web',
    )),
    ('Backend & Fullstack', (
        'back end', 'backend', 'fullstack', 'full stack', 'node', 'java', 'php',
        'ruby', 'rails', 'spring', 'springboot', 'c#', 'c++', 'golang', 'go developer',
        'rust', 'asp net', 'dotnet', 'desarrollador net', 'desarrollador python',
    )),
    ('ERP & CRM (SAP/Salesforce)', ('erp', 'sap', 'oracle ebs', 'oracle hcm', 'salesforce', 'dynamics', 'crm', 'bpm', 'power platform', 'servicenow')),
    ('Data & Analytics', (
        'data', 'datos', 'machine learning', 'deep learning', 'ia', 'ai', 'analytics',
        'database', 'dba', 'sql', 'etl', 'bi', 'business intelligence', 'inteligencia de negocios',
        'inteligencia artificial', 'sas', 'power bi', 'applied scientist', 'computer vision',
        'llm', 'rag', 'mlops',
    )),
    ('Cloud & DevOps', (
        'devops', 'cloud', 'aws', 'azure', 'gcp', 'infraestructura', 'infrastructure',
        'sre', 'site reliability', 'redes', 'network', 'openshift', 'openshif',
        'sysadmin', 'platform engineer', 'ingeniero de plataforma', 'nube', 'nutanix',
        'voip', 'administrador de respaldo', 'administrador de sistemas',
    )),
    ('Soporte & Continuidad Operativa', (
        'soporte', 'support', 'help desk', 'helpdesk', 'continuidad operativa', 'monitoreo',
        'observabilidad', 'it service manager', 'service desk', 'ingeniero de sistemas', 'continuidad operacional ti',
    )),
    ('Management & Agile', (
        'scrum', 'agile', 'agil', 'project manager', 'product manager', 'product owner',
        'jefe de proyecto', 'jefa de proyecto', 'gestor de proyectos', 'gestora de proyectos',
        'ingeniero de proyecto', 'director de proyectos', 'tech lead', 'technical lead',
        'cto', 'pmo', 'jefe de tecnologia', 'gerente de tecnologia', 'lider tecnico',
        'jefe de proyectos', 'jefa de proyectos', 'jefe de producto', 'jefa de producto',
        'chief product officer', 'head of engineering', 'head of enterprise architecture',
        'head of product', 'product delivery manager', 'program manager', 'product analyst',
        'product and operations lead',
    )),
    ('Operaciones y administración', (
        'analista de operaciones', 'consultor de operaciones', 'ejecutivo de operaciones',
        'administrativo', 'analista de compras', 'pagos operacionales', 'gestion de proveedores',
        'analista operacional', 'cierre operacional', 'excelencia operacional', 'jefe de postventa',
        'jefe produccion', 'coordinador de eventos', 'calidad faenadora', 'monitor calidad',
    )),
    ('Software Engineering (General)', (
        'desarrollador', 'desarrolladora', 'desarrolladores', 'developer', 'ingeniero de software',
        'software engineer', 'arquitecto', 'arquitecta', 'architect', 'programador', 'programadora',
        'programmer', 'ingeniero ti', 'ingeniero senior ti', 'ingeniero en computacion',
        'ingeniero en telecomunicaciones', 'ingeniero telco', 'it specialist', 'ingeniero software',
        'low code', 'unity', 'forward deployed engineer', 'ingeniero de desarrollo',
        'product engineer', 'product development engineer', 'product builder',
    )),
)

PATRONES_ROLES = tuple(
    (categoria, re.compile(r'(?<!\w)(?:' + '|'.join(map(re.escape, terminos)) + r')(?!\w)'))
    for categoria, terminos in REGLAS_ROLES
)


def categorizar_rol(titulo):
    texto = normalizar_texto(titulo)
    texto = re.sub(r'(?<=\w)(?:/a|\(a\))(?=\W|$)', '', texto)
    texto = ' '.join(re.sub(r'[^a-z0-9+#]+', ' ', texto).split())
    for categoria, patron in PATRONES_ROLES:
        if patron.search(texto):
            return categoria
    return 'Otros / Sin Clasificar'
