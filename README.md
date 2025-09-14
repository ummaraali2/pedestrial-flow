# Pedestrian Flow Dynamics Simulator

A real-time simulation system that visualizes and analyzes pedestrian movement patterns through urban spaces using agent-based modeling. This tool helps urban planners and designers identify bottlenecks, optimize pathway design, and improve pedestrian flow efficiency.

## 🚀 Features

### Core Simulation
- **Real-time Simulation**: Interactive pedestrian flow simulation with customizable parameters
- **Agent-based Modeling**: Individual pedestrian behavior with realistic movement patterns
- **Dynamic Obstacles**: Interactive environment with clickable obstacle placement
- **Multiple Scenarios**: Pre-built simulation presets (Shopping Mall, Subway Station, Urban Park)
- **Flow Analysis**: Real-time statistics including congestion levels and average speeds
- **Responsive Design**: Works on both desktop and mobile devices
- **WebSocket Support**: Real-time data broadcasting for multi-user scenarios

### 🌍 NEW: GIS Integration
- **Real-world Mapping**: Simulation overlay on actual OpenStreetMap data
- **Location Search**: Search and simulate any real-world location
- **Building Footprints**: Automatically load building data as obstacles
- **Pedestrian Pathways**: Import sidewalks, footways, and crossings from OSM
- **Points of Interest**: Use real destinations like shops, restaurants, transit stops
- **Coordinate Systems**: Support for geographic coordinate transformations
- **Pathway Following**: Intelligent pedestrian routing along real pathways
- **Multiple View Modes**: Switch between map-based and abstract canvas simulations

## 🛠️ Technology Stack

### Frontend
- **HTML5 Canvas**: High-performance 2D graphics for simulation rendering
- **Leaflet.js**: Interactive maps with OpenStreetMap integration
- **Vanilla JavaScript**: Pure JS implementation for optimal performance
- **CSS3**: Modern responsive design with flexbox layout
- **WebSocket Client**: Real-time communication with backend
- **Turf.js**: Geospatial analysis and geometric calculations

### Backend
- **Node.js**: Server-side JavaScript runtime
- **Express.js**: Web application framework
- **WebSocket (ws)**: Real-time bidirectional communication
- **CORS**: Cross-origin resource sharing support
- **Axios**: HTTP client for external API requests
- **Proj4**: Coordinate system transformations

### GIS & Mapping
- **OpenStreetMap**: Real-world geographic data source
- **Overpass API**: OSM data query and retrieval
- **Nominatim**: Location search and geocoding
- **Leaflet Plugins**: Enhanced mapping functionality

## 📦 Installation

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd pedestrian-flow-simulator
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start the development server**:
   ```bash
   npm start
   ```

4. **Open your browser**:
   - Basic simulation: `http://localhost:3000`
   - **GIS-enhanced version**: `http://localhost:3000/gis`

## 🎮 Usage

### Basic Controls

- **Start/Pause**: Use the control panel buttons or press `Space`
- **Reset**: Click the reset button or press `R`
- **Add Obstacles**: Click anywhere on the simulation canvas
- **Adjust Parameters**: Use the sliders to modify:
  - Number of pedestrians (10-200)
  - Movement speed (0.1-3.0)
  - Destination spread (0.1-1.0)

### 🌍 GIS Mode Controls (New!)

- **Location Search**: Search for any real-world location by name
- **Load GIS Data**: Click "Load Buildings" and "Load Pathways" buttons
- **Switch Modes**: Toggle between map-based and canvas simulations
- **Map Interaction**: Click on map to add temporary destinations
- **View Controls**: Pan, zoom, and explore real-world locations

### Keyboard Shortcuts

- `Space`: Start/Pause simulation
- `R`: Reset simulation
- `L`: Load GIS data for current map view
- `M`: Toggle between map and canvas modes

### Simulation Parameters

- **Pedestrian Count**: Total number of agents in the simulation
- **Speed**: Global speed multiplier affecting all pedestrians
- **Destination Spread**: Controls how destinations are chosen (0.1 = concentrated, 1.0 = distributed)

### Real-time Statistics

- **Active Pedestrians**: Number of moving agents
- **Average Speed**: Current average movement speed
- **Congestion Level**: Calculated based on proximity between agents

## 🏗️ Project Structure

```
pedestrian-flow-simulator/
├── public/                 # Frontend assets
│   ├── index.html         # Main HTML file
│   ├── style.css          # Styling and responsive design
│   └── js/                # JavaScript modules
│       ├── pedestrian.js  # Pedestrian agent class
│       ├── simulation.js  # Main simulation engine
│       └── app.js         # Application logic and UI
├── server/                # Backend server
│   └── index.js          # Express server with WebSocket
├── package.json          # Node.js dependencies
└── README.md            # This file
```

## 🔧 API Endpoints

### REST API
- `GET /api/stats` - Get simulation statistics
- `GET /api/presets` - Get predefined simulation scenarios
- `POST /api/simulations` - Save simulation data
- `GET /api/analysis/congestion` - Get congestion analysis
- `GET /api/analysis/flow` - Get flow pattern analysis

### WebSocket Events
- `simulation_update` - Broadcast simulation state
- `get_stats` - Request real-time statistics
- `join_room` - Join simulation room

## 🎯 Use Cases

### Urban Planning
- Analyze pedestrian flow in public spaces
- Identify congestion bottlenecks
- Test different layout configurations
- Optimize emergency evacuation routes

### Architecture & Design
- Validate building entrance/exit placement
- Design efficient circulation patterns
- Test accessibility improvements
- Evaluate crowd management strategies

### Transportation
- Subway station flow analysis
- Airport terminal optimization
- Bus stop placement planning
- Pedestrian bridge design

## 🚀 Deployment

### Local Development
```bash
npm start
```

### Production Deployment
The application is ready for deployment on platforms like:
- Heroku
- Vercel
- Netlify
- AWS Elastic Beanstalk
- DigitalOcean App Platform

Environment variables:
- `PORT`: Server port (default: 3000)

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/new-feature`)
3. Commit your changes (`git commit -am 'Add new feature'`)
4. Push to the branch (`git push origin feature/new-feature`)
5. Create a Pull Request

## 📈 Future Enhancements

### Version 2.0 Roadmap
- [ ] GIS integration with real-world mapping data
- [ ] Machine learning for pedestrian behavior prediction
- [ ] Heat map visualization for congestion analysis
- [ ] Export simulation data to CSV/JSON
- [ ] 3D visualization mode
- [ ] Multi-floor building support
- [ ] Weather and environmental factors
- [ ] Accessibility compliance checking

### Advanced Features
- [ ] Integration with OpenStreetMap data
- [ ] Real-time data from IoT sensors
- [ ] AR/VR visualization modes
- [ ] Multi-agent AI with different behavior profiles
- [ ] Seasonal and time-of-day variations
- [ ] Event-based crowd simulation

## 📊 Performance

- **Simulation Speed**: 60 FPS with 200+ agents
- **Memory Usage**: ~50MB for typical scenarios
- **Browser Compatibility**: Modern browsers with Canvas support
- **Mobile Performance**: Optimized for mobile devices

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🙏 Acknowledgments

- Inspired by crowd dynamics research and urban planning best practices
- Built with open-source technologies for accessibility
- Designed for educational and professional use


