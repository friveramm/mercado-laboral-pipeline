#!/usr/bin/env bash
# Ejecuta de forma manual la ingesta de Chumi desde la red local.
# Lee las credenciales del archivo .env ignorado por git y no las muestra.
set -u

# Se sitúa en la raíz del repositorio, sin depender de rutas absolutas.
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 1

# Carga nvm si el entorno gráfico no encuentra Node.js.
if ! command -v npm >/dev/null 2>&1 && [ -s "$HOME/.nvm/nvm.sh" ]; then
    . "$HOME/.nvm/nvm.sh"
fi

if ! command -v npm >/dev/null 2>&1; then
    echo "No se encontró npm. Instala Node.js o revisa nvm."
elif [ ! -f .env ]; then
    echo "Falta el archivo .env con las credenciales de la base de datos."
else
    echo "Iniciando ingesta de Chumi..."
    if npm run --silent ingesta:chumi; then
        echo "Ingesta de Chumi terminada correctamente. Esta ventana se cerrará sola."
        sleep 5
        exit 0
    fi
    echo "La ingesta de Chumi falló. Revisa el mensaje anterior."
fi

# Solo en caso de error mantiene abierta la ventana para leer el mensaje.
read -r -p "Pulsa Enter para cerrar..." _
exit 1
