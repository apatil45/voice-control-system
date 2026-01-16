"""
Pydantic schemas for request/response validation.
"""

from pydantic import BaseModel, Field, field_validator
from typing import Optional, Dict, Any, List
from datetime import datetime
from uuid import UUID


class CommandRequest(BaseModel):
    """Schema for incoming voice commands"""
    
    transcript: str = Field(..., min_length=1, max_length=500, description="Raw speech transcription")
    intent: str = Field(..., min_length=1, max_length=100, description="Parsed intent type")
    parameters: Dict[str, Any] = Field(default_factory=dict, description="Command parameters")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Recognition confidence (0-1)")
    timestamp: int = Field(..., description="Unix timestamp in milliseconds")
    
    @field_validator('confidence')
    @classmethod
    def validate_confidence(cls, v: float) -> float:
        """Validate confidence is between 0 and 1"""
        if not 0 <= v <= 1:
            raise ValueError('Confidence must be between 0 and 1')
        return v
    
    class Config:
        json_schema_extra = {
            "example": {
                "transcript": "turn left",
                "intent": "steer",
                "parameters": {"direction": "left", "angle": 45},
                "confidence": 0.95,
                "timestamp": 1699999999999
            }
        }


class CommandResponse(BaseModel):
    """Schema for command execution result"""
    
    success: bool = Field(..., description="Whether command was executed successfully")
    message: str = Field(..., description="Response message")
    command_id: Optional[UUID] = None
    latency_ms: Optional[int] = None
    device_response: Optional[Dict[str, Any]] = None
    
    class Config:
        json_schema_extra = {
            "example": {
                "success": True,
                "message": "Command executed successfully",
                "command_id": "123e4567-e89b-12d3-a456-426614174000",
                "latency_ms": 150
            }
        }


class DeviceStatusResponse(BaseModel):
    """Schema for current device state"""
    
    speed: float = Field(..., ge=0, le=120, description="Current speed in km/h")
    direction: str = Field(..., pattern="^(straight|left|right)$", description="Current direction")
    angle: float = Field(..., ge=-45, le=45, description="Steering angle in degrees")
    battery_level: float = Field(..., ge=0, le=100, description="Battery level percentage")
    lights_on: bool = Field(..., description="Main lights status")
    high_beam_on: bool = Field(..., description="High beam status")
    hazards_on: bool = Field(..., description="Hazard lights status")
    is_moving: bool = Field(..., description="Whether vehicle is moving")
    emergency_mode: bool = Field(..., description="Emergency mode status")
    last_updated: datetime = Field(..., description="Last update timestamp")
    
    class Config:
        json_schema_extra = {
            "example": {
                "speed": 45.5,
                "direction": "straight",
                "angle": 0,
                "battery_level": 85.0,
                "lights_on": True,
                "high_beam_on": False,
                "hazards_on": False,
                "is_moving": True,
                "emergency_mode": False,
                "last_updated": "2024-11-13T10:30:00Z"
            }
        }


class CommandHistoryItem(BaseModel):
    """Schema for individual command history item"""
    
    id: UUID
    timestamp: datetime
    transcript: str
    intent: str
    parameters: Dict[str, Any]
    confidence: float
    success: bool
    latency_ms: int
    error_message: Optional[str] = None
    
    class Config:
        from_attributes = True  # For SQLAlchemy model conversion


class CommandHistoryResponse(BaseModel):
    """Schema for command history response"""
    
    total: int = Field(..., description="Total number of commands matching filters")
    commands: List[CommandHistoryItem] = Field(..., description="List of command history items")
    
    class Config:
        json_schema_extra = {
            "example": {
                "total": 100,
                "commands": [
                    {
                        "id": "123e4567-e89b-12d3-a456-426614174000",
                        "timestamp": "2024-11-13T10:30:00Z",
                        "transcript": "turn left",
                        "intent": "steer",
                        "parameters": {"direction": "left"},
                        "confidence": 0.95,
                        "success": True,
                        "latency_ms": 150
                    }
                ]
            }
        }


class HealthCheckResponse(BaseModel):
    """Schema for health check response"""
    
    status: str = Field(default="healthy", description="Overall health status")
    timestamp: datetime = Field(..., description="Check timestamp")
    database: str = Field(default="connected", description="Database connection status")
    version: str = Field(default="1.0.0", description="API version")
    
    class Config:
        json_schema_extra = {
            "example": {
                "status": "healthy",
                "timestamp": "2024-11-13T10:30:00Z",
                "database": "connected",
                "version": "1.0.0"
            }
        }

