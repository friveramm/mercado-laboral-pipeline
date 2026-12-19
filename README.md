# Pipeline de Análisis de Mercado Laboral - Mercado Laboral TI Chile

  

![Node.js](https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)
![Streamlit](https://img.shields.io/badge/Streamlit-FF4B4B?style=for-the-badge&logo=Streamlit&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?style=for-the-badge&logo=github-actions&logoColor=white)

  

Plataforma automatizada (DataOps) diseñada para extraer, procesar y visualizar ofertas de empleo tecnológico en Chile. El sistema integra ingesta de datos mediante Web Scraping (Chumi Jobs) y consumo de APIs REST (GetOnBoard), almacenamiento en una base de datos Serverless, y un dashboard analítico interactivo desplegado en la nube.

  

---

  

## Características Técnicas Destacadas

  

* **Data Ingestion Híbrida:** Extracción de datos combinada utilizando Web Scraping (Cheerio/Axios) para sitios estáticos y peticiones HTTP complejas para la API REST de GetOnBoard con paginación dinámica.

* **Orquestación y CI/CD:** Automatización total del flujo de trabajo utilizando GitHub Actions (Cron Jobs). El servidor en la nube se levanta diariamente de forma efímera para ejecutar la ingesta de GetOnBoard y poblar la base de datos sin intervención humana. Chumi se actualiza de forma manual (ver «Ingesta de Chumi»).

* **Sincronización de Estados (State Reconciliation):** Algoritmo de mantenimiento de base de datos que detecta y marca automáticamente las ofertas como "cerradas" comparando marcas de tiempo (timestamps) de la última ejecución, manteniendo el historial intacto.

* **Seguridad y Prevención SQLi:** Diseño de arquitectura segura donde las consultas a la base de datos están aisladas del input del usuario. El filtrado reactivo del buscador se realiza *in-memory* mediante Pandas, eliminando por diseño la superficie de ataque para vulnerabilidades de Inyección SQL.

* **Idempotencia Transaccional:** Uso de la cláusula `ON CONFLICT DO UPDATE` (UPSERT) en PostgreSQL para asegurar que los scripts puedan ejecutarse múltiples veces sin duplicar registros en la nube.

  

---

  

## Demostración del Sistema

  

### Dashboard en Producción

**Accede al panel interactivo en vivo aquí:** [Mercado Laboral Pipeline - Streamlit App](https://mercado-laboral-pipeline.streamlit.app/)

> **Nota de Infraestructura (Serverless Cold Start):** Este proyecto utiliza servicios Cloud en capa gratuita (Neon.tech y Streamlit Community). Tras periodos de inactividad, los servidores entran en modo reposo (*scale-to-zero*). Si al ingresar por primera vez observas un error de dependencias o de conexión, **por favor recarga la página en un par de segundos**. Este es el comportamiento mientras los servicios despiertan.

  

<details>

<summary><b>Ver Demo: Interfaz Analítica y Búsqueda Reactiva</b></summary>

<br>

  

GIF muestra panel principal con gráficos de distribución, top de tecnologías demandadas y el buscador en tiempo real procesado in-memory.

  

<img width="1080" height="608" alt="dashboard-demo" src="https://github.com/user-attachments/assets/c2f0664b-2def-4049-9a4f-3a2810057a2b" />


</details>

  

<details>

<summary><b>Ver Demo: Ejecución del Pipeline ETL (Backend)</b></summary>

<br>

  

GIF muestra la ejecución automatizada de los scripts de Node.js extrayendo, limpiando y aplicando expresiones regulares (Regex) para guardar los datos en PostgreSQL.

  

<img width="1080" height="608" alt="consola-demo" src="https://github.com/user-attachments/assets/f3f7d248-8b2c-4897-a0af-41acf8bdaf18" />


</details>

  

---

  

## Tecnologías Utilizadas

  

* **Ingesta y Backend:** Node.js, JavaScript, Axios, Cheerio.

* **Procesamiento y Visualización:** Python 3, Pandas y Streamlit.

* **Base de Datos:** PostgreSQL (Alojado en Neon.tech Serverless).

* **DevOps y Automatización:** GitHub Actions, Entornos Virtuales, `.env` Secrets Vault.

  

---

  

## Instalación y Despliegue Local

  

Sigue estos pasos para auditar o ejecutar el proyecto en tu propio entorno:

  

### 1. Clonar el repositorio

  

```bash

git clone https://github.com/friveramm/mercado-laboral-pipeline.git

cd mercado-laboral-pipeline

```

  

### 2. Configurar el Entorno Backend (Node.js)

  

Instala las dependencias necesarias para la extracción de datos:

  

```bash

npm install  

```

  

### 3. Configurar el Entorno de Análisis (Python)

  

Crea y activa tu entorno virtual, luego instala las dependencias de datos:

  

```bash

python3 -m venv venv

source venv/bin/activate

pip install -r requirements.txt

```

  

### 4. Configurar la Base de Datos y Variables de Entorno

  

El proyecto requiere una conexión a PostgreSQL (puede ser local o en la nube mediante Neon.tech). Crea un archivo `.env` en la raíz del proyecto con la siguiente estructura:

  

```env

DB_USER=tu_usuario

DB_PASSWORD=tu_password

DB_HOST=tu_host

DB_PORT=5432

DB_NAME=tu_base_de_datos

```

  

### 5. Estructura de la Base de Datos (DDL)

  

Ejecuta esta consulta SQL en tu gestor de base de datos para crear la tabla requerida:

  

```sql

CREATE TABLE ofertas_laborales (
    id SERIAL PRIMARY KEY,
    portal VARCHAR(50) DEFAULT 'Chumi',
    url TEXT UNIQUE NOT NULL,
    titulo VARCHAR(255) NOT NULL,
    estado VARCHAR(50) DEFAULT 'abierta',
    fecha_publicacion DATE,
    fecha_extraccion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    tecnologias_requeridas TEXT[],
    habilidades_blandas TEXT[],
    experiencia_min_anios NUMERIC(4,1),
    experiencia_max_anios NUMERIC(4,1)
);

```

  

En bases existentes, aplica [la migración de habilidades blandas](migrations/001_habilidades_blandas.sql), [la migración de fecha de publicación](migrations/002_fecha_publicacion.sql) y [la migración de experiencia](migrations/003_experiencia.sql) antes de ejecutar la ingesta. Las ofertas existentes se completan al volver a procesarse si la fuente entrega esos datos.

### 6. Ejecutar el Proyecto

- `ingesta/` reúne los extractores y la conexión a PostgreSQL. Los diccionarios compartidos están en `ingesta/catalogos/`.
- `analisis/` reúne el dashboard, sus recursos y el script de análisis por consola.
- `migrations/` contiene las migraciones de PostgreSQL.

  

Para realizar la extracción de datos:

  

```bash

npm run ingesta:chumi

npm run ingesta:getonboard

```

  

#### Ingesta de Chumi

Chumi rechaza con HTTP 403 las peticiones desde los servidores de GitHub Actions, por lo que el workflow diario solo ejecuta GetOnBoard. Para actualizar Chumi, ejecuta desde una red doméstica:

```bash
./scripts/ingesta-chumi.sh
```

El script usa las credenciales de `.env`, cierra la ventana solo si termina bien y la mantiene abierta si falla. Para abrirlo con doble clic, crea un lanzador `.desktop` local con `Exec` apuntando al script y `Terminal=true`; no lo versiones, porque contiene rutas del equipo. Mientras no se ejecute, las ofertas de Chumi no se actualizan ni se cierran.

  

Para levantar el Dashboard interactivo en tu navegador local:

  

```bash

python -m streamlit run analisis/main.py

```

El despliegue existente de Streamlit puede seguir apuntando a `dashboard.py` en la raíz. Para ejecutar el análisis por consola, usa `python analisis/analytics.py`.

### Piloto de bolsas corporativas

```bash
npm run piloto:corporativas
```

El piloto consulta Checkr y Topsort en Greenhouse, y Fintual y Xepelin en Lever. Filtra avisos con evidencia de ubicación en Chile y cargos TI mediante reglas sobre el título. Muestra cobertura de tecnologías, habilidades blandas y experiencia, y compara cada aviso con el listado actual de Chumi y GetOnBoard. Funciona con las APIs y fichas públicas y no escribe en PostgreSQL.

La comparación usa empresa y título normalizados. El piloto muestra los enlaces de ambos avisos para revisar cada posible duplicado. Entre los avisos sin coincidencia puede haber republicaciones con otro título o nombre de empresa. Los resultados se muestran en consola.
  

---

  

## Créditos y Atribuciones

  

* **Extracción de datos vía API:** Datos consumidos respetando la documentación oficial de [GetOnBoard API](https://getonbrd.com/api-doc.html?version=latest).

* **Favicon:** Gráfico circular, ícono creado por Freepik - Flaticon.
