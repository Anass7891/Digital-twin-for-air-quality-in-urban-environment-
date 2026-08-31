-- Enable PostGIS extension
CREATE EXTENSION IF NOT EXISTS postgis;

-- Create air quality aggregated data table (1 minute intervals)
CREATE TABLE IF NOT EXISTS air_quality_1m (
    id SERIAL PRIMARY KEY,
    sensor_id VARCHAR(50) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    location GEOGRAPHY(POINT, 4326),
    window_start TIMESTAMP NOT NULL,
    window_end TIMESTAMP NOT NULL,
    avg_pm10 DOUBLE PRECISION,
    avg_pm25 DOUBLE PRECISION,
    avg_no2 DOUBLE PRECISION,
    avg_temperature DOUBLE PRECISION,
    avg_humidity DOUBLE PRECISION,
    max_pm25 DOUBLE PRECISION,
    min_pm25 DOUBLE PRECISION,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(sensor_id, window_start)
);

-- Create spatial index
CREATE INDEX idx_air_quality_location ON air_quality_1m USING GIST(location);

-- Create time-based index
CREATE INDEX idx_air_quality_time ON air_quality_1m(window_start DESC);

-- Create sensor index
CREATE INDEX idx_air_quality_sensor ON air_quality_1m(sensor_id);

-- Trigger to automatically populate the geography point from lat/lon
CREATE OR REPLACE FUNCTION update_location()
RETURNS TRIGGER AS $$
BEGIN
    NEW.location = ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_location
BEFORE INSERT OR UPDATE ON air_quality_1m
FOR EACH ROW
EXECUTE FUNCTION update_location();

-- Create view for latest readings
CREATE OR REPLACE VIEW latest_air_quality AS
SELECT DISTINCT ON (sensor_id)
    sensor_id,
    latitude,
    longitude,
    ST_AsText(location::geometry) as location_wkt,
    window_start,
    window_end,
    avg_pm10,
    avg_pm25,
    avg_no2,
    avg_temperature,
    avg_humidity,
    max_pm25,
    min_pm25,
    created_at
FROM air_quality_1m
ORDER BY sensor_id, window_start DESC;

-- Create view for sensor locations (for GeoServer)
CREATE OR REPLACE VIEW sensor_locations AS
SELECT DISTINCT ON (sensor_id)
    sensor_id,
    latitude,
    longitude,
    location,
    window_start as last_update,
    avg_pm25,
    avg_pm10,
    avg_no2,
    avg_temperature,
    avg_humidity,
    CASE 
        WHEN avg_pm25 < 12 THEN 'Good'
        WHEN avg_pm25 < 35.4 THEN 'Moderate'
        WHEN avg_pm25 < 55.4 THEN 'Unhealthy for Sensitive Groups'
        WHEN avg_pm25 < 150.4 THEN 'Unhealthy'
        WHEN avg_pm25 < 250.4 THEN 'Very Unhealthy'
        ELSE 'Hazardous'
    END as air_quality_index
FROM air_quality_1m
ORDER BY sensor_id, window_start DESC;

-- Grant permissions
GRANT ALL PRIVILEGES ON DATABASE air_quality_db TO postgres;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO postgres;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO postgres;

-- Insert test data for verification
INSERT INTO air_quality_1m (
    sensor_id, latitude, longitude, window_start, window_end,
    avg_pm10, avg_pm25, avg_no2, avg_temperature, avg_humidity,
    max_pm25, min_pm25
) VALUES (
    'TEST', 33.9716, -6.8498, 
    NOW() - INTERVAL '1 minute', NOW(),
    50.0, 25.0, 30.0, 22.0, 60.0, 28.0, 22.0
) ON CONFLICT (sensor_id, window_start) DO NOTHING;

\echo 'Database initialized successfully!'
