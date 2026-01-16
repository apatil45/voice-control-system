"""
Database connection and session management for FastAPI with async PostgreSQL.
"""

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
import os
from models import Base

# Get DATABASE_URL from environment
DATABASE_URL = os.getenv("DATABASE_URL")

# Railway provides DATABASE_URL with postgres://
# but SQLAlchemy async needs postgresql+asyncpg://
if DATABASE_URL and DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+asyncpg://", 1)

# Fallback for local development
if not DATABASE_URL:
    DATABASE_URL = "postgresql+asyncpg://user:password@localhost:5432/voice_control"

# Lazy initialization - create engine only when needed
engine = None
AsyncSessionLocal = None

def _init_engine():
    """Initialize database engine (lazy)"""
    global engine, AsyncSessionLocal
    if engine is None:
        try:
            # Check if asyncpg is available
            try:
                import asyncpg
            except ImportError:
                print("Warning: asyncpg not installed. Database features disabled.")
                engine = None
                AsyncSessionLocal = None
                return engine, AsyncSessionLocal
            
            engine = create_async_engine(
                DATABASE_URL,
                echo=False,  # Set to True for SQL logging in development
                pool_size=5,  # Small pool for free tier
                max_overflow=10,
                pool_pre_ping=True,  # Verify connections before using
                pool_recycle=3600,  # Recycle connections after 1 hour
            )
            AsyncSessionLocal = async_sessionmaker(
                engine,
                class_=AsyncSession,
                expire_on_commit=False,
                autocommit=False,
                autoflush=False
            )
        except Exception as e:
            print(f"Warning: Could not initialize database engine: {e}")
            # Create a dummy engine for testing
            engine = None
            AsyncSessionLocal = None
    return engine, AsyncSessionLocal


async def get_db():
    """Dependency to get database session (optional)"""
    _init_engine()
    if AsyncSessionLocal is None:
        # Return None if database is not available
        # Endpoints should handle this case
        yield None
        return
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()


async def init_db():
    """Create all tables if they don't exist"""
    try:
        _init_engine()
        if engine is None:
            print("Warning: Database engine not available. Skipping initialization.")
            return
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        print("Database initialized successfully")
    except Exception as e:
        print(f"Warning: Database initialization failed: {e}")
        print("Continuing without database (some features may not work)")
        # Don't raise - allow app to start without database for testing


async def close_db():
    """Close database connection pool"""
    global engine
    try:
        if engine is not None:
            await engine.dispose()
            engine = None
            print("Database connection closed")
    except Exception as e:
        print(f"Error closing database: {e}")


async def health_check_db() -> bool:
    """Check database connection health"""
    try:
        # Check if asyncpg is available first
        try:
            import asyncpg
        except ImportError:
            return False
        
        _init_engine()
        if engine is None or AsyncSessionLocal is None:
            return False
        async with AsyncSessionLocal() as session:
            from sqlalchemy import select
            await session.execute(select(1))
            return True
    except Exception:
        # Silently return False if database is not available
        return False

