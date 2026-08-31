# 🌍 Digital Twin - Real-Time Urban Air Quality Management System

A complete Digital Twin architecture for monitoring and analyzing air quality in real-time using IoT sensors, Apache Kafka, Apache Spark Streaming, and PostGIS.

![Architecture Diagram](37c649dd-7013-4493-896c-bbefae5419a5.png)

## 🚀 Quick Start

### First Time? Start Here! ⭐

**1. Ensure Docker Desktop is running** (green icon in system tray)

**2. Run the startup script:**
```cmd
check-and-start.bat
```

**3. Choose option [2] for first-time build**

**That's it!** ✨ The entire system starts automatically.

👉 **Full guide:** See [START-HERE.md](START-HERE.md)

---

## 📖 Documentation

| Document | Purpose | When to Read |
|----------|---------|-------------|
| **[START-HERE.md](START-HERE.md)** | Simple 3-step quick start | ⭐ **Read this first!** |
| **[QUICK-START.md](QUICK-START.md)** | Step-by-step verification | After first start |
| **[README-DOCKER.md](README-DOCKER.md)** | Complete Docker guide | For detailed information |
| **[RUN-MANUAL-STEPS.md](RUN-MANUAL-STEPS.md)** | Manual commands | Advanced users |
| **[FILES-CREATED.md](FILES-CREATED.md)** | All files explained | Understanding the structure |
| **[DOCKER-MIGRATION-SUMMARY.md](DOCKER-MIGRATION-SUMMARY.md)** | Migration details | How we dockerized everything |

---

## 🏗️ Architecture

### Data Flow
```
5 Virtual Sensors → Kafka → Spark Streaming → PostgreSQL/PostGIS → Visualization
```

### Components

| Component | Technology | Purpose |
|-----------|-----------|---------|
| **Sensors** | Python + kafka-python | IoT data producers (5 locations) |
| **Message Broker** | Apache Kafka + ZooKeeper | Real-time data ingestion |
| **Stream Processing** | Apache Spark Streaming | Data aggregation (1-min windows) |
| **Database** | PostgreSQL + PostGIS | Geospatial data storage |
| **Orchestration** | Docker Compose | Container management |

### Sensor Locations

| ID | Location | Coordinates |
|----|----------|-------------|
| S1 | Agdal | 33.9716°N, 6.8498°W |
| S2 | Hassan | 33.9908°N, 6.8493°W |
| S3 | Hay Riad | 33.9597°N, 6.8671°W |
| S4 | Medina | 34.0615°N, 6.8347°W |
| S5 | Ocean | 33.5928°N, 7.6192°W |

---

## 📊 Data Schema
```json
{
  "sensor_id": "S1",
  "timestamp": "2026-07-09T01:30:00",
  "latitude": 33.9716,
  "longitude": -6.8498,
  "pm10": 45,
  "pm25": 28,
  "no2": 35,
  "temperature": 22,
  "humidity": 60
}
```

### Aggregated Data (Output - PostgreSQL)
```sql
Table: air_quality_1m
- sensor_id (VARCHAR)
- latitude, longitude (DOUBLE)
- location (GEOGRAPHY POINT)    -- PostGIS
- window_start, window_end (TIMESTAMP)
- avg_pm10, avg_pm25, avg_no2 (DOUBLE)
- avg_temperature, avg_humidity (DOUBLE)
- max_pm25, min_pm25 (DOUBLE)
```

---

## 🛠️ System Requirements

### Software
- ✅ **Docker Desktop** 20.10+
- ✅ **Windows 10/11** or Linux/Mac
- ✅ **8GB RAM minimum** (16GB recommended)

### Ports Used
- `2181` - ZooKeeper
- `9092` - Kafka
- `5432` - PostgreSQL

---

## 📝 Common Commands

### Start System
```cmd
check-and-start.bat           # Interactive menu
docker-compose up -d          # Direct start
```

### Monitor
```cmd
docker-compose ps             # Service status
docker-compose logs -f        # All logs
docker-compose logs -f spark  # Specific service
```

### Database
```cmd
docker-compose exec postgres psql -U postgres -d air_quality_db
```

### Stop System
```cmd
docker-compose down           # Stop (keep data)
docker-compose down -v        # Stop and delete data
```

---

## 🔍 Verification

### 1. Check All Services Running
```cmd
docker-compose ps
```
**Expected:** All services show "Up"

### 2. View Sensor Data
```cmd
docker-compose logs -f sensor-s1
```
**Expected:** See `✓ Sent (offset: X)` messages

### 3. Check Kafka Messages
```cmd
docker-compose exec kafka kafka-console-consumer --topic air_quality --bootstrap-server localhost:9092 --max-messages 5
```
**Expected:** See JSON sensor data

### 4. Verify Spark Processing
```cmd
docker-compose logs spark | findstr "Batch"
```
**Expected:** See `✅ Batch X: Successfully wrote Y rows`

### 5. Query Database
```cmd
docker-compose exec postgres psql -U postgres -d air_quality_db -c "SELECT COUNT(*) FROM air_quality_1m;"
```
**Expected:** Non-zero row count (after 60 seconds)

---

## 🎨 Connect Visualization Tools

### Database Connection Details
| Setting | Value |
|---------|-------|
| Host | localhost |
| Port | 5432 |
| Database | air_quality_db |
| User | postgres |
| Password | admin |

### Compatible Tools
- **DBeaver** - Universal database tool
- **pgAdmin** - PostgreSQL GUI
- **QGIS** - Geospatial visualization
- **Grafana** - Real-time dashboards
- **Custom Dashboard** - MapLibre GL JS + React/Vue

---

## 🧪 Testing

### Send Test Message
```cmd
docker-compose exec kafka kafka-console-producer --topic air_quality --bootstrap-server localhost:9092
```
Then paste:
```json
{"sensor_id":"TEST","timestamp":"2026-07-09T01:30:00","latitude":33.97,"longitude":-6.85,"pm10":50,"pm25":25,"no2":30,"temperature":22,"humidity":60}
```

### Query Recent Data
```sql
SELECT 
  sensor_id,
  window_start,
  ROUND(avg_pm25::numeric, 2) as pm25,
  ROUND(avg_temperature::numeric, 2) as temp
FROM air_quality_1m 
WHERE window_start > NOW() - INTERVAL '1 hour'
ORDER BY window_start DESC 
LIMIT 10;
```

---

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| Docker not running | Start Docker Desktop, wait for green icon |
| Port in use | Stop conflicting service or change port in docker-compose.yml |
| No data in DB | Wait 60 seconds for first window; check `docker-compose logs spark` |
| Build fails | Run `docker-compose build --no-cache` |
| Out of memory | Increase Docker memory in Docker Desktop settings |

**Full troubleshooting guide:** [README-DOCKER.md](README-DOCKER.md#troubleshooting)

---

## 📚 Project Structure

```
c:\Digital_twin_project\
│
├── 📂 sensors/                   # Sensor containers
│   ├── Dockerfile
│   ├── sensor.py                # Universal sensor code
│   └── requirements.txt
│
├── 📂 spark/                     # Spark streaming
│   ├── Dockerfile
│   ├── dig_spark_docker.py      # Stream processing
│   ├── entrypoint.sh
│   └── jars/postgresql.jar
│
├── 📂 init-db/                   # Database setup
│   └── 01-init.sql
│
├── 📂 kafka/                     # Local Kafka (for reference)
│
├── 📄 docker-compose.yml         # Main orchestration
├── 📄 check-and-start.bat        # ⭐ Startup script
├── 📄 START-HERE.md              # ⭐ Quick start
├── 📄 QUICK-START.md
├── 📄 README-DOCKER.md
├── 📄 RUN-MANUAL-STEPS.md
└── 📄 README.md                  # This file
```

---

## 🎯 Roadmap / Next Steps

### Phase 1: Core System ✅
- [x] Dockerize all components
- [x] Real-time data ingestion (Kafka)
- [x] Stream processing (Spark)
- [x] Geospatial storage (PostGIS)

### Phase 2: Visualization 🚧
- [ ] Grafana dashboards
- [ ] Web interface (MapLibre GL JS)
- [ ] 3D city model (GeoServer)
- [ ] Real-time alerts

### Phase 3: Intelligence 🔮
- [ ] ML predictions (XGBoost)
- [ ] Time-series forecasting (LSTM)
- [ ] Anomaly detection
- [ ] Alert system

### Phase 4: Production 🚀
- [ ] Cloud deployment (AWS/Azure)
- [ ] Data lake (S3)
- [ ] API gateway
- [ ] Mobile app

---

## 🤝 Contributing

This is a Digital Twin demonstration project. Feel free to:
- Add more sensors
- Improve ML models
- Enhance visualizations
- Optimize performance

---

## 📄 License

[Your License Here]

---

## 🎓 Technologies Used

- **Apache Kafka** - Distributed streaming platform
- **Apache Spark** - Big data processing engine
- **PostgreSQL** - Relational database
- **PostGIS** - Geospatial extension for PostgreSQL
- **Docker** - Containerization platform
- **Python** - Sensor and Spark code
- **MapLibre / GeoServer** - Geospatial visualization (planned)

---

## 📞 Support

Having issues? Check these resources:
1. [START-HERE.md](START-HERE.md) - Quick start
2. [QUICK-START.md](QUICK-START.md) - Step-by-step guide
3. [README-DOCKER.md](README-DOCKER.md) - Complete documentation
4. [RUN-MANUAL-STEPS.md](RUN-MANUAL-STEPS.md) - Manual commands

---

## 🎉 Getting Started

**Ready to start?**

1. **Start Docker Desktop**
2. **Run:** `check-and-start.bat`
3. **Verify:** `docker-compose ps`

**That's it!** Your Digital Twin is running. 🚀

For detailed instructions, see [START-HERE.md](START-HERE.md)

---

**Built with ❤️ for Real-Time Urban Air Quality Monitoring**
