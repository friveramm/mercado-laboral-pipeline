import os
from pathlib import Path
import pandas as pd
from sqlalchemy import create_engine
from sqlalchemy.engine import URL
from dotenv import load_dotenv

if __package__:
    from .clasificacion_roles import categorizar_rol, unificar_tecnologias
else:
    from clasificacion_roles import categorizar_rol, unificar_tecnologias

# Carga las variables de entorno desde el archivo .env
load_dotenv(Path(__file__).resolve().parents[1] / ".env")

DB_USER = os.getenv('DB_USER')
DB_PASSWORD = os.getenv('DB_PASSWORD')
DB_HOST = os.getenv('DB_HOST')
DB_PORT = os.getenv('DB_PORT')
DB_NAME = os.getenv('DB_NAME')

# Construye la conexion
DATABASE_URI = URL.create(
    drivername="postgresql",
    username=DB_USER,
    password=DB_PASSWORD,
    host=DB_HOST,
    port=DB_PORT,
    database=DB_NAME
)

def conectar_bd():
    """Establece conexion con PostgreSQL y retorna el motor de base de datos."""
    try:
        engine = create_engine(DATABASE_URI)
        print("Conexion de la BD establecida exitosamente con Python.")
        return engine
    except Exception as e:
        print(f"Error de conexion: {e}")
        return None

def ejecutar_analisis():
    """Orquesta la extraccion, limpieza y analisis de roles y tecnologias."""
    engine = conectar_bd()
    if not engine:
        return

    print("Extrayendo datos desde el motor de BD...")
    query = "SELECT * FROM ofertas_laborales WHERE estado = 'abierta';"
    df = pd.read_sql(query, engine)

    print("Normalizando y categorizando roles...\n")
    df['tecnologias_requeridas'] = df['tecnologias_requeridas'].map(unificar_tecnologias)
    df['categoria_rol'] = df['titulo'].apply(categorizar_rol)

    print("DISTRIBUCION DEL MERCADO POR CATEGORIA:")
    print("="*50)
    distribucion = df['categoria_rol'].value_counts()
    print(distribucion)

    # ANÁLISIS DE TECNOLOGÍAS
    print("\nTOP 15 TECNOLOGÍAS MÁS DEMANDADAS (GLOBAL)")
    print("="*50)

    # 1. Explota lista para que cada tecnología tenga fila propia
    df_techs = df.explode('tecnologias_requeridas')

    # 2. Filtra valores nulos (ofertas que no pedían ninguna tecnología del diccionario)
    df_techs = df_techs.dropna(subset=['tecnologias_requeridas'])

    # 3. Cuenta las ocurrencias globales
    top_global = df_techs['tecnologias_requeridas'].value_counts().head(15)
    print(top_global)

    print("\nTOP 3 TECNOLOGÍAS POR CATEGORÍA")
    print("="*50)

    # 4. Agrupa por Categoría de Rol y Tecnología, luego cuenta cuál domina en cada área
    categorias_principales = df['categoria_rol'].value_counts().head(5).index.tolist()

    for categoria in categorias_principales:
        print(f"\nTop 3 tecnologías en {categoria}")
        top_cat = df_techs[df_techs['categoria_rol'] == categoria]['tecnologias_requeridas'].value_counts().head(3)
        print(top_cat.to_string())

if __name__ == '__main__':
    ejecutar_analisis()