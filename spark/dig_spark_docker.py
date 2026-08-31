"""
Apache Spark Streaming Application for Air Quality Data
Reads from Kafka, aggregates data every 1 minute, writes to PostgreSQL
"""
from pyspark.sql import SparkSession
from pyspark.sql.functions import (
    col,
    from_json,
    to_timestamp,
    avg,
    max as spark_max,
    min as spark_min,
    window
)
from pyspark.sql.types import (
    StructType,
    StructField,
    StringType,
    DoubleType,
    IntegerType
)
import os

###########################################################
# Configuration from environment variables
###########################################################

KAFKA_BROKER = os.getenv('KAFKA_BROKER', 'kafka:29092')
KAFKA_TOPIC = os.getenv('KAFKA_TOPIC', 'air_quality')
POSTGRES_HOST = os.getenv('POSTGRES_HOST', 'postgres')
POSTGRES_PORT = os.getenv('POSTGRES_PORT', '5432')
POSTGRES_DB = os.getenv('POSTGRES_DB', 'air_quality_db')
POSTGRES_USER = os.getenv('POSTGRES_USER', 'postgres')
POSTGRES_PASSWORD = os.getenv('POSTGRES_PASSWORD', 'admin')
POSTGRES_TABLE = os.getenv('POSTGRES_TABLE', 'air_quality_1m')

POSTGRES_URL = f"jdbc:postgresql://{POSTGRES_HOST}:{POSTGRES_PORT}/{POSTGRES_DB}"

print("=" * 60)
print("  Apache Spark Streaming - Air Quality Processing")
print("=" * 60)
print(f"📡 Kafka Broker: {KAFKA_BROKER}")
print(f"📊 Kafka Topic: {KAFKA_TOPIC}")
print(f"💾 PostgreSQL: {POSTGRES_URL}")
print(f"📋 Table: {POSTGRES_TABLE}")
print("=" * 60)

###########################################################
# Spark Session
###########################################################

spark = (
    SparkSession.builder
    .appName("AirQualityStreaming")
    .config("spark.sql.shuffle.partitions", "4")
    .config("spark.streaming.stopGracefullyOnShutdown", "true")
    .getOrCreate()
)

spark.sparkContext.setLogLevel("WARN")

print("✅ Spark Session created")

###########################################################
# Read Kafka Stream
###########################################################

raw_df = (
    spark.readStream
    .format("kafka")
    .option("kafka.bootstrap.servers", KAFKA_BROKER)
    .option("subscribe", KAFKA_TOPIC)
    .option("startingOffsets", "latest")
    .option("failOnDataLoss", "false")
    .load()
)

print("✅ Kafka stream configured")

###########################################################
# JSON Schema
###########################################################

schema = StructType([
    StructField("sensor_id", StringType(), True),
    StructField("timestamp", StringType(), True),
    StructField("latitude", DoubleType(), True),
    StructField("longitude", DoubleType(), True),
    StructField("pm10", IntegerType(), True),
    StructField("pm25", IntegerType(), True),
    StructField("no2", IntegerType(), True),
    StructField("temperature", IntegerType(), True),
    StructField("humidity", IntegerType(), True)
])

###########################################################
# Parse JSON
###########################################################

json_df = (
    raw_df
    .select(
        from_json(
            col("value").cast("string"),
            schema
        ).alias("data")
    )
    .select("data.*")
)

print("✅ JSON parsing configured")

###########################################################
# Convert timestamp and add watermark
###########################################################

parsed_df = (
    json_df
    .withColumn(
        "event_time",
        to_timestamp("timestamp")
    )
    .withWatermark("event_time", "2 minutes")
)

###########################################################
# Cleaning - Remove nulls and duplicates
###########################################################

clean_df = (
    parsed_df
    .na.drop()
    .dropDuplicates(["sensor_id", "event_time"])
)

###########################################################
# Filter impossible values
###########################################################

clean_df = clean_df.filter(
    (col("pm10") >= 0) & (col("pm10") <= 500) &
    (col("pm25") >= 0) & (col("pm25") <= 500) &
    (col("no2") >= 0) & (col("no2") <= 300) &
    (col("temperature") >= -20) & (col("temperature") <= 60) &
    (col("humidity") >= 0) & (col("humidity") <= 100)
)

print("✅ Data cleaning configured")

###########################################################
# Aggregation every 1 minute
###########################################################

agg_df = (
    clean_df
    .groupBy(
        window(col("event_time"), "1 minute"),
        col("sensor_id"),
        col("latitude"),
        col("longitude")
    )
    .agg(
        avg("pm10").alias("avg_pm10"),
        avg("pm25").alias("avg_pm25"),
        avg("no2").alias("avg_no2"),
        avg("temperature").alias("avg_temperature"),
        avg("humidity").alias("avg_humidity"),
        spark_max("pm25").alias("max_pm25"),
        spark_min("pm25").alias("min_pm25")
    )
)

###########################################################
# Flatten window structure
###########################################################

result_df = (
    agg_df
    .select(
        col("sensor_id"),
        col("latitude"),
        col("longitude"),
        col("window.start").alias("window_start"),
        col("window.end").alias("window_end"),
        col("avg_pm10"),
        col("avg_pm25"),
        col("avg_no2"),
        col("avg_temperature"),
        col("avg_humidity"),
        col("max_pm25"),
        col("min_pm25")
    )
)

print("✅ Aggregation configured")

###########################################################
# Write to PostgreSQL
###########################################################

def write_to_postgres(batch_df, batch_id):
    """Write each micro-batch to PostgreSQL"""
    
    if batch_df.isEmpty():
        print(f"📭 Batch {batch_id}: No data to write")
        return
    
    count = batch_df.count()
    print(f"📊 Batch {batch_id}: Processing {count} rows...")
    
    try:
        (
            batch_df.write
            .mode("append")
            .format("jdbc")
            .option("url", POSTGRES_URL)
            .option("dbtable", POSTGRES_TABLE)
            .option("user", POSTGRES_USER)
            .option("password", POSTGRES_PASSWORD)
            .option("driver", "org.postgresql.Driver")
            .save()
        )
        print(f"✅ Batch {batch_id}: Successfully wrote {count} rows to PostgreSQL")
        
        # Show sample data
        batch_df.show(5, truncate=False)
        
    except Exception as e:
        print(f"❌ Batch {batch_id}: Failed to write to PostgreSQL")
        print(f"Error: {e}")
        # Log but don't crash - allows stream to continue
        import traceback
        traceback.print_exc()

###########################################################
# Start Streaming Query
###########################################################

print("\n🚀 Starting streaming query...")
print("Waiting for data from Kafka...\n")

query = (
    result_df.writeStream
    .foreachBatch(write_to_postgres)
    .outputMode("append")
    .option("checkpointLocation", "/app/checkpoint")
    .start()
)

print("✅ Streaming query started successfully!")
print("Press Ctrl+C to stop...")

###########################################################
# Wait for termination
###########################################################

try:
    query.awaitTermination()
except KeyboardInterrupt:
    print("\n⏹️  Stopping streaming query...")
    query.stop()
    print("✅ Streaming query stopped gracefully")
