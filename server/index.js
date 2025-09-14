const express = require('express');
const cors = require('cors');
const path = require('path');
const WebSocket = require('ws');
const http = require('http');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Create HTTP server
const server = http.createServer(app);

// WebSocket server for real-time simulation data
const wss = new WebSocket.Server({ server });

// Store active simulations
const activeSimulations = new Map();

// Routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// GIS-enhanced version route
app.get('/gis', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/gis.html'));
});

// API endpoint to get simulation statistics
app.get('/api/stats', (req, res) => {
    res.json({
        activeSimulations: activeSimulations.size,
        totalConnections: wss.clients.size,
        timestamp: new Date().toISOString()
    });
});

// API endpoint to get simulation presets
app.get('/api/presets', (req, res) => {
    const presets = [
        {
            id: 'mall',
            name: 'Shopping Mall',
            description: 'Busy shopping mall with multiple entrances and exits',
            config: {
                pedestrianCount: 100,
                speed: 0.8,
                destinationSpread: 0.7,
                obstacles: [
                    { x: 200, y: 150, radius: 30 },
                    { x: 600, y: 150, radius: 30 },
                    { x: 400, y: 300, radius: 40 },
                    { x: 200, y: 450, radius: 25 },
                    { x: 600, y: 450, radius: 25 }
                ]
            }
        },
        {
            id: 'subway',
            name: 'Subway Station',
            description: 'Rush hour at a subway station',
            config: {
                pedestrianCount: 150,
                speed: 1.2,
                destinationSpread: 0.3,
                obstacles: [
                    { x: 400, y: 100, radius: 20 },
                    { x: 400, y: 300, radius: 20 },
                    { x: 400, y: 500, radius: 20 }
                ]
            }
        },
        {
            id: 'park',
            name: 'Urban Park',
            description: 'Leisure walking in an urban park',
            config: {
                pedestrianCount: 30,
                speed: 0.5,
                destinationSpread: 0.9,
                obstacles: [
                    { x: 300, y: 200, radius: 35 },
                    { x: 500, y: 400, radius: 35 }
                ]
            }
        }
    ];

    res.json(presets);
});

// API endpoint to save simulation data
app.post('/api/simulations', (req, res) => {
    const { name, config, data } = req.body;

    const simulationId = Date.now().toString();
    const simulation = {
        id: simulationId,
        name,
        config,
        data,
        timestamp: new Date().toISOString()
    };

    activeSimulations.set(simulationId, simulation);

    res.json({
        success: true,
        simulationId,
        message: 'Simulation saved successfully'
    });
});

// WebSocket handling
wss.on('connection', (ws) => {
    console.log('New WebSocket connection established');

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);

            switch (data.type) {
                case 'simulation_update':
                    handleSimulationUpdate(ws, data);
                    break;
                case 'get_stats':
                    sendStats(ws);
                    break;
                case 'join_room':
                    handleJoinRoom(ws, data.room);
                    break;
                default:
                    ws.send(JSON.stringify({
                        type: 'error',
                        message: 'Unknown message type'
                    }));
            }
        } catch (error) {
            ws.send(JSON.stringify({
                type: 'error',
                message: 'Invalid message format'
            }));
        }
    });

    ws.on('close', () => {
        console.log('WebSocket connection closed');
    });

    // Send initial connection message
    ws.send(JSON.stringify({
        type: 'connected',
        message: 'Connected to Pedestrian Flow Simulator server',
        timestamp: new Date().toISOString()
    }));
});

function handleSimulationUpdate(ws, data) {
    // Broadcast simulation update to other connected clients
    const updateMessage = JSON.stringify({
        type: 'simulation_broadcast',
        data: data.payload,
        timestamp: new Date().toISOString()
    });

    wss.clients.forEach(client => {
        if (client !== ws && client.readyState === WebSocket.OPEN) {
            client.send(updateMessage);
        }
    });
}

function sendStats(ws) {
    ws.send(JSON.stringify({
        type: 'stats',
        data: {
            activeSimulations: activeSimulations.size,
            totalConnections: wss.clients.size,
            uptime: process.uptime(),
            memory: process.memoryUsage(),
            timestamp: new Date().toISOString()
        }
    }));
}

function handleJoinRoom(ws, room) {
    ws.room = room;
    ws.send(JSON.stringify({
        type: 'room_joined',
        room: room,
        timestamp: new Date().toISOString()
    }));
}

// Simulation data analysis endpoints
app.get('/api/analysis/congestion', (req, res) => {
    // Simulate congestion analysis data
    const congestionData = generateCongestionAnalysis();
    res.json(congestionData);
});

app.get('/api/analysis/flow', (req, res) => {
    // Simulate flow pattern analysis
    const flowData = generateFlowAnalysis();
    res.json(flowData);
});

function generateCongestionAnalysis() {
    return {
        hotspots: [
            { x: 400, y: 300, intensity: 0.8, radius: 50 },
            { x: 200, y: 200, intensity: 0.6, radius: 30 },
            { x: 600, y: 450, intensity: 0.7, radius: 40 }
        ],
        averageWaitTime: 12.5,
        peakHours: ['08:00-10:00', '17:00-19:00'],
        recommendations: [
            'Add additional exit near coordinate (400, 300)',
            'Consider widening pathway at (200, 200)',
            'Install directional signage at main entrances'
        ]
    };
}

function generateFlowAnalysis() {
    return {
        throughput: {
            entranceA: { rate: 2.3, unit: 'pedestrians/second' },
            entranceB: { rate: 1.8, unit: 'pedestrians/second' },
            exitA: { rate: 2.1, unit: 'pedestrians/second' },
            exitB: { rate: 1.9, unit: 'pedestrians/second' }
        },
        pathEfficiency: {
            averagePathLength: 45.2,
            optimalPathLength: 38.7,
            efficiency: 85.6
        },
        bottlenecks: [
            { location: 'Near obstacle at (400, 300)', severity: 'High' },
            { location: 'Exit corridor', severity: 'Medium' }
        ]
    };
}

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({
        error: 'Something went wrong!',
        message: err.message
    });
});

// Handle 404
app.use((req, res) => {
    res.status(404).json({
        error: 'Route not found',
        path: req.path
    });
});

// Start server
server.listen(PORT, () => {
    console.log(`🚀 Pedestrian Flow Simulator server running on port ${PORT}`);
    console.log(`📊 Access the simulation at: http://localhost:${PORT}`);
    console.log(`🔌 WebSocket server ready for real-time connections`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully');
    server.close(() => {
        console.log('Process terminated');
    });
});

module.exports = app;