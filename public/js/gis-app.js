// GIS-Enhanced Pedestrian Flow Simulator Application

class GISSimulationApp {
    constructor() {
        this.map = null;
        this.simulation = null;
        this.currentMode = 'map'; // 'map' or 'canvas'

        this.initializeMap();
        this.setupEventListeners();
    }

    initializeMap() {
        // Initialize Leaflet map
        this.map = L.map('map', {
            center: [40.7128, -74.0060], // Default to NYC
            zoom: 16,
            zoomControl: true,
            attributionControl: true
        });

        // Store map globally for coordinate transformations
        window.gisMap = this.map;

        // Add OpenStreetMap tiles
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }).addTo(this.map);

        // Initialize simulation with map and overlay canvas
        const overlayCanvas = document.getElementById('simulation-overlay');
        this.simulation = new GISPedestrianSimulation(this.map, overlayCanvas);

        // Load initial GIS data
        this.loadCurrentLocationData();
    }

    async loadCurrentLocationData() {
        try {
            // Try to get user's location
            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition(
                    (position) => {
                        const lat = position.coords.latitude;
                        const lng = position.coords.longitude;
                        this.map.setView([lat, lng], 16);
                        this.loadGISDataForCurrentView();
                    },
                    (error) => {
                        console.log('Geolocation error:', error);
                        // Default to a known interesting location (Times Square)
                        this.map.setView([40.7580, -73.9855], 17);
                        this.loadGISDataForCurrentView();
                    }
                );
            } else {
                // Default location
                this.map.setView([40.7580, -73.9855], 17);
                this.loadGISDataForCurrentView();
            }
        } catch (error) {
            console.error('Error loading location:', error);
        }
    }

    async loadGISDataForCurrentView() {
        try {
            await this.simulation.loadGISData();
            console.log('GIS data loaded successfully');
        } catch (error) {
            console.error('Error loading GIS data:', error);
        }
    }

    setupEventListeners() {
        // Mode selection
        document.querySelectorAll('input[name="sim-mode"]').forEach(radio => {
            radio.addEventListener('change', (e) => {
                this.switchMode(e.target.value);
            });
        });

        // Location search
        document.getElementById('search-location').addEventListener('click', async () => {
            const query = document.getElementById('location-search').value.trim();
            if (query) {
                await this.searchAndLoadLocation(query);
            }
        });

        // Enter key for location search
        document.getElementById('location-search').addEventListener('keypress', async (e) => {
            if (e.key === 'Enter') {
                const query = e.target.value.trim();
                if (query) {
                    await this.searchAndLoadLocation(query);
                }
            }
        });

        // Use current location
        document.getElementById('use-current-location').addEventListener('click', () => {
            this.loadCurrentLocationData();
        });

        // Control buttons
        document.getElementById('start-btn').addEventListener('click', () => {
            this.simulation.start();
        });

        document.getElementById('pause-btn').addEventListener('click', () => {
            this.simulation.pause();
        });

        document.getElementById('reset-btn').addEventListener('click', () => {
            this.simulation.reset();
        });

        // GIS data loading buttons
        document.getElementById('load-buildings').addEventListener('click', async () => {
            await this.loadGISDataForCurrentView();
        });

        document.getElementById('load-paths').addEventListener('click', async () => {
            await this.simulation.loadGISData();
        });

        // Parameter controls
        this.setupParameterControls();

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            this.handleKeyboardShortcuts(e);
        });

        // Window resize
        window.addEventListener('resize', () => {
            this.handleResize();
        });

        this.handleResize();
    }

    setupParameterControls() {
        // Pedestrian count
        const pedestrianCountSlider = document.getElementById('pedestrian-count');
        const pedestrianCountValue = document.getElementById('pedestrian-count-value');

        pedestrianCountSlider.addEventListener('input', (e) => {
            const value = parseInt(e.target.value);
            pedestrianCountValue.textContent = value;
            this.simulation.setPedestrianCount(value);
        });

        // Speed
        const speedSlider = document.getElementById('speed');
        const speedValue = document.getElementById('speed-value');

        speedSlider.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            speedValue.textContent = value.toFixed(1);
            this.simulation.setGlobalSpeed(value);
        });

        // Destination spread
        const destinationSpreadSlider = document.getElementById('destination-spread');
        const destinationSpreadValue = document.getElementById('destination-spread-value');

        destinationSpreadSlider.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            destinationSpreadValue.textContent = value.toFixed(1);
            this.simulation.setDestinationSpread(value);
        });

        // Simulation scale
        const simulationScaleSlider = document.getElementById('simulation-scale');
        const simulationScaleValue = document.getElementById('simulation-scale-value');

        simulationScaleSlider.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            simulationScaleValue.textContent = value.toFixed(1);
            this.simulation.setSimulationScale(value);
        });
    }

    async searchAndLoadLocation(query) {
        try {
            const locations = await osmLoader.searchLocation(query);

            if (locations.length === 0) {
                alert('Location not found. Please try a different search term.');
                return;
            }

            // Use the first result
            const location = locations[0];
            console.log('Found location:', location);

            // Set map view to the found location
            this.map.setView([location.lat, location.lng], 16);

            // If bounds are available, fit to bounds
            if (location.bounds) {
                const bounds = L.latLngBounds(
                    [location.bounds.south, location.bounds.west],
                    [location.bounds.north, location.bounds.east]
                );
                this.map.fitBounds(bounds);
            }

            // Load GIS data for new location
            await this.loadGISDataForCurrentView();

            // Update location input field
            document.getElementById('location-search').value = location.name;

        } catch (error) {
            console.error('Error searching for location:', error);
            alert('Error searching for location. Please check your connection and try again.');
        }
    }

    switchMode(mode) {
        this.currentMode = mode;

        const mapContainer = document.querySelector('.map-container');
        const canvasElement = document.getElementById('simulation-canvas');

        if (mode === 'canvas') {
            // Switch to canvas mode
            mapContainer.style.display = 'none';
            canvasElement.style.display = 'block';

            // Initialize canvas simulation if not already done
            if (!this.canvasSimulation) {
                this.canvasSimulation = new PedestrianSimulation(canvasElement);
                this.canvasSimulation.draw();
            }

            // Update mode indicators
            document.getElementById('canvas-mode').classList.add('active');
            document.getElementById('map-mode').classList.remove('active');

        } else {
            // Switch to map mode
            mapContainer.style.display = 'block';
            canvasElement.style.display = 'none';

            // Refresh map in case of layout changes
            setTimeout(() => {
                this.map.invalidateSize();
            }, 100);

            // Update mode indicators
            document.getElementById('map-mode').classList.add('active');
            document.getElementById('canvas-mode').classList.remove('active');
        }
    }

    handleKeyboardShortcuts(e) {
        switch(e.code) {
            case 'Space':
                e.preventDefault();
                if (this.getCurrentSimulation().isRunning) {
                    this.getCurrentSimulation().pause();
                } else {
                    this.getCurrentSimulation().start();
                }
                break;
            case 'KeyR':
                e.preventDefault();
                this.getCurrentSimulation().reset();
                break;
            case 'KeyL':
                e.preventDefault();
                this.loadGISDataForCurrentView();
                break;
            case 'KeyM':
                e.preventDefault();
                // Toggle between map and canvas modes
                const newMode = this.currentMode === 'map' ? 'canvas' : 'map';
                document.getElementById(newMode === 'map' ? 'map-radio' : 'canvas-radio').checked = true;
                this.switchMode(newMode);
                break;
        }
    }

    getCurrentSimulation() {
        return this.currentMode === 'map' ? this.simulation : this.canvasSimulation;
    }

    handleResize() {
        if (this.map) {
            setTimeout(() => {
                this.map.invalidateSize();
                this.simulation.resizeCanvas();
            }, 100);
        }

        // Handle responsive behavior
        const mapElement = document.getElementById('map');
        const controlsPanel = document.querySelector('.controls-panel');

        if (window.innerWidth <= 768) {
            // Mobile view
            mapElement.style.width = '100%';
            mapElement.style.height = '400px';
            controlsPanel.style.width = '100%';
        } else {
            // Desktop view
            mapElement.style.width = '800px';
            mapElement.style.height = '600px';
            controlsPanel.style.width = '300px';
        }
    }

    // Analytics and export functions
    exportSimulationData() {
        const analytics = this.simulation.getAnalytics();
        const dataBlob = new Blob([JSON.stringify(analytics, null, 2)], {
            type: 'application/json'
        });

        const url = URL.createObjectURL(dataBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `pedestrian-simulation-${new Date().toISOString().slice(0, 19)}.json`;
        link.click();

        URL.revokeObjectURL(url);
    }

    // Preset locations for quick testing
    loadPresetLocation(presetName) {
        const presets = {
            'times-square': { lat: 40.7580, lng: -73.9855, zoom: 18 },
            'central-park': { lat: 40.7829, lng: -73.9654, zoom: 16 },
            'brooklyn-bridge': { lat: 40.7061, lng: -73.9969, zoom: 17 },
            'boston-common': { lat: 42.3551, lng: -71.0656, zoom: 17 },
            'union-square-sf': { lat: 37.7879, lng: -122.4075, zoom: 17 }
        };

        const preset = presets[presetName];
        if (preset) {
            this.map.setView([preset.lat, preset.lng], preset.zoom);
            this.loadGISDataForCurrentView();
        }
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    const app = new GISSimulationApp();

    // Make app globally available for debugging
    window.gisApp = app;

    console.log('GIS-Enhanced Pedestrian Flow Simulator initialized!');
    console.log('Controls:');
    console.log('  - Space: Start/Pause simulation');
    console.log('  - R: Reset simulation');
    console.log('  - L: Load GIS data for current view');
    console.log('  - M: Toggle between map and canvas modes');
    console.log('  - Click on map: Add temporary destination');
    console.log('');
    console.log('Available preset locations:');
    console.log('  - app.loadPresetLocation("times-square")');
    console.log('  - app.loadPresetLocation("central-park")');
    console.log('  - app.loadPresetLocation("brooklyn-bridge")');
    console.log('  - app.loadPresetLocation("boston-common")');
    console.log('  - app.loadPresetLocation("union-square-sf")');
});