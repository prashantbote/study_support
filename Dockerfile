FROM python:3.12-slim

# Install system dependencies needed by some packages
RUN apt-get update && apt-get install -y \
    gcc \
    libffi-dev \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Tell Celery that running as root inside a container is intentional.
ENV C_FORCE_ROOT=1

# Install Python dependencies first (layer caching)
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Pre-download the fastembed embedding model into the image so it is never
# downloaded at runtime (avoids 2-5 min delay on every container cold start).
RUN python -c "from fastembed import TextEmbedding; TextEmbedding('BAAI/bge-small-en-v1.5')"

# Copy the backend source code
COPY backend/ .

# Make startup script executable
RUN chmod +x /app/start.sh

EXPOSE 8000

# Runs migrations then starts the server
CMD ["/app/start.sh"]
