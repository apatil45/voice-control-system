# Voice Control Backend API

FastAPI backend for the voice-controlled assistive driving system.

## Setup

1. Install dependencies:
```bash
pip install -r requirements.txt
```

2. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

3. Run the server:
```bash
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

## API Documentation

Once running, visit:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## Endpoints

- `GET /` - Root endpoint
- `GET /health` - Health check
- `POST /api/command` - Process voice command
- `GET /api/status` - Get device status
- `POST /api/emergency-stop` - Emergency stop
- `GET /api/history` - Get command history

## Hardware Interfaces

The backend supports multiple hardware interfaces:
- `mock` - Mock hardware for development (default)
- `serial` - Serial port communication
- `http` - HTTP API communication

Set `HARDWARE_INTERFACE` environment variable to choose.

