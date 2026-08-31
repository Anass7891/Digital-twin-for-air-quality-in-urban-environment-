// Configuration
const CONFIG = {
    geoserverUrl: 'http://localhost:8080/geoserver',
    workspace: 'airquality',
    layerName: 'sensor_locations',
    refreshInterval: 30000, // 30 seconds
    mapCenter: [-6.8498, 33.9716], // Rabat, Morocco
    mapZoom: 11
};

// Global variables
let map;
let sensors = {};
let selectedSensor = null;
let sensorChart = null;
let autoRefreshInterval = null;

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    initMap();
    loadSensors();
    setupEventListeners();
    startAutoRefresh();
});

// Initialize MapLibre GL map
function initMap() {
    map = new maplibregl.Map({
        container: 'map',
        style: {
            version: 8,
            sources: {
                'osm': {
                    type: 'raster',
                    tiles: [
                        'https://a.tile.openstreetmap.org/{z}/{x}/{y}.png',
                        'https://b.tile.openstreetmap.org/{z}/{x}/{y}.png',
                        'https://c.tile.openstreetmap.org/{z}/{x}/{y}.png'
                    ],
                    tileSize: 256,
                    attribution: '© OpenStreetMap contributors'
                }
            },
            layers: [{
                id: 'osm-tiles',
                type: 'raster',
                source: 'osm',
                minzoom: 0,
                maxzoom: 19
            }]
        },
        center: CONFIG.mapCenter,
        zoom: CONFIG.mapZoom
    });

    map.addControl(new maplibregl.NavigationControl(), 'top-left');
    map.addControl(new maplibregl.ScaleControl(), 'bottom-left');

    map.on('load', () => {
        console.log('Map loaded successfully');
        updateConnectionStatus('connected', 'Connected');
    });
}

// Load sensors from GeoServer
async function loadSensors() {
    try {
        const wfsUrl = `${CONFIG.geoserverUrl}/${CONFIG.workspace}/ows?` +
            `service=WFS&` +
            `version=1.0.0&` +
            `request=GetFeature&` +
            `typeName=${CONFIG.workspace}:${CONFIG.layerName}&` +
            `outputFormat=application/json`;

        const response = await fetch(wfsUrl);

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();

        if (data.features && data.features.length > 0) {
            processSensorData(data);
            updateGeoServerStatus('Online');
        } else {
            console.warn('No sensor data available');
            showNoDataMessage();
        }
    } catch (error) {
        console.error('Error loading sensors:', error);
        updateGeoServerStatus('Offline');
        showErrorMessage(error.message);
    }
}

// Process and display sensor data
function processSensorData(geojson) {
    sensors = {};

    // Store sensor data
    geojson.features.forEach(feature => {
        const props = feature.properties;
        const coords = feature.geometry.coordinates;

        sensors[props.sensor_id] = {
            id: props.sensor_id,
            name: props.sensor_id,
            coordinates: coords,
            data: {
                pm25: props.avg_pm25,
                pm10: props.avg_pm10,
                no2: props.avg_no2,
                temperature: props.avg_temperature,
                humidity: props.avg_humidity,
                aqi: props.air_quality_index,
                lastUpdate: props.last_update
            }
        };
    });

    // Update UI
    updateSensorsList();
    updateMapMarkers(geojson);
    updateLastUpdateTime();
    updateSensorCount(Object.keys(sensors).length);
}

// Update sensors list in sidebar
function updateSensorsList() {
    const listContainer = document.getElementById('sensors-list');
    listContainer.innerHTML = '';

    Object.values(sensors).forEach(sensor => {
        const card = createSensorCard(sensor);
        listContainer.appendChild(card);
    });
}

// Create sensor card element
function createSensorCard(sensor) {
    const card = document.createElement('div');
    card.className = 'sensor-card';
    card.onclick = () => selectSensor(sensor.id);

    const aqiClass = getAQIClass(sensor.data.pm25);

    card.innerHTML = `
        <div class="sensor-header">
            <span class="sensor-name">📍 ${sensor.name}</span>
            <span class="sensor-status active"></span>
        </div>
        <div class="sensor-data">
            <div class="sensor-data-item">
                <span class="sensor-data-label">PM2.5:</span>
                <span class="sensor-data-value">${formatValue(sensor.data.pm25)} µg/m³</span>
            </div>
            <div class="sensor-data-item">
                <span class="sensor-data-label">PM10:</span>
                <span class="sensor-data-value">${formatValue(sensor.data.pm10)} µg/m³</span>
            </div>
            <div class="sensor-data-item">
                <span class="sensor-data-label">NO2:</span>
                <span class="sensor-data-value">${formatValue(sensor.data.no2)} ppb</span>
            </div>
            <div class="sensor-data-item">
                <span class="sensor-data-label">Status:</span>
                <span class="sensor-data-value ${aqiClass}">${sensor.data.aqi}</span>
            </div>
        </div>
    `;

    return card;
}

// Update map markers
function updateMapMarkers(geojson) {
    // Remove existing source and layers
    if (map.getSource('sensors')) {
        map.removeLayer('sensors-heat');
        map.removeLayer('sensors-points');
        map.removeLayer('sensors-labels');
        map.removeSource('sensors');
    }

    // Add sensor data source
    map.addSource('sensors', {
        type: 'geojson',
        data: geojson
    });

    // Add heatmap layer
    map.addLayer({
        id: 'sensors-heat',
        type: 'heatmap',
        source: 'sensors',
        maxzoom: 15,
        paint: {
            'heatmap-weight': [
                'interpolate',
                ['linear'],
                ['get', 'avg_pm25'],
                0, 0,
                100, 1
            ],
            'heatmap-intensity': [
                'interpolate',
                ['linear'],
                ['zoom'],
                0, 1,
                15, 3
            ],
            'heatmap-radius': [
                'interpolate',
                ['linear'],
                ['zoom'],
                0, 2,
                15, 20
            ],
            'heatmap-opacity': 0.6
        },
        layout: {
            visibility: 'none'
        }
    });

    // Add circle markers
    map.addLayer({
        id: 'sensors-points',
        type: 'circle',
        source: 'sensors',
        minzoom: 7,
        paint: {
            'circle-radius': [
                'interpolate',
                ['linear'],
                ['zoom'],
                7, 8,
                16, 20
            ],
            'circle-color': [
                'case',
                ['<', ['get', 'avg_pm25'], 12], '#4caf50',
                ['<', ['get', 'avg_pm25'], 35.4], '#ffeb3b',
                ['<', ['get', 'avg_pm25'], 55.4], '#ff9800',
                ['<', ['get', 'avg_pm25'], 150.4], '#f44336',
                ['<', ['get', 'avg_pm25'], 250.4], '#9c27b0',
                '#7b1fa2'
            ],
            'circle-opacity': 0.8,
            'circle-stroke-width': 2,
            'circle-stroke-color': '#ffffff'
        }
    });

    // Add labels
    map.addLayer({
        id: 'sensors-labels',
        type: 'symbol',
        source: 'sensors',
        minzoom: 11,
        layout: {
            'text-field': ['get', 'sensor_id'],
            'text-font': ['Open Sans Semibold', 'Arial Unicode MS Bold'],
            'text-size': 12,
            'text-offset': [0, 2],
            'text-anchor': 'top'
        },
        paint: {
            'text-color': '#ffffff',
            'text-halo-color': '#000000',
            'text-halo-width': 2
        }
    });

    // Add click event
    map.on('click', 'sensors-points', (e) => {
        const feature = e.features[0];
        const sensorId = feature.properties.sensor_id;
        selectSensor(sensorId);

        // Show popup
        showPopup(feature);
    });

    // Change cursor on hover
    map.on('mouseenter', 'sensors-points', () => {
        map.getCanvas().style.cursor = 'pointer';
    });

    map.on('mouseleave', 'sensors-points', () => {
        map.getCanvas().style.cursor = '';
    });
}

// Show popup on map
function showPopup(feature) {
    const props = feature.properties;
    const coords = feature.geometry.coordinates;

    const popupContent = `
        <div class="popup-title">📍 ${props.sensor_id}</div>
        <div class="popup-data">
            <div class="popup-item">
                <span class="popup-label">PM2.5</span>
                <span class="popup-value">${formatValue(props.avg_pm25)} µg/m³</span>
            </div>
            <div class="popup-item">
                <span class="popup-label">PM10</span>
                <span class="popup-value">${formatValue(props.avg_pm10)} µg/m³</span>
            </div>
            <div class="popup-item">
                <span class="popup-label">NO2</span>
                <span class="popup-value">${formatValue(props.avg_no2)} ppb</span>
            </div>
            <div class="popup-item">
                <span class="popup-label">Temp</span>
                <span class="popup-value">${formatValue(props.avg_temperature)} °C</span>
            </div>
            <div class="popup-item">
                <span class="popup-label">Humidity</span>
                <span class="popup-value">${formatValue(props.avg_humidity)} %</span>
            </div>
            <div class="popup-item">
                <span class="popup-label">Status</span>
                <span class="popup-value">${props.air_quality_index}</span>
            </div>
        </div>
    `;

    new maplibregl.Popup()
        .setLngLat(coords)
        .setHTML(popupContent)
        .addTo(map);
}

// Select sensor and show detail panel
function selectSensor(sensorId) {
    selectedSensor = sensorId;
    const sensor = sensors[sensorId];

    if (!sensor) return;

    // Update active state in list
    document.querySelectorAll('.sensor-card').forEach(card => {
        card.classList.remove('active');
    });
    event.currentTarget?.classList.add('active');

    // Fly to sensor location
    map.flyTo({
        center: sensor.coordinates,
        zoom: 14,
        duration: 1000
    });

    // Show detail panel
    showSensorDetail(sensor);
}

// Show sensor detail panel
function showSensorDetail(sensor) {
    const panel = document.getElementById('sensor-detail');
    panel.classList.remove('hidden');

    document.getElementById('detail-sensor-name').textContent = `📍 Sensor ${sensor.name}`;
    document.getElementById('detail-pm25').textContent = formatValue(sensor.data.pm25);
    document.getElementById('detail-pm10').textContent = formatValue(sensor.data.pm10);
    document.getElementById('detail-no2').textContent = formatValue(sensor.data.no2);
    document.getElementById('detail-temp').textContent = formatValue(sensor.data.temperature);
    document.getElementById('detail-humidity').textContent = formatValue(sensor.data.humidity);
    document.getElementById('detail-status').textContent = sensor.data.aqi;

    // Update chart
    updateSensorChart(sensor);
}

// Close sensor detail panel
function closeSensorDetail() {
    document.getElementById('sensor-detail').classList.add('hidden');
    selectedSensor = null;
}

// Update sensor chart
function updateSensorChart(sensor) {
    const ctx = document.getElementById('sensor-chart');

    if (sensorChart) {
        sensorChart.destroy();
    }

    sensorChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['PM2.5', 'PM10', 'NO2', 'Temp', 'Humidity'],
            datasets: [{
                label: 'Current Values',
                data: [
                    sensor.data.pm25,
                    sensor.data.pm10,
                    sensor.data.no2,
                    sensor.data.temperature,
                    sensor.data.humidity
                ],
                backgroundColor: [
                    'rgba(100, 181, 246, 0.8)',
                    'rgba(255, 235, 59, 0.8)',
                    'rgba(255, 152, 0, 0.8)',
                    'rgba(76, 175, 80, 0.8)',
                    'rgba(33, 150, 243, 0.8)'
                ],
                borderColor: [
                    'rgb(100, 181, 246)',
                    'rgb(255, 235, 59)',
                    'rgb(255, 152, 0)',
                    'rgb(76, 175, 80)',
                    'rgb(33, 150, 243)'
                ],
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    },
                    ticks: {
                        color: '#9e9e9e'
                    }
                },
                x: {
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    },
                    ticks: {
                        color: '#9e9e9e'
                    }
                }
            }
        }
    });
}

// Setup event listeners
function setupEventListeners() {
    // Auto-refresh toggle
    document.getElementById('auto-refresh').addEventListener('change', (e) => {
        if (e.target.checked) {
            startAutoRefresh();
        } else {
            stopAutoRefresh();
        }
    });

    // Heatmap toggle
    document.getElementById('show-heatmap').addEventListener('change', (e) => {
        const visibility = e.target.checked ? 'visible' : 'none';
        if (map.getLayer('sensors-heat')) {
            map.setLayoutProperty('sensors-heat', 'visibility', visibility);
        }
    });

    // Labels toggle
    document.getElementById('show-labels').addEventListener('change', (e) => {
        const visibility = e.target.checked ? 'visible' : 'none';
        if (map.getLayer('sensors-labels')) {
            map.setLayoutProperty('sensors-labels', 'visibility', visibility);
        }
    });
}

// Auto-refresh functionality
function startAutoRefresh() {
    if (autoRefreshInterval) return;

    autoRefreshInterval = setInterval(() => {
        loadSensors();
    }, CONFIG.refreshInterval);
}

function stopAutoRefresh() {
    if (autoRefreshInterval) {
        clearInterval(autoRefreshInterval);
        autoRefreshInterval = null;
    }
}

// Utility functions
function formatValue(value) {
    return value ? Math.round(value * 10) / 10 : '--';
}

function getAQIClass(pm25) {
    if (pm25 < 12) return 'aqi-good';
    if (pm25 < 35.4) return 'aqi-moderate';
    if (pm25 < 55.4) return 'aqi-sensitive';
    if (pm25 < 150.4) return 'aqi-unhealthy';
    if (pm25 < 250.4) return 'aqi-very-unhealthy';
    return 'aqi-hazardous';
}

function updateConnectionStatus(status, message) {
    const statusElement = document.getElementById('connection-status');
    const dot = statusElement.querySelector('.status-dot');

    dot.className = `status-dot ${status}`;
    statusElement.innerHTML = `<span class="status-dot ${status}"></span>${message}`;
}

function updateGeoServerStatus(status) {
    document.getElementById('geoserver-status').textContent = status;
}

function updateLastUpdateTime() {
    const now = new Date();
    document.getElementById('last-update').textContent =
        `Last Update: ${now.toLocaleTimeString()}`;
}

function updateSensorCount(count) {
    document.getElementById('sensor-count').textContent = `Sensors: ${count}`;
}

function showNoDataMessage() {
    document.getElementById('sensors-list').innerHTML = `
        <div class="loading">
            ⚠️ No sensor data available<br>
            <small>Waiting for data from sensors...</small>
        </div>
    `;
}

function showErrorMessage(message) {
    document.getElementById('sensors-list').innerHTML = `
        <div class="loading">
            ❌ Error loading data<br>
            <small>${message}</small><br>
            <small>Make sure GeoServer is running</small>
        </div>
    `;
}

// Make functions globally accessible
window.closeSensorDetail = closeSensorDetail;
