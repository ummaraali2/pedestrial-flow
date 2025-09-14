// Main application logic
class SimulationApp {
    constructor() {
        this.simulation = null;
        this.initializeSimulation();
        this.setupEventListeners();
    }

    initializeSimulation() {
        const canvas = document.getElementById('simulation-canvas');
        this.simulation = new PedestrianSimulation(canvas);

        // Initial draw
        this.simulation.draw();
    }

    setupEventListeners() {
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

        // Range inputs
        const pedestrianCountSlider = document.getElementById('pedestrian-count');
        const pedestrianCountValue = document.getElementById('pedestrian-count-value');

        pedestrianCountSlider.addEventListener('input', (e) => {
            const value = parseInt(e.target.value);
            pedestrianCountValue.textContent = value;
            this.simulation.setPedestrianCount(value);
        });

        const speedSlider = document.getElementById('speed');
        const speedValue = document.getElementById('speed-value');

        speedSlider.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            speedValue.textContent = value.toFixed(1);
            this.simulation.setGlobalSpeed(value);
        });

        const destinationSpreadSlider = document.getElementById('destination-spread');
        const destinationSpreadValue = document.getElementById('destination-spread-value');

        destinationSpreadSlider.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            destinationSpreadValue.textContent = value.toFixed(1);
            this.simulation.setDestinationSpread(value);
        });

        // Canvas interaction (optional: click to add obstacles)
        const canvas = document.getElementById('simulation-canvas');
        canvas.addEventListener('click', (e) => {
            const rect = canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;

            // Add temporary obstacle at click position
            this.addTemporaryObstacle(x, y);
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            switch(e.code) {
                case 'Space':
                    e.preventDefault();
                    if (this.simulation.isRunning) {
                        this.simulation.pause();
                    } else {
                        this.simulation.start();
                    }
                    break;
                case 'KeyR':
                    e.preventDefault();
                    this.simulation.reset();
                    break;
            }
        });

        // Window resize handling
        window.addEventListener('resize', () => {
            this.handleResize();
        });

        this.handleResize(); // Initial resize
    }

    addTemporaryObstacle(x, y) {
        // Add a temporary obstacle that disappears after a few seconds
        const obstacle = {
            x: x,
            y: y,
            radius: 15,
            color: '#e67e22'
        };

        this.simulation.obstacles.push(obstacle);

        // Remove after 5 seconds
        setTimeout(() => {
            const index = this.simulation.obstacles.indexOf(obstacle);
            if (index > -1) {
                this.simulation.obstacles.splice(index, 1);
            }
        }, 5000);
    }

    handleResize() {
        // Handle responsive behavior
        const canvas = document.getElementById('simulation-canvas');
        const container = document.querySelector('.simulation-area');

        if (window.innerWidth <= 768) {
            // Mobile view
            canvas.style.width = '100%';
            canvas.style.maxWidth = '400px';
            canvas.style.height = 'auto';
        } else {
            // Desktop view
            canvas.style.width = '800px';
            canvas.style.height = '600px';
        }
    }
}

// Statistics and analytics
class SimulationAnalytics {
    constructor(simulation) {
        this.simulation = simulation;
        this.data = {
            congestionHistory: [],
            speedHistory: [],
            throughputHistory: []
        };
        this.startTime = Date.now();

        // Update analytics every second
        setInterval(() => {
            this.updateAnalytics();
        }, 1000);
    }

    updateAnalytics() {
        if (!this.simulation.isRunning) return;

        const activePedestrians = this.simulation.pedestrians.filter(p => !p.reached);
        const speeds = activePedestrians.map(p => p.getSpeed());
        const avgSpeed = speeds.length > 0 ? speeds.reduce((a, b) => a + b, 0) / speeds.length : 0;

        this.data.speedHistory.push({
            time: Date.now() - this.startTime,
            value: avgSpeed
        });

        const reachedCount = this.simulation.pedestrians.filter(p => p.reached).length;
        this.data.throughputHistory.push({
            time: Date.now() - this.startTime,
            value: reachedCount
        });

        // Keep only last 100 data points
        if (this.data.speedHistory.length > 100) {
            this.data.speedHistory.shift();
            this.data.throughputHistory.shift();
        }
    }

    getAverageSpeed() {
        if (this.data.speedHistory.length === 0) return 0;
        const sum = this.data.speedHistory.reduce((acc, point) => acc + point.value, 0);
        return sum / this.data.speedHistory.length;
    }

    getThroughputRate() {
        if (this.data.throughputHistory.length < 2) return 0;
        const recent = this.data.throughputHistory.slice(-10);
        if (recent.length < 2) return 0;

        const timeDiff = (recent[recent.length - 1].time - recent[0].time) / 1000; // in seconds
        const countDiff = recent[recent.length - 1].value - recent[0].value;

        return timeDiff > 0 ? countDiff / timeDiff : 0;
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    const app = new SimulationApp();

    // Initialize analytics (optional)
    const analytics = new SimulationAnalytics(app.simulation);

    console.log('Pedestrian Flow Dynamics Simulator initialized!');
    console.log('Controls:');
    console.log('  - Space: Start/Pause simulation');
    console.log('  - R: Reset simulation');
    console.log('  - Click canvas: Add temporary obstacle');
});