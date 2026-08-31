FROM apache/spark:3.5.0

USER root

# Install Python dependencies
RUN pip install --no-cache-dir psycopg2-binary

# Copy PostgreSQL JDBC driver
COPY jars/postgresql.jar /opt/spark/jars/

# Copy Spark application
COPY dig_spark_docker.py /app/dig_spark.py
COPY entrypoint.sh /app/

WORKDIR /app

RUN chmod +x /app/entrypoint.sh && \
    mkdir -p /app/checkpoint

ENTRYPOINT ["/app/entrypoint.sh"]
