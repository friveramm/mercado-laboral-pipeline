const calendarioChile = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
});

function fechaPublicadaEnChile(valor) {
    if (typeof valor === 'number' && Number.isFinite(valor) && valor > 0) {
        const fecha = new Date(valor * 1000);
        return Number.isNaN(fecha.getTime()) ? null : calendarioChile.format(fecha);
    }
    if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(valor)) return null;

    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return null;
    if (valor.length === 10) return fecha.toISOString().startsWith(valor) ? valor : null;
    return calendarioChile.format(fecha);
}

module.exports = { fechaPublicadaEnChile };
