"""
Main FastAPI application with all endpoints for voice control system.
"""

from fastapi import FastAPI, HTTPException, Depends, BackgroundTasks, status
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import datetime
from typing import Optional
import os
from database import get_db, init_db, close_db, health_check_db
from models import Command, DeviceStatus
from schemas import (
    CommandRequest,
    CommandResponse,
    DeviceStatusResponse,
    CommandHistoryResponse,
    CommandHistoryItem,
    HealthCheckResponse,
)
from hardware_interface import get_hardware_interface

# Optional Prometheus instrumentation
try:
    from prometheus_fastapi_instrumentator import Instrumentator
    PROMETHEUS_AVAILABLE = True
except ImportError:
    PROMETHEUS_AVAILABLE = False
    print("Warning: prometheus_fastapi_instrumentator not installed. Metrics will not be available.")


# Lifespan context manager
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown events"""
    # Startup
    print("Starting Voice Control API...")
    await init_db()
    print("Database initialized")
    
    yield
    
    # Shutdown
    print("Shutting down Voice Control API...")
    await close_db()
    print("Database connection closed")


# Initialize FastAPI app
app = FastAPI(
    title="Voice Control API",
    description="Backend API for voice-controlled assistive driving system",
    version="1.0.0",
    lifespan=lifespan
)

# Get allowed origins from environment (comma-separated)
allowed_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:3000").split(",")

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize hardware interface (lazy initialization)
hardware = None

def get_hardware():
    """Get hardware interface (lazy initialization)"""
    global hardware
    if hardware is None:
        hardware = get_hardware_interface()
    return hardware

# Add Prometheus metrics (if available)
if PROMETHEUS_AVAILABLE:
    Instrumentator().instrument(app).expose(app)


# Helper function for background task
async def save_command_log(command: Command):
    """Save command log to database (background task)"""
    from database import _init_engine, AsyncSessionLocal
    try:
        _init_engine()
        if AsyncSessionLocal is None:
            print("Warning: Cannot save command log - database not available")
            return
        async with AsyncSessionLocal() as db:
            try:
                db.add(command)
                await db.commit()
            except Exception as e:
                print(f"Error saving command log: {e}")
                await db.rollback()
    except Exception as e:
        print(f"Error in save_command_log: {e}")


# Root endpoint
@app.get("/", tags=["Root"])
async def root():
    """API root endpoint"""
    return {
        "message": "Voice Control API",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/health"
    }


# Health check endpoint
@app.get("/health", response_model=HealthCheckResponse, tags=["Health"])
async def health_check():
    """Check API and database health"""
    # Test hardware connection
    hardware_healthy = False
    try:
        hw = get_hardware()
        hardware_healthy = await hw.health_check()
    except Exception:
        hardware_healthy = False
    
    # Check database (optional, don't fail if unavailable)
    db_status = "not_configured"
    try:
        db_healthy = await health_check_db()
        db_status = "connected" if db_healthy else "disconnected"
    except Exception:
        db_status = "not_available"
    
    # API is healthy if hardware works (database is optional)
    overall_status = "healthy" if hardware_healthy else "degraded"
    
    return {
        "status": overall_status,
        "timestamp": datetime.utcnow(),
        "database": db_status,
        "version": "1.0.0"
    }


# Process command endpoint
@app.post("/api/command", response_model=CommandResponse, tags=["Commands"])
async def process_command(
    command: CommandRequest,
    background_tasks: BackgroundTasks,
    db = Depends(get_db)
):
    """Process voice command and send to hardware"""
    start_time = datetime.utcnow()
    
    try:
        # Send command to hardware (async, don't wait too long)
        hw = get_hardware()
        hardware_response = await hw.send_command(
            command.intent,
            command.parameters
        )
        
        # Calculate latency
        end_time = datetime.utcnow()
        latency_ms = int((end_time - start_time).total_seconds() * 1000)
        
        # Create command log
        command_log = Command(
            timestamp=datetime.fromtimestamp(command.timestamp / 1000),
            transcript=command.transcript,
            intent=command.intent,
            parameters=command.parameters,
            confidence=command.confidence,
            success=hardware_response.get("success", False),
            latency_ms=latency_ms,
            error_message=hardware_response.get("error")
        )
        
        # Save to database in background (don't block response) - only if db available
        if db is not None:
            background_tasks.add_task(save_command_log, command_log)
        
        return CommandResponse(
            success=hardware_response.get("success", False),
            message=hardware_response.get("message", "Command processed"),
            command_id=command_log.id,
            latency_ms=latency_ms,
            device_response=hardware_response.get("state")
        )
    
    except Exception as e:
        # Log error
        command_log = Command(
            timestamp=datetime.fromtimestamp(command.timestamp / 1000),
            transcript=command.transcript,
            intent=command.intent,
            parameters=command.parameters,
            confidence=command.confidence,
            success=False,
            latency_ms=0,
            error_message=str(e)
        )
        if db is not None:
            background_tasks.add_task(save_command_log, command_log)
        
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Command processing failed: {str(e)}"
        )


# Get device status endpoint
@app.get("/api/status", response_model=DeviceStatusResponse, tags=["Device"])
async def get_device_status():
    """Get current device status"""
    try:
        hw = get_hardware()
        status_data = await hw.get_status()
        
        # Ensure all required fields are present
        if "last_updated" not in status_data:
            status_data["last_updated"] = datetime.utcnow()
        
        return DeviceStatusResponse(**status_data)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get device status: {str(e)}"
        )


# Emergency stop endpoint
@app.post("/api/emergency-stop", response_model=CommandResponse, tags=["Commands"])
async def emergency_stop(db = Depends(get_db)):
    """Execute emergency stop - highest priority"""
    try:
        hw = get_hardware()
        result = await hw.emergency_stop()
        
        # Log emergency stop (if database available)
        if db is not None:
            command_log = Command(
                timestamp=datetime.utcnow(),
                transcript="EMERGENCY STOP",
                intent="emergency",
                parameters={},
                confidence=1.0,
                success=result.get("success", False),
                latency_ms=0
            )
            db.add(command_log)
            await db.commit()
            command_id = command_log.id
        else:
            command_id = None
        
        return CommandResponse(
            success=result.get("success", False),
            message=result.get("message", "Emergency stop executed"),
            command_id=command_id
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Emergency stop failed: {str(e)}"
        )


# Get command history endpoint
@app.get("/api/history", response_model=CommandHistoryResponse, tags=["Analytics"])
async def get_command_history(
    limit: int = 50,
    offset: int = 0,
    intent_filter: Optional[str] = None,
    success_only: Optional[bool] = None,
    db = Depends(get_db)
):
    """Get command history with optional filters"""
    if db is None:
        # Return empty result if database not available
        return CommandHistoryResponse(total=0, commands=[])
    
    try:
        # Build query
        query = select(Command).order_by(Command.timestamp.desc())
        
        # Apply filters
        if intent_filter:
            query = query.where(Command.intent == intent_filter)
        if success_only is not None:
            query = query.where(Command.success == success_only)
        
        # Get total count
        count_query = select(func.count()).select_from(Command)
        if intent_filter:
            count_query = count_query.where(Command.intent == intent_filter)
        if success_only is not None:
            count_query = count_query.where(Command.success == success_only)
        
        total_result = await db.execute(count_query)
        total = total_result.scalar() or 0
        
        # Get paginated results
        query = query.limit(limit).offset(offset)
        result = await db.execute(query)
        commands = result.scalars().all()
        
        return CommandHistoryResponse(
            total=total,
            commands=[CommandHistoryItem.model_validate(cmd) for cmd in commands]
        )
    
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch command history: {str(e)}"
        )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=True)

