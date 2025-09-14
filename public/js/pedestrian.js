class Pedestrian {
    constructor(x, y, destination, id) {
        this.id = id;
        this.x = x;
        this.y = y;
        this.destination = destination;
        this.velocity = { x: 0, y: 0 };
        this.maxSpeed = 2;
        this.radius = 5;
        this.color = '#3498db';
        this.reached = false;

        // Agent-based properties
        this.personalSpace = 15;
        this.visionRadius = 30;
        this.avoidanceForce = 0.5;
        this.attractionForce = 0.3;

        // Calculate initial direction towards destination
        this.updateDirection();
    }

    updateDirection() {
        if (this.reached) return;

        const dx = this.destination.x - this.x;
        const dy = this.destination.y - this.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < this.radius) {
            this.reached = true;
            this.velocity = { x: 0, y: 0 };
            return;
        }

        // Normalize direction
        this.targetDirection = {
            x: dx / distance,
            y: dy / distance
        };
    }

    update(pedestrians, obstacles, deltaTime, globalSpeed) {
        if (this.reached) return;

        this.updateDirection();

        // Calculate forces
        const forces = this.calculateForces(pedestrians, obstacles);

        // Update velocity with forces
        this.velocity.x += forces.x * deltaTime;
        this.velocity.y += forces.y * deltaTime;

        // Apply speed limit
        const speed = Math.sqrt(this.velocity.x ** 2 + this.velocity.y ** 2);
        const maxSpeed = this.maxSpeed * globalSpeed;

        if (speed > maxSpeed) {
            this.velocity.x = (this.velocity.x / speed) * maxSpeed;
            this.velocity.y = (this.velocity.y / speed) * maxSpeed;
        }

        // Update position
        this.x += this.velocity.x * deltaTime;
        this.y += this.velocity.y * deltaTime;

        // Keep within bounds (simple boundary handling)
        this.x = Math.max(this.radius, Math.min(800 - this.radius, this.x));
        this.y = Math.max(this.radius, Math.min(600 - this.radius, this.y));
    }

    calculateForces(pedestrians, obstacles) {
        let totalForce = { x: 0, y: 0 };

        // Goal attraction force
        if (this.targetDirection) {
            totalForce.x += this.targetDirection.x * this.attractionForce;
            totalForce.y += this.targetDirection.y * this.attractionForce;
        }

        // Pedestrian avoidance force
        const avoidanceForce = this.calculatePedestrianAvoidance(pedestrians);
        totalForce.x += avoidanceForce.x;
        totalForce.y += avoidanceForce.y;

        // Obstacle avoidance force
        const obstacleForce = this.calculateObstacleAvoidance(obstacles);
        totalForce.x += obstacleForce.x;
        totalForce.y += obstacleForce.y;

        return totalForce;
    }

    calculatePedestrianAvoidance(pedestrians) {
        let avoidanceForce = { x: 0, y: 0 };

        for (let other of pedestrians) {
            if (other.id === this.id || other.reached) continue;

            const dx = this.x - other.x;
            const dy = this.y - other.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance < this.personalSpace && distance > 0) {
                const force = this.avoidanceForce * (this.personalSpace - distance) / distance;
                avoidanceForce.x += (dx / distance) * force;
                avoidanceForce.y += (dy / distance) * force;
            }
        }

        return avoidanceForce;
    }

    calculateObstacleAvoidance(obstacles) {
        let avoidanceForce = { x: 0, y: 0 };

        for (let obstacle of obstacles) {
            const dx = this.x - obstacle.x;
            const dy = this.y - obstacle.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            const minDistance = this.radius + obstacle.radius;

            if (distance < minDistance * 2 && distance > 0) {
                const force = this.avoidanceForce * 2 * (minDistance * 2 - distance) / distance;
                avoidanceForce.x += (dx / distance) * force;
                avoidanceForce.y += (dy / distance) * force;
            }
        }

        return avoidanceForce;
    }

    draw(ctx) {
        // Draw pedestrian
        ctx.fillStyle = this.reached ? '#95a5a6' : this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, 2 * Math.PI);
        ctx.fill();

        // Draw direction indicator
        if (!this.reached && this.targetDirection) {
            ctx.strokeStyle = this.color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(this.x, this.y);
            ctx.lineTo(
                this.x + this.targetDirection.x * (this.radius + 5),
                this.y + this.targetDirection.y * (this.radius + 5)
            );
            ctx.stroke();
        }

        // Draw ID for debugging (small text)
        ctx.fillStyle = 'white';
        ctx.font = '8px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(this.id.toString().substr(-2), this.x, this.y + 2);
    }

    getSpeed() {
        return Math.sqrt(this.velocity.x ** 2 + this.velocity.y ** 2);
    }
}