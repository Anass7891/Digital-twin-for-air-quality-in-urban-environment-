#!/bin/bash

echo "========================================="
echo "  Apache Spark Streaming Application    "
echo "========================================="
echo "Kafka Broker: $KAFKA_BROKER"
echo "Kafka Topic: $KAFKA_TOPIC"
echo "PostgreSQL: $POSTGRES_HOST:$POSTGRES_PORT/$POSTGRES_DB"
echo "========================================="

# Wait for Kafka to be ready
echo "Waiting for Kafka to be ready..."
sleep 15

# Wait for PostgreSQL to be ready
echo "Waiting for PostgreSQL to be ready..."
sleep 10

echo "Starting Spark Streaming job..."

/opt/spark/bin/spark-submit \
  --master local[*] \
  --packages org.apache.spark:spark-sql-kafka-0-10_2.12:3.5.0 \
  --jars /opt/spark/jars/postgresql.jar \
  --driver-memory 2g \
  --executor-memory 2g \
  --conf spark.sql.shuffle.partitions=4 \
  --conf spark.streaming.stopGracefullyOnShutdown=true \
  /app/dig_spark.py
