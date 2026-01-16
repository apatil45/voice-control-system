"""
Test script to verify API endpoints are working.
"""
import requests
import json

BASE_URL = "http://localhost:8000"

def test_endpoint(path, method="GET", data=None):
    """Test an API endpoint"""
    url = f"{BASE_URL}{path}"
    try:
        if method == "GET":
            response = requests.get(url, timeout=5)
        elif method == "POST":
            response = requests.post(url, json=data, timeout=5)
        
        print(f"\n[{method}] {path}")
        print(f"Status: {response.status_code}")
        if response.status_code == 200:
            print(f"Response: {json.dumps(response.json(), indent=2)}")
            return True
        else:
            print(f"Error: {response.text}")
            return False
    except Exception as e:
        print(f"\n[{method}] {path}")
        print(f"Error: {e}")
        return False

if __name__ == "__main__":
    print("Testing Voice Control API...")
    print("=" * 50)
    
    # Test root endpoint
    test_endpoint("/")
    
    # Test health endpoint
    test_endpoint("/health")
    
    # Test status endpoint
    test_endpoint("/api/status")
    
    # Test command endpoint
    test_command = {
        "transcript": "turn left",
        "intent": "steer",
        "parameters": {"direction": "left", "angle": 30},
        "confidence": 0.95,
        "timestamp": 1699999999999
    }
    test_endpoint("/api/command", method="POST", data=test_command)
    
    print("\n" + "=" * 50)
    print("Testing complete!")

