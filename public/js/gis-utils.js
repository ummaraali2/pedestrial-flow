// GIS Utility functions for coordinate transformations and geospatial calculations

class GISUtils {
    static EARTH_RADIUS = 6371000; // Earth's radius in meters

    // Convert latitude/longitude to screen coordinates
    static latLngToScreen(lat, lng, map) {
        const point = map.latLngToContainerPoint([lat, lng]);
        return { x: point.x, y: point.y };
    }

    // Convert screen coordinates to latitude/longitude
    static screenToLatLng(x, y, map) {
        const latLng = map.containerPointToLatLng([x, y]);
        return { lat: latLng.lat, lng: latLng.lng };
    }

    // Calculate distance between two points in meters (Haversine formula)
    static distanceInMeters(lat1, lng1, lat2, lng2) {
        const dLat = this.toRadians(lat2 - lat1);
        const dLng = this.toRadians(lng2 - lng1);

        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                  Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) *
                  Math.sin(dLng / 2) * Math.sin(dLng / 2);

        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return this.EARTH_RADIUS * c;
    }

    // Calculate bearing between two points
    static bearing(lat1, lng1, lat2, lng2) {
        const dLng = this.toRadians(lng2 - lng1);
        const lat1Rad = this.toRadians(lat1);
        const lat2Rad = this.toRadians(lat2);

        const y = Math.sin(dLng) * Math.cos(lat2Rad);
        const x = Math.cos(lat1Rad) * Math.sin(lat2Rad) -
                  Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLng);

        return this.toDegrees(Math.atan2(y, x));
    }

    // Move a point by distance and bearing
    static movePoint(lat, lng, distanceMeters, bearingDegrees) {
        const bearingRad = this.toRadians(bearingDegrees);
        const latRad = this.toRadians(lat);
        const lngRad = this.toRadians(lng);

        const angularDistance = distanceMeters / this.EARTH_RADIUS;

        const newLatRad = Math.asin(
            Math.sin(latRad) * Math.cos(angularDistance) +
            Math.cos(latRad) * Math.sin(angularDistance) * Math.cos(bearingRad)
        );

        const newLngRad = lngRad + Math.atan2(
            Math.sin(bearingRad) * Math.sin(angularDistance) * Math.cos(latRad),
            Math.cos(angularDistance) - Math.sin(latRad) * Math.sin(newLatRad)
        );

        return {
            lat: this.toDegrees(newLatRad),
            lng: this.toDegrees(newLngRad)
        };
    }

    // Get bounding box around a center point
    static getBoundingBox(centerLat, centerLng, radiusMeters) {
        const north = this.movePoint(centerLat, centerLng, radiusMeters, 0);
        const south = this.movePoint(centerLat, centerLng, radiusMeters, 180);
        const east = this.movePoint(centerLat, centerLng, radiusMeters, 90);
        const west = this.movePoint(centerLat, centerLng, radiusMeters, 270);

        return {
            north: north.lat,
            south: south.lat,
            east: east.lng,
            west: west.lng
        };
    }

    // Check if a point is inside a polygon
    static pointInPolygon(lat, lng, polygon) {
        const x = lng;
        const y = lat;
        let inside = false;

        for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            const xi = polygon[i].lng || polygon[i][1];
            const yi = polygon[i].lat || polygon[i][0];
            const xj = polygon[j].lng || polygon[j][1];
            const yj = polygon[j].lat || polygon[j][0];

            if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) {
                inside = !inside;
            }
        }

        return inside;
    }

    // Convert meters to screen pixels based on current map zoom
    static metersToPixels(meters, lat, zoom) {
        const metersPerPixel = (156543.03392 * Math.cos(this.toRadians(lat))) / Math.pow(2, zoom);
        return meters / metersPerPixel;
    }

    // Convert screen pixels to meters based on current map zoom
    static pixelsToMeters(pixels, lat, zoom) {
        const metersPerPixel = (156543.03392 * Math.cos(this.toRadians(lat))) / Math.pow(2, zoom);
        return pixels * metersPerPixel;
    }

    // Interpolate between two geographic points
    static interpolateLatLng(lat1, lng1, lat2, lng2, fraction) {
        const lat = lat1 + (lat2 - lat1) * fraction;
        const lng = lng1 + (lng2 - lng1) * fraction;
        return { lat, lng };
    }

    // Simplify a path (Douglas-Peucker algorithm)
    static simplifyPath(points, tolerance = 0.0001) {
        if (points.length <= 2) return points;

        // Find the point with the maximum distance from line
        let maxDistance = 0;
        let maxIndex = 0;

        const start = points[0];
        const end = points[points.length - 1];

        for (let i = 1; i < points.length - 1; i++) {
            const distance = this.pointToLineDistance(points[i], start, end);
            if (distance > maxDistance) {
                maxDistance = distance;
                maxIndex = i;
            }
        }

        // If max distance is greater than tolerance, recursively simplify
        if (maxDistance > tolerance) {
            const leftPoints = this.simplifyPath(points.slice(0, maxIndex + 1), tolerance);
            const rightPoints = this.simplifyPath(points.slice(maxIndex), tolerance);

            return leftPoints.slice(0, -1).concat(rightPoints);
        } else {
            return [start, end];
        }
    }

    // Calculate distance from point to line segment
    static pointToLineDistance(point, lineStart, lineEnd) {
        const A = point.lng - lineStart.lng;
        const B = point.lat - lineStart.lat;
        const C = lineEnd.lng - lineStart.lng;
        const D = lineEnd.lat - lineStart.lat;

        const dot = A * C + B * D;
        const lenSq = C * C + D * D;
        let param = -1;

        if (lenSq !== 0) {
            param = dot / lenSq;
        }

        let xx, yy;

        if (param < 0) {
            xx = lineStart.lng;
            yy = lineStart.lat;
        } else if (param > 1) {
            xx = lineEnd.lng;
            yy = lineEnd.lat;
        } else {
            xx = lineStart.lng + param * C;
            yy = lineStart.lat + param * D;
        }

        const dx = point.lng - xx;
        const dy = point.lat - yy;
        return Math.sqrt(dx * dx + dy * dy);
    }

    // Helper functions
    static toRadians(degrees) {
        return degrees * (Math.PI / 180);
    }

    static toDegrees(radians) {
        return radians * (180 / Math.PI);
    }

    // Normalize angle to 0-360 degrees
    static normalizeAngle(angle) {
        return ((angle % 360) + 360) % 360;
    }

    // Get map bounds as GeoJSON bbox
    static getBounds(map) {
        const bounds = map.getBounds();
        return {
            minLat: bounds.getSouth(),
            minLng: bounds.getWest(),
            maxLat: bounds.getNorth(),
            maxLng: bounds.getEast()
        };
    }
}

// Coordinate system transformations
class CoordinateTransform {
    constructor() {
        this.transformations = new Map();
    }

    // Add a transformation between two coordinate systems
    addTransformation(fromSystem, toSystem, transformFn) {
        const key = `${fromSystem}_to_${toSystem}`;
        this.transformations.set(key, transformFn);
    }

    // Transform coordinates between systems
    transform(coords, fromSystem, toSystem) {
        if (fromSystem === toSystem) return coords;

        const key = `${fromSystem}_to_${toSystem}`;
        const transformFn = this.transformations.get(key);

        if (!transformFn) {
            throw new Error(`No transformation available from ${fromSystem} to ${toSystem}`);
        }

        return transformFn(coords);
    }
}

// Create a global coordinate transformer instance
const coordTransform = new CoordinateTransform();

// Add common transformations
coordTransform.addTransformation('wgs84', 'screen', (coords) => {
    // This will be set by the map instance
    if (window.gisMap) {
        return GISUtils.latLngToScreen(coords.lat, coords.lng, window.gisMap);
    }
    return coords;
});

coordTransform.addTransformation('screen', 'wgs84', (coords) => {
    if (window.gisMap) {
        return GISUtils.screenToLatLng(coords.x, coords.y, window.gisMap);
    }
    return coords;
});

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { GISUtils, CoordinateTransform, coordTransform };
}