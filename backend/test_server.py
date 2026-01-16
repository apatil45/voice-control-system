"""
Quick test script to check if the server can start without errors.
"""
import sys
import os

# Set environment variables for testing
os.environ.setdefault("HARDWARE_INTERFACE", "mock")
os.environ.setdefault("CORS_ORIGINS", "http://localhost:5173")

# Try to import and check for errors
try:
    print("Testing imports...")
    from main import app
    print("[OK] All imports successful")
    
    print("\nTesting FastAPI app creation...")
    print(f"[OK] App created: {app.title}")
    print(f"[OK] Version: {app.version}")
    
    print("\nTesting routes...")
    routes = [route.path for route in app.routes]
    print(f"[OK] Found {len(routes)} routes:")
    for route in routes:
        print(f"  - {route}")
    
    print("\n[SUCCESS] Server can start successfully!")
    print("\nTo run the server:")
    print("  uvicorn main:app --host 0.0.0.0 --port 8000 --reload")
    
except Exception as e:
    print(f"\n[ERROR] Error: {e}")
    import traceback
    traceback.print_exc()
    sys.exit(1)

