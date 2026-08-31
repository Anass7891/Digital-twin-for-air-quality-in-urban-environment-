"""
Air Quality Sensor - Kafka Producer
Simulates air quality sensors sending real-time data to Kafka
"""
import json
import time
import random
import os
from datetime import datetime
from kafka import KafkaProducer
from kafka.errors import NoBrokersAvailable

# Configuration from environment variables
SENSOR_ID = os.getenv('SENSOR_ID', 'S2')
SENSOR_NAME = os.getenv('SENSOR_NAME', 'Unknown')
LATITUDE = float(os.getenv('LATITUDE', '33.9716'))
LONGITUDE = float(os.getenv('LONGITUDE', '-6.8498'))
KAFKA_BROKER = os.getenv('KAFKA_BROKER', 'kafka:29092')
KAFKA_TOPIC = os.getenv('KAFKA_TOPIC', 'air_quality')
SEND_INTERVAL = int(os.getenv('SEND_INTERVAL', '5'))

def wait_for_kafka(max_retries=30, retry_delay=2):
    """Wait for Kafka to be available"""
    for attempt in range(max_retries):
        try:
            producer = KafkaProducer(
                bootstrap_servers=KAFKA_BROKER,
                value_serializer=lambda v: json.dumps(v).encode('utf-8'),
                max_block_ms=5000
            )
            producer.close()
            print(f"✅ Successfully connected to Kafka at {KAFKA_BROKER}")
            return True
        except NoBrokersAvailable:
            print(f"⏳ Waiting for Kafka... (attempt {attempt + 1}/{max_retries})")
            time.sleep(retry_delay)
    return False

def generate_sensor_data():
    """Generate realistic air quality sensor data"""
    # Add small random variation to coordinates (simulate GPS drift)
    lat_variation = random.uniform(-0.001, 0.001)
    lon_variation = random.uniform(-0.001, 0.001)
    
    # Base values with time-of-day patterns
    hour = datetime.now().hour
    
    # Traffic pollution peaks during rush hours (7-9 AM, 5-7 PM)
    traffic_factor = 1.5 if hour in [7, 8, 17, 18] else 1.0
    
    # Temperature variation based on time of day
    temp_base = 15 + (hour - 6) * 1.5 if 6 <= hour <= 14 else 25 - (hour - 14) * 1.2
    
    return {
        "sensor_id": SENSOR_ID,
        "timestamp": datetime.now().isoformat(),
        "latitude": round(LATITUDE + lat_variation, 6),
        "longitude": round(LONGITUDE + lon_variation, 6),
        "pm10": int(random.gauss(50 * traffic_factor, 20)),      # PM10 particles
        "pm25": int(random.gauss(30 * traffic_factor, 15)),      # PM2.5 particles
        "no2": int(random.gauss(40 * traffic_factor, 15)),       # Nitrogen dioxide
        "temperature": int(random.gauss(temp_base, 3)),          # Temperature in Celsius
        "humidity": int(random.gauss(60, 10))                    # Humidity percentage
    }

def validate_data(data):
    """Validate sensor data ranges"""
    return (
        0 <= data['pm10'] <= 500 and
        0 <= data['pm25'] <= 500 and
        0 <= data['no2'] <= 300 and
        -20 <= data['temperature'] <= 60 and
        0 <= data['humidity'] <= 100
    )

def main():
    print("=" * 60)
    print(f"🌡️  AIR QUALITY SENSOR - {SENSOR_ID}")
    print("=" * 60)
    print(f"📍 Location: {SENSOR_NAME} ({LATITUDE}, {LONGITUDE})")
    print(f"🎯 Kafka Broker: {KAFKA_BROKER}")
    print(f"📨 Target Topic: {KAFKA_TOPIC}")
    print(f"⏱️  Send Interval: {SEND_INTERVAL} seconds")
    print("=" * 60)
    
    # Wait for Kafka to be ready
    if not wait_for_kafka():
        print("❌ Failed to connect to Kafka. Exiting.")
        return
    
    # Initialize Kafka Producer
    try:
        producer = KafkaProducer(
            bootstrap_servers=KAFKA_BROKER,
            value_serializer=lambda v: json.dumps(v).encode('utf-8'),
            acks='all',
            retries=3,
            max_in_flight_requests_per_connection=1
        )
        print(f"✅ Producer initialized successfully")
    except Exception as e:
        print(f"❌ Failed to initialize producer: {e}")
        return
    
    print(f"\n🚀 Starting data transmission...\n")
    
    # Main loop
    counter = 0
    try:
        while True:
            data = generate_sensor_data()
            
            # Validate data before sending
            if not validate_data(data):
                print(f"⚠️  Invalid data generated, skipping...")
                continue
            
            try:
                # Send to Kafka
                future = producer.send(KAFKA_TOPIC, value=data)
                result = future.get(timeout=10)
                counter += 1
                
                print(f"[{counter:04d}] {datetime.now().strftime('%Y-%m-%d %H:%M:%S')} | "
                      f"{SENSOR_ID} | "
                      f"PM2.5: {data['pm25']:3d} | "
                      f"PM10: {data['pm10']:3d} | "
                      f"NO2: {data['no2']:3d} | "
                      f"Temp: {data['temperature']:2d}°C | "
                      f"Hum: {data['humidity']:2d}% | "
                      f"✓ Sent (offset: {result.offset})")
                
            except Exception as e:
                print(f"❌ Error sending message: {e}")
            
            time.sleep(SEND_INTERVAL)
            
    except KeyboardInterrupt:
        print(f"\n⏹️  Sensor {SENSOR_ID} stopped by user")
    except Exception as e:
        print(f"\n❌ Fatal error: {e}")
    finally:
        producer.flush()
        producer.close()
        print(f"✅ Sensor {SENSOR_ID} disconnected gracefully")
        print(f"📊 Total messages sent: {counter}")

if __name__ == "__main__":
    main()
