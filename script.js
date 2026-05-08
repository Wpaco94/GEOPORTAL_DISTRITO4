// Nueva capa base minimalista (CartoDB Positron)
const mapaMinimal = L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    attribution: '© OpenStreetMap contributors © CARTO',
    subdomains: 'abcd',
    maxZoom: 20
});
// 1. Configuración de Capas Base
const mapaOSM = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap'
});

const mapaSatelital = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    attribution: 'Esri World Imagery'
});

// 2. Inicialización del Mapa

// PRIMERO: Inicializar el objeto del mapa
const map = L.map('map', {
    center: [-16.513, -68.214], // Coordenadas del Distrito 4
    zoom: 14,
    zoomControl: false // Lo apagamos aquí para moverlo a la derecha después
});

// SEGUNDO: Añadir la capa base
L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png').addTo(map);

// TERCERO: Ahora que 'map' existe, configuramos Geoman y Zoom
L.control.zoom({ position: 'topright' }).addTo(map);

map.pm.addControls({
    position: 'topright',
    drawPolyline: true,
    drawPolygon: true,
    removalMode: true
});
// 2.1Añadir la Flecha de Norte
const norte = L.control({position: 'topright'});
norte.onAdd = function () {
    const div = L.DomUtil.create('div', 'norte-flecha');
    div.style.padding = '5px';
    // Cambia 'data/norte.png' por el nombre exacto de tu archivo
    div.innerHTML = '<img src="data/norte.png" width="50" alt="Norte" style="filter: drop-shadow(2px 2px 2px rgba(0,0,0,0.5));">';
    return div;
};
norte.addTo(map);
//2.2 Añadir leyenda
const leyenda = L.control({position: 'bottomright'});
leyenda.onAdd = function (map) {
    const div = L.DomUtil.create('div', 'info legend');
    div.innerHTML = `
        <h4 style="margin:0 0 5px">Leyenda D-4</h4>
        <i style="background: #27ae60"></i> Urbanizaciones<br>
        <img src="data/ALCALDIA.png" width="15"> Entidades Gob.<br>
        <img src="data/SALUD.png" width="15"> Centros de Salud<br>
        <img src="data/birret.png" width="15"> Unidades Educativas
    `;
    return div;
};
leyenda.addTo(map);
// 3. Control de Mapas Base
const mapasBase = {
    "Mapa de Calles": mapaOSM,
    "Vista Satelital": mapaSatelital,
    "Mapa Minimalista": mapaMinimal // <--- Agregamos esta opción
};

// Si quieres que el mapa inicie con esta capa por defecto, 
// asegúrate de que esté en la inicialización del mapa:
// const map = L.map('map', { ..., layers: [mapaMinimal] });
L.control.layers(mapasBase).addTo(map);

// 4. Iconos Personalizados (Birrete para Educación)
const iconEducacionBirrete = L.icon({
    iconUrl: 'data/birret.png', // Ruta local a tu imagen
    iconSize: [30, 30],
    iconAnchor: [15, 30],
    popupAnchor: [0, -30]
});

const iconSalud = L.icon({
    iconUrl: 'data/SALUD.png',
    iconSize: [30, 30],
    iconAnchor: [15, 30]
});
const iconGobierno = L.icon({
    iconUrl: 'data/ALCALDIA.png', 
    iconSize:[30, 30],      // <--- Tamaño en píxeles (Ancho, Alto)
    iconAnchor: [15, 30]    // <--- Punto de apoyo (Mitad del ancho, base del icono)
});
// 5. Contenedor de Capas
let capas = {};
// 6. Función Principal de Carga (CORREGIDA)
// 6. Función Principal de Carga
async function gestionarCapa(tipo, url, estiloPropio = {}) {
    const checkbox = document.getElementById(`check-${tipo}`);
    if (!checkbox) return;

    checkbox.addEventListener('change', async () => {
        if (checkbox.checked) {
            try {
                const response = await fetch(url);
                if (!response.ok) throw new Error(`No se encontró el archivo: ${url}`);
                const data = await response.json();

                capas[tipo] = L.geoJSON(data, {
                    style: estiloPropio,
                    pointToLayer: (feature, latlng) => {
                        if (tipo === 'educacion') return L.marker(latlng, { icon: iconEducacionBirrete });
                        if (tipo === 'salud') return L.marker(latlng, { icon: iconSalud });
                        if (tipo === 'gobierno') return L.marker(latlng, { icon: iconGobierno });
                        return L.marker(latlng);
                    },
                    onEachFeature: (feature, layer) => {
                        const props = feature.properties;
                        let nombreStr = props.URBAN || props.NOMBRE || props.NOM_ENTIDA || props.nombre || "S/N";
                        
                        layer.bindPopup(`<b>Nombre:</b> ${nombreStr}`);

                        if (tipo === 'urbanizaciones') {
                            layer.bindTooltip(nombreStr, {
                                permanent: true,
                                direction: 'center',
                                className: 'etiqueta-urb',
                                opacity: 0.8
                            });

                            // Control de escala: Solo visibles en zoom 15 o superior
                            map.on('zoomend', function() {
                                const zoomActual = map.getZoom();
                                if (layer.getTooltip()) {
                                    if (zoomActual < 15) { layer.closeTooltip(); } 
                                    else { layer.openTooltip(); }
                                }
                            });
                        }
                    }
                }).addTo(map);

                if (data.features && data.features.length > 0) {
                    const bounds = capas[tipo].getBounds();
                    if (bounds.isValid()) map.fitBounds(bounds);
                }
            } catch (err) {
                console.error("Error en capa " + tipo, err);
                checkbox.checked = false;
            }
        } else {
            if (capas[tipo]) {
                map.removeLayer(capas[tipo]);
                delete capas[tipo];
            }
        }
    });
}

// 7. Llamada a los archivos (Sincronizados con el HTML)
gestionarCapa('urbanizaciones', 'data/URBANIZACIONES_V2.geojson', { color: '#27ae60', fillOpacity: 0.1, weight: 1 });
gestionarCapa('gobierno', 'data/ENTIDADES_V2.geojson', { color: '#2980b9', weight: 2 }); // <-- Color azul y peso 2
gestionarCapa('salud', 'data/CENTROS_SALUD.geojson');
gestionarCapa('educacion', 'data/UNIDADES_EDUCATIVAS.geojson');
// --- 1. ACTIVAR HERRAMIENTAS DE MEDICIÓN (GEOMAN) ---
map.pm.setGlobalOptions({ 
    measurements: {
        display: true,       // Activa la visualización de números
        measurementUnit: 'm', // Distancia en metros
        areaUnit: 'sqm',      // Área en metros cuadrados
    },
    snappingOption: true     // Ayuda a la precisión técnica
});

// 2. SEGUNDO aplicamos el idioma
map.pm.setLang('es');

// 3. TERCERO quitamos lo que haya y ponemos los nuevos controles
map.pm.removeControls();
map.pm.addControls({
    position: 'topright',
    drawPolyline: true,   // Medir Longitud
    drawPolygon: true,    // Medir Área
    drawMarker: false,
    drawCircleMarker: false,
    drawRectangle: false,
    drawCircle: false,
    drawText: false,
    cutPolygon: false,
    removalMode: true,
    editMode: true
});

// 2. ACTIVAR LAS MÉTRICAS (Esto es lo que te falta)
map.pm.setGlobalOptions({ 
    measurements: {
        display: true,       // Muestra las medidas
        measurementUnit: 'm', // Metros (puedes usar 'km' si prefieres)
        areaUnit: 'sqm',      // Metros cuadrados
    },
    snappingOption: true     // Ayuda a que los puntos se peguen a las esquinas
});

// 3. Traducir al español para que diga "Distancia" y "Área"
map.pm.setLang('es');

// --- LÓGICA ÚNICA Y CORREGIDA DEL BUSCADOR ---
// 1. Escuchar el clic en el botón
document.getElementById('btn-buscar').addEventListener('click', realizarBusqueda);

// 2. Escuchar la tecla Enter
document.getElementById('buscador').addEventListener('keypress', function(e) {
    if (e.key === 'Enter') realizarBusqueda();
});

// 3. Función de búsqueda unificada
function realizarBusqueda() {
    const termino = document.getElementById('buscador').value.toLowerCase().trim();
    let encontrado = false;

    if (termino === "") {
        alert("Por favor, ingresa el nombre de una urbanización.");
        return;
    }

    // Buscamos SOLO dentro del objeto capas que ya cargamos
    if (capas['urbanizaciones']) {
        capas['urbanizaciones'].eachLayer(function(layer) {
            // Extraemos el nombre de la propiedad del GeoJSON
            const nombreUrb = (layer.feature.properties.URBAN || layer.feature.properties.NOMBRE || "").toLowerCase();
            
            if (nombreUrb.includes(termino)) {
                map.fitBounds(layer.getBounds()); // Zoom automático
                layer.openPopup(); // Abre el globito de información
                
                // Resaltado visual temporal (rojo)
                layer.setStyle({ color: '#ff0000', weight: 5 });
                
                // Volver al color verde original después de 3 segundos
                setTimeout(() => {
                    capas['urbanizaciones'].resetStyle(layer);
                }, 3000);
                
                encontrado = true;
            }
        });
    }

    if (!encontrado) {
        alert("No se encontró la urbanización: " + termino);
    }
}
// Permitir búsqueda al presionar la tecla Enter
document.getElementById('buscador').addEventListener('keypress', function (e) {
    if (e.key === 'Enter') {
        document.getElementById('btn-buscar').click();
    }
});

// 2. Función para cerrar el modal
function cerrarModal() {
    const modal = document.getElementById('modal-aviso');
    if (modal) modal.style.display = 'none';
}

// Lógica para que los acordeones se abran y cierren
document.addEventListener("DOMContentLoaded", function() {
    var acc = document.getElementsByClassName("accordion");
    for (var i = 0; i < acc.length; i++) {
        acc[i].addEventListener("click", function() {
            // Alterna la clase "active" para el estilo
            this.classList.toggle("active");
            
            // Selecciona el panel (el div con los checkboxes)
            var panel = this.nextElementSibling;
            
            // Si está abierto lo cierra, si está cerrado lo abre
            if (panel.style.maxHeight) {
                panel.style.maxHeight = null;
            } else {
                panel.style.maxHeight = panel.scrollHeight + "px";
            } 
        });
    }
});