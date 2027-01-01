import asyncio
import json
import math
import random
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Dict, List, Optional
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse, FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from plc_runtime import ProjectValidationError, build_factory_project, plc_runtime

app = FastAPI(title="Smart Factory Industrial Digital Twin API", version="2.0.0")


class MaintenanceScheduleCreate(BaseModel):
    zone_id: str
    scheduled_at: datetime
    note: str = Field(default="", max_length=240)


class MaintenanceOverrideRequest(BaseModel):
    enabled: bool

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------
# MASTER FACTORY DIMENSIONS & 12 INDUSTRIAL ZONES (ZONE A - ZONE L)
# Footprint: Length X = 60 m, Width Y = 35 m, Height = 8 m
# Origin = (0,0,0) Southwest/Front-Left corner
# ---------------------------------------------------------
FACTORY_DIMENSIONS = {
    "length_x": 60.0,
    "width_y": 35.0,
    "height_z": 8.0,
    "origin": [0.0, 0.0, 0.0],
    "unit": "meters"
}

ZONES = [
    {
        "id": "ZONE-A", "code": "A", "name": "RAW MATERIAL WAREHOUSE",
        "size": "8 × 10 m", "length": 8.0, "width": 10.0, "area": 80.0,
        "x_range": [0.0, 8.0], "y_range": [22.0, 32.0], "color": "#475569",
        "status": "RUNNING", "active_machines": "2/2", "energy_kwh": 3.4, "alarms_count": 0,
        "equipment": ["RAW-001", "MAT-001", "SEN-001", "RACK-A01", "RACK-A02", "RACK-A03", "FLT-001"],
        "desc": "Raw material storage, 3 rack rows, pallets PAL-A01..15, material loading station MAT-001, presence sensor SEN-001 & forklift aisle FLT-001."
    },
    {
        "id": "ZONE-B", "code": "B", "name": "FEEDING & SORTING",
        "size": "8 × 8 m", "length": 8.0, "width": 8.0, "area": 64.0,
        "x_range": [8.0, 16.0], "y_range": [13.0, 21.0], "color": "#0ea5e9",
        "status": "RUNNING", "active_machines": "3/3", "energy_kwh": 2.8, "alarms_count": 0,
        "equipment": ["FEED-001", "SORT-001", "CV-001", "SEN-002", "SEN-003"],
        "desc": "Part feeder hopper FEED-001, pneumatic sorting gate SORT-001, feeding conveyor CV-001, part detection SEN-002 & sorting sensor SEN-003."
    },
    {
        "id": "ZONE-C", "code": "C", "name": "MACHINING",
        "size": "12 × 10 m", "length": 12.0, "width": 10.0, "area": 120.0,
        "x_range": [16.0, 28.0], "y_range": [22.0, 32.0], "color": "#06b6d4",
        "status": "WARNING", "active_machines": "2/2", "energy_kwh": 12.8, "alarms_count": 1,
        "equipment": ["CNC-001", "CNC-002", "MTR-002", "CV-002", "SEN-004", "SEN-005"],
        "desc": "Primary CNC mill CNC-001, secondary lathe cell CNC-002, drive motor MTR-002, machining conveyor CV-002, chip bin & coolant circulation."
    },
    {
        "id": "ZONE-D", "code": "D", "name": "QUALITY INSPECTION",
        "size": "8 × 8 m", "length": 8.0, "width": 8.0, "area": 64.0,
        "x_range": [28.0, 36.0], "y_range": [13.0, 21.0], "color": "#10b981",
        "status": "RUNNING", "active_machines": "1/1", "energy_kwh": 1.9, "alarms_count": 0,
        "equipment": ["QC-001", "SEN-006", "SEN-007", "REJ-001", "REJ-002", "REWORK-001"],
        "desc": "Automated vision inspection station QC-001, PASS feed forward, physical FAIL diverter branch REJ-001, reject bin REJ-002 & rework bench."
    },
    {
        "id": "ZONE-E", "code": "E", "name": "INTERMEDIATE BUFFER",
        "size": "8 × 8 m", "length": 8.0, "width": 8.0, "area": 64.0,
        "x_range": [36.0, 44.0], "y_range": [22.0, 30.0], "color": "#6366f1",
        "status": "RUNNING", "active_machines": "1/1", "energy_kwh": 2.2, "alarms_count": 0,
        "equipment": ["BUF-001", "BUF-P01", "BUF-P02", "BUF-P03", "BUF-P04", "BUF-P05"],
        "desc": "Intermediate staging buffer BUF-001 with 5 accumulation positions BUF-P01..P05, pneumatic stopper cylinders & presence sensors."
    },
    {
        "id": "ZONE-F", "code": "F", "name": "ROBOTIC ASSEMBLY",
        "size": "10 × 10 m", "length": 10.0, "width": 10.0, "area": 100.0,
        "x_range": [44.0, 54.0], "y_range": [12.0, 22.0], "color": "#8b5cf6",
        "status": "RUNNING", "active_machines": "4/4", "energy_kwh": 8.4, "alarms_count": 0,
        "equipment": ["ROB-001", "ROB-002", "ASM-001", "ASM-002", "CV-005"],
        "desc": "Articulated pick & place robot ROB-001, assembly robot ROB-002, fixture ASM-001, fastening station ASM-002 & safety interlocked enclosure."
    },
    {
        "id": "ZONE-G", "code": "G", "name": "PRESSING / FASTENING",
        "size": "6 × 8 m", "length": 6.0, "width": 8.0, "area": 48.0,
        "x_range": [54.0, 60.0], "y_range": [22.0, 30.0], "color": "#ec4899",
        "status": "RUNNING", "active_machines": "1/1", "energy_kwh": 9.6, "alarms_count": 0,
        "equipment": ["PRS-001"],
        "desc": "Industrial press PRS-001 with upper & lower die tooling, hydraulic power pack, force sensors & pressure transducer monitoring."
    },
    {
        "id": "ZONE-H", "code": "H", "name": "FINAL TESTING",
        "size": "6 × 7 m", "length": 6.0, "width": 7.0, "area": 42.0,
        "x_range": [54.0, 60.0], "y_range": [13.0, 20.0], "color": "#f59e0b",
        "status": "RUNNING", "active_machines": "1/1", "energy_kwh": 2.1, "alarms_count": 0,
        "equipment": ["TST-001"],
        "desc": "Final functional testing station TST-001, dielectric safety verification, PASS diverter to packaging & FAIL reject diverter."
    },
    {
        "id": "ZONE-I", "code": "I", "name": "PACKAGING",
        "size": "8 × 8 m", "length": 8.0, "width": 8.0, "area": 64.0,
        "x_range": [44.0, 52.0], "y_range": [3.0, 11.0], "color": "#14b8a6",
        "status": "WARNING", "active_machines": "2/2", "energy_kwh": 4.1, "alarms_count": 1,
        "equipment": ["PKG-001", "MTR-003", "CV-006"],
        "desc": "Automatic cartoner & box sealer PKG-001, label printer, barcode/QR scanner, transfer motor MTR-003 & finished outfeed conveyor."
    },
    {
        "id": "ZONE-J", "code": "J", "name": "FINISHED GOODS WAREHOUSE",
        "size": "8 × 8 m", "length": 8.0, "width": 8.0, "area": 64.0,
        "x_range": [28.0, 36.0], "y_range": [3.0, 11.0], "color": "#3b82f6",
        "status": "RUNNING", "active_machines": "1/1", "energy_kwh": 3.8, "alarms_count": 0,
        "equipment": ["WH-001", "RACK-J01", "RACK-J02", "RACK-J03"],
        "desc": "Finished goods warehouse WH-001, storage rack columns RACK-J01..J03, pallet slots PALLET-J01..J15, RFID scanner & dispatch staging."
    },
    {
        "id": "ZONE-K", "code": "K", "name": "DISPATCH",
        "size": "8 × 6 m", "length": 8.0, "width": 6.0, "area": 48.0,
        "x_range": [16.0, 24.0], "y_range": [3.0, 9.0], "color": "#64748b",
        "status": "RUNNING", "active_machines": "1/1", "energy_kwh": 1.2, "alarms_count": 0,
        "equipment": ["DSP-001"],
        "desc": "Dispatch station DSP-001, order verification terminal, loading platform, pallet roller & truck loading dock interface."
    },
    {
        "id": "ZONE-L", "code": "L", "name": "CONTROL / ENGINEERING ROOM",
        "size": "14 × 8 m", "length": 14.0, "width": 8.0, "area": 112.0,
        "x_range": [0.0, 14.0], "y_range": [0.0, 8.0], "color": "#0284c7",
        "status": "RUNNING", "active_machines": "8/8", "energy_kwh": 3.1, "alarms_count": 0,
        "equipment": ["PLC-001", "PLC-RACK-001", "SCADA-001", "DB-001", "NET-001", "UPS-001", "ENG-001", "HMI-001", "MON-001"],
        "desc": "Physically separated glass-walled control room facing production floor. Main PLC, SCADA server, TimescaleDB, switch & master wall displays."
    }
]

# EXACT MAPPED INDUSTRIAL EQUIPMENT (DETERMINISTIC X, Y, Z COORDINATES ON 60m x 35m x 8m PLANT)
INITIAL_MACHINES = [
    # ZONE A: RAW MATERIAL WAREHOUSE (X=0-8, Y=22-32)
    {
        "tag": "RAW-001", "name": "Raw Material Storage Unit", "zone": "ZONE-A", "type": "Storage Cell",
        "status": "RUNNING", "health": 96, "load": 54, "temp": 24.2, "vibration": 0.8, "current": 6.2, "voltage": 400,
        "rpm": 0, "cycle_time": 10.0, "operating_hours": 5800, "risk": "LOW", "manufacturer": "Krupp Materials",
        "model": "K-STORE-80T", "install_date": "2023-01-10", "operator": "G. Vance", "energy_kw": 5.4,
        "pos": [4.0, 28.0, 0.0], "dim": [3.6, 2.5, 3.2],
        "failure_prob": 4, "rul_hours": 3200, "recommended_action": "Nominal inventory loading."
    },
    {
        "tag": "MAT-001", "name": "Material Loading Station", "zone": "ZONE-A", "type": "Loading Table",
        "status": "RUNNING", "health": 93, "load": 58, "temp": 26.5, "vibration": 1.1, "current": 8.4, "voltage": 400,
        "rpm": 920, "cycle_time": 12.0, "operating_hours": 6100, "risk": "LOW", "manufacturer": "Demag Cranes",
        "model": "ML-FEED-100", "install_date": "2023-02-14", "operator": "G. Vance", "energy_kw": 6.8,
        "pos": [6.5, 27.0, 0.0], "dim": [2.2, 1.8, 1.5],
        "failure_prob": 6, "rul_hours": 2900, "recommended_action": "Standard scheduled greasing."
    },
    {
        "tag": "SEN-001", "name": "Material Presence Optical Sensor", "zone": "ZONE-A", "type": "Photoelectric Sensor",
        "status": "RUNNING", "health": 98, "load": 50, "temp": 22.0, "vibration": 0.1, "current": 0.2, "voltage": 24,
        "rpm": 0, "cycle_time": 0.1, "operating_hours": 8900, "risk": "LOW", "manufacturer": "Sick Sensor",
        "model": "W280-2", "install_date": "2023-01-15", "operator": "G. Vance", "energy_kw": 0.1,
        "pos": [7.8, 27.0, 1.0], "dim": [0.4, 0.4, 0.6],
        "failure_prob": 2, "rul_hours": 4500, "recommended_action": "Optics clean."
    },

    # ZONE B: FEEDING & SORTING (X=8-16, Y=13-21)
    {
        "tag": "FEED-001", "name": "Vibratory Part Feeder", "zone": "ZONE-B", "type": "Vibratory Feeder",
        "status": "RUNNING", "health": 88, "load": 72, "temp": 38.2, "vibration": 3.6, "current": 7.4, "voltage": 230,
        "rpm": 2800, "cycle_time": 4.5, "operating_hours": 4450, "risk": "LOW", "manufacturer": "Sintronix",
        "model": "VIBRO-SORT-4", "install_date": "2023-01-18", "operator": "R. Sharma", "energy_kw": 8.5,
        "pos": [10.5, 17.0, 0.0], "dim": [2.4, 2.4, 2.8],
        "failure_prob": 14, "rul_hours": 1600, "recommended_action": "Leaf springs inspection in 28 days."
    },
    {
        "tag": "SORT-001", "name": "Pneumatic Sorting Station", "zone": "ZONE-B", "type": "Pneumatic Diverter",
        "status": "RUNNING", "health": 91, "load": 68, "temp": 32.4, "vibration": 2.2, "current": 5.1, "voltage": 230,
        "rpm": 0, "cycle_time": 2.2, "operating_hours": 5100, "risk": "LOW", "manufacturer": "Festo",
        "model": "DFM-G-40", "install_date": "2023-02-05", "operator": "R. Sharma", "energy_kw": 4.2,
        "pos": [13.0, 17.0, 0.0], "dim": [1.8, 1.6, 1.8],
        "failure_prob": 9, "rul_hours": 2400, "recommended_action": "Filter regulator check."
    },
    {
        "tag": "CV-001", "name": "Primary Infeed Conveyor", "zone": "ZONE-B", "type": "Belt Conveyor",
        "status": "RUNNING", "health": 89, "load": 65, "temp": 34.5, "vibration": 2.1, "current": 9.4, "voltage": 400,
        "rpm": 1440, "cycle_time": 6.0, "operating_hours": 7420, "risk": "LOW", "manufacturer": "FlexLink",
        "model": "FL-CONV-HD", "install_date": "2022-11-20", "operator": "R. Sharma", "energy_kw": 11.2,
        "pos": [15.0, 17.0, 0.0], "dim": [3.0, 1.2, 1.1],
        "failure_prob": 12, "rul_hours": 1850, "recommended_action": "Tension tracking alignment OK."
    },

    # ZONE C: MACHINING (X=16-28, Y=22-32)
    {
        "tag": "CNC-001", "name": "Primary 5-Axis Machining Center", "zone": "ZONE-C", "type": "CNC Mill",
        "status": "RUNNING", "health": 84, "load": 82, "temp": 52.4, "vibration": 2.8, "current": 38.6, "voltage": 415,
        "rpm": 18000, "cycle_time": 42.0, "operating_hours": 8950, "risk": "LOW", "manufacturer": "DMG MORI",
        "model": "DMU 65 monoBLOCK", "install_date": "2022-08-05", "operator": "K. Tanaka", "energy_kw": 46.5,
        "pos": [20.0, 27.0, 0.0], "dim": [4.2, 3.8, 3.4],
        "failure_prob": 16, "rul_hours": 940, "recommended_action": "Spindle coolant thermal compensation nominal."
    },
    {
        "tag": "CNC-002", "name": "Secondary CNC Lathe Station", "zone": "ZONE-C", "type": "CNC Lathe",
        "status": "WARNING", "health": 74, "load": 89, "temp": 58.7, "vibration": 4.6, "current": 42.1, "voltage": 415,
        "rpm": 6200, "cycle_time": 49.5, "operating_hours": 9410, "risk": "MEDIUM", "manufacturer": "Mazak",
        "model": "INTEGREX i-200", "install_date": "2022-09-12", "operator": "K. Tanaka", "energy_kw": 51.0,
        "pos": [25.0, 27.0, 0.0], "dim": [4.0, 3.6, 3.2],
        "failure_prob": 36, "rul_hours": 380, "recommended_action": "Bottleneck: Cycle time +18%. Inspect tool wear turret 2."
    },
    {
        "tag": "MTR-002", "name": "Machining Transfer Drive Motor", "zone": "ZONE-C", "type": "Drive Motor",
        "status": "RUNNING", "health": 86, "load": 70, "temp": 45.1, "vibration": 2.4, "current": 14.8, "voltage": 400,
        "rpm": 1450, "cycle_time": 4.0, "operating_hours": 6700, "risk": "LOW", "manufacturer": "Siemens",
        "model": "SIMOTICS 1FK7", "install_date": "2022-12-05", "operator": "K. Tanaka", "energy_kw": 12.0,
        "pos": [17.5, 27.0, 0.0], "dim": [1.4, 1.2, 1.2],
        "failure_prob": 15, "rul_hours": 1400, "recommended_action": "Grease replenishment scheduled in 35 days."
    },
    {
        "tag": "CV-002", "name": "Machining Interlink Conveyor", "zone": "ZONE-C", "type": "Roller Conveyor",
        "status": "RUNNING", "health": 90, "load": 64, "temp": 33.2, "vibration": 1.6, "current": 8.0, "voltage": 400,
        "rpm": 1200, "cycle_time": 6.0, "operating_hours": 7100, "risk": "LOW", "manufacturer": "Interroll",
        "model": "RollerDrive EC310", "install_date": "2022-10-10", "operator": "K. Tanaka", "energy_kw": 7.5,
        "pos": [22.5, 27.0, 0.0], "dim": [3.6, 1.2, 1.1],
        "failure_prob": 10, "rul_hours": 2100, "recommended_action": "Guide chain lubrication and tensioning."
    },

    # ZONE D: QUALITY INSPECTION (X=28-36, Y=13-21)
    {
        "tag": "QC-001", "name": "Automated 3D Vision Inspection", "zone": "ZONE-D", "type": "Vision System",
        "status": "RUNNING", "health": 96, "load": 62, "temp": 26.5, "vibration": 0.4, "current": 4.2, "voltage": 230,
        "rpm": 0, "cycle_time": 8.0, "operating_hours": 5120, "risk": "LOW", "manufacturer": "Keyence",
        "model": "LJ-X8000 3D Enclosure", "install_date": "2023-05-20", "operator": "S. Davis", "energy_kw": 5.2,
        "pos": [32.0, 17.0, 0.0], "dim": [2.6, 2.6, 2.8],
        "failure_prob": 4, "rul_hours": 3100, "recommended_action": "Optical quartz glass clean. Calibration valid."
    },
    {
        "tag": "REJ-001", "name": "Pneumatic Rejection Diverter", "zone": "ZONE-D", "type": "Pneumatic Diverter",
        "status": "RUNNING", "health": 92, "load": 20, "temp": 28.0, "vibration": 0.9, "current": 2.5, "voltage": 230,
        "rpm": 0, "cycle_time": 1.5, "operating_hours": 4800, "risk": "LOW", "manufacturer": "SMC Pneumatics",
        "model": "C96SD40", "install_date": "2023-05-22", "operator": "S. Davis", "energy_kw": 2.1,
        "pos": [34.0, 17.0, 0.0], "dim": [1.4, 1.2, 1.2],
        "failure_prob": 7, "rul_hours": 2600, "recommended_action": "Diverter arm stroke seal verification."
    },
    {
        "tag": "REJ-002", "name": "Quarantine Reject Bin", "zone": "ZONE-D", "type": "Reject Container",
        "status": "RUNNING", "health": 100, "load": 23, "temp": 21.0, "vibration": 0.0, "current": 0.0, "voltage": 0,
        "rpm": 0, "cycle_time": 0.0, "operating_hours": 0, "risk": "LOW", "manufacturer": "Schäfer Bins",
        "model": "REJ-BIN-500L", "install_date": "2023-01-01", "operator": "S. Davis", "energy_kw": 0.0,
        "pos": [34.0, 14.5, 0.0], "dim": [1.5, 1.5, 1.2],
        "failure_prob": 1, "rul_hours": 9999, "recommended_action": "23 defective parts staged for QA audit."
    },

    # ZONE E: INTERMEDIATE BUFFER (X=36-44, Y=22-30)
    {
        "tag": "BUF-001", "name": "Intermediate Buffer & Staging", "zone": "ZONE-E", "type": "Multi-Stage Buffer",
        "status": "RUNNING", "health": 90, "load": 74, "temp": 31.0, "vibration": 1.4, "current": 12.3, "voltage": 400,
        "rpm": 1200, "cycle_time": 5.0, "operating_hours": 7100, "risk": "LOW", "manufacturer": "Kardex Remstar",
        "model": "LR35 Accumulator", "install_date": "2022-10-10", "operator": "J. Cole", "energy_kw": 14.5,
        "pos": [40.0, 26.0, 0.0], "dim": [6.5, 2.4, 2.2],
        "failure_prob": 11, "rul_hours": 1950, "recommended_action": "Buffer positions BUF-P01..P05 sensors active."
    },

    # ZONE F: ROBOTIC ASSEMBLY (X=44-54, Y=12-22)
    {
        "tag": "ROB-001", "name": "6-Axis Pick & Place Robot", "zone": "ZONE-F", "type": "Articulated Robot",
        "status": "RUNNING", "health": 87, "load": 73, "temp": 48.0, "vibration": 2.2, "current": 4.8, "voltage": 400,
        "rpm": 3200, "cycle_time": 8.4, "operating_hours": 4821, "risk": "LOW", "manufacturer": "KUKA Robotics",
        "model": "KR 10 R1100-2", "install_date": "2023-06-11", "operator": "L. Kowalski", "energy_kw": 18.4,
        "pos": [47.0, 17.0, 0.0], "dim": [2.2, 2.2, 3.2],
        "failure_prob": 13, "rul_hours": 1720, "recommended_action": "Axis 3 gear backlash check scheduled in 28 days."
    },
    {
        "tag": "ROB-002", "name": "Robotic Assembly Cell 2", "zone": "ZONE-F", "type": "Articulated Robot",
        "status": "RUNNING", "health": 85, "load": 76, "temp": 46.2, "vibration": 2.0, "current": 5.0, "voltage": 400,
        "rpm": 3100, "cycle_time": 9.2, "operating_hours": 4600, "risk": "LOW", "manufacturer": "KUKA Robotics",
        "model": "KR 16 R1610", "install_date": "2023-06-15", "operator": "L. Kowalski", "energy_kw": 19.1,
        "pos": [51.0, 17.0, 0.0], "dim": [2.2, 2.2, 3.2],
        "failure_prob": 15, "rul_hours": 1500, "recommended_action": "Torque limit calibration nominal."
    },
    {
        "tag": "ASM-001", "name": "Precision Assembly Fixture", "zone": "ZONE-F", "type": "Assembly Fixture",
        "status": "RUNNING", "health": 92, "load": 68, "temp": 30.0, "vibration": 0.8, "current": 3.2, "voltage": 230,
        "rpm": 0, "cycle_time": 6.5, "operating_hours": 5100, "risk": "LOW", "manufacturer": "Schunk",
        "model": "VERO-S NSE", "install_date": "2023-07-01", "operator": "L. Kowalski", "energy_kw": 3.8,
        "pos": [49.0, 17.0, 0.0], "dim": [1.6, 1.4, 1.2],
        "failure_prob": 8, "rul_hours": 2300, "recommended_action": "Clamping pneumatic pressure verified at 6.0 bar."
    },
    {
        "tag": "ASM-002", "name": "Automatic Fastening Station", "zone": "ZONE-F", "type": "Fastener Unit",
        "status": "RUNNING", "health": 90, "load": 71, "temp": 35.4, "vibration": 1.7, "current": 6.8, "voltage": 230,
        "rpm": 1200, "cycle_time": 5.4, "operating_hours": 4900, "risk": "LOW", "manufacturer": "Atlas Copco",
        "model": "Tensor STR61", "install_date": "2023-07-10", "operator": "L. Kowalski", "energy_kw": 6.2,
        "pos": [53.0, 17.0, 0.0], "dim": [1.6, 1.4, 2.0],
        "failure_prob": 10, "rul_hours": 2000, "recommended_action": "Torque transducer calibration valid."
    },

    # ZONE G: PRESSING / FASTENING (X=54-60, Y=22-30)
    {
        "tag": "PRS-001", "name": "200T Hydraulic Stamping Press", "zone": "ZONE-G", "type": "Hydraulic Press",
        "status": "RUNNING", "health": 79, "load": 84, "temp": 56.8, "vibration": 4.9, "current": 64.0, "voltage": 415,
        "rpm": 850, "cycle_time": 7.8, "operating_hours": 9800, "risk": "MEDIUM", "manufacturer": "Schuler",
        "model": "TPH 200 Servo Press", "install_date": "2022-05-18", "operator": "A. Berg", "energy_kw": 78.5,
        "pos": [57.0, 26.0, 0.0], "dim": [4.5, 4.0, 5.8],
        "failure_prob": 29, "rul_hours": 510, "recommended_action": "Hydraulic proportional valve seal leak check."
    },

    # ZONE H: FINAL TESTING (X=54-60, Y=13-20)
    {
        "tag": "TST-001", "name": "End-of-Line Functional Safety Tester", "zone": "ZONE-H", "type": "Testing Station",
        "status": "RUNNING", "health": 90, "load": 64, "temp": 33.4, "vibration": 0.8, "current": 8.5, "voltage": 1000,
        "rpm": 0, "cycle_time": 6.5, "operating_hours": 5400, "risk": "LOW", "manufacturer": "Chroma",
        "model": "19032 Safety Tester", "install_date": "2023-03-29", "operator": "D. Miller", "energy_kw": 15.6,
        "pos": [57.0, 16.5, 0.0], "dim": [3.6, 3.2, 2.6],
        "failure_prob": 10, "rul_hours": 2100, "recommended_action": "Safety interlock relay continuity validation."
    },

    # ZONE I: PACKAGING (X=44-52, Y=3-11)
    {
        "tag": "PKG-001", "name": "Automatic Cartoner & Packer", "zone": "ZONE-I", "type": "Cartoner",
        "status": "WARNING", "health": 72, "load": 86, "temp": 50.1, "vibration": 4.2, "current": 19.8, "voltage": 400,
        "rpm": 1600, "cycle_time": 14.5, "operating_hours": 8700, "risk": "MEDIUM", "manufacturer": "Marchesini",
        "model": "MA 352 Continuous", "install_date": "2022-10-30", "operator": "T. Rossi", "energy_kw": 26.2,
        "pos": [48.0, 7.0, 0.0], "dim": [4.6, 3.4, 2.6],
        "failure_prob": 38, "rul_hours": 320, "recommended_action": "Downtime 43m logged. Carton pusher mechanical binding."
    },
    {
        "tag": "MTR-003", "name": "Conveyor Transfer Motor 3", "zone": "ZONE-I", "type": "Conveyor Motor",
        "status": "WARNING", "health": 64, "load": 82, "temp": 64.5, "vibration": 6.8, "current": 16.5, "voltage": 400,
        "rpm": 1420, "cycle_time": 4.8, "operating_hours": 8940, "risk": "HIGH", "manufacturer": "ABB Drive",
        "model": "M3BP 160MLB 4", "install_date": "2022-06-20", "operator": "T. Rossi", "energy_kw": 24.3,
        "pos": [50.5, 7.0, 0.0], "dim": [1.4, 1.2, 1.2],
        "failure_prob": 72, "rul_hours": 110, "recommended_action": "Inspect bearing and alignment. Vibration 6.8 mm/s exceeding ISO threshold."
    },

    # ZONE J: FINISHED GOODS WAREHOUSE (X=28-36, Y=3-11)
    {
        "tag": "WH-001", "name": "Finished Goods High-Bay Storage", "zone": "ZONE-J", "type": "Warehouse Staging",
        "status": "RUNNING", "health": 94, "load": 70, "temp": 24.0, "vibration": 0.4, "current": 12.0, "voltage": 400,
        "rpm": 0, "cycle_time": 15.0, "operating_hours": 7600, "risk": "LOW", "manufacturer": "Jungheinrich",
        "model": "RACK-SYS-J", "install_date": "2022-09-01", "operator": "H. Patel", "energy_kw": 14.0,
        "pos": [32.0, 7.0, 0.0], "dim": [5.5, 5.0, 6.2],
        "failure_prob": 6, "rul_hours": 2800, "recommended_action": "Pallet slots PALLET-J01..J15 RFID synchronized."
    },

    # ZONE K: DISPATCH (X=16-24, Y=3-9)
    {
        "tag": "DSP-001", "name": "Dispatch & Outbound Dock Terminal", "zone": "ZONE-K", "type": "Dispatch Bay",
        "status": "OFFLINE", "health": 88, "load": 0, "temp": 21.0, "vibration": 0.0, "current": 0.0, "voltage": 0,
        "rpm": 0, "cycle_time": 0.0, "operating_hours": 4200, "risk": "LOW", "manufacturer": "Hörmann Docks",
        "model": "DOCK-TERMINAL-20", "install_date": "2023-04-12", "operator": "H. Patel", "energy_kw": 0.0,
        "pos": [20.0, 6.0, 0.0], "dim": [4.8, 3.6, 2.4],
        "failure_prob": 8, "rul_hours": 2500, "recommended_action": "Dock terminal offline for scheduled firmware upgrade & sensor alignment."
    },

    # ZONE L: CONTROL / ENGINEERING ROOM (X=0-14, Y=0-8)
    {
        "tag": "PLC-001", "name": "Main Factory Automation PLC", "zone": "ZONE-L", "type": "Industrial Controller",
        "status": "RUNNING", "health": 99, "load": 38, "temp": 32.0, "vibration": 0.0, "current": 2.1, "voltage": 24,
        "rpm": 0, "cycle_time": 0.005, "operating_hours": 12000, "risk": "LOW", "manufacturer": "Siemens",
        "model": "SIMATIC S7-1518F", "install_date": "2022-01-10", "operator": "Marcus Vance", "energy_kw": 0.8,
        "pos": [3.0, 4.0, 0.0], "dim": [1.2, 0.8, 2.0],
        "failure_prob": 1, "rul_hours": 9999, "recommended_action": "Profinet bus cycle 5ms jitter 0.01%."
    },
    {
        "tag": "SCADA-001", "name": "Wonderware / Ignition SCADA Server", "zone": "ZONE-L", "type": "SCADA Server",
        "status": "RUNNING", "health": 98, "load": 42, "temp": 28.5, "vibration": 0.0, "current": 3.4, "voltage": 230,
        "rpm": 0, "cycle_time": 0.05, "operating_hours": 11500, "risk": "LOW", "manufacturer": "Dell EMC",
        "model": "PowerEdge R750", "install_date": "2022-01-15", "operator": "Marcus Vance", "energy_kw": 1.2,
        "pos": [5.5, 4.0, 0.0], "dim": [1.0, 0.8, 2.0],
        "failure_prob": 2, "rul_hours": 9999, "recommended_action": "OPC UA gateway active. 2400 tags synced."
    },
    {
        "tag": "DB-001", "name": "TimescaleDB Historian Server", "zone": "ZONE-L", "type": "Database Server",
        "status": "RUNNING", "health": 98, "load": 46, "temp": 29.0, "vibration": 0.0, "current": 3.8, "voltage": 230,
        "rpm": 0, "cycle_time": 0.01, "operating_hours": 11500, "risk": "LOW", "manufacturer": "Dell EMC",
        "model": "PowerEdge R750", "install_date": "2022-01-15", "operator": "Marcus Vance", "energy_kw": 1.4,
        "pos": [7.5, 4.0, 0.0], "dim": [1.0, 0.8, 2.0],
        "failure_prob": 2, "rul_hours": 9999, "recommended_action": "Write latency 3.2ms. Compression ratio 94%."
    },
    {
        "tag": "HMI-001", "name": "Control Room Operator Console", "zone": "ZONE-L", "type": "HMI Console",
        "status": "RUNNING", "health": 97, "load": 30, "temp": 24.0, "vibration": 0.0, "current": 1.2, "voltage": 230,
        "rpm": 0, "cycle_time": 0.0, "operating_hours": 8900, "risk": "LOW", "manufacturer": "Siemens",
        "model": "Comfort Panel PRO", "install_date": "2022-02-01", "operator": "Marcus Vance", "energy_kw": 0.4,
        "pos": [6.0, 2.0, 0.0], "dim": [2.4, 1.2, 1.1],
        "failure_prob": 2, "rul_hours": 9999, "recommended_action": "Engineer logged in: EMP-1024."
    },
    {
        "tag": "ENG-001", "name": "Lead Engineering Workstation", "zone": "ZONE-L", "type": "Engineering PC",
        "status": "RUNNING", "health": 98, "load": 45, "temp": 25.0, "vibration": 0.0, "current": 1.5, "voltage": 230,
        "rpm": 0, "cycle_time": 0.0, "operating_hours": 9500, "risk": "LOW", "manufacturer": "HP Enterprise",
        "model": "Z8 G4 Workstation", "install_date": "2022-01-20", "operator": "Marcus Vance", "energy_kw": 0.6,
        "pos": [9.5, 2.0, 0.0], "dim": [2.2, 1.2, 1.1],
        "failure_prob": 1, "rul_hours": 9999, "recommended_action": "TIA Portal v18 & Studio 5000 active."
    },
    {
        "tag": "MON-001", "name": "Control Center Master Video Wall", "zone": "ZONE-L", "type": "Monitoring Display",
        "status": "RUNNING", "health": 99, "load": 28, "temp": 26.0, "vibration": 0.0, "current": 2.2, "voltage": 230,
        "rpm": 0, "cycle_time": 0.0, "operating_hours": 12000, "risk": "LOW", "manufacturer": "Barco",
        "model": "OverView OVD-5521", "install_date": "2022-01-10", "operator": "Marcus Vance", "energy_kw": 0.9,
        "pos": [7.0, 7.2, 1.5], "dim": [6.0, 0.3, 2.4],
        "failure_prob": 1, "rul_hours": 9999, "recommended_action": "Factory synoptic & alarm banner synchronized."
    },
    {
        "tag": "FLT-001", "name": "Automated Forklift AGV", "zone": "ZONE-A", "type": "Forklift AGV",
        "status": "OFFLINE", "health": 92, "load": 0, "temp": 22.0, "vibration": 0.0, "current": 0.0, "voltage": 48,
        "rpm": 0, "cycle_time": 0.0, "operating_hours": 6200, "risk": "LOW", "manufacturer": "Toyota Material Handling",
        "model": "Autopilot ORE120", "install_date": "2023-01-20", "operator": "G. Vance", "energy_kw": 0.0,
        "pos": [2.5, 24.0, 0.0], "dim": [2.4, 1.4, 2.2],
        "failure_prob": 5, "rul_hours": 3100, "recommended_action": "AGV docked in charging bay. Offline pending next dispatch cycle."
    },
    {
        "tag": "REWORK-001", "name": "Quality Rework & Manual Inspection Station", "zone": "ZONE-D", "type": "Rework Bench",
        "status": "RUNNING", "health": 95, "load": 35, "temp": 23.0, "vibration": 0.1, "current": 2.0, "voltage": 230,
        "rpm": 0, "cycle_time": 18.0, "operating_hours": 5800, "risk": "LOW", "manufacturer": "Bosch Rexroth",
        "model": "ErgoStation 1500", "install_date": "2023-05-25", "operator": "S. Davis", "energy_kw": 1.2,
        "pos": [31.0, 14.5, 0.0], "dim": [2.2, 1.4, 1.8],
        "failure_prob": 3, "rul_hours": 4200, "recommended_action": "Manual inspection microscope & rework soldering OK."
    },
    {
        "tag": "CV-005", "name": "Assembly Main Infeed Conveyor", "zone": "ZONE-F", "type": "Conveyor Trunk",
        "status": "FAULT", "health": 48, "load": 0, "temp": 68.2, "vibration": 7.4, "current": 0.0, "voltage": 400,
        "rpm": 0, "cycle_time": 0.0, "operating_hours": 7900, "risk": "HIGH", "manufacturer": "Dorner",
        "model": "2200 Series Precision Belt", "install_date": "2022-11-15", "operator": "L. Kowalski", "energy_kw": 0.0,
        "pos": [49.0, 14.0, 0.0], "dim": [5.2, 1.2, 1.1],
        "failure_prob": 89, "rul_hours": 12, "recommended_action": "Motor thermal overload trip (E-048). Belt conveyor jammed at assembly trunk."
    }
]

# Ensure 3D coordinates (x=X, y=Height, z=Y south-north) on every machine
for m in INITIAL_MACHINES:
    m["x"] = m["pos"][0]
    m["y"] = m["pos"][2]
    m["z"] = m["pos"][1]

# Keep dynamic state
machines_data: Dict[str, dict] = {m["tag"]: dict(m) for m in INITIAL_MACHINES}

# Active alarms seed
ALARMS = [
    {
        "id": "ALM-1092", "tag": "CV-005", "machine": "Outfeed Main Conveyor Trunk", "alarm": "Motor Drive Jammed / Inverter Fault",
        "severity": "CRITICAL", "time": "10:42:31", "timestamp": "2026-10-07 10:42:31", "acknowledged": False, "status": "ACTIVE",
        "details": "Motor thermal overload trip, inverter error code E-048, immediate physical inspection required."
    },
    {
        "id": "ALM-1088", "tag": "MTR-003", "machine": "Conveyor Transfer Motor 3", "alarm": "High Vibration Threshold Exceeded (6.8 mm/s)",
        "severity": "WARNING", "time": "10:39:15", "timestamp": "2026-10-07 10:39:15", "acknowledged": False, "status": "ACTIVE",
        "details": "Spectral harmonics indicate inner bearing race degradation. RUL estimated at 110 hours."
    },
    {
        "id": "ALM-1085", "tag": "CNC-002", "machine": "Twin-Spindle CNC Lathe", "alarm": "High Temperature Spindle Bearings (58.7°C)",
        "severity": "WARNING", "time": "10:38:21", "timestamp": "2026-10-07 10:38:21", "acknowledged": True, "status": "ACTIVE",
        "details": "Temperature delta +14°C above baseline. Cycle time increased by 18%."
    },
    {
        "id": "ALM-1081", "tag": "PKG-001", "machine": "Automatic Cartoner & Packer", "alarm": "Carton Infeed Jam / Micro-Stoppage",
        "severity": "WARNING", "time": "10:31:08", "timestamp": "2026-10-07 10:31:08", "acknowledged": True, "status": "ACTIVE",
        "details": "Optical detector obscured for >30 seconds. Infeed buffer accumulating."
    },
    {
        "id": "ALM-1077", "tag": "PRS-001", "machine": "200T High-Tonnage Stamping Press", "alarm": "Hydraulic Oil Pressure Drop",
        "severity": "WARNING", "time": "10:25:40", "timestamp": "2026-10-07 10:25:40", "acknowledged": False, "status": "ACTIVE",
        "details": "Main hydraulic circuit pressure fluctuated between 165 - 195 bar."
    },
    {
        "id": "ALM-1065", "tag": "ROB-001", "machine": "6-Axis Robotic Assembly Cell 1", "alarm": "Cycle Time Deviation (+0.8s)",
        "severity": "INFO", "time": "10:14:02", "timestamp": "2026-10-07 10:14:02", "acknowledged": True, "status": "RESOLVED",
        "details": "Slight gripper settling delay on component pickup."
    },
    {
        "id": "ALM-1052", "tag": "QC-001", "machine": "Optical 3D Laser Scanner", "alarm": "Periodic Zero Calibration Reminder",
        "severity": "INFO", "time": "09:50:11", "timestamp": "2026-10-07 09:50:11", "acknowledged": True, "status": "RESOLVED",
        "details": "Daily automated zero-reference target check succeeded."
    },
    {
        "id": "ALM-1049", "tag": "ASRS-001", "machine": "Automated High-Bay Storage Crane", "alarm": "High Bay Bay-7 Rack Proximity Warning",
        "severity": "INFO", "time": "09:32:44", "timestamp": "2026-10-07 09:32:44", "acknowledged": True, "status": "RESOLVED",
        "details": "Laser distance sensor filtered transient pallet overhang."
    }
]

# History records per machine
MACHINE_HISTORIES = {
    "MTR-003": [
        {"date": "2026-09-12", "type": "Preventive Maintenance", "desc": "Bearing acoustic ultrasonic inspection and re-grease", "operator": "R. Evans"},
        {"date": "2026-08-23", "type": "Warning", "desc": "High temperature alert (62°C) under high shift load", "operator": "Auto-SCADA"},
        {"date": "2026-07-18", "type": "Repair", "desc": "Drive motor non-drive end bearing replaced and aligned", "operator": "M. Fletcher"},
        {"date": "2026-06-12", "type": "Normal Operation", "desc": "Quarterly thermographic audit passed with 0 anomalies", "operator": "M. Fletcher"},
        {"date": "2026-04-05", "type": "Faults", "desc": "Overcurrent trip during emergency e-stop test", "operator": "Safety Team"}
    ],
    "ROB-001": [
        {"date": "2026-09-15", "type": "Preventive Maintenance", "desc": "Wrist axis 5 & 6 harness replacement and torque calibration", "operator": "L. Kowalski"},
        {"date": "2026-08-02", "type": "Maintenance", "desc": "Semi-annual oil change in gearboxes J1-J3", "operator": "L. Kowalski"},
        {"date": "2026-06-20", "type": "Normal Operation", "desc": "Achieved 1,000,000 continuous pick-and-place cycles", "operator": "System"},
        {"date": "2026-05-11", "type": "Repairs", "desc": "Pneumatic vacuum suction cup cluster renewal", "operator": "M. Fletcher"}
    ],
    "CNC-001": [
        {"date": "2026-09-28", "type": "Maintenance", "desc": "Spindle taper regrind & dynamic balancing at 18,000 RPM", "operator": "DMG Field Service"},
        {"date": "2026-08-14", "type": "Preventive Maintenance", "desc": "Coolant tank filtration clean and pH conditioning", "operator": "K. Tanaka"},
        {"date": "2026-07-01", "type": "Faults", "desc": "Tool magazine indexing sensor switch replaced", "operator": "M. Fletcher"}
    ]
}

# Production Flow Stages for Overview
PRODUCTION_FLOW_STAGES = [
    {"stage": "RAW", "name": "Raw Materials", "tag": "RM-001", "status": "RUNNING", "count": 10520, "load": 48, "alarm": None},
    {"stage": "FEED", "name": "Bulk Infeed", "tag": "FEED-001", "status": "RUNNING", "count": 10150, "load": 70, "alarm": None},
    {"stage": "MACHINING", "name": "CNC Machining", "tag": "CNC-001", "status": "WARNING", "count": 9680, "load": 86, "alarm": "Tool Wear"},
    {"stage": "QUALITY", "name": "Laser Vision QC", "tag": "QC-001", "status": "RUNNING", "count": 9610, "load": 61, "alarm": None},
    {"stage": "BUFFER", "name": "Inter-Stage Buffer", "tag": "BUF-001", "status": "RUNNING", "count": 9540, "load": 74, "alarm": None},
    {"stage": "ASSEMBLY", "name": "Robotic Assembly", "tag": "ROB-001", "status": "RUNNING", "count": 9210, "load": 76, "alarm": None},
    {"stage": "PRESSING", "name": "Stamping Press", "tag": "PRS-001", "status": "RUNNING", "count": 8940, "load": 84, "alarm": "Pressure Var"},
    {"stage": "TESTING", "name": "Hi-Pot Testing", "tag": "TST-001", "status": "RUNNING", "count": 8720, "load": 64, "alarm": None},
    {"stage": "PACKAGING", "name": "Packaging Line", "tag": "PKG-001", "status": "WARNING", "count": 8450, "load": 86, "alarm": "Infeed Jam"},
    {"stage": "WAREHOUSE", "name": "ASRS High-Bay", "tag": "ASRS-001", "status": "RUNNING", "count": 8421, "load": 71, "alarm": None},
    {"stage": "DISPATCH", "name": "Dispatch AGV", "tag": "DSP-001", "status": "OFFLINE", "count": 8100, "load": 0, "alarm": "Docking Pad"}
]

# Client WebSocket connections
connected_websockets: List[WebSocket] = []

# System connectivity state
SYSTEM_STATUS = {
    "plc": {"status": "CONNECTED", "latency_ms": 12, "last_sync": "Live"},
    "scada": {"status": "CONNECTED", "latency_ms": 18, "last_sync": "Live"},
    "database": {"status": "CONNECTED", "latency_ms": 4, "last_sync": "Live"},
    "digital_twin": {"status": "SYNCED", "fps": 60, "last_sync": "Real-time"},
    "ml_engine": {"status": "READY", "model": "LSTM-Autoencoder RUL v3.4", "accuracy": "97.4%"}
}

# ---------------------------------------------------------
# SIMULATION BACKGROUND WORKER
# ---------------------------------------------------------
async def factory_simulation_worker():
    """Continuously updates factory parameters to simulate live industrial SCADA streaming."""
    tick = 0
    while True:
        try:
            tick += 1
            now_str = datetime.now().strftime("%H:%M:%S")

            # Small random fluctuations for realism
            for tag, machine in machines_data.items():
                if machine["status"] == "RUNNING":
                    # Temperature drifts around baseline
                    base_temp = 45 if "CNC" in tag or "PRS" in tag else 35
                    machine["temp"] = round(base_temp + math.sin(tick * 0.1 + hash(tag) % 10) * 3 + random.uniform(-0.5, 0.5), 1)
                    # Vibration
                    base_vib = 2.0
                    machine["vibration"] = round(base_vib + math.sin(tick * 0.15) * 0.5 + random.uniform(-0.1, 0.2), 2)
                    # Current
                    base_curr = 20 if "CNC" in tag or "PRS" in tag else 8
                    machine["current"] = round(base_curr + random.uniform(-0.6, 0.6), 1)
                elif tag == "MTR-003":  # Specifically keep MTR-003 as Warning per requirements
                    machine["vibration"] = round(6.8 + random.uniform(-0.2, 0.3), 2)
                    machine["temp"] = round(64.5 + random.uniform(-0.4, 0.6), 1)
                    machine["current"] = round(16.5 + random.uniform(-0.3, 0.4), 1)
                elif tag == "CV-005":  # Specifically keep CV-005 as FAULT
                    machine["vibration"] = 7.4
                    machine["temp"] = 68.2
                    machine["load"] = 0
                    machine["current"] = 0.0
                elif machine["status"] == "OFFLINE":
                    machine["load"] = 0
                    machine["rpm"] = 0
                    machine["current"] = 0.0
                    machine["vibration"] = 0.0

            # Broadcast to active WebSockets every 1.2 seconds
            if connected_websockets:
                payload = {
                    "type": "TELEMETRY_UPDATE",
                    "timestamp": now_str,
                    "kpis": {
                        "production": 8421 + (tick // 10),
                        "efficiency": round(91.2 + math.sin(tick * 0.05) * 0.4, 1),
                        "oee": round(87.4 + math.sin(tick * 0.04) * 0.3, 1),
                        "energy": round(428.0 + (tick * 0.12) % 15, 1),
                        "downtime": 17,
                        "rejects": 23
                    },
                    "status_summary": {
                        "running": sum(1 for m in machines_data.values() if m["status"] == "RUNNING"),
                        "warning": sum(1 for m in machines_data.values() if m["status"] == "WARNING"),
                        "fault": sum(1 for m in machines_data.values() if m["status"] == "FAULT"),
                        "offline": sum(1 for m in machines_data.values() if m["status"] == "OFFLINE")
                    },
                    "machines": [
                        {
                            "tag": m["tag"],
                            "status": m["status"],
                            "health": m["health"],
                            "load": m["load"],
                            "temp": m["temp"],
                            "vibration": m["vibration"],
                            "current": m["current"],
                            "risk": m["risk"]
                        }
                        for m in machines_data.values()
                    ]
                }
                dead_sockets = []
                for ws in connected_websockets:
                    try:
                        await ws.send_json(payload)
                    except Exception:
                        dead_sockets.append(ws)
                for ds in dead_sockets:
                    if ds in connected_websockets:
                        connected_websockets.remove(ds)
        except Exception as e:
            pass
        await asyncio.sleep(1.2)


MAINTENANCE_STORE_PATH = Path(__file__).with_name("maintenance_schedule_state.json")


def _load_maintenance_store():
    if not MAINTENANCE_STORE_PATH.exists():
        return {"schedules": [], "events": []}
    store = json.loads(MAINTENANCE_STORE_PATH.read_text(encoding="utf-8"))
    if (
        not isinstance(store, dict)
        or not isinstance(store.get("schedules"), list)
        or not isinstance(store.get("events"), list)
    ):
        raise RuntimeError("Maintenance schedule state file has an invalid format.")
    return store


_maintenance_store = _load_maintenance_store()
maintenance_schedules = _maintenance_store["schedules"]
maintenance_events = _maintenance_store["events"]


def _save_maintenance_store():
    temporary_path = MAINTENANCE_STORE_PATH.with_name(f"{MAINTENANCE_STORE_PATH.name}.tmp")
    temporary_path.write_text(
        json.dumps({"schedules": maintenance_schedules, "events": maintenance_events}, indent=2),
        encoding="utf-8",
    )
    temporary_path.replace(MAINTENANCE_STORE_PATH)


def _append_maintenance_event(schedule: dict, event_type: str, message: str):
    maintenance_events.append({
        "id": uuid.uuid4().hex,
        "schedule_id": schedule["id"],
        "zone_id": schedule["zone_id"],
        "event": event_type,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "message": message,
    })
    del maintenance_events[:-100]


def _refresh_maintenance_state(now: Optional[datetime] = None):
    current_time = now or datetime.now(timezone.utc)
    if current_time.tzinfo is None:
        current_time = current_time.replace(tzinfo=timezone.utc)
    current_time = current_time.astimezone(timezone.utc)
    state_changed = False
    zone_states = {}

    for schedule in maintenance_schedules:
        scheduled_at = datetime.fromisoformat(schedule["scheduled_at"]).astimezone(timezone.utc)
        if schedule["status"] == "scheduled" and scheduled_at <= current_time:
            schedule["status"] = "due"
            schedule["due_at"] = current_time.isoformat()
            zone_name = next(zone["name"] for zone in ZONES if zone["id"] == schedule["zone_id"])
            _append_maintenance_event(
                schedule,
                "maintenance_due",
                f"Scheduled maintenance is due for {schedule['zone_id']} ({zone_name}); the virtual zone is held off.",
            )
            state_changed = True

        if schedule["status"] not in {"scheduled", "due"}:
            continue

        seconds_remaining = math.floor((scheduled_at - current_time).total_seconds())
        manual_override = bool(schedule.get("manual_override", False))
        zone_states[schedule["zone_id"]] = {
            "schedule_id": schedule["id"],
            "zone_id": schedule["zone_id"],
            "scheduled_at": schedule["scheduled_at"],
            "status": schedule["status"],
            "seconds_remaining": seconds_remaining,
            "manual_override": manual_override,
            "shutdown": schedule["status"] == "due" and not manual_override,
        }

    if state_changed:
        _save_maintenance_store()
    plc_runtime.set_maintenance_zones(zone_states)
    return zone_states


def _maintenance_schedule_response():
    zone_states = _refresh_maintenance_state()
    schedules = []
    for schedule in reversed(maintenance_schedules):
        item = dict(schedule)
        zone_state = zone_states.get(schedule["zone_id"])
        if zone_state and zone_state["schedule_id"] == schedule["id"]:
            item["seconds_remaining"] = zone_state["seconds_remaining"]
            item["shutdown"] = zone_state["shutdown"]
        else:
            item["seconds_remaining"] = None
            item["shutdown"] = False
        schedules.append(item)
    return {
        "schedules": schedules,
        "events": list(reversed(maintenance_events[-30:])),
        "zones": [{"id": zone["id"], "name": zone["name"]} for zone in ZONES],
        "maintenance_zones": zone_states,
    }


def _create_maintenance_schedule(request: MaintenanceScheduleCreate):
    _refresh_maintenance_state()
    if request.zone_id not in {zone["id"] for zone in ZONES}:
        raise HTTPException(status_code=422, detail="Choose a valid factory zone.")
    if request.scheduled_at.tzinfo is None:
        raise HTTPException(status_code=422, detail="Schedule time must include a timezone.")
    if any(
        schedule["zone_id"] == request.zone_id
        and schedule["status"] in {"scheduled", "due"}
        for schedule in maintenance_schedules
    ):
        raise HTTPException(status_code=409, detail="This zone already has active maintenance scheduled.")

    schedule = {
        "id": uuid.uuid4().hex,
        "zone_id": request.zone_id,
        "scheduled_at": request.scheduled_at.astimezone(timezone.utc).isoformat(),
        "note": request.note.strip(),
        "status": "scheduled",
        "manual_override": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    maintenance_schedules.append(schedule)
    _append_maintenance_event(
        schedule,
        "maintenance_scheduled",
        f"Maintenance scheduled for {schedule['zone_id']} at {schedule['scheduled_at']}.",
    )
    _save_maintenance_store()
    _refresh_maintenance_state()
    return _maintenance_schedule_response()


def _set_maintenance_override(schedule_id: str, enabled: bool):
    _refresh_maintenance_state()
    schedule = next((item for item in maintenance_schedules if item["id"] == schedule_id), None)
    if schedule is None:
        raise HTTPException(status_code=404, detail="Maintenance schedule not found.")
    if schedule["status"] != "due":
        raise HTTPException(status_code=409, detail="Operator override is available only after maintenance is due.")
    if schedule.get("manual_override", False) != enabled:
        schedule["manual_override"] = enabled
        message = (
            f"Operator override enabled for {schedule['zone_id']}; normal virtual PLC interlocks still apply."
            if enabled
            else f"Maintenance hold reapplied to {schedule['zone_id']}."
        )
        _append_maintenance_event(schedule, "operator_override" if enabled else "hold_reapplied", message)
        _save_maintenance_store()
    _refresh_maintenance_state()
    return _maintenance_schedule_response()


def _complete_maintenance_schedule(schedule_id: str):
    _refresh_maintenance_state()
    schedule = next((item for item in maintenance_schedules if item["id"] == schedule_id), None)
    if schedule is None:
        raise HTTPException(status_code=404, detail="Maintenance schedule not found.")
    if schedule["status"] != "due":
        raise HTTPException(status_code=409, detail="Only due maintenance can be marked complete.")
    schedule["status"] = "completed"
    schedule["completed_at"] = datetime.now(timezone.utc).isoformat()
    schedule["manual_override"] = False
    _append_maintenance_event(
        schedule,
        "maintenance_completed",
        f"Maintenance marked complete for {schedule['zone_id']}; the zone follows normal PLC logic.",
    )
    _save_maintenance_store()
    _refresh_maintenance_state()
    return _maintenance_schedule_response()


def _cancel_maintenance_schedule(schedule_id: str):
    _refresh_maintenance_state()
    schedule = next((item for item in maintenance_schedules if item["id"] == schedule_id), None)
    if schedule is None:
        raise HTTPException(status_code=404, detail="Maintenance schedule not found.")
    if schedule["status"] != "scheduled":
        raise HTTPException(status_code=409, detail="Only future maintenance schedules can be cancelled.")
    schedule["status"] = "cancelled"
    schedule["cancelled_at"] = datetime.now(timezone.utc).isoformat()
    _append_maintenance_event(schedule, "maintenance_cancelled", f"Maintenance schedule cancelled for {schedule['zone_id']}.")
    _save_maintenance_store()
    _refresh_maintenance_state()
    return _maintenance_schedule_response()


async def virtual_plc_scan_worker():
    while True:
        _refresh_maintenance_state()
        plc_runtime.scan(machines_data)
        await asyncio.sleep(0.1)


@app.on_event("startup")
async def startup_event():
    asyncio.create_task(factory_simulation_worker())
    asyncio.create_task(virtual_plc_scan_worker())

# ---------------------------------------------------------
# AUTHENTICATION
# ---------------------------------------------------------
class LoginRequest(BaseModel):
    employee_id: str
    password: str

@app.post("/api/login")
async def login(req: LoginRequest):
    # Allow EMP-1024 (and demo passwords)
    if req.employee_id.strip().upper() == "EMP-1024" or req.employee_id.strip() != "":
        return {
            "success": True,
            "token": "tok_industrial_emp1024_auth",
            "user": {
                "id": req.employee_id.strip().upper() or "EMP-1024",
                "name": "Marcus Vance",
                "role": "Lead Automation Engineer",
                "department": "Smart Operations",
                "clearance": "Level 4 (SCADA & Control Room)",
                "shift": "A-Shift (06:00 - 14:00)"
            }
        }
    raise HTTPException(status_code=401, detail="Invalid Employee ID or Password")

# ---------------------------------------------------------
# REST API ENDPOINTS
# ---------------------------------------------------------

@app.get("/api/factory/overview")
async def get_factory_overview():
    running_count = sum(1 for m in machines_data.values() if m["status"] == "RUNNING")
    warning_count = sum(1 for m in machines_data.values() if m["status"] == "WARNING")
    fault_count = sum(1 for m in machines_data.values() if m["status"] == "FAULT")
    offline_count = sum(1 for m in machines_data.values() if m["status"] == "OFFLINE")

    return {
        "timestamp": datetime.now().strftime("%H:%M:%S"),
        "kpis": {
            "production": {"value": "8,421", "unit": "Units", "trend": "+4.2%", "trend_dir": "up", "target": "10,000"},
            "efficiency": {"value": "91.2%", "unit": "", "trend": "+1.8%", "trend_dir": "up", "target": "90.0%"},
            "oee": {"value": "87.4%", "unit": "", "trend": "+0.6%", "trend_dir": "up", "target": "85.0%"},
            "energy": {"value": "428", "unit": "kWh", "trend": "-2.1%", "trend_dir": "down", "target": "450 kWh"},
            "downtime": {"value": "17", "unit": "min", "trend": "-12.5%", "trend_dir": "down", "target": "< 25 min"},
            "rejects": {"value": "23", "unit": "Pcs", "trend": "-3.8%", "trend_dir": "down", "target": "< 30"}
        },
        "status_summary": {
            "running": running_count,
            "warning": warning_count,
            "fault": fault_count,
            "offline": offline_count,
            "total": len(machines_data)
        },
        "production_flow": PRODUCTION_FLOW_STAGES,
        "zones": ZONES,
        "maintenance_zones": _refresh_maintenance_state(),
        "system_status": SYSTEM_STATUS
    }

@app.get("/api/zones")
async def get_zones_api():
    return {
        "dimensions": FACTORY_DIMENSIONS,
        "zones": ZONES,
        "maintenance_zones": _refresh_maintenance_state(),
    }

@app.get("/api/zones/{zone_id}")
async def get_zone_detail(zone_id: str):
    zid = zone_id.upper()
    zone = next((z for z in ZONES if z["id"] == zid or z["code"] == zid), None)
    if not zone:
        raise HTTPException(status_code=404, detail="Zone not found")
    zone_machines = [m for m in machines_data.values() if m["zone"] == zone["id"]]
    zone_alarms = [a for a in ALARMS if any(m["tag"] == a.get("tag") for m in zone_machines)]
    return {
        "zone": zone,
        "maintenance": _refresh_maintenance_state().get(zone["id"]),
        "machines": zone_machines,
        "alarms": zone_alarms,
        "stats": {
            "total_machines": len(zone_machines),
            "running_machines": sum(1 for m in zone_machines if m["status"] == "RUNNING"),
            "warning_machines": sum(1 for m in zone_machines if m["status"] == "WARNING"),
            "fault_machines": sum(1 for m in zone_machines if m["status"] == "FAULT"),
            "total_energy_kw": round(sum(m.get("energy_kw", 0) for m in zone_machines), 2),
            "avg_health": round(sum(m.get("health", 95) for m in zone_machines) / max(1, len(zone_machines)), 1)
        }
    }

@app.get("/api/machines")
async def get_machines(search: Optional[str] = None, zone: Optional[str] = None, status: Optional[str] = None):
    results = list(machines_data.values())
    if search:
        s = search.lower()
        results = [
            m for m in results
            if s in m["tag"].lower() or s in m["name"].lower() or s in m["type"].lower() or s in m["operator"].lower()
        ]
    if zone and zone != "ALL":
        results = [m for m in results if m["zone"].lower() == zone.lower()]
    if status and status != "ALL":
        results = [m for m in results if m["status"].lower() == status.lower()]
    return results

@app.get("/api/machines/{tag}")
async def get_machine_detail(tag: str):
    tag_clean = tag.upper()
    if tag_clean not in machines_data:
        raise HTTPException(status_code=404, detail=f"Machine {tag} not found")
    machine = machines_data[tag_clean]
    history = MACHINE_HISTORIES.get(tag_clean, [
        {"date": "2026-09-01", "type": "Preventive Maintenance", "desc": "Standard lubrication & diagnostics check", "operator": machine["operator"]},
        {"date": "2026-07-15", "type": "Normal Operation", "desc": "Passed quarterly calibration tests", "operator": "QA Team"}
    ])
    return {
        "machine": machine,
        "history": history,
        "alarms": [a for a in ALARMS if a["tag"] == tag_clean]
    }

@app.get("/api/machines/{tag}/telemetry_history")
async def get_machine_telemetry_history(tag: str, timeframe: str = "24H"):
    tag_clean = tag.upper()
    machine = machines_data.get(tag_clean, machines_data["MTR-003"])
    
    # Generate realistic historical time series points
    points_count = 24 if timeframe == "24H" else 30 if timeframe == "30D" else 7 if timeframe == "7D" else 12
    base_vibration = machine["vibration"]
    base_temp = machine["temp"]
    base_current = machine["current"]
    base_load = machine["load"]
    base_energy = machine.get("energy_kw", 20.0)

    labels = []
    vib_data = []
    temp_data = []
    curr_data = []
    load_data = []
    energy_data = []
    prod_data = []

    now = datetime.now()
    for i in range(points_count):
        if timeframe == "24H":
            t = (now - timedelta(hours=points_count - i - 1)).strftime("%H:00")
        elif timeframe in ["7D", "30D"]:
            t = (now - timedelta(days=points_count - i - 1)).strftime("%b %d")
        else:
            t = f"Wk {i+1}"
        labels.append(t)

        # Gradual trend
        trend_factor = (i / points_count) if tag_clean in ["MTR-003", "CV-005"] else 0
        v = round(base_vibration * (0.8 + 0.4 * trend_factor) + random.uniform(-0.2, 0.2), 2)
        te = round(base_temp * (0.9 + 0.2 * trend_factor) + random.uniform(-1.0, 1.0), 1)
        c = round(base_current + random.uniform(-0.5, 0.5), 1)
        l = min(100, max(10, round(base_load + random.uniform(-5, 5))))
        en = round(base_energy * (l / 100) + random.uniform(-1, 1), 1)
        pr = random.randint(320, 390)

        vib_data.append(max(0, v))
        temp_data.append(te)
        curr_data.append(c)
        load_data.append(l)
        energy_data.append(en)
        prod_data.append(pr)

    return {
        "tag": tag_clean,
        "timeframe": timeframe,
        "labels": labels,
        "metrics": {
            "vibration": vib_data,
            "temperature": temp_data,
            "current": curr_data,
            "load": load_data,
            "energy": energy_data,
            "production": prod_data
        }
    }

MACHINE_FAULT_DIAGNOSTICS = {
    "MTR-003": {
        "fault_reason": "High DE bearing vibration (6.8 mm/s RMS) & dynamic angular misalignment exceeding ISO 10816 Class II",
        "suggested_operation": "Execute laser shaft realignment, replace drive-end deep-groove ball bearing (SKF 6208-2RS), and re-torque mounting bolts to 85 Nm.",
        "last_maint_action": "Bearing ultrasonic lubrication and acoustic spectrum frequency check",
        "operated_by": "M. Vance (Lead Reliability Eng)",
        "last_maint_date": "2026-09-12",
        "install_date": "2022-10-30"
    },
    "CV-005": {
        "fault_reason": "Drive inverter overload trip (F004) & conveyor roller bearing friction drag accumulation",
        "suggested_operation": "Inspect roller guide sprockets, clear belt debris, reset Allen-Bradley PowerFlex 525 VFD, and verify drive chain tension.",
        "last_maint_action": "Emergency VFD thermal trip reset & sprocket chain realignment",
        "operated_by": "R. Evans (Electrical Tech)",
        "last_maint_date": "2026-09-20",
        "install_date": "2023-06-12"
    },
    "CNC-002": {
        "fault_reason": "Tool insert wear offset exceedance & lathe spindle bearing thermal drift (58.7°C under heavy roughing)",
        "suggested_operation": "Index station 4 finishing carbide insert (CNMG 120408), flush coolant line filter, and run Renishaw optical tool touch-probe calibration.",
        "last_maint_action": "Lathe spindle runout laser calibration and 3-jaw chuck regrind",
        "operated_by": "K. Tanaka (CNC Specialist)",
        "last_maint_date": "2026-09-18",
        "install_date": "2022-08-15"
    },
    "PKG-001": {
        "fault_reason": "Rotary carton feeder vacuum cup pressure drop (-0.42 bar vs -0.75 bar nominal) causing flap erecting micro-stops",
        "suggested_operation": "Replace 4x silicone suction bellows, clean vacuum generator venturi filter, and lubricate tamp cylinder linear guide rail.",
        "last_maint_action": "Pneumatic solenoid valve manifold seal replacement",
        "operated_by": "T. Rossi (Packaging Tech)",
        "last_maint_date": "2026-09-25",
        "install_date": "2022-10-30"
    },
    "PRS-001": {
        "fault_reason": "Hydraulic proportional valve pressure ripple & accumulator nitrogen pre-charge drop to 82 bar",
        "suggested_operation": "Re-charge Rexroth bladder accumulator to 110 bar N2, change return line 10µm filter element, and inspect manifold seal rings.",
        "last_maint_action": "Hydraulic oil ISO 4406 cleanliness test & particulate filtration",
        "operated_by": "A. Berg (Hydraulics Lead)",
        "last_maint_date": "2026-09-08",
        "install_date": "2022-05-18"
    },
    "ROB-001": {
        "fault_reason": "Axis 3 gear backlash increase (+0.08°) & wrist harness flex fatigue cycle threshold alert",
        "suggested_operation": "Perform KUKA KRC4 zero-point mastering, check axis 3 timing belt tension, and schedule semi-annual dress pack replacement.",
        "last_maint_action": "Wrist axis 5 & 6 cable harness renewal and gripper pneumatic seal test",
        "operated_by": "L. Kowalski (Robotics Eng)",
        "last_maint_date": "2026-09-15",
        "install_date": "2023-06-11"
    },
    "QC-001": {
        "fault_reason": "Optical 3D triangulation laser quartz window dust attenuation & baseline coordinate drift",
        "suggested_operation": "Clean quartz protective optics with lens-grade isopropanol, execute 3D calibration target routine, and verify laser diode intensity.",
        "last_maint_action": "Zero-point coordinate grid recalibration & lens clean",
        "operated_by": "S. Davis (Vision QC Eng)",
        "last_maint_date": "2026-09-22",
        "install_date": "2023-05-20"
    },
    "ASRS-001": {
        "fault_reason": "High-bay stacker crane optical distance sensor reflector smudge & hoist brake pad wear",
        "suggested_operation": "Clean SICK optical distance sensor reflector, calibrate laser distance offset, and inspect hoist electromagnetic brake gap (0.45mm).",
        "last_maint_action": "Hoist wire rope tension check & travel limit switch test",
        "operated_by": "J. Cole (Warehouse Tech)",
        "last_maint_date": "2026-09-10",
        "install_date": "2022-11-05"
    },
    "DSP-001": {
        "fault_reason": "Dispatch Outbound Terminal is offline for scheduled dock terminal firmware update & optical barrier alignment.",
        "suggested_operation": "Complete firmware flash via Ethernet, verify optical pallet barrier sensors, and reconnect to Logistics SCADA gateway.",
        "last_maint_action": "Scheduled dock door safety interlock inspection & hydraulic leveler test",
        "operated_by": "H. Patel (Dispatch Specialist)",
        "last_maint_date": "2026-10-02",
        "install_date": "2023-04-12"
    },
    "FLT-001": {
        "fault_reason": "Autonomous Forklift AGV is offline docked in charging bay awaiting next outbound dispatch cycle.",
        "suggested_operation": "Verify Li-Ion battery state of charge (>85%), inspect LiDAR laser scanner safety zones, and enable autonomous guidance dispatch.",
        "last_maint_action": "Drive wheel polyurethane tire inspection & optical reflector cleaning",
        "operated_by": "G. Vance (Logistics Automation Tech)",
        "last_maint_date": "2026-09-28",
        "install_date": "2023-01-20"
    }
}

@app.get("/api/maintenance")
async def get_maintenance_overview():
    total = len(machines_data)
    now = datetime.now()

    table = []
    for m in machines_data.values():
        h = m.get("health", 85)
        tag = m["tag"]

        # Deterministic calculation of days required until maintenance
        if h < 50:
            days = 0
            days_str = "0 Days (Immediate Overdue)"
            status_text = "Critical"
            urgency = "CRITICAL"
        elif h < 70:
            days = max(1, int((h - 45) // 4))
            days_str = f"{days} Days to go"
            status_text = "Warning"
            urgency = "HIGH"
        elif h < 85:
            days = int(7 + (h - 70) * 1.2)
            days_str = f"{days} Days to go"
            status_text = "Monitor"
            urgency = "SOON"
        else:
            tag_hash = sum(ord(c) for c in tag)
            days = int(25 + (tag_hash % 24))
            days_str = f"{days} Days to go"
            status_text = "Healthy"
            urgency = "HEALTHY"

        m["days_until_maintenance"] = days

        # Lookup diagnostics or build realistic deterministic metadata
        diag = MACHINE_FAULT_DIAGNOSTICS.get(tag, {})
        install_date = diag.get("install_date", m.get("install_date", "2023-01-15"))
        tag_seed = sum(ord(c) for c in tag)
        last_maint_days_ago = 14 + (tag_seed % 35)
        last_maint_date = diag.get("last_maint_date", (now - timedelta(days=last_maint_days_ago)).strftime("%Y-%m-%d"))
        last_action = diag.get("last_maint_action", f"Routine 500h preventive inspection, bearing lubrication, and calibration")
        operated_by = diag.get("operated_by", m.get("operator", "M. Vance (Engineer)"))
        
        fault_reason = diag.get("fault_reason", "Nominal operational wear; all sensor channels within ISO/IEC tolerance envelopes.")
        suggested_op = diag.get("suggested_operation", m.get("recommended_action", "Execute scheduled ISO 10816 vibration check and lubrication top-up."))

        sched_date = (now + timedelta(days=days)).strftime("%Y-%m-%d")
        rul_h = m.get("rul_hours", 2100)
        pred_days = max(days + 1, min(120, int(rul_h / 24)))
        pred_date = (now + timedelta(days=pred_days)).strftime("%Y-%m-%d")

        report_file_name = f"Maint_Report_{tag}_{now.strftime('%Y%m')}.pdf"

        table.append({
            "tag": tag,
            "machine": m["name"],
            "type": m["type"],
            "zone": m["zone"],
            "health": h,
            "risk": m.get("risk", "LOW"),
            "days_until_maintenance": days,
            "days_text": days_str,
            "days_to_go": days,
            "next_maintenance": days_str,
            "urgency": urgency,
            "status": status_text,
            "rul_hours": rul_h,
            "failure_prob": m.get("failure_prob", 8),
            "install_date": install_date,
            "last_maintenance_date": last_maint_date,
            "last_maintenance_action": last_action,
            "operated_by": operated_by,
            "fault_reason": fault_reason,
            "suggested_operation": suggested_op,
            "scheduled_maintenance_date": sched_date,
            "predictive_maintenance_date": pred_date,
            "report_file": report_file_name,
            "report_url": f"/api/maintenance/{tag}/report"
        })

    # Sort so most urgent (least days remaining) are displayed first
    table.sort(key=lambda x: (x["days_until_maintenance"], x["health"]))

    healthy_count = sum(1 for row in table if row["urgency"] == "HEALTHY")
    soon_count = sum(1 for row in table if row["urgency"] == "SOON")
    high_risk_count = sum(1 for row in table if row["urgency"] == "HIGH")
    critical_count = sum(1 for row in table if row["urgency"] == "CRITICAL")

    return {
        "summary": {
            "total_machines": total,
            "healthy": healthy_count,
            "maintenance_soon": soon_count,
            "high_risk": high_risk_count,
            "critical": critical_count
        },
        "table": table,
        "maintenance_zones": _refresh_maintenance_state(),
    }

@app.get("/api/maintenance/schedules")
async def list_maintenance_schedules():
    return _maintenance_schedule_response()


@app.post("/api/maintenance/schedules")
async def create_maintenance_schedule(request: MaintenanceScheduleCreate):
    return _create_maintenance_schedule(request)


@app.post("/api/maintenance/schedules/{schedule_id}/override")
async def set_maintenance_operator_override(schedule_id: str, request: MaintenanceOverrideRequest):
    return _set_maintenance_override(schedule_id, request.enabled)


@app.post("/api/maintenance/schedules/{schedule_id}/complete")
async def complete_maintenance_schedule(schedule_id: str):
    return _complete_maintenance_schedule(schedule_id)


@app.delete("/api/maintenance/schedules/{schedule_id}")
async def cancel_maintenance_schedule(schedule_id: str):
    return _cancel_maintenance_schedule(schedule_id)


@app.get("/api/maintenance/{tag}/report")
async def get_maintenance_report(tag: str):
    tag_clean = tag.upper()
    if tag_clean not in machines_data:
        raise HTTPException(status_code=404, detail=f"Machine {tag} not found")
    m = machines_data[tag_clean]
    diag = MACHINE_FAULT_DIAGNOSTICS.get(tag_clean, {})
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    # Generate certified industrial maintenance report text file
    content = f"""========================================================================================
SMART FACTORY INDUSTRIAL DIGITAL TWIN • CERTIFIED MAINTENANCE REPORT
SECTOR ALPHA • INDUSTRY 4.0 TELEMETRY & ASSET RELIABILITY DIVISION
========================================================================================
REPORT REFERENCE : REP-MNT-{tag_clean}-{datetime.now().strftime('%Y%m%d')}
GENERATED AT     : {now_str}
ASSET TAG        : {tag_clean}
EQUIPMENT NAME   : {m.get('name')}
EQUIPMENT TYPE   : {m.get('type')}
LOCATION / ZONE  : {m.get('zone')}
MANUFACTURER     : {m.get('manufacturer', 'Industrial Core')}
MODEL NUMBER     : {m.get('model', 'Standard')}
OPERATOR / LEAD  : {m.get('operator', 'M. Vance (Lead Engineer)')}
----------------------------------------------------------------------------------------
1. EQUIPMENT LIFECYCLE & AUDIT TIMELINE
----------------------------------------------------------------------------------------
Installed Date           : {diag.get('install_date', m.get('install_date', '2023-01-15'))}
Last Maintenance Date    : {diag.get('last_maint_date', '2026-09-12')}
Last Maintenance Action  : {diag.get('last_maint_action', 'Semi-annual preventive servicing and lubrication')}
Technician Sign-off      : {diag.get('operated_by', m.get('operator', 'M. Vance'))}

Next Scheduled Maint.    : {(datetime.now() + timedelta(days=m.get('days_until_maintenance', 14))).strftime('%Y-%m-%d')}
Days To Go (Countdown)   : {m.get('days_until_maintenance', 14)} Days Remaining
Predictive Maint. Date   : {(datetime.now() + timedelta(days=max(15, int(m.get('rul_hours', 2100)/24)))).strftime('%Y-%m-%d')} (ML RUL Basis)
Estimated RUL            : {m.get('rul_hours', 2100)} Operating Hours
Failure Probability      : {m.get('failure_prob', 8)}%

----------------------------------------------------------------------------------------
2. CURRENT SENSOR TELEMETRY & HEALTH READINGS
----------------------------------------------------------------------------------------
Health Index             : {m.get('health')}% (Status: {m.get('status')})
Risk Classification      : {m.get('risk', 'LOW')}
Bearing Vibration        : {m.get('vibration')} mm/s RMS (ISO 10816 Threshold: 4.5 mm/s)
Operating Temperature    : {m.get('temp')} °C (Class B Thermal Limit: 75.0 °C)
Motor Current Draw       : {m.get('current')} A
Operating Voltage        : {m.get('voltage', 400)} V
Shaft Speed (RPM)        : {m.get('rpm', 1450)} RPM
Load Factor              : {m.get('load')}%
Total Operating Hours    : {m.get('operating_hours', 6500)} Hours

----------------------------------------------------------------------------------------
3. ANOMALY ROOT CAUSE & FAULT DIAGNOSIS
----------------------------------------------------------------------------------------
Identified Fault Reason  :
{diag.get('fault_reason', 'Nominal operations. Telemetry channels within calibrated baseline envelopes.')}

----------------------------------------------------------------------------------------
4. RECOMMENDED REMEDIATION OPERATION
----------------------------------------------------------------------------------------
Suggested Operation Steps:
{diag.get('suggested_operation', m.get('recommended_action', 'Execute scheduled preventive calibration and lubrication top-up.'))}

----------------------------------------------------------------------------------------
5. DIGITAL TWIN VERIFICATION
----------------------------------------------------------------------------------------
SCADA Bus Telemetry Sync : VALIDATED (OPC-UA Node ns=2;s={tag_clean})
PLC Ladder Logic Check   : NORMAL
Sign-off Engineer        : {diag.get('operated_by', 'M. Vance (Lead Reliability Engineer)')}
========================================================================================
END OF REPORT
"""
    return Response(
        content=content,
        media_type="text/plain",
        headers={"Content-Disposition": f"attachment; filename=Maintenance_Report_{tag_clean}.txt"}
    )

@app.get("/api/maintenance/{tag}/report_detail")
async def get_maintenance_report_detail(tag: str):
    tag_clean = tag.upper()
    if tag_clean not in machines_data:
        raise HTTPException(status_code=404, detail=f"Machine {tag} not found")
    m = machines_data[tag_clean]
    diag = MACHINE_FAULT_DIAGNOSTICS.get(tag_clean, {})
    now = datetime.now()
    days = m.get("days_until_maintenance", 14)

    return {
        "tag": tag_clean,
        "name": m.get("name"),
        "type": m.get("type"),
        "zone": m.get("zone"),
        "manufacturer": m.get("manufacturer", "Industrial Core"),
        "model": m.get("model", "Standard"),
        "operator": m.get("operator", "M. Vance"),
        "health": m.get("health"),
        "status": m.get("status"),
        "risk": m.get("risk", "LOW"),
        "temp": m.get("temp"),
        "vibration": m.get("vibration"),
        "current": m.get("current"),
        "load": m.get("load"),
        "rul_hours": m.get("rul_hours", 2100),
        "failure_prob": m.get("failure_prob", 8),
        "install_date": diag.get("install_date", m.get("install_date", "2023-01-15")),
        "last_maintenance_date": diag.get("last_maint_date", "2026-09-12"),
        "last_maintenance_action": diag.get("last_maint_action", "Routine periodic lubrication and inspection"),
        "operated_by": diag.get("operated_by", m.get("operator", "M. Vance")),
        "fault_reason": diag.get("fault_reason", "Nominal operations. Telemetry channels within calibrated baseline envelopes."),
        "suggested_operation": diag.get("suggested_operation", m.get("recommended_action", "Execute scheduled preventive calibration and lubrication top-up.")),
        "scheduled_maintenance_date": (now + timedelta(days=days)).strftime("%Y-%m-%d"),
        "predictive_maintenance_date": (now + timedelta(days=max(days + 2, int(m.get("rul_hours", 2100)/24)))).strftime("%Y-%m-%d"),
        "days_to_go": days,
        "report_file": f"Maint_Report_{tag_clean}_{now.strftime('%Y%m')}.pdf"
    }

@app.get("/api/predictive")
async def get_predictive_center():
    # Visual condition map grouping
    healthy_list = [m for m in machines_data.values() if m["health"] >= 85]
    monitor_list = [m for m in machines_data.values() if 75 <= m["health"] < 85]
    soon_list = [m for m in machines_data.values() if 55 <= m["health"] < 75]
    critical_list = [m for m in machines_data.values() if m["health"] < 55]

    featured_card = machines_data["MTR-003"]
    return {
        "featured": {
            "tag": featured_card["tag"],
            "name": featured_card["name"],
            "type": featured_card["type"],
            "health_score": featured_card["health"],
            "failure_risk": featured_card["risk"],
            "failure_probability": f"{featured_card['failure_prob']}%",
            "estimated_rul": f"{featured_card['rul_hours']} HOURS",
            "recommended_action": featured_card["recommended_action"],
            "parameters": {
                "temperature": f"{featured_card['temp']} °C",
                "vibration": f"{featured_card['vibration']} mm/s",
                "current": f"{featured_card['current']} A",
                "rpm": featured_card["rpm"],
                "load": f"{featured_card['load']}%",
                "operating_hours": f"{featured_card['operating_hours']:,} h",
                "energy": f"{featured_card['energy_kw']} kW",
                "previous_failures": "1 (Motor Bearing, 2026-07-18)",
                "maintenance_history": "Last inspected 2026-09-12"
            },
            "root_cause_explanation": "Bearing degradation: Vibration spectrum demonstrates 3x harmonics on inner race frequency (BPFI = 108.4 Hz). Surface contact fatigue is causing thermal dissipation rise to 64.5°C."
        },
        "condition_map": {
            "healthy": healthy_list,
            "monitor": monitor_list,
            "maintenance_soon": soon_list,
            "critical": critical_list
        }
    }

@app.get("/api/production")
async def get_production_page():
    return {
        "target": 10000,
        "actual": 8421,
        "achievement_rate": "84.2%",
        "good_units": 8398,
        "rejected_units": 23,
        "quality_rate": "99.72%",
        "takt_time_sec": 7.2,
        "avg_cycle_time_sec": 8.4,
        "cycle_time_target_sec": 8.0,
        "line_availability_pct": 96.4,
        "wip_units_total": 178,
        "shift_eta": "13:48",
        "active_batch": {
            "id": "BATCH #A88-29",
            "product": "Automotive Aluminum Chassis Block",
            "material": "AlSi10Mg-T6 Die-Cast",
            "lead": "Shift Lead: M. Vance (#4092)",
            "start_time": "06:00:00"
        },
        "hourly_timeline": {
            "hours": ["06:00", "07:00", "08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00"],
            "target_cumulative": [1250, 2500, 3750, 5000, 6250, 7500, 8750, 10000, 10000],
            "actual_cumulative": [1310, 2680, 4100, 5620, 7150, 8421, None, None, None],
            "hourly_good": [1305, 1366, 1417, 1516, 1526, 1268, None, None, None],
            "hourly_scrap": [5, 4, 3, 4, 4, 3, None, None, None],
            "hourly_quality_pct": [99.62, 99.71, 99.79, 99.74, 99.74, 99.76, None, None, None]
        },
        "cycle_times": [
            {"station": "CNC-001", "name": "5-Axis Milling", "target_ct": 8.0, "actual_ct": 7.8, "variance_pct": -2.5, "status": "OPTIMAL"},
            {"station": "CNC-002", "name": "Twin Lathe Cell", "target_ct": 8.0, "actual_ct": 9.4, "variance_pct": 17.5, "status": "BOTTLENECK"},
            {"station": "ROB-001", "name": "6-Axis Handling", "target_ct": 8.0, "actual_ct": 7.6, "variance_pct": -5.0, "status": "OPTIMAL"},
            {"station": "PRS-001", "name": "200T Stamping Press", "target_ct": 8.0, "actual_ct": 8.1, "variance_pct": 1.25, "status": "NORMAL"},
            {"station": "ASM-001", "name": "Rotary Assembly Cell", "target_ct": 8.0, "actual_ct": 8.7, "variance_pct": 8.75, "status": "ELEVATED"},
            {"station": "TST-001", "name": "Vision / Laser QC", "target_ct": 8.0, "actual_ct": 7.9, "variance_pct": -1.25, "status": "OPTIMAL"},
            {"station": "PKG-001", "name": "Box Case Packer", "target_ct": 8.0, "actual_ct": 8.3, "variance_pct": 3.75, "status": "NORMAL"}
        ],
        "wip_buffers": [
            {"buffer_id": "BUF-01", "name": "CNC → Robotic Cell", "current": 48, "capacity": 60, "pct": 80.0, "status": "HIGH"},
            {"buffer_id": "BUF-02", "name": "Robotic → Stamping Press", "current": 22, "capacity": 50, "pct": 44.0, "status": "BALANCED"},
            {"buffer_id": "BUF-03", "name": "Press → Rotary Assembly", "current": 35, "capacity": 50, "pct": 70.0, "status": "BALANCED"},
            {"buffer_id": "BUF-04", "name": "Assembly → Automated QC", "current": 58, "capacity": 60, "pct": 96.7, "status": "CRITICAL"},
            {"buffer_id": "BUF-05", "name": "QC → Palletizing / Pack", "current": 15, "capacity": 40, "pct": 37.5, "status": "LOW"}
        ],
        "station_matrix": [
            {"station": "CNC-001", "name": "5-Axis Milling Cell", "operation": "Rough Milling & Face Contour", "target": 9000, "actual": 9680, "good": 9668, "scrap": 12, "fpy": "99.88%", "cycle_time": "7.8s", "status": "Running", "operator": "J. Doe (#1024)"},
            {"station": "CNC-002", "name": "Twin-Spindle Lathe", "operation": "Precision Turning & Bore", "target": 9000, "actual": 7420, "good": 7409, "scrap": 11, "fpy": "99.85%", "cycle_time": "9.4s", "status": "Pacing (Slow)", "operator": "A. Smith (#1089)"},
            {"station": "ROB-001", "name": "6-Axis Handling Robot", "operation": "Pallet Pick & In-feed Transfer", "target": 9000, "actual": 9210, "good": 9210, "scrap": 0, "fpy": "100.0%", "cycle_time": "7.6s", "status": "Running", "operator": "Auto (#ROB-SYS)"},
            {"station": "PRS-001", "name": "200T Stamping Press", "operation": "Billet Stamping & Form", "target": 9000, "actual": 8940, "good": 8935, "scrap": 5, "fpy": "99.94%", "cycle_time": "8.1s", "status": "Running", "operator": "R. Kumar (#1102)"},
            {"station": "ASM-001", "name": "Rotary Assembly Cell", "operation": "Fastener Insertion & Press-fit", "target": 9000, "actual": 8810, "good": 8798, "scrap": 12, "fpy": "99.86%", "cycle_time": "8.7s", "status": "Queue Alert", "operator": "K. Patel (#1077)"},
            {"station": "TST-001", "name": "Vision / Laser QC Station", "operation": "3D Coordinate & Surface Scan", "target": 9000, "actual": 8720, "good": 8697, "scrap": 23, "fpy": "99.74%", "cycle_time": "7.9s", "status": "Running", "operator": "T. Wilson (#1045)"},
            {"station": "PKG-001", "name": "Case Packer & Cartoner", "operation": "Cartoning, Taping & Barcoding", "target": 9000, "actual": 8450, "good": 8448, "scrap": 2, "fpy": "99.98%", "cycle_time": "8.3s", "status": "Running", "operator": "S. Lee (#1140)"}
        ]
    }

@app.get("/api/analytics")
async def get_analytics_page():
    prod_data = await get_production_page()
    return {
        "production": prod_data,
        "efficiency": {
            "oee": 87.4,
            "availability": 92.1,
            "performance": 94.8,
            "quality": 99.7,
            "world_class_benchmark": 85.0,
            "machine_efficiency": [
                {"tag": "CNC-001", "efficiency": 93.4},
                {"tag": "CNC-002", "efficiency": 78.2},
                {"tag": "ROB-001", "efficiency": 95.1},
                {"tag": "PRS-001", "efficiency": 88.6},
                {"tag": "PKG-001", "efficiency": 81.3}
            ]
        },
        "analytics_kpis": {
            "plant_mtbf_hrs": 164.5,
            "plant_mttr_min": 24.6,
            "copq_cost_usd": 412.50,
            "co2_emissions_kg": 186.2,
            "co2_per_unit_g": 22.1
        },
        "oee_history_7d": {
            "days": ["Mon (-6d)", "Tue (-5d)", "Wed (-4d)", "Thu (-3d)", "Fri (-2d)", "Sat (-1d)", "Today"],
            "oee": [82.1, 84.5, 83.8, 86.2, 85.9, 88.1, 87.4],
            "availability": [88.5, 90.2, 89.4, 91.8, 91.0, 93.0, 92.1],
            "performance": [93.1, 94.0, 93.9, 94.2, 94.6, 95.0, 94.8],
            "quality": [99.6, 99.7, 99.8, 99.7, 99.8, 99.7, 99.7],
            "benchmark": [85.0, 85.0, 85.0, 85.0, 85.0, 85.0, 85.0]
        },
        "six_big_losses": [
            {"category": "Equipment Breakdowns", "loss_mins": 12.0, "impact_type": "Availability", "color": "#ef4444"},
            {"category": "Setup & Adjustments", "loss_mins": 8.0, "impact_type": "Availability", "color": "#f97316"},
            {"category": "Idling & Minor Stops", "loss_mins": 14.0, "impact_type": "Performance", "color": "#f59e0b"},
            {"category": "Reduced Running Speed", "loss_mins": 19.0, "impact_type": "Performance", "color": "#eab308"},
            {"category": "Process Defects / Scrap", "loss_mins": 6.0, "impact_type": "Quality", "color": "#ec4899"},
            {"category": "Startup / Ramping Loss", "loss_mins": 4.0, "impact_type": "Quality", "color": "#8b5cf6"}
        ],
        "net_operating_time_min": 417.0,
        "total_planned_time_min": 480.0,
        "reliability_by_machine": [
            {"tag": "CNC-001", "name": "5-Axis Mill", "mtbf_hrs": 185, "mttr_mins": 18, "availability_pct": 94.2},
            {"tag": "CNC-002", "name": "Lathe Cell", "mtbf_hrs": 98, "mttr_mins": 36, "availability_pct": 82.5},
            {"tag": "ROB-001", "name": "Robot Arm", "mtbf_hrs": 240, "mttr_mins": 12, "availability_pct": 98.1},
            {"tag": "PRS-001", "name": "Stamping Press", "mtbf_hrs": 145, "mttr_mins": 28, "availability_pct": 91.0},
            {"tag": "ASM-001", "name": "Rotary Assembly", "mtbf_hrs": 112, "mttr_mins": 31, "availability_pct": 86.4},
            {"tag": "TST-001", "name": "QC Scanner", "mtbf_hrs": 210, "mttr_mins": 15, "availability_pct": 96.8},
            {"tag": "PKG-001", "name": "Packager", "mtbf_hrs": 130, "mttr_mins": 22, "availability_pct": 89.2}
        ],
        "defect_pareto": [
            {"defect": "Dimensional Tolerance (+0.04mm)", "count": 10, "pct": 43.5, "cum_pct": 43.5},
            {"defect": "Surface Burr / Edge Roughness", "count": 6, "pct": 26.1, "cum_pct": 69.6},
            {"defect": "Thread Pitch Mismatch", "count": 3, "pct": 13.0, "cum_pct": 82.6},
            {"defect": "Gasket Seat Misalignment", "count": 2, "pct": 8.7, "cum_pct": 91.3},
            {"defect": "Carton Flap Feed Scuff", "count": 2, "pct": 8.7, "cum_pct": 100.0}
        ],
        "energy_intensity": {
            "hours": ["06:00", "07:00", "08:00", "09:00", "10:00", "11:00"],
            "hourly_kwh": [78.2, 72.4, 70.1, 69.8, 68.9, 68.6],
            "units_produced": [1310, 1370, 1420, 1520, 1530, 1271],
            "kwh_per_100_units": [5.97, 5.28, 4.94, 4.59, 4.50, 5.40]
        },
        "downtime": {
            "total_minutes": 17,
            "by_machine": [
                {"machine": "CV-005", "minutes": 12, "reason": "Drive Jam"},
                {"machine": "PKG-001", "minutes": 3, "reason": "Infeed Obstruction"},
                {"machine": "CNC-002", "minutes": 2, "reason": "Tool Check"}
            ],
            "by_reason": [
                {"reason": "Mechanical Drive Jam", "minutes": 12, "percent": 70.6},
                {"reason": "Infeed Micro-Stoppage", "minutes": 3, "percent": 17.6},
                {"reason": "Tool Offset Check", "minutes": 2, "percent": 11.8}
            ]
        },
        "bottlenecks": [
            {"rank": 1, "tag": "CNC-002", "issue": "Cycle time +18%", "impact": "Pacing machining buffer output", "action": "Rebalance tool offsets"},
            {"rank": 2, "tag": "ASM-001", "issue": "Availability 82%", "impact": "Assembly cell queue accumulation", "action": "Check gripper feed timing"},
            {"rank": 3, "tag": "PKG-001", "issue": "Downtime 43 min", "impact": "Secondary packaging buffer bottleneck", "action": "Clear carton flap guides"}
        ],
        "energy": {
            "total_kwh": 428.0,
            "peak_kw": 512.4,
            "energy_per_unit": "0.051 kWh / unit",
            "trend_percent": -2.1,
            "by_zone": [
                {"zone": "MACHINING", "kwh": 129.3, "color": "#06b6d4"},
                {"zone": "PRESSING", "kwh": 78.5, "color": "#ec4899"},
                {"zone": "FEEDING & CONV", "kwh": 64.2, "color": "#0ea5e9"},
                {"zone": "RAW MATERIAL", "kwh": 50.5, "color": "#4a5568"},
                {"zone": "PACKAGING", "kwh": 46.1, "color": "#14b8a6"},
                {"zone": "ASSEMBLY", "kwh": 30.4, "color": "#8b5cf6"},
                {"zone": "TESTING", "kwh": 29.0, "color": "#f59e0b"}
            ],
            "top_consumers": [
                {"tag": "PRS-001", "name": "200T Stamping Press", "power_kw": 78.5},
                {"tag": "CNC-002", "name": "Twin-Spindle Lathe", "power_kw": 51.0},
                {"tag": "CNC-001", "name": "5-Axis Milling Cell", "power_kw": 46.5},
                {"tag": "ASRS-001", "name": "ASRS Crane", "power_kw": 34.0},
                {"tag": "CNC-003", "name": "High-Speed Drill", "power_kw": 31.8}
            ]
        }
    }

@app.get("/api/alarms")
async def get_alarms():
    critical = sum(1 for a in ALARMS if a["severity"] == "CRITICAL" and a["status"] == "ACTIVE")
    warning = sum(1 for a in ALARMS if a["severity"] == "WARNING" and a["status"] == "ACTIVE")
    info = sum(1 for a in ALARMS if a["severity"] == "INFO" or a["status"] == "RESOLVED")

    return {
        "counts": {
            "critical": critical,
            "warning": warning,
            "info": info,
            "total_active": critical + warning
        },
        "alarms": ALARMS
    }

@app.post("/api/alarms/{alarm_id}/ack")
async def acknowledge_alarm(alarm_id: str):
    for a in ALARMS:
        if a["id"] == alarm_id:
            a["acknowledged"] = True
            return {"success": True, "alarm": a}
    raise HTTPException(status_code=404, detail="Alarm not found")

@app.get("/api/reports")
async def get_reports_list():
    return [
        {"id": "REP-DAILY", "title": "DAILY FACTORY REPORT", "category": "Production & OEE", "generated": "2026-10-07 08:00", "size": "1.4 MB", "status": "Ready"},
        {"id": "REP-PROD", "title": "PRODUCTION REPORT", "category": "Yield & Throughput", "generated": "2026-10-07 09:30", "size": "2.8 MB", "status": "Ready"},
        {"id": "REP-MACH", "title": "MACHINE PERFORMANCE", "category": "Cycle Times & Availability", "generated": "2026-10-07 09:00", "size": "3.1 MB", "status": "Ready"},
        {"id": "REP-MAINT", "title": "MAINTENANCE REPORT", "category": "Work Orders & MTBF/MTTR", "generated": "2026-10-06 18:00", "size": "1.9 MB", "status": "Ready"},
        {"id": "REP-ENERGY", "title": "ENERGY REPORT", "category": "Consumption & ISO 50001", "generated": "2026-10-07 07:00", "size": "890 KB", "status": "Ready"},
        {"id": "REP-ALARM", "title": "ALARM REPORT", "category": "Critical Events & Response Times", "generated": "2026-10-07 10:00", "size": "650 KB", "status": "Ready"},
        {"id": "REP-PREDICT", "title": "PREDICTIVE MAINTENANCE REPORT", "category": "ML Health Scoring & RUL", "generated": "2026-10-07 10:15", "size": "4.2 MB", "status": "Ready"}
    ]

@app.get("/api/reports/{report_id}/export")
async def export_report(report_id: str, format: str = "json"):
    rep_meta = {
        "report_id": report_id,
        "exported_by": "EMP-1024",
        "exported_at": datetime.now().isoformat(),
        "factory": "Smart Manufacturing Plant - Sector Alpha",
        "format": format
    }
    if report_id == "REP-DAILY":
        data = {**rep_meta, "summary": "Daily operations normal. 8421 units produced. OEE 87.4%."}
    elif report_id == "REP-PREDICT":
        data = {**rep_meta, "predictive_alerts": [machines_data["MTR-003"], machines_data["CV-005"]]}
    else:
        data = {**rep_meta, "machines_overview": list(machines_data.values())}

    if format == "csv":
        import io
        import csv
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["TAG", "Machine", "Zone", "Status", "Health", "Load", "Temp", "Vibration", "Risk"])
        for m in machines_data.values():
            writer.writerow([m["tag"], m["name"], m["zone"], m["status"], m["health"], m["load"], m["temp"], m["vibration"], m["risk"]])
        return HTMLResponse(content=output.getvalue(), media_type="text/csv", headers={"Content-Disposition": f"attachment; filename={report_id}.csv"})
    
    return data

@app.get("/api/admin")
async def get_admin_data():
    return {
        "users": [
            {"id": "EMP-1024", "name": "Marcus Vance", "role": "Lead Automation Engineer", "status": "Active", "last_login": "Today 08:14"},
            {"id": "EMP-1011", "name": "Sarah Connor", "role": "Plant Operations Manager", "status": "Active", "last_login": "Today 07:30"},
            {"id": "EMP-1089", "name": "Elena Rostova", "role": "Reliability Specialist", "status": "Active", "last_login": "Yesterday 16:45"},
            {"id": "EMP-2041", "name": "Taro Tanaka", "role": "CNC Line Operator", "status": "Active", "last_login": "Today 06:00"},
            {"id": "EMP-2055", "name": "Liam Murphy", "role": "Maintenance Technician", "status": "Active", "last_login": "Today 08:45"}
        ],
        "roles": [
            {"role": "Administrator", "users_count": 2, "permissions": "Full control, System configuration, User provisioning"},
            {"role": "Engineer", "users_count": 8, "permissions": "Digital twin control, Parameter tuning, Alarm management, Diagnostics"},
            {"role": "Operator", "users_count": 24, "permissions": "Live dashboard view, Station acknowledgment, HMI controls"}
        ],
        "system": {
            "database": "TimescaleDB Industrial Edition (Connected)",
            "data_source": "OPC-UA / MQTT Industrial IoT Broker",
            "refresh_interval": "1.2 seconds (Real-time telemetry stream)",
            "system_status": "ONLINE & SYNCHRONIZED",
            "plc_connections": "16 Siemens S7-1500 & Allen-Bradley ControlLogix",
            "scada_server": "Wonderware / Ignition Edge Gateway v8.1",
            "ml_engine": "TensorFlow / Scikit-Learn RUL Estimator v3.4"
        }
    }

@app.get("/api/system/status")
async def get_system_status():
    return SYSTEM_STATUS

# ---------------------------------------------------------
# WEBSOCKET STREAMING
# ---------------------------------------------------------
@app.websocket("/ws/telemetry")
async def websocket_telemetry(websocket: WebSocket):
    await websocket.accept()
    connected_websockets.append(websocket)
    try:
        # Send initial full state immediately
        await websocket.send_json({
            "type": "INITIAL_STATE",
            "timestamp": datetime.now().strftime("%H:%M:%S"),
            "machines": list(machines_data.values()),
            "system_status": SYSTEM_STATUS
        })
        while True:
            # Receive client ping or commands (e.g. acknowledge alarm or change machine status)
            data = await websocket.receive_text()
            try:
                msg = json.loads(data)
                if msg.get("action") == "PING":
                    await websocket.send_json({"type": "PONG", "timestamp": datetime.now().strftime("%H:%M:%S")})
            except Exception:
                pass
    except WebSocketDisconnect:
        if websocket in connected_websockets:
            connected_websockets.remove(websocket)
    except Exception:
        if websocket in connected_websockets:
            connected_websockets.remove(websocket)


class PlcCompileRequest(BaseModel):
    project: dict


class PlcTwinInputs(BaseModel):
    zone_capacity: Dict[str, bool]
    completed_products: int = 0
    zone_presence: Dict[str, bool] = Field(default_factory=dict)
    zone_occupancy_counts: Dict[str, int] = Field(default_factory=dict)
    zone_exit_counts: Dict[str, int] = Field(default_factory=dict)

class PlcInputForce(BaseModel):
    tag: str
    value: bool


@app.get("/api/plc/runtime/template")
async def get_factory_plc_template():
    project = build_factory_project()
    now = datetime.now().isoformat()
    project["metadata"]["createdAt"] = now
    project["metadata"]["updatedAt"] = now
    return project


@app.post("/api/plc/runtime/compile")
async def compile_virtual_plc(request: PlcCompileRequest):
    try:
        return plc_runtime.compile(request.project)
    except ProjectValidationError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post("/api/plc/runtime/start")
async def start_virtual_plc():
    try:
        plc_runtime.start()
        return plc_runtime.scan(machines_data)
    except ProjectValidationError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@app.post("/api/plc/runtime/stop")
async def stop_virtual_plc():
    return plc_runtime.stop()


@app.post("/api/plc/runtime/inputs")
async def update_virtual_plc_inputs(inputs: PlcTwinInputs):
    try:
        plc_runtime.update_zone_capacity(
            inputs.zone_capacity,
            inputs.completed_products,
            inputs.zone_presence,
            inputs.zone_occupancy_counts,
            inputs.zone_exit_counts,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return plc_runtime.snapshot()


@app.post("/api/plc/runtime/inputs/force")
async def force_virtual_plc_input(force: PlcInputForce):
    try:
        plc_runtime.force_input(force.tag, force.value)
        return plc_runtime.scan(machines_data)
    except ProjectValidationError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.delete("/api/plc/runtime/inputs/force")
async def release_all_virtual_plc_input_forces():
    plc_runtime.release_all_input_forces()
    return plc_runtime.scan(machines_data)


@app.delete("/api/plc/runtime/inputs/force/{tag_name}")
async def release_virtual_plc_input_force(tag_name: str):
    plc_runtime.release_input_force(tag_name)
    return plc_runtime.scan(machines_data)


@app.get("/api/plc/runtime")
async def get_virtual_plc_runtime():
    return plc_runtime.snapshot()


# ---------------------------------------------------------
# STATIC FILES SERVING
# ---------------------------------------------------------
# Mount static files after API routes
app.mount("/static", StaticFiles(directory="static"), name="static")

@app.get("/")
async def root():
    return FileResponse("static/index.html")

@app.get("/plc")
async def plc_engineering():
    return FileResponse("static/plc.html")

@app.get("/factory-analysis")
async def factory_analysis():
    return FileResponse("EXISTING_FACTORY_ANALYSIS.md", media_type="text/markdown")

@app.get("/plc-control-manual")
async def plc_control_manual():
    return FileResponse("static/PLC_CONTROL_MANUAL.md", media_type="text/markdown")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
