FROM python:3.11-slim

WORKDIR /app

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy sensor script
COPY sensor.py .

# Run sensor
CMD ["python", "-u", "sensor.py"]
