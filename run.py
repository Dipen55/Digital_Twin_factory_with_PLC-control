"""
Smart Factory Industrial Digital Twin Dashboard Launcher
Runs the FastAPI SCADA backend and opens the digital twin command center in your default web browser.
"""

import os
import sys
import time
import webbrowser
import uvicorn

def main():
    port = 8000
    host = "127.0.0.1"
    url = f"http://{host}:{port}"
    print("=" * 70)
    print(" SMART FACTORY INDUSTRIAL DIGITAL TWIN - INDUSTRY 4.0 DASHBOARD")
    print("=" * 70)
    print(f" [●] Starting Industrial SCADA & Simulation Engine at {url}")
    print(f" [●] Authentication: EMP-1024 / Engineer Access")
    print(f" [●] Launching browser window...")
    print("=" * 70)

    # Delay opening browser slightly so server is bound
    import threading
    def open_browser():
        time.sleep(1.2)
        webbrowser.open(url)

    threading.Thread(target=open_browser, daemon=True).start()

    # Run Uvicorn server
    uvicorn.run("main:app", host=host, port=port, log_level="info", reload=False)

if __name__ == "__main__":
    main()
