// GIS-enhanced Pedestrian Flow Simulation

class GISPedestrianSimulation {
    constructor(map, overlayCanvas) {
        this.map = map;
        this.canvas = overlayCanvas;
        this.ctx = overlayCanvas.getContext('2d');

        this.pedestrians = [];
        this.buildings = [];
        this.pathways = [];
        this.pois = [];

        this.isRunning = false;
        this.lastTime = 0;
        this.animationId = null;

        // Simulation parameters
        this.pedestrianCount = 50;
        this.globalSpeed = 1.0;
        this.destinationSpread = 0.5;
        this.simulationScale = 1.0;

        // GIS data status
        this.buildingsLoaded = false;
        this.pathwaysLoaded = false;
        this.poisLoaded = false;

        // Setup event listeners
        this.setupMapEvents();
        this.resizeCanvas();
    }

    setupMapEvents() {
        // Redraw when map moves or zooms
        this.map.on('moveend zoomend', () => {
            this.resizeCanvas();
            if (!this.isRunning) {
                this.draw();
            }
        });

        // Handle clicks on map
        this.map.on('click', (e) => {
            this.addTemporaryDestination(e.latlng.lat, e.latlng.lng);
        });
    }

    resizeCanvas() {
        const mapSize = this.map.getSize();
        this.canvas.width = mapSize.x;
        this.canvas.height = mapSize.y;
    }

    // Load GIS data for current map bounds
    async loadGISData() {
        const bounds = GISUtils.getBounds(this.map);
        const osmBounds = {
            south: bounds.minLat,
            west: bounds.minLng,
            north: bounds.maxLat,
            east: bounds.maxLng
        };

        try {
            // Load buildings
            console.log('Loading buildings...');
            this.buildings = await osmLoader.loadBuildings(osmBounds);
            this.buildingsLoaded = true;
            document.getElementById('buildings-count').textContent = this.buildings.length;

            // Load pathways
            console.log('Loading pathways...');
            this.pathways = await osmLoader.loadPathways(osmBounds);
            this.pathwaysLoaded = true;
            document.getElementById('paths-count').textContent = this.pathways.length;

            // Load POIs
            console.log('Loading POIs...');
            this.pois = await osmLoader.loadPOIs(osmBounds);
            this.poisLoaded = true;
            document.getElementById('pois-count').textContent = this.pois.length;

            // Visualize loaded data on map
            this.visualizeGISData();

            // Reinitialize pedestrians with new data
            if (this.pedestrians.length > 0) {
                this.initializePedestrians();
            }

        } catch (error) {
            console.error('Error loading GIS data:', error);
        }
    }

    visualizeGISData() {
        // Clear existing GIS layers
        this.map.eachLayer((layer) => {
            if (layer.options && layer.options.gisLayer) {
                this.map.removeLayer(layer);
            }
        });

        // Add buildings as polygons
        this.buildings.forEach(building => {
            const polygon = L.polygon(
                building.coordinates.map(coord => [coord.lat, coord.lng]),
                {
                    color: '#34495e',
                    fillColor: '#34495e',
                    fillOpacity: 0.3,
                    weight: 1,
                    gisLayer: true
                }
            ).addTo(this.map);

            polygon.bindPopup(`
                <strong>Building</strong><br>
                Type: ${building.properties.building}<br>
                Height: ${building.properties.height}m<br>
                Area: ${building.area.toFixed(2)} sq units
            `);
        });

        // Add pathways as lines
        this.pathways.forEach(pathway => {
            const polyline = L.polyline(
                pathway.coordinates.map(coord => [coord.lat, coord.lng]),
                {
                    color: '#f39c12',
                    weight: Math.max(2, pathway.properties.width || 2),
                    opacity: 0.7,
                    gisLayer: true
                }
            ).addTo(this.map);

            polyline.bindPopup(`
                <strong>Pathway</strong><br>
                Type: ${pathway.properties.highway}<br>
                Surface: ${pathway.properties.surface}<br>
                Length: ${pathway.length.toFixed(1)}m
            `);
        });

        // Add POIs as markers
        this.pois.forEach(poi => {
            const marker = L.circleMarker([poi.lat, poi.lng], {
                radius: 6,
                fillColor: this.getPOIColor(poi.properties.category),
                color: '#fff',
                weight: 2,
                fillOpacity: 0.8,
                gisLayer: true
            }).addTo(this.map);

            marker.bindPopup(`
                <strong>${poi.properties.name}</strong><br>
                Category: ${poi.properties.category}<br>
                Type: ${poi.properties.amenity || poi.properties.shop || poi.properties.tourism || 'Other'}
            `);
        });
    }

    getPOIColor(category) {
        const colors = {
            transport: '#3498db',
            food: '#e74c3c',
            shopping: '#9b59b6',
            services: '#2ecc71',
            tourism: '#f39c12',
            other: '#95a5a6'
        };
        return colors[category] || colors.other;
    }

    initializePedestrians() {
        this.pedestrians = [];
        const bounds = GISUtils.getBounds(this.map);

        for (let i = 0; i < this.pedestrianCount; i++) {
            let lat, lng;
            let attempts = 0;

            // Try to spawn pedestrians near pathways if available
            if (this.pathways.length > 0 && Math.random() < 0.7) {
                const randomPathway = this.pathways[Math.floor(Math.random() * this.pathways.length)];
                const randomPoint = randomPathway.coordinates[
                    Math.floor(Math.random() * randomPathway.coordinates.length)
                ];

                // Add some randomness around the pathway point
                const offsetDistance = Math.random() * 20; // Within 20 meters
                const offsetBearing = Math.random() * 360;
                const offset = GISUtils.movePoint(randomPoint.lat, randomPoint.lng, offsetDistance, offsetBearing);

                lat = offset.lat;
                lng = offset.lng;
            } else {
                // Random spawn within map bounds
                do {
                    lat = bounds.minLat + Math.random() * (bounds.maxLat - bounds.minLat);
                    lng = bounds.minLng + Math.random() * (bounds.maxLng - bounds.minLng);
                    attempts++;
                } while (this.isPositionInBuilding(lat, lng) && attempts < 50);
            }

            // Select a destination
            const destination = this.selectDestination();

            const pedestrian = new GISPedestrian(lat, lng, destination, i, this.map);

            // Generate a path if we have pathway data
            if (this.pathwaysLoaded && Math.random() < 0.8) {
                const path = this.generatePath(lat, lng, destination.lat, destination.lng);
                if (path.length > 0) {
                    pedestrian.setPath(path);
                }
            }

            this.pedestrians.push(pedestrian);
        }
    }

    selectDestination() {
        // Use POIs as destinations if available
        if (this.pois.length > 0 && Math.random() < this.destinationSpread) {
            const randomPOI = this.pois[Math.floor(Math.random() * this.pois.length)];
            return { lat: randomPOI.lat, lng: randomPOI.lng, name: randomPOI.properties.name };
        }

        // Otherwise, use random points within bounds
        const bounds = GISUtils.getBounds(this.map);
        let lat, lng;
        let attempts = 0;

        do {
            lat = bounds.minLat + Math.random() * (bounds.maxLat - bounds.minLat);
            lng = bounds.minLng + Math.random() * (bounds.maxLng - bounds.minLng);
            attempts++;
        } while (this.isPositionInBuilding(lat, lng) && attempts < 50);

        return { lat, lng, name: 'Random Destination' };
    }

    isPositionInBuilding(lat, lng) {
        for (let building of this.buildings) {
            if (GISUtils.pointInPolygon(lat, lng, building.coordinates)) {
                return true;
            }
        }
        return false;
    }

    generatePath(startLat, startLng, endLat, endLng) {
        // Simple pathfinding: find nearby pathways and create a route
        // This is a simplified version - a full implementation would use A* or similar

        const waypoints = [];
        const maxWaypoints = 5;

        // Find pathways near start and end points
        const nearStartPathways = this.findNearbyPathways(startLat, startLng, 100);
        const nearEndPathways = this.findNearbyPathways(endLat, endLng, 100);

        if (nearStartPathways.length === 0 || nearEndPathways.length === 0) {
            return []; // No nearby pathways, use direct path
        }

        // Simple approach: connect to nearest pathway, follow it, then head to destination
        const startPathway = nearStartPathways[0];
        const endPathway = nearEndPathways[0];

        // Add waypoints along the pathway
        const pathCoords = startPathway.coordinates;
        const step = Math.max(1, Math.floor(pathCoords.length / maxWaypoints));

        for (let i = 0; i < pathCoords.length; i += step) {
            waypoints.push(pathCoords[i]);
        }

        return waypoints;
    }

    findNearbyPathways(lat, lng, radiusMeters) {
        return this.pathways.filter(pathway => {
            // Check if any point of the pathway is within radius
            return pathway.coordinates.some(coord => {
                const distance = GISUtils.distanceInMeters(lat, lng, coord.lat, coord.lng);
                return distance <= radiusMeters;
            });
        }).sort((a, b) => {
            // Sort by distance to closest point
            const distA = Math.min(...a.coordinates.map(coord =>
                GISUtils.distanceInMeters(lat, lng, coord.lat, coord.lng)
            ));
            const distB = Math.min(...b.coordinates.map(coord =>
                GISUtils.distanceInMeters(lat, lng, coord.lat, coord.lng)
            ));
            return distA - distB;
        });
    }

    addTemporaryDestination(lat, lng) {
        // Add a temporary destination marker
        const marker = L.circleMarker([lat, lng], {
            radius: 8,
            fillColor: '#e74c3c',
            color: '#fff',
            weight: 2,
            fillOpacity: 0.9,
            gisLayer: true
        }).addTo(this.map);

        marker.bindPopup('Temporary Destination');

        // Remove after 10 seconds
        setTimeout(() => {
            this.map.removeLayer(marker);
        }, 10000);

        // Direct some pedestrians to this new destination
        const nearbyPedestrians = this.pedestrians
            .filter(p => !p.reached && Math.random() < 0.3)
            .slice(0, 5);

        nearbyPedestrians.forEach(pedestrian => {
            pedestrian.destination = { lat, lng, name: 'Temporary Destination' };
            pedestrian.reached = false;
            pedestrian.currentPath = [];
            pedestrian.pathIndex = 0;
        });
    }

    update(deltaTime) {
        if (!this.isRunning) return;

        // Update all pedestrians
        for (let pedestrian of this.pedestrians) {
            pedestrian.update(this.pedestrians, this.buildings, this.pathways, deltaTime, this.globalSpeed);
        }

        // Remove pedestrians that are out of bounds
        this.pedestrians = this.pedestrians.filter(p => p.isInBounds(this.map));

        this.updateStatistics();
    }

    updateStatistics() {
        const activePedestrians = this.pedestrians.filter(p => !p.reached);
        const speeds = activePedestrians.map(p => p.getSpeedMPS());
        const avgSpeed = speeds.length > 0 ? speeds.reduce((a, b) => a + b, 0) / speeds.length : 0;

        // Calculate congestion based on proximity
        let congestionLevel = 'Low';
        let totalProximity = 0;
        let proximityCount = 0;

        for (let i = 0; i < activePedestrians.length; i++) {
            for (let j = i + 1; j < activePedestrians.length; j++) {
                const p1 = activePedestrians[i];
                const p2 = activePedestrians[j];
                const distance = GISUtils.distanceInMeters(p1.lat, p1.lng, p2.lat, p2.lng);

                if (distance < 5) {
                    totalProximity += (5 - distance) / 5;
                    proximityCount++;
                }
            }
        }

        const avgProximity = proximityCount > 0 ? totalProximity / proximityCount : 0;

        if (avgProximity > 0.7) {
            congestionLevel = 'High';
        } else if (avgProximity > 0.3) {
            congestionLevel = 'Medium';
        }

        // Update UI
        document.getElementById('active-count').textContent = activePedestrians.length;
        document.getElementById('avg-speed').textContent = (avgSpeed * 3.6).toFixed(1) + ' km/h'; // Convert m/s to km/h
        document.getElementById('congestion').textContent = congestionLevel;

        // Update map center display
        const center = this.map.getCenter();
        document.getElementById('map-center').textContent =
            `${center.lat.toFixed(4)}, ${center.lng.toFixed(4)}`;
    }

    draw() {
        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw all pedestrians
        for (let pedestrian of this.pedestrians) {
            pedestrian.draw(this.ctx, this.map);
        }
    }

    start() {
        this.isRunning = true;
        this.lastTime = performance.now();
        this.animate();
    }

    pause() {
        this.isRunning = false;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
    }

    reset() {
        this.pause();
        this.initializePedestrians();
        this.draw();
    }

    animate() {
        if (!this.isRunning) return;

        const currentTime = performance.now();
        const deltaTime = Math.min((currentTime - this.lastTime) / 1000, 0.016);
        this.lastTime = currentTime;

        this.update(deltaTime);
        this.draw();

        this.animationId = requestAnimationFrame(() => this.animate());
    }

    // Parameter setters
    setPedestrianCount(count) {
        this.pedestrianCount = count;
        if (this.pedestrians.length > 0) {
            this.reset();
        }
    }

    setGlobalSpeed(speed) {
        this.globalSpeed = speed;
    }

    setDestinationSpread(spread) {
        this.destinationSpread = spread;
    }

    setSimulationScale(scale) {
        this.simulationScale = scale;
        // Update pedestrian properties based on scale
        this.pedestrians.forEach(pedestrian => {
            pedestrian.radiusMeters *= scale;
            pedestrian.personalSpaceMeters *= scale;
        });
    }

    // Get simulation statistics for analysis
    getAnalytics() {
        const activePedestrians = this.pedestrians.filter(p => !p.reached);

        return {
            totalPedestrians: this.pedestrians.length,
            activePedestrians: activePedestrians.length,
            averageSpeed: activePedestrians.length > 0 ?
                activePedestrians.reduce((sum, p) => sum + p.getSpeedMPS(), 0) / activePedestrians.length : 0,
            buildingsCount: this.buildings.length,
            pathwaysCount: this.pathways.length,
            poisCount: this.pois.length,
            mapBounds: GISUtils.getBounds(this.map)
        };
    }
}