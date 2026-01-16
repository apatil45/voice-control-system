"""
SQLAlchemy models for the voice control system.
Compatible with PostgreSQL (Railway default).
"""

from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, JSON, Text, Index
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime
import uuid

Base = declarative_base()


class Command(Base):
    """Stores voice command history"""
    
    __tablename__ = 'commands'
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    timestamp = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
    transcript = Column(Text, nullable=False)
    intent = Column(String(100), nullable=False, index=True)
    parameters = Column(JSON, nullable=False, default=dict)
    confidence = Column(Float, nullable=False)
    success = Column(Boolean, nullable=False, default=False, index=True)
    latency_ms = Column(Integer, nullable=False, default=0)
    error_message = Column(Text, nullable=True)
    user_id = Column(String(50), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    
    def __repr__(self):
        return f"<Command(id={self.id}, intent={self.intent}, success={self.success})>"


class DeviceStatus(Base):
    """Stores device status snapshots"""
    
    __tablename__ = 'device_status'
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    timestamp = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
    device_id = Column(String(50), nullable=False, index=True)
    speed = Column(Float, nullable=False)
    direction = Column(String(20), nullable=False)
    angle = Column(Float, nullable=False)
    battery_level = Column(Float, nullable=False)
    lights_on = Column(Boolean, nullable=False, default=False)
    high_beam_on = Column(Boolean, nullable=False, default=False)
    hazards_on = Column(Boolean, nullable=False, default=False)
    is_moving = Column(Boolean, nullable=False, default=False)
    emergency_mode = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    
    # Composite index on device_id and timestamp for efficient queries
    __table_args__ = (
        Index('idx_device_timestamp', 'device_id', 'timestamp'),
    )
    
    def __repr__(self):
        return f"<DeviceStatus(id={self.id}, device_id={self.device_id}, speed={self.speed}, timestamp={self.timestamp})>"

