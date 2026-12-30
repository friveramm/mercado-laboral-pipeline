import os
import sys
from pathlib import Path
from html import escape
from urllib.parse import urlsplit
import pandas as pd
import streamlit as st
from sqlalchemy import create_engine
from sqlalchemy.engine import URL
from dotenv import load_dotenv

if __package__:
    from .clasificacion_roles import categorizar_rol, normalizar_texto, unificar_tecnologias
else:
    carpeta_analisis = str(Path(__file__).resolve().parent)
    sys.path.insert(0, carpeta_analisis)
    try:
        from clasificacion_roles import categorizar_rol, normalizar_texto, unificar_tecnologias
    finally:
        sys.path.remove(carpeta_analisis)

# Configuracion inicial de la pagina
st.set_page_config(page_title="Mercado Laboral TI en Chile", layout="wide", page_icon=str(Path(__file__).resolve().parent / "assets" / "favicon-dashboard.png"))

# CAPA DE DATOS (Backend)
@st.cache_resource
def conectar_bd():
    """Establece conexion segura con PostgreSQL usando variables de entorno."""
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")
    DATABASE_URI = URL.create(
        drivername="postgresql",
        username=os.getenv('DB_USER'),
        password=os.getenv('DB_PASSWORD'),
        host=os.getenv('DB_HOST'),
        port=os.getenv('DB_PORT'),
        database=os.getenv('DB_NAME')
    )
    return create_engine(DATABASE_URI)

@st.cache_data(ttl=3600) # Se actualiza cada 1 hora para no saturar la BD
def cargar_y_procesar_datos():
    """Extrae y limpia los datos, preparandolos para visualizacion."""
    engine = conectar_bd()
    query = "SELECT * FROM ofertas_laborales WHERE estado = 'abierta';"
    df = pd.read_sql(query, engine)
    if 'habilidades_blandas' not in df:
        df['habilidades_blandas'] = None
    if 'fecha_publicacion' not in df:
        df['fecha_publicacion'] = pd.NaT
    for columna in ('experiencia_min_anios', 'experiencia_max_anios'):
        if columna not in df:
            df[columna] = pd.NA

    df['tecnologias_requeridas'] = df['tecnologias_requeridas'].map(unificar_tecnologias)

    # Categorizacion
    df['categoria_rol'] = df['titulo'].apply(categorizar_rol)

    return df

NOMBRES_TECNOLOGIAS = {
    '.net': '.NET', 'ai': 'AI', 'aws': 'AWS', 'c#': 'C#', 'c++': 'C++',
    'gcp': 'GCP', 'github': 'GitHub', 'github actions': 'GitHub Actions',
    'ia': 'IA', 'javascript': 'JavaScript', 'llm': 'LLM', 'mysql': 'MySQL',
    'nestjs': 'NestJS', 'node.js': 'Node.js', 'openai': 'OpenAI', 'php': 'PHP',
    'postgresql': 'PostgreSQL', 'power bi': 'Power BI', 'qa': 'QA',
    'sap': 'SAP', 'sql': 'SQL', 'sql server': 'SQL Server', 'typescript': 'TypeScript',
    'aws lambda': 'AWS Lambda', 'bigquery': 'BigQuery', 'devsecops': 'DevSecOps', 'gitlab': 'GitLab',
    'gitlab ci': 'GitLab CI', 'gke': 'GKE', 'graphql': 'GraphQL', 'pyspark': 'PySpark',
}


def nombre_tecnologia(nombre):
    return NOMBRES_TECNOLOGIAS.get(nombre, nombre[:1].upper() + nombre[1:])


def menciones(ofertas, columna):
    etiquetas = ofertas[columna].explode().dropna()
    return etiquetas.loc[etiquetas.ne('')].value_counts()


def numero_chileno(valor):
    return f"{valor:,}".replace(',', '.')


def experiencia_visible(minimo, maximo):
    inicio = f"{minimo:g}".replace('.', ',')
    if pd.notna(maximo) and maximo != minimo:
        fin = f"{maximo:g}".replace('.', ',')
        return f"{inicio} a {fin} años"
    if minimo == 0:
        return "Sin experiencia previa"
    return f"Al menos {inicio} {'año' if minimo == 1 else 'años'}"


def mostrar_ranking(conteo, descripcion, total):
    maximo = conteo.max()
    filas = []
    for nombre, cantidad in conteo.items():
        porcentaje = f"{cantidad / total:.1%}".replace('.', ',')
        valor = f"{numero_chileno(cantidad)} ({porcentaje})"
        ancho = cantidad / maximo * 100
        filas.append(
            f'<li class="mercado-ranking__fila">'
            f'<span class="mercado-ranking__nombre">{escape(nombre)}</span>'
            '<span class="mercado-ranking__pista" aria-hidden="true">'
            f'<span class="mercado-ranking__barra" style="inline-size:{ancho:.2f}%"></span></span>'
            f'<span class="mercado-ranking__valor">{valor}</span></li>'
        )
    st.html(
        '<ol class="mercado-ranking" role="list" '
        f'aria-label="{escape(descripcion)}">{"".join(filas)}</ol>'
    )


def etiquetas(nombres, descripcion, variante):
    elementos = ''.join(f'<li>{escape(nombre)}</li>' for nombre in nombres)
    return (
        f'<ul class="mercado-etiquetas mercado-etiquetas--{variante}" role="list" '
        f'aria-label="{descripcion}">{elementos}</ul>'
    )


def encabezado(titulo, detalle):
    st.html(
        f'<header class="mercado-seccion"><h2>{escape(titulo)}</h2>'
        f'<p>{escape(detalle)}</p></header>'
    )


def mostrar_menciones(conteo, etiqueta, total, descripcion):
    mostrar_ranking(conteo.head(10), descripcion, total=total)
    with st.expander("Ver todos los datos"):
        tabla = conteo.rename_axis(etiqueta).reset_index(name='Ofertas')
        mostrar_tabla(tabla, total)


def mostrar_tabla(tabla, total):
    tabla['Porcentaje'] = tabla['Ofertas'] * 100 / total
    st.dataframe(
        tabla, hide_index=True, width='stretch',
        column_config={'Porcentaje': st.column_config.NumberColumn(format="%.1f%%")},
    )


def mostrar_ofertas(ofertas, mostrar_portal):
    tarjetas = []
    for fila in ofertas.itertuples(index=False):
        titulo = escape(fila.titulo)
        try:
            enlace = urlsplit(fila.url)
        except ValueError:
            enlace = None
        if enlace and enlace.scheme in ('http', 'https') and enlace.netloc:
            titulo = f'<a href="{escape(fila.url)}" target="_blank" rel="noopener noreferrer">{titulo}</a>'

        datos = [escape(fila.portal)] if mostrar_portal else []
        datos.append(
            f"Publicada el {fila.fecha_publicacion:%d/%m/%Y}"
            if pd.notna(fila.fecha_publicacion) else "Fecha de publicación no disponible"
        )
        if pd.notna(fila.experiencia_min_anios):
            datos.append(experiencia_visible(fila.experiencia_min_anios, fila.experiencia_max_anios))

        contenido = ''
        if isinstance(fila.tecnologias_requeridas, list) and fila.tecnologias_requeridas:
            nombres = map(nombre_tecnologia, fila.tecnologias_requeridas)
            contenido += etiquetas(nombres, "Tecnologías", 'tecnologias')
        if isinstance(fila.habilidades_blandas, list) and fila.habilidades_blandas:
            nombres = map(str.capitalize, fila.habilidades_blandas)
            contenido += etiquetas(nombres, "Habilidades blandas", 'habilidades')

        metadatos = ''.join(f'<span>{dato}</span>' for dato in datos)
        tarjetas.append(
            f'<article class="mercado-oferta"><h4>{titulo}</h4>'
            f'<p class="mercado-oferta__datos">{metadatos}</p>{contenido}</article>'
        )
    st.html(f'<div class="mercado-ofertas">{"".join(tarjetas)}</div>')


CUALQUIER_EXPERIENCIA = "Cualquiera"
TRAMOS_EXPERIENCIA = {
    "Sin experiencia previa": lambda minimo: minimo.eq(0),
    "Hasta 2 años": lambda minimo: minimo.le(2),
    "Más de 2 y hasta 4 años": lambda minimo: minimo.gt(2) & minimo.le(4),
    "Más de 4 años": lambda minimo: minimo.gt(4),
    "Sin dato de experiencia": lambda minimo: minimo.isna(),
}
CUALQUIER_FECHA = "Cualquier fecha"
ANTIGUEDADES = {"Últimos 7 días": 7, "Últimos 30 días": 30, "Últimos 90 días": 90}
# Cada orden indica la columna y si es ascendente.
ORDENES = {
    "Más recientes": ('fecha_publicacion', False),
    "Más antiguas": ('fecha_publicacion', True),
    "Menor experiencia": ('experiencia_min_anios', True),
    "Mayor experiencia": ('experiencia_min_anios', False),
}


def contiene_alguna(columna, elegidas):
    elegidas = set(elegidas)
    return columna.map(lambda valores: isinstance(valores, list) and not elegidas.isdisjoint(valores))


def filtrar_ofertas(ofertas, tecnologias, habilidades, experiencia, antiguedad, hoy):
    """Aplica en conjunto los filtros; dentro de cada lista basta una coincidencia."""
    if tecnologias:
        ofertas = ofertas.loc[contiene_alguna(ofertas['tecnologias_requeridas'], tecnologias)]
    if habilidades:
        ofertas = ofertas.loc[contiene_alguna(ofertas['habilidades_blandas'], habilidades)]
    if experiencia in TRAMOS_EXPERIENCIA:
        minimos = pd.to_numeric(ofertas['experiencia_min_anios'], errors='coerce')
        ofertas = ofertas.loc[TRAMOS_EXPERIENCIA[experiencia](minimos)]
    if antiguedad in ANTIGUEDADES:
        publicadas = pd.to_datetime(ofertas['fecha_publicacion'], errors='coerce')
        ofertas = ofertas.loc[publicadas.ge(hoy - pd.Timedelta(days=ANTIGUEDADES[antiguedad]))]
    return ofertas


def limpiar_filtros_ofertas():
    st.session_state.update(
        busqueda_ofertas='', filtro_tecnologias=[], filtro_habilidades=[],
        filtro_experiencia=CUALQUIER_EXPERIENCIA, filtro_antiguedad=CUALQUIER_FECHA,
        orden_ofertas=next(iter(ORDENES)),
    )


def mover_pagina_ofertas(paso):
    st.session_state.pagina_ofertas += paso


st.html(Path(__file__).resolve().parent / "assets" / "dashboard.css")
with st.container(key='cabecera_mercado', gap='xxsmall'):
    st.title("Mercado Laboral TI en Chile")

ofertas = cargar_y_procesar_datos()
if ofertas.empty:
    st.info("No hay ofertas abiertas para mostrar.")
    st.stop()

# Las opciones usan todas las ofertas para conservar la elección al cambiar de categoría.
opciones_tecnologias = sorted(menciones(ofertas, 'tecnologias_requeridas').index, key=lambda n: nombre_tecnologia(n).casefold())
opciones_habilidades = sorted(menciones(ofertas, 'habilidades_blandas').index, key=normalizar_texto)

todos_los_portales = "Todos los portales"
todas_las_categorias = "Todas las categorías"
portales = sorted(ofertas['portal'].dropna().unique())
with st.container(horizontal=True, gap='small', key='filtros_mercado'):
    # El selector de portal solo aporta cuando existe más de una fuente.
    portal = todos_los_portales
    if len(portales) > 1:
        portal = st.selectbox("Portal de empleo", [todos_los_portales, *portales])
    if portal != todos_los_portales:
        ofertas = ofertas.loc[ofertas['portal'] == portal]
    roles = ofertas['categoria_rol'].value_counts()
    categoria = st.selectbox("Categoría de rol", [todas_las_categorias, *sorted(roles.index)], width=420)

area = ofertas if categoria == todas_las_categorias else ofertas.loc[ofertas['categoria_rol'] == categoria]
fecha_reciente = area['fecha_extraccion'].max()
if pd.notna(fecha_reciente):
    st.caption(f"Última extracción: {fecha_reciente:%d/%m/%Y} · [Get on Board](https://www.getonbrd.cl/jobs)")

panorama, tecnologias_tab, habilidades_tab, buscador = st.tabs(
    ["Panorama", "Tecnologías", "Habilidades", "Ofertas"]
)

with panorama:
    tecnologias = menciones(area, 'tecnologias_requeridas')
    with st.container(horizontal=True, gap='small', key='resumen_indicadores'):
        st.metric("Ofertas abiertas", numero_chileno(len(area)), border=True, width='stretch')
        if categoria == todas_las_categorias:
            st.metric("Área con más ofertas", roles.index[0], border=True, width='stretch')
        else:
            participacion = f"{len(area) / len(ofertas):.1%}".replace('.', ',')
            st.metric("Parte del total", participacion, border=True, width='stretch')
        st.metric(
            "Tecnología más mencionada",
            nombre_tecnologia(tecnologias.index[0]) if not tecnologias.empty else "—",
            border=True, width='stretch',
        )
    desglose = st.segmented_control("Desglosar ofertas por", ['Área', 'Experiencia'], default='Área') or 'Área'
    if desglose == 'Área':
        encabezado(
            "Ofertas abiertas por área",
            f"Compara las principales áreas sobre {numero_chileno(len(ofertas))} ofertas, sin aplicar la categoría elegida.",
        )
        mostrar_ranking(roles.head(8), "Ofertas y porcentaje por área", total=len(ofertas))
        with st.expander("Ver todos los datos"):
            mostrar_tabla(roles.rename_axis('Área').reset_index(name='Ofertas'), len(ofertas))
    elif desglose == 'Experiencia':
        minimos = pd.to_numeric(area['experiencia_min_anios'], errors='coerce').dropna()
        sin_dato = len(area) - len(minimos)
        encabezado(
            "Experiencia mínima solicitada",
            f"Porcentajes sobre {numero_chileno(len(minimos))} ofertas con dato; "
            f"{numero_chileno(sin_dato)} no lo informan.",
        )
        if minimos.empty:
            st.info("No hay requisitos de experiencia cuantificados para esta selección.")
        else:
            tramos = pd.cut(
                minimos, bins=[0, 0.1, 2, 4, 6, 10, float('inf')], right=False,
                labels=['Sin experiencia', 'Menos de 2 años', '2 a menos de 4 años',
                        '4 a menos de 6 años', '6 a menos de 10 años', '10 años o más'],
            )
            conteo = tramos.value_counts(sort=False)
            mostrar_ranking(conteo[conteo.gt(0)], 'Ofertas por años mínimos de experiencia', total=len(minimos))

with tecnologias_tab:
    encabezado(
        "Tecnologías más mencionadas",
        f"Porcentaje de las {numero_chileno(len(area))} ofertas que menciona cada una.",
    )
    tecnologias_area = menciones(area, 'tecnologias_requeridas').rename(index=nombre_tecnologia)
    if tecnologias_area.empty:
        st.info("No hay menciones de tecnologías en esta selección.")
    else:
        mostrar_menciones(tecnologias_area, 'Tecnología', len(area), "Ofertas por tecnología")

with habilidades_tab:
    encabezado(
        "Habilidades blandas más mencionadas",
        f"Porcentaje de las {numero_chileno(len(area))} ofertas que menciona cada una.",
    )
    habilidades_area = menciones(area, 'habilidades_blandas').rename(index=str.capitalize)
    if habilidades_area.empty:
        st.info("No hay menciones de habilidades blandas en esta selección.")
    else:
        mostrar_menciones(habilidades_area, 'Habilidad', len(area), "Ofertas por habilidad blanda")

with buscador:
    busqueda = st.text_input(
        "Busca por cargo, tecnología o habilidad blanda",
        placeholder="Por ejemplo, Python o comunicación…",
        key='busqueda_ofertas',
    ).strip()
    with st.container(horizontal=True, gap='small', key='filtros_ofertas'):
        elegidas_tecnologias = st.multiselect(
            "Tecnologías", opciones_tecnologias, format_func=nombre_tecnologia,
            placeholder="Todas", key='filtro_tecnologias',
        )
        elegidas_habilidades = st.multiselect(
            "Habilidades blandas", opciones_habilidades, format_func=str.capitalize,
            placeholder="Todas", key='filtro_habilidades',
        )
        experiencia = st.selectbox(
            "Experiencia mínima", [CUALQUIER_EXPERIENCIA, *TRAMOS_EXPERIENCIA], key='filtro_experiencia',
        )
        antiguedad = st.selectbox("Publicadas", [CUALQUIER_FECHA, *ANTIGUEDADES], key='filtro_antiguedad')

    resultados = area
    if busqueda:
        termino = normalizar_texto(busqueda)
        coincide_titulo = area['titulo'].map(normalizar_texto).str.contains(termino, regex=False)
        coincide_tecnologia = area['tecnologias_requeridas'].map(normalizar_texto).str.contains(termino, regex=False)
        coincide_habilidad = area['habilidades_blandas'].map(normalizar_texto).str.contains(termino, regex=False)
        resultados = area.loc[coincide_titulo | coincide_tecnologia | coincide_habilidad]
    hoy = pd.Timestamp.now(tz='America/Santiago').tz_localize(None).normalize()
    resultados = filtrar_ofertas(
        resultados, elegidas_tecnologias, elegidas_habilidades, experiencia, antiguedad, hoy,
    )
    hay_filtros = bool(
        busqueda or elegidas_tecnologias or elegidas_habilidades
        or experiencia != CUALQUIER_EXPERIENCIA or antiguedad != CUALQUIER_FECHA
    )

    with st.container(horizontal=True, gap='small', vertical_alignment='center', key='barra_resultados'):
        total = len(resultados)
        st.markdown(f"**{numero_chileno(total)}** {'oferta' if total == 1 else 'ofertas'}", width='stretch')
        if hay_filtros:
            st.button("Limpiar filtros", icon=":material/filter_alt_off:", type='tertiary',
                      on_click=limpiar_filtros_ofertas, width='content')
        orden = st.selectbox(
            "Ordenar por", list(ORDENES), key='orden_ofertas', label_visibility='collapsed', width=210,
        )

    criterios = (portal, categoria, busqueda, tuple(elegidas_tecnologias), tuple(elegidas_habilidades),
                 experiencia, antiguedad, orden)
    if st.session_state.get('criterios_ofertas') != criterios:
        st.session_state.criterios_ofertas = criterios
        st.session_state.pagina_ofertas = 1

    if resultados.empty:
        st.info("Ninguna oferta cumple estos criterios. Quita algún filtro o cambia la categoría.")
    else:
        columna, ascendente = ORDENES[orden]
        resultados = resultados.sort_values(
            [columna, 'fecha_extraccion'], ascending=[ascendente, False], na_position='last',
        )
        por_pagina = 8
        paginas = (len(resultados) + por_pagina - 1) // por_pagina
        pagina = min(st.session_state.get('pagina_ofertas', 1), paginas)
        st.session_state.pagina_ofertas = pagina
        inicio = (pagina - 1) * por_pagina
        visibles = resultados.iloc[inicio:inicio + por_pagina]

        mostrar_ofertas(visibles, mostrar_portal=len(portales) > 1)
        if paginas > 1:
            with st.container(horizontal=True, gap='small', vertical_alignment='center', key='paginacion_ofertas'):
                st.button("Anterior", icon=":material/chevron_left:", disabled=pagina == 1,
                          on_click=mover_pagina_ofertas, args=(-1,))
                st.caption(f"Página {pagina} de {paginas}")
                st.button("Siguiente", icon=":material/chevron_right:", disabled=pagina == paginas,
                          on_click=mover_pagina_ofertas, args=(1,))
