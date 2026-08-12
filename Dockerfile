FROM python:3.12-slim

# Install system dependencies needed by some packages
RUN apt-get update && apt-get install -y \
    gcc \
    libffi-dev \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python dependencies first (layer caching)
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy the backend source code
COPY backend/ .

# Make startup script executable
RUN chmod +x /app/start.sh

EXPOSE 8000

# Runs migrations then starts the server
CMD ["/app/start.sh"]
