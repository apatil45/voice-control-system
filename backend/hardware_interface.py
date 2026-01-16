"""
Hardware interface abstraction for RF device communication.
Supports multiple communication methods: mock, serial, and HTTP.
"""

from abc import ABC, abstractmethod
from typing import Dict, Any, Optional
import asyncio
import httpx
import os


class HardwareInterface(ABC):
    """Abstract base class for hardware communication"""
    
    @abstractmethod
    async def send_command(self, intent: str, parameters: Dict[str, Any]) -> Dict[str, Any]:
        """Send command to hardware device"""
        pass
    
    @abstractmethod
    async def get_status(self) -> Dict[str, Any]:
        """Get current device status"""
        pass
    
    @abstractmethod
    async def emergency_stop(self) -> Dict[str, Any]:
        """Execute emergency stop"""
        pass
    
    @abstractmethod
    async def health_check(self) -> bool:
        """Check if hardware is responsive"""
        pass


class MockHardwareInterface(HardwareInterface):
    """Mock hardware for testing without physical device"""
    
    def __init__(self):
        self.current_state = {
            "speed": 0,
            "direction": "straight",
            "angle": 0,
            "battery_level": 85,
            "lights_on": False,
            "high_beam_on": False,
            "hazards_on": False,
            "is_moving": False,
            "emergency_mode": False
        }
    
    async def send_command(self, intent: str, parameters: Dict[str, Any]) -> Dict[str, Any]:
        """Simulate command execution with random delay"""
        # Add realistic delay
        await asyncio.sleep(0.1)
        
        # Update mock state based on intent
        if intent == "steer":
            self.current_state["direction"] = parameters.get("direction", "straight")
            self.current_state["angle"] = parameters.get("angle", 0)
        elif intent == "throttle":
            action = parameters.get("action")
            if action == "increase":
                self.current_state["speed"] = min(120, self.current_state["speed"] + 10)
                self.current_state["is_moving"] = True
            elif action == "decrease":
                self.current_state["speed"] = max(0, self.current_state["speed"] - 10)
                self.current_state["is_moving"] = self.current_state["speed"] > 0
        elif intent == "brake":
            if parameters.get("action") == "full_stop":
                self.current_state["speed"] = 0
                self.current_state["is_moving"] = False
            else:
                delta = parameters.get("delta", -10)
                self.current_state["speed"] = max(0, self.current_state["speed"] + delta)
                self.current_state["is_moving"] = self.current_state["speed"] > 0
        elif intent == "lights":
            state = parameters.get("state")
            if state == "on":
                self.current_state["lights_on"] = True
            elif state == "off":
                self.current_state["lights_on"] = False
                self.current_state["high_beam_on"] = False  # Turn off high beam when lights off
            elif state == "high_beam":
                # Set high beam to True (not toggle) - command is "turn on high beam"
                self.current_state["lights_on"] = True
                self.current_state["high_beam_on"] = True
            elif state == "low_beam":
                # Turn off high beam but keep lights on
                self.current_state["high_beam_on"] = False
            elif state == "hazards":
                self.current_state["hazards_on"] = True
            elif state == "hazards_off":
                self.current_state["hazards_on"] = False
        elif intent == "emergency":
            self.current_state["speed"] = 0
            self.current_state["is_moving"] = False
            self.current_state["emergency_mode"] = True
        
        return {
            "success": True,
            "message": f"Command {intent} executed",
            "latency_ms": 100,
            "state": self.current_state.copy()
        }
    
    async def get_status(self) -> Dict[str, Any]:
        """Return current mock state"""
        return self.current_state.copy()
    
    async def emergency_stop(self) -> Dict[str, Any]:
        """Simulate emergency stop"""
        self.current_state["speed"] = 0
        self.current_state["is_moving"] = False
        self.current_state["emergency_mode"] = True
        return {
            "success": True,
            "message": "Emergency stop activated",
            "state": self.current_state.copy()
        }
    
    async def health_check(self) -> bool:
        """Always healthy in mock mode"""
        return True


class SerialHardwareInterface(HardwareInterface):
    """Real hardware communication via serial port"""
    
    def __init__(self, port: str = "/dev/ttyUSB0", baudrate: int = 9600):
        self.port = port
        self.baudrate = baudrate
        self.serial_connection = None
        # TODO: Initialize pyserial connection
        # import serial
        # self.serial_connection = serial.Serial(port, baudrate)
    
    async def send_command(self, intent: str, parameters: Dict[str, Any]) -> Dict[str, Any]:
        """Send command via serial"""
        # TODO: Implement actual serial communication
        # Format command as per your RF device protocol
        # Example: "CMD:STEER:LEFT:45\n"
        raise NotImplementedError("Serial communication not yet implemented")
    
    async def get_status(self) -> Dict[str, Any]:
        """Read status from serial"""
        raise NotImplementedError("Serial communication not yet implemented")
    
    async def emergency_stop(self) -> Dict[str, Any]:
        """Send emergency stop command"""
        raise NotImplementedError("Serial communication not yet implemented")
    
    async def health_check(self) -> bool:
        """Check serial connection"""
        raise NotImplementedError("Serial communication not yet implemented")


class HTTPHardwareInterface(HardwareInterface):
    """Hardware communication via HTTP API"""
    
    def __init__(self, base_url: str, timeout: int = 5):
        self.base_url = base_url.rstrip('/')
        self.timeout = timeout
        self.client = httpx.AsyncClient(timeout=timeout)
    
    async def send_command(self, intent: str, parameters: Dict[str, Any]) -> Dict[str, Any]:
        """Send command via HTTP POST"""
        try:
            response = await self.client.post(
                f"{self.base_url}/command",
                json={"intent": intent, "parameters": parameters}
            )
            response.raise_for_status()
            return response.json()
        except httpx.HTTPError as e:
            return {"success": False, "error": str(e)}
    
    async def get_status(self) -> Dict[str, Any]:
        """Get status via HTTP GET"""
        try:
            response = await self.client.get(f"{self.base_url}/status")
            response.raise_for_status()
            return response.json()
        except httpx.HTTPError as e:
            return {"error": str(e)}
    
    async def emergency_stop(self) -> Dict[str, Any]:
        """Emergency stop via HTTP POST"""
        try:
            response = await self.client.post(f"{self.base_url}/emergency-stop")
            response.raise_for_status()
            return response.json()
        except httpx.HTTPError as e:
            return {"success": False, "error": str(e)}
    
    async def health_check(self) -> bool:
        """Check if device API is responsive"""
        try:
            response = await self.client.get(f"{self.base_url}/health", timeout=2)
            return response.status_code == 200
        except Exception:
            return False
    
    async def __aenter__(self):
        return self
    
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        await self.client.aclose()


def get_hardware_interface() -> HardwareInterface:
    """Get hardware interface based on environment configuration"""
    interface_type = os.getenv("HARDWARE_INTERFACE", "mock").lower()
    
    if interface_type == "mock":
        return MockHardwareInterface()
    elif interface_type == "serial":
        port = os.getenv("SERIAL_PORT", "/dev/ttyUSB0")
        baudrate = int(os.getenv("SERIAL_BAUDRATE", "9600"))
        return SerialHardwareInterface(port=port, baudrate=baudrate)
    elif interface_type == "http":
        base_url = os.getenv("HARDWARE_API_URL", "http://localhost:3000")
        timeout = int(os.getenv("HARDWARE_TIMEOUT", "5"))
        return HTTPHardwareInterface(base_url=base_url, timeout=timeout)
    else:
        raise ValueError(f"Unknown hardware interface type: {interface_type}")

