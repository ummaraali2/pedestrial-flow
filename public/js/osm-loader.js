// OpenStreetMap data loader and processor

class OSMLoader {
    constructor() {
        this.cache = new Map();
        this.baseURL = 'https://overpass-api.de/api/interpreter';
        this.nominatimURL = 'https://nominatim.openstreetmap.org/search';
    }

    // Search for a location by name
    async searchLocation(query) {
        try {
            const response = await fetch(`${this.nominatimURL}?format=json&q=${encodeURIComponent(query)}&limit=5`);
            const data = await response.json();

            return data.map(result => ({
                name: result.display_name,
                lat: parseFloat(result.lat),
                lng: parseFloat(result.lon),
                bounds: result.boundingbox ? {
                    south: parseFloat(result.boundingbox[0]),
                    north: parseFloat(result.boundingbox[1]),
                    west: parseFloat(result.boundingbox[2]),
                    east: parseFloat(result.boundingbox[3])
                } : null,
                type: result.type,
                importance: result.importance
            }));
        } catch (error) {
            console.error('Error searching location:', error);
            return [];
        }
    }

    // Load building footprints from OpenStreetMap
    async loadBuildings(bounds, maxResults = 1000) {
        const cacheKey = `buildings_${bounds.south}_${bounds.west}_${bounds.north}_${bounds.east}`;

        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }

        const query = `
            [out:json][timeout:25];
            (
                way["building"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
                relation["building"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
            );
            out geom;
        `;

        try {
            const response = await fetch(this.baseURL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: `data=${encodeURIComponent(query)}`
            });

            const data = await response.json();
            const buildings = this.processBuildings(data.elements);

            this.cache.set(cacheKey, buildings);
            return buildings;
        } catch (error) {
            console.error('Error loading buildings:', error);
            return [];
        }
    }

    // Load pedestrian pathways (footways, sidewalks, crossings)
    async loadPathways(bounds) {
        const cacheKey = `pathways_${bounds.south}_${bounds.west}_${bounds.north}_${bounds.east}`;

        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }

        const query = `
            [out:json][timeout:25];
            (
                way["highway"~"^(footway|pedestrian|steps|path|cycleway)$"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
                way["highway"]["sidewalk"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
                way["foot"="yes"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
                way["crossing"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
            );
            out geom;
        `;

        try {
            const response = await fetch(this.baseURL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: `data=${encodeURIComponent(query)}`
            });

            const data = await response.json();
            const pathways = this.processPathways(data.elements);

            this.cache.set(cacheKey, pathways);
            return pathways;
        } catch (error) {
            console.error('Error loading pathways:', error);
            return [];
        }
    }

    // Load points of interest (destinations)
    async loadPOIs(bounds) {
        const cacheKey = `pois_${bounds.south}_${bounds.west}_${bounds.north}_${bounds.east}`;

        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }

        const query = `
            [out:json][timeout:25];
            (
                node["amenity"~"^(restaurant|cafe|shop|bank|hospital|school|university|library|cinema|theatre)$"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
                node["shop"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
                node["tourism"~"^(attraction|museum|hotel)$"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
                node["public_transport"~"^(station|stop_position)$"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
                way["amenity"~"^(restaurant|cafe|shop|bank|hospital|school|university|library|cinema|theatre)$"](${bounds.south},${bounds.west},${bounds.north},${bounds.east});
            );
            out center;
        `;

        try {
            const response = await fetch(this.baseURL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: `data=${encodeURIComponent(query)}`
            });

            const data = await response.json();
            const pois = this.processPOIs(data.elements);

            this.cache.set(cacheKey, pois);
            return pois;
        } catch (error) {
            console.error('Error loading POIs:', error);
            return [];
        }
    }

    // Process building data from OSM response
    processBuildings(elements) {
        return elements
            .filter(element => element.type === 'way' && element.geometry)
            .map(way => {
                const coords = way.geometry.map(node => ({ lat: node.lat, lng: node.lon }));

                return {
                    id: way.id,
                    type: 'building',
                    coordinates: coords,
                    properties: {
                        building: way.tags.building || 'yes',
                        height: way.tags.height || way.tags['building:levels'] ?
                                parseInt(way.tags['building:levels']) * 3 : 10,
                        name: way.tags.name || null,
                        amenity: way.tags.amenity || null
                    },
                    bounds: this.calculateBounds(coords),
                    center: this.calculateCenter(coords),
                    area: this.calculateArea(coords)
                };
            });
    }

    // Process pathway data from OSM response
    processPathways(elements) {
        return elements
            .filter(element => element.type === 'way' && element.geometry)
            .map(way => {
                const coords = way.geometry.map(node => ({ lat: node.lat, lng: node.lon }));

                return {
                    id: way.id,
                    type: 'pathway',
                    coordinates: coords,
                    properties: {
                        highway: way.tags.highway || 'footway',
                        surface: way.tags.surface || 'unknown',
                        width: way.tags.width ? parseFloat(way.tags.width) : 2.0,
                        lit: way.tags.lit === 'yes',
                        wheelchair: way.tags.wheelchair || null,
                        name: way.tags.name || null
                    },
                    length: this.calculatePathLength(coords)
                };
            });
    }

    // Process POI data from OSM response
    processPOIs(elements) {
        return elements.map(element => {
            const lat = element.lat || (element.center && element.center.lat);
            const lng = element.lon || (element.center && element.center.lon);

            return {
                id: element.id,
                type: 'poi',
                lat: lat,
                lng: lng,
                properties: {
                    amenity: element.tags.amenity || null,
                    shop: element.tags.shop || null,
                    tourism: element.tags.tourism || null,
                    transport: element.tags.public_transport || null,
                    name: element.tags.name || 'Unnamed POI',
                    category: this.categorizePOI(element.tags)
                }
            };
        }).filter(poi => poi.lat && poi.lng);
    }

    // Categorize POI for destination assignment
    categorizePOI(tags) {
        if (tags.public_transport) return 'transport';
        if (tags.amenity === 'restaurant' || tags.amenity === 'cafe') return 'food';
        if (tags.shop) return 'shopping';
        if (tags.amenity === 'hospital' || tags.amenity === 'school') return 'services';
        if (tags.tourism) return 'tourism';
        return 'other';
    }

    // Calculate bounding box for coordinates
    calculateBounds(coords) {
        const lats = coords.map(c => c.lat);
        const lngs = coords.map(c => c.lng);

        return {
            north: Math.max(...lats),
            south: Math.min(...lats),
            east: Math.max(...lngs),
            west: Math.min(...lngs)
        };
    }

    // Calculate center point of coordinates
    calculateCenter(coords) {
        const sumLat = coords.reduce((sum, c) => sum + c.lat, 0);
        const sumLng = coords.reduce((sum, c) => sum + c.lng, 0);

        return {
            lat: sumLat / coords.length,
            lng: sumLng / coords.length
        };
    }

    // Calculate approximate area of polygon (simplified)
    calculateArea(coords) {
        if (coords.length < 3) return 0;

        let area = 0;
        for (let i = 0; i < coords.length; i++) {
            const j = (i + 1) % coords.length;
            area += coords[i].lng * coords[j].lat;
            area -= coords[j].lng * coords[i].lat;
        }
        return Math.abs(area) / 2;
    }

    // Calculate path length in meters
    calculatePathLength(coords) {
        let length = 0;
        for (let i = 0; i < coords.length - 1; i++) {
            length += GISUtils.distanceInMeters(
                coords[i].lat, coords[i].lng,
                coords[i + 1].lat, coords[i + 1].lng
            );
        }
        return length;
    }

    // Clear cache
    clearCache() {
        this.cache.clear();
    }

    // Get cache statistics
    getCacheStats() {
        return {
            size: this.cache.size,
            keys: Array.from(this.cache.keys())
        };
    }
}

// Global OSM loader instance
const osmLoader = new OSMLoader();

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { OSMLoader, osmLoader };
}