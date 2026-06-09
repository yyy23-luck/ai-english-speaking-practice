#!/usr/bin/env python3
"""
Entry point — start the English Speaking Practice server.
Usage: python run.py
"""
import uvicorn
from app.config import settings

if __name__ == "__main__":
    import socket

    # Get local IP for LAN access
    local_ip = "127.0.0.1"
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        local_ip = s.getsockname()[0]
        s.close()
    except Exception:
        pass

    print(f"""
============================================================
         English Speaking Practice Tool

    Local:   http://127.0.0.1:{settings.PORT}
    Network: http://{local_ip}:{settings.PORT}

    Open the above URL in your browser.
    Other devices on the same network can use the Network URL.
    Press Ctrl+C to stop.
============================================================
    """)
    uvicorn.run(
        "app.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
        log_level="info",
    )
