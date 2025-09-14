// GIS-enabled Pedestrian class that works with real-world coordinates

class GISPedestrian {
    constructor(lat, lng, destination, id, map) {
        this.id = id;
        this.lat = lat;
        this.lng = lng;
        this.destination = destination; // Can be lat/lng or screen coordinates
        this.map = map;

        // Movement properties
        this.velocity = { lat: 0, lng: 0 }; // Velocity in geographic coordinates
        this.maxSpeedMPS = 1.5; // Maximum speed in meters per second
        this.radiusMeters = 0.75; // Pedestrian radius in meters
        this.color = '#3498db';
        this.reached = false;

        // Agent-based properties
        this.personalSpaceMeters = 2.0; // Personal space in meters
        this.visionRadiusMeters = 5.0; // Vision radius in meters
        this.avoidanceForce = 0.8;
        this.attractionForce = 0.5;

        // GIS-specific properties
        this.currentPath = []; // Waypoints to destination
        this.pathIndex = 0;
        this.isOnPath = false;
        this.preferredPathways = true; // Prefer to walk on designated pathways

        // Calculate initial direction towards destination
        this.updateDirection();
    }

    updateDirection() {
        if (this.reached) return;

        let targetLat, targetLng;

        // Check if we have a path to follow
        if (this.currentPath.length > 0 && this.pathIndex < this.currentPath.length) {
            const waypoint = this.currentPath[this.pathIndex];
            targetLat = waypoint.lat;
            targetLng = waypoint.lng;

            // Check if we've reached this waypoint
            const distanceToWaypoint = GISUtils.distanceInMeters(
                this.lat, this.lng, targetLat, targetLng
            );

            if (distanceToWaypoint < this.radiusMeters) {
                this.pathIndex++;
                if (this.pathIndex >= this.currentPath.length) {
                    // Reached end of path, head to final destination
                    targetLat = this.destination.lat;
                    targetLng = this.destination.lng;
                } else {
                    return; // Move to next waypoint on next update
                }
            }
        } else {
            // Direct path to destination
            targetLat = this.destination.lat;
            targetLng = this.destination.lng;
        }

        const distance = GISUtils.distanceInMeters(this.lat, this.lng, targetLat, targetLng);

        if (distance < this.radiusMeters) {
            this.reached = true;
            this.velocity = { lat: 0, lng: 0 };
            return;
        }

        // Calculate bearing and normalize direction
        const bearing = GISUtils.bearing(this.lat, this.lng, targetLat, targetLng);

        // Convert bearing to unit vector in geographic coordinates
        const bearingRad = GISUtils.toRadians(bearing);
        this.targetDirection = {
            lat: Math.cos(bearingRad),
            lng: Math.sin(bearingRad)
        };
    }

    update(pedestrians, obstacles, pathways, deltaTime, globalSpeed) {
        if (this.reached) return;

        this.updateDirection();

        // Calculate forces in geographic coordinate system
        const forces = this.calculateForces(pedestrians, obstacles, pathways);

        // Update velocity with forces (in lat/lng per second)
        this.velocity.lat += forces.lat * deltaTime;
        this.velocity.lng += forces.lng * deltaTime;

        // Convert max speed from m/s to degrees per second (approximate)
        const maxSpeedDPS = this.convertSpeedToDPS(this.maxSpeedMPS * globalSpeed);

        // Apply speed limit
        const speed = Math.sqrt(this.velocity.lat ** 2 + this.velocity.lng ** 2);
        if (speed > maxSpeedDPS) {
            this.velocity.lat = (this.velocity.lat / speed) * maxSpeedDPS;
            this.velocity.lng = (this.velocity.lng / speed) * maxSpeedDPS;
        }

        // Update position
        this.lat += this.velocity.lat * deltaTime;
        this.lng += this.velocity.lng * deltaTime;

        // Keep within map bounds
        const bounds = GISUtils.getBounds(this.map);
        this.lat = Math.max(bounds.minLat, Math.min(bounds.maxLat, this.lat));
        this.lng = Math.max(bounds.minLng, Math.min(bounds.maxLng, this.lng));
    }

    calculateForces(pedestrians, obstacles, pathways) {
        let totalForce = { lat: 0, lng: 0 };

        // Goal attraction force
        if (this.targetDirection) {
            const attractionStrength = this.attractionForce * 0.0001; // Scale for geographic coordinates
            totalForce.lat += this.targetDirection.lat * attractionStrength;
            totalForce.lng += this.targetDirection.lng * attractionStrength;
        }

        // Pedestrian avoidance force
        const avoidanceForce = this.calculatePedestrianAvoidance(pedestrians);
        totalForce.lat += avoidanceForce.lat;
        totalForce.lng += avoidanceForce.lng;

        // Obstacle (building) avoidance force
        const obstacleForce = this.calculateObstacleAvoidance(obstacles);
        totalForce.lat += obstacleForce.lat;
        totalForce.lng += obstacleForce.lng;

        // Pathway attraction force (if preferredPathways is enabled)
        if (this.preferredPathways) {
            const pathwayForce = this.calculatePathwayAttraction(pathways);
            totalForce.lat += pathwayForce.lat;
            totalForce.lng += pathwayForce.lng;
        }

        return totalForce;
    }

    calculatePedestrianAvoidance(pedestrians) {
        let avoidanceForce = { lat: 0, lng: 0 };

        for (let other of pedestrians) {
            if (other.id === this.id || other.reached) continue;

            const distance = GISUtils.distanceInMeters(this.lat, this.lng, other.lat, other.lng);

            if (distance < this.personalSpaceMeters && distance > 0) {
                const bearing = GISUtils.bearing(other.lat, other.lng, this.lat, this.lng);
                const force = this.avoidanceForce * (this.personalSpaceMeters - distance) / this.personalSpaceMeters;

                // Convert to geographic coordinate force
                const bearingRad = GISUtils.toRadians(bearing);
                const forceScale = 0.0001; // Scale for geographic coordinates

                avoidanceForce.lat += Math.cos(bearingRad) * force * forceScale;
                avoidanceForce.lng += Math.sin(bearingRad) * force * forceScale;
            }
        }

        return avoidanceForce;
    }

    calculateObstacleAvoidance(obstacles) {
        let avoidanceForce = { lat: 0, lng: 0 };

        for (let building of obstacles) {
            if (building.type !== 'building') continue;

            // Simple approach: check distance to building center
            const distance = GISUtils.distanceInMeters(this.lat, this.lng, building.center.lat, building.center.lng);
            const buildingRadius = Math.sqrt(building.area) * 50; // Approximate building size

            if (distance < buildingRadius + this.personalSpaceMeters && distance > 0) {
                const bearing = GISUtils.bearing(building.center.lat, building.center.lng, this.lat, this.lng);
                const force = this.avoidanceForce * 2 * (buildingRadius + this.personalSpaceMeters - distance) / distance;

                const bearingRad = GISUtils.toRadians(bearing);
                const forceScale = 0.0001;

                avoidanceForce.lat += Math.cos(bearingRad) * force * forceScale;
                avoidanceForce.lng += Math.sin(bearingRad) * force * forceScale;
            }
        }

        return avoidanceForce;
    }

    calculatePathwayAttraction(pathways) {
        let attractionForce = { lat: 0, lng: 0 };

        // Find nearest pathway
        let nearestPathway = null;
        let minDistance = Infinity;

        for (let pathway of pathways) {
            if (pathway.type !== 'pathway') continue;

            // Find closest point on pathway
            const closestPoint = this.findClosestPointOnPath(pathway.coordinates);
            const distance = GISUtils.distanceInMeters(this.lat, this.lng, closestPoint.lat, closestPoint.lng);

            if (distance < minDistance && distance < 10) { // Within 10 meters of pathway
                minDistance = distance;
                nearestPathway = { pathway, closestPoint, distance };
            }
        }

        if (nearestPathway && nearestPathway.distance > 1) { // Not already on pathway
            const bearing = GISUtils.bearing(this.lat, this.lng, nearestPathway.closestPoint.lat, nearestPathway.closestPoint.lng);
            const force = 0.2 * (10 - nearestPathway.distance) / 10; // Gentle attraction to pathways

            const bearingRad = GISUtils.toRadians(bearing);
            const forceScale = 0.0001;

            attractionForce.lat += Math.cos(bearingRad) * force * forceScale;
            attractionForce.lng += Math.sin(bearingRad) * force * forceScale;
        }

        return attractionForce;
    }

    findClosestPointOnPath(coordinates) {
        let closestPoint = coordinates[0];
        let minDistance = Infinity;

        // Check each segment of the path
        for (let i = 0; i < coordinates.length - 1; i++) {
            const segmentStart = coordinates[i];
            const segmentEnd = coordinates[i + 1];

            // Find closest point on this segment
            const closestOnSegment = this.closestPointOnSegment(
                { lat: this.lat, lng: this.lng },
                segmentStart,
                segmentEnd
            );

            const distance = GISUtils.distanceInMeters(this.lat, this.lng, closestOnSegment.lat, closestOnSegment.lng);

            if (distance < minDistance) {
                minDistance = distance;
                closestPoint = closestOnSegment;
            }
        }

        return closestPoint;
    }

    closestPointOnSegment(point, segmentStart, segmentEnd) {
        const A = point.lng - segmentStart.lng;
        const B = point.lat - segmentStart.lat;
        const C = segmentEnd.lng - segmentStart.lng;
        const D = segmentEnd.lat - segmentStart.lat;

        const dot = A * C + B * D;
        const lenSq = C * C + D * D;

        if (lenSq === 0) return segmentStart;

        let param = dot / lenSq;
        param = Math.max(0, Math.min(1, param));

        return {
            lat: segmentStart.lat + param * D,
            lng: segmentStart.lng + param * C
        };
    }

    // Convert speed from meters per second to degrees per second (approximate)
    convertSpeedToDPS(speedMPS) {
        // At the equator, 1 degree ≈ 111,320 meters
        // This is an approximation that works reasonably well for small movements
        return speedMPS / (111320 * Math.cos(GISUtils.toRadians(this.lat)));
    }

    // Set a path for the pedestrian to follow
    setPath(waypoints) {
        this.currentPath = waypoints;
        this.pathIndex = 0;
    }

    // Draw the pedestrian on the map overlay canvas
    draw(ctx, map) {
        // Convert geographic coordinates to screen coordinates
        const screenPos = GISUtils.latLngToScreen(this.lat, this.lng, map);

        // Calculate screen radius based on zoom level
        const zoom = map.getZoom();
        const screenRadius = Math.max(3, GISUtils.metersToPixels(this.radiusMeters, this.lat, zoom));

        // Draw pedestrian
        ctx.fillStyle = this.reached ? '#95a5a6' : this.color;
        ctx.beginPath();
        ctx.arc(screenPos.x, screenPos.y, screenRadius, 0, 2 * Math.PI);
        ctx.fill();

        // Draw direction indicator
        if (!this.reached && this.targetDirection) {
            const directionLength = screenRadius + 8;
            const endX = screenPos.x + this.targetDirection.lng * directionLength;
            const endY = screenPos.y - this.targetDirection.lat * directionLength; // Flip Y for screen coords

            ctx.strokeStyle = this.color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(screenPos.x, screenPos.y);
            ctx.lineTo(endX, endY);
            ctx.stroke();
        }

        // Draw ID for debugging
        if (screenRadius > 5) {
            ctx.fillStyle = 'white';
            ctx.font = '8px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(this.id.toString().substr(-2), screenPos.x, screenPos.y + 2);
        }

        // Draw path if available (for debugging)
        if (this.currentPath.length > 0 && screenRadius > 5) {
            ctx.strokeStyle = 'rgba(231, 76, 60, 0.5)';
            ctx.lineWidth = 1;
            ctx.setLineDash([2, 2]);

            ctx.beginPath();
            const startScreen = GISUtils.latLngToScreen(this.lat, this.lng, map);
            ctx.moveTo(startScreen.x, startScreen.y);

            for (let waypoint of this.currentPath.slice(this.pathIndex)) {
                const waypointScreen = GISUtils.latLngToScreen(waypoint.lat, waypoint.lng, map);
                ctx.lineTo(waypointScreen.x, waypointScreen.y);
            }

            ctx.stroke();
            ctx.setLineDash([]);
        }
    }

    getSpeedMPS() {
        const speedDPS = Math.sqrt(this.velocity.lat ** 2 + this.velocity.lng ** 2);
        return speedDPS * 111320 * Math.cos(GISUtils.toRadians(this.lat));
    }

    // Get current position as screen coordinates
    getScreenPosition(map) {
        return GISUtils.latLngToScreen(this.lat, this.lng, map);
    }

    // Check if pedestrian is within map bounds
    isInBounds(map) {
        const bounds = GISUtils.getBounds(map);
        return this.lat >= bounds.minLat && this.lat <= bounds.maxLat &&
               this.lng >= bounds.minLng && this.lng <= bounds.maxLng;
    }
}