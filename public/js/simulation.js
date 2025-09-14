class PedestrianSimulation {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.width = canvas.width;
        this.height = canvas.height;

        this.pedestrians = [];
        this.obstacles = [];
        this.destinations = [];

        this.isRunning = false;
        this.lastTime = 0;
        this.animationId = null;

        // Simulation parameters
        this.pedestrianCount = 50;
        this.globalSpeed = 1.0;
        this.destinationSpread = 0.5;

        this.setupEnvironment();
        this.initializePedestrians();
    }

    setupEnvironment() {
        // Create some obstacles (pillars, walls, etc.)
        this.obstacles = [
            { x: 200, y: 200, radius: 25, color: '#34495e' },
            { x: 600, y: 200, radius: 25, color: '#34495e' },
            { x: 400, y: 350, radius: 30, color: '#34495e' },
            { x: 150, y: 450, radius: 20, color: '#34495e' },
            { x: 650, y: 450, radius: 20, color: '#34495e' }
        ];

        // Create destination points
        this.destinations = [
            { x: 750, y: 100, radius: 15, color: '#e74c3c', label: 'Exit A' },
            { x: 750, y: 300, radius: 15, color: '#e74c3c', label: 'Exit B' },
            { x: 750, y: 500, radius: 15, color: '#e74c3c', label: 'Exit C' },
            { x: 50, y: 300, radius: 15, color: '#e74c3c', label: 'Entrance' }
        ];
    }

    initializePedestrians() {
        this.pedestrians = [];

        for (let i = 0; i < this.pedestrianCount; i++) {
            let x, y;
            let attempts = 0;

            // Try to find a valid spawn position
            do {
                x = Math.random() * (this.width - 100) + 50;
                y = Math.random() * (this.height - 100) + 50;
                attempts++;
            } while (this.isPositionBlocked(x, y, 10) && attempts < 100);

            // Select a destination based on spread parameter
            const destination = this.selectDestination();

            const pedestrian = new Pedestrian(x, y, destination, i);
            this.pedestrians.push(pedestrian);
        }
    }

    selectDestination() {
        // Use destinationSpread to determine how destinations are chosen
        if (Math.random() < this.destinationSpread) {
            // Spread across multiple destinations
            return this.destinations[Math.floor(Math.random() * this.destinations.length)];
        } else {
            // Concentrate on popular destinations
            const popularDestinations = this.destinations.slice(0, 2);
            return popularDestinations[Math.floor(Math.random() * popularDestinations.length)];
        }
    }

    isPositionBlocked(x, y, radius) {
        // Check against obstacles
        for (let obstacle of this.obstacles) {
            const dx = x - obstacle.x;
            const dy = y - obstacle.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            if (distance < radius + obstacle.radius) {
                return true;
            }
        }

        // Check against other pedestrians
        for (let pedestrian of this.pedestrians) {
            const dx = x - pedestrian.x;
            const dy = y - pedestrian.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            if (distance < radius + pedestrian.radius) {
                return true;
            }
        }

        return false;
    }

    update(deltaTime) {
        if (!this.isRunning) return;

        // Update all pedestrians
        for (let pedestrian of this.pedestrians) {
            pedestrian.update(this.pedestrians, this.obstacles, deltaTime, this.globalSpeed);
        }

        // Remove pedestrians that have reached their destination (optional)
        // this.pedestrians = this.pedestrians.filter(p => !p.reached);

        this.updateStatistics();
    }

    updateStatistics() {
        const activePedestrians = this.pedestrians.filter(p => !p.reached);
        const speeds = activePedestrians.map(p => p.getSpeed());
        const avgSpeed = speeds.length > 0 ? speeds.reduce((a, b) => a + b, 0) / speeds.length : 0;

        // Calculate congestion based on proximity
        let congestionLevel = 'Low';
        let totalProximity = 0;
        let proximityCount = 0;

        for (let i = 0; i < activePedestrians.length; i++) {
            for (let j = i + 1; j < activePedestrians.length; j++) {
                const p1 = activePedestrians[i];
                const p2 = activePedestrians[j];
                const distance = Math.sqrt((p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2);

                if (distance < 30) {
                    totalProximity += (30 - distance) / 30;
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
        document.getElementById('avg-speed').textContent = avgSpeed.toFixed(1);
        document.getElementById('congestion').textContent = congestionLevel;
    }

    draw() {
        // Clear canvas
        this.ctx.clearRect(0, 0, this.width, this.height);

        // Draw flow field (optional visualization)
        this.drawFlowField();

        // Draw obstacles
        for (let obstacle of this.obstacles) {
            this.ctx.fillStyle = obstacle.color;
            this.ctx.beginPath();
            this.ctx.arc(obstacle.x, obstacle.y, obstacle.radius, 0, 2 * Math.PI);
            this.ctx.fill();
        }

        // Draw destinations
        for (let destination of this.destinations) {
            this.ctx.fillStyle = destination.color;
            this.ctx.beginPath();
            this.ctx.arc(destination.x, destination.y, destination.radius, 0, 2 * Math.PI);
            this.ctx.fill();

            // Draw label
            this.ctx.fillStyle = 'black';
            this.ctx.font = '12px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(destination.label, destination.x, destination.y - destination.radius - 5);
        }

        // Draw pedestrians
        for (let pedestrian of this.pedestrians) {
            pedestrian.draw(this.ctx);
        }
    }

    drawFlowField() {
        // Draw a subtle flow field to show movement patterns
        const gridSize = 40;
        this.ctx.strokeStyle = 'rgba(52, 152, 219, 0.1)';
        this.ctx.lineWidth = 1;

        for (let x = gridSize; x < this.width; x += gridSize) {
            for (let y = gridSize; y < this.height; y += gridSize) {
                // Find nearest destination and draw arrow
                let nearestDest = this.destinations[0];
                let minDistance = Infinity;

                for (let dest of this.destinations) {
                    const distance = Math.sqrt((x - dest.x) ** 2 + (y - dest.y) ** 2);
                    if (distance < minDistance) {
                        minDistance = distance;
                        nearestDest = dest;
                    }
                }

                const dx = nearestDest.x - x;
                const dy = nearestDest.y - y;
                const length = Math.sqrt(dx * dx + dy * dy);

                if (length > 0) {
                    const arrowLength = 15;
                    const normalizedX = (dx / length) * arrowLength;
                    const normalizedY = (dy / length) * arrowLength;

                    this.ctx.beginPath();
                    this.ctx.moveTo(x, y);
                    this.ctx.lineTo(x + normalizedX, y + normalizedY);
                    this.ctx.stroke();
                }
            }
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
        const deltaTime = Math.min((currentTime - this.lastTime) / 1000, 0.016); // Cap at 60 FPS
        this.lastTime = currentTime;

        this.update(deltaTime);
        this.draw();

        this.animationId = requestAnimationFrame(() => this.animate());
    }

    setPedestrianCount(count) {
        this.pedestrianCount = count;
        this.reset();
    }

    setGlobalSpeed(speed) {
        this.globalSpeed = speed;
    }

    setDestinationSpread(spread) {
        this.destinationSpread = spread;
        this.reset();
    }
}