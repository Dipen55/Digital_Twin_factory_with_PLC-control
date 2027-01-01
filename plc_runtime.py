import copy
import re
import time
from typing import Dict, Optional


PROJECT_FORMAT = "smart-factory-plc-project"
PROJECT_VERSION = 2
ZONE_IDS = tuple(f"ZONE-{letter}" for letter in "ABCDEFGHIJKL")
TAG_PATTERN = re.compile(r"^[A-Za-z_][A-Za-z0-9_.]{0,62}$")
ZONE_MACHINE_MAP = {
    "ZONE-A": ["RAW-001", "MAT-001", "SEN-001"],
    "ZONE-B": ["FEED-001", "SORT-001", "CV-001"],
    "ZONE-C": ["CNC-001", "CNC-002", "MTR-002", "CV-002"],
    "ZONE-D": ["QC-001", "REJ-001", "REJ-002"],
    "ZONE-E": ["BUF-001"],
    "ZONE-F": ["ROB-001", "ROB-002", "ASM-001", "ASM-002", "CV-005"],
    "ZONE-G": ["PRS-001"],
    "ZONE-H": ["TST-001"],
    "ZONE-I": ["PKG-001", "MTR-003"],
    "ZONE-J": ["WH-001"],
    "ZONE-K": ["DSP-001"],
    "ZONE-L": ["PLC-001", "SCADA-001", "HMI-001", "ENG-001"],
}
MACHINE_ZONE_BY_TAG = {
    machine_tag: zone_id
    for zone_id, machine_tags in ZONE_MACHINE_MAP.items()
    for machine_tag in machine_tags
}


class ProjectValidationError(ValueError):
    pass


class VirtualPlcRuntime:
    def __init__(self):
        self.project: Optional[dict] = None
        self.mode = "STOPPED"
        self.scan_count = 0
        self.state_revision = 0
        self.inputs: Dict[str, bool] = {}
        self.outputs: Dict[str, bool] = {}
        self.tag_values: Dict[str, bool] = {}
        self.forced_inputs: Dict[str, bool] = {}
        self.counters: Dict[str, dict] = {}
        self.timers: Dict[str, dict] = {}
        self.zone_capacity: Dict[str, bool] = {}
        self.zone_presence: Dict[str, bool] = {}
        self.zone_occupancy_counts: Dict[str, int] = {}
        self.pending_zone_exits: Dict[str, int] = {}
        self.pending_product_completions = 0
        self.previous_forced_events: Dict[str, bool] = {}
        self.last_input_update = 0.0
        self.last_scan = 0.0
        self.last_error: Optional[str] = None
        self.maintenance_zones: Dict[str, dict] = {}

    def compile(self, project: dict) -> dict:
        self._validate_project(project)
        self.project = copy.deepcopy(project)
        self.mode = "STOPPED"
        self.scan_count = 0
        self.state_revision += 1
        self.last_error = None
        self.forced_inputs = {}
        self.counters = {}
        self.timers = {}
        self.zone_capacity = {}
        self.zone_presence = {}
        self.zone_occupancy_counts = {}
        self.pending_zone_exits = {}
        self.pending_product_completions = 0
        self.previous_forced_events = {}
        self.last_input_update = 0.0
        self.last_scan = 0.0
        self.inputs = {}
        self.tag_values = {}
        self.outputs = {
            tag["name"]: False
            for tag in self.project["tags"]
            if tag["scope"] == "output"
        }
        return self.snapshot()

    def start(self) -> dict:
        if self.project is None:
            raise ProjectValidationError("Compile a factory project before starting the PLC.")
        self.forced_inputs.pop("System.StartPB", None)
        self.forced_inputs.pop("System.StopPB", None)
        self.mode = "RUNNING"
        self.state_revision += 1
        self.last_error = None
        return self.snapshot()

    def stop(self) -> dict:
        self.mode = "STOPPED"
        self.forced_inputs.pop("System.StartPB", None)
        self.forced_inputs.pop("System.StopPB", None)
        self.outputs = {
            tag["name"]: False
            for tag in (self.project or {}).get("tags", [])
            if tag["scope"] == "output"
        }
        self.tag_values.update(self.outputs)
        if self.project and any(tag["name"] == "System.AutoRequest" for tag in self.project["tags"]):
            self.tag_values["System.AutoRequest"] = False
        if "System.AutoRequest" in self.inputs:
            self.inputs["System.AutoRequest"] = False
        if "System.CPUInRun" in self.inputs:
            self.inputs["System.CPUInRun"] = False
            self.tag_values["System.CPUInRun"] = False
        self.pending_product_completions = 0
        self.timers = {}
        self.state_revision += 1
        return self.snapshot()

    def force_input(self, tag_name: str, value: bool) -> dict:
        if self.project is None:
            raise ProjectValidationError("Compile a factory project before forcing an input.")
        if not isinstance(value, bool):
            raise ValueError("Forced input value must be a Boolean.")
        tag = next((item for item in self.project["tags"] if item["name"] == tag_name), None)
        if tag is None or tag["scope"] != "input":
            raise ProjectValidationError(f"{tag_name} is not a mapped PLC input.")
        if tag.get("source") == "runtime":
            raise ProjectValidationError(f"{tag_name} is controlled by the virtual PLC CPU and cannot be forced.")
        self.forced_inputs[tag_name] = value
        self.state_revision += 1
        return self.snapshot()

    def release_input_force(self, tag_name: str) -> dict:
        if self.forced_inputs.pop(tag_name, None) is not None:
            self.state_revision += 1
        return self.snapshot()

    def release_all_input_forces(self) -> dict:
        if self.forced_inputs:
            self.forced_inputs.clear()
            self.state_revision += 1
        return self.snapshot()

    def update_zone_capacity(
        self,
        values: dict,
        completed_products: int = 0,
        zone_presence: Optional[dict] = None,
        zone_occupancy_counts: Optional[dict] = None,
        zone_exit_counts: Optional[dict] = None,
    ) -> None:
        if not isinstance(values, dict):
            raise ValueError("zone_capacity must be an object.")
        if not isinstance(completed_products, int) or isinstance(completed_products, bool) or completed_products < 0:
            raise ValueError("completed_products must be a non-negative integer.")
        zone_presence = zone_presence or {}
        zone_occupancy_counts = zone_occupancy_counts or {}
        zone_exit_counts = zone_exit_counts or {}
        for zone_id, available in values.items():
            if zone_id not in ZONE_IDS or not isinstance(available, bool):
                raise ValueError(f"Invalid capacity input for {zone_id}.")
        for zone_id, present in zone_presence.items():
            if zone_id not in ZONE_IDS or not isinstance(present, bool):
                raise ValueError(f"Invalid presence input for {zone_id}.")
        for zone_id, count in zone_occupancy_counts.items():
            if zone_id not in ZONE_IDS or not isinstance(count, int) or isinstance(count, bool) or count < 0:
                raise ValueError(f"Invalid occupancy count for {zone_id}.")
        for zone_id, count in zone_exit_counts.items():
            if zone_id not in ZONE_IDS or not isinstance(count, int) or isinstance(count, bool) or count < 0:
                raise ValueError(f"Invalid exit count for {zone_id}.")
        self.zone_capacity.update(values)
        self.zone_presence.update(zone_presence)
        self.zone_occupancy_counts.update(zone_occupancy_counts)
        for zone_id, count in zone_exit_counts.items():
            self.pending_zone_exits[zone_id] = self.pending_zone_exits.get(zone_id, 0) + count
        self.pending_product_completions += completed_products
        self.last_input_update = time.monotonic()
        self.state_revision += 1

    def set_maintenance_zones(self, zones: dict) -> None:
        if not isinstance(zones, dict):
            raise ValueError("maintenance zones must be an object.")
        if zones != self.maintenance_zones:
            self.maintenance_zones = copy.deepcopy(zones)
            self.state_revision += 1

    def scan(self, machines: dict) -> dict:
        scan_time = time.monotonic()
        elapsed_ms = 100 if not self.last_scan else min(
            max((scan_time - self.last_scan) * 1000, 0),
            1000,
        )
        self.last_scan = scan_time
        if self.project is None:
            return self.snapshot()

        zone_inputs_fresh = self.last_input_update and self.last_scan - self.last_input_update <= 2.5
        product_completions = self.pending_product_completions
        zone_exit_counts = dict(self.pending_zone_exits)
        event_counts = {}
        values: Dict[str, bool] = {}
        for tag in self.project["tags"]:
            name = tag["name"]
            scope = tag["scope"]
            source = tag.get("source")
            if scope == "internal":
                values[name] = bool(self.tag_values.get(name, tag["initialValue"]))
            elif scope == "input":
                if source == "runtime":
                    values[name] = self.mode == "RUNNING"
                elif source == "simulated":
                    values[name] = bool(tag["initialValue"])
                elif source == "machine_status":
                    machine = machines.get(tag["machineTag"])
                    values[name] = bool(machine and machine.get("status") == "RUNNING")
                elif source == "zone_capacity":
                    values[name] = bool(zone_inputs_fresh and self.zone_capacity.get(tag["zoneId"], False))
                elif source == "zone_occupancy":
                    values[name] = bool(zone_inputs_fresh and self.zone_presence.get(tag["zoneId"], False))
                elif source == "zone_slot":
                    values[name] = bool(
                        zone_inputs_fresh
                        and self.zone_occupancy_counts.get(tag["zoneId"], 0) >= tag["slot"]
                    )
                elif source == "product_event":
                    values[name] = product_completions > 0
                    event_counts[name] = product_completions
                elif source == "zone_event":
                    count = zone_exit_counts.get(tag["zoneId"], 0)
                    values[name] = count > 0
                    event_counts[name] = count
                else:
                    values[name] = False
            else:
                values[name] = False

        event_input_tags = {
            tag["name"]
            for tag in self.project["tags"]
            if tag.get("source") in {"zone_event", "product_event"}
        }
        values.update({
            name: value
            for name, value in self.forced_inputs.items()
            if name not in event_input_tags
        })
        for tag_name in event_input_tags:
            forced_value = bool(self.forced_inputs.get(tag_name, False))
            force_rising_edge = forced_value and not self.previous_forced_events.get(tag_name, False)
            self.previous_forced_events[tag_name] = forced_value
            event_counts[tag_name] = event_counts.get(tag_name, 0) + int(force_rising_edge)
            values[tag_name] = event_counts[tag_name] > 0 or forced_value

        if self.mode == "RUNNING":
            event_tags = {
                tag["name"]
                for tag in self.project["tags"]
                if tag.get("source") in {"product_event", "zone_event"}
            }
            for block in self.project["blocks"]:
                for network in block["networks"]:
                    rung_power = True
                    network_contacts = list(self._flatten_contacts(network["instructions"]))
                    counted_contacts = {
                        item["tag"]
                        for item in network_contacts
                        if item["type"] == "contact" and item["tag"] in event_tags
                    }
                    for instruction in network["instructions"]:
                        instruction_type = instruction["type"]
                        if instruction_type == "coil":
                            values[instruction["tag"]] = rung_power
                        elif instruction_type == "set":
                            if rung_power:
                                values[instruction["tag"]] = True
                        elif instruction_type == "reset":
                            if rung_power:
                                values[instruction["tag"]] = False
                        elif instruction_type == "ctu":
                            counter_id = instruction["id"]
                            preset = instruction["preset"]
                            counter = self.counters.setdefault(
                                counter_id,
                                {"CV": 0, "PV": preset, "Q": False, "CU": False},
                            )
                            if values.get(instruction["resetTag"], False):
                                counter["CV"] = 0
                            elif rung_power:
                                if counted_contacts:
                                    count = sum(
                                        event_counts.get(tag, 0)
                                        for tag in counted_contacts
                                        if values.get(tag, False)
                                    )
                                else:
                                    count = int(not counter["CU"])
                                counter["CV"] = min(preset, counter["CV"] + count)
                            counter["PV"] = preset
                            counter["Q"] = counter["CV"] >= preset
                            counter["CU"] = rung_power
                            values[instruction["tag"]] = counter["Q"]
                        elif instruction_type == "ton":
                            timer_id = instruction["id"]
                            preset_ms = instruction["presetMs"]
                            timer = self.timers.setdefault(
                                timer_id,
                                {"ET": 0, "PT": preset_ms, "Q": False},
                            )
                            timer["PT"] = preset_ms
                            timer["ET"] = min(preset_ms, timer["ET"] + elapsed_ms) if rung_power else 0
                            timer["Q"] = timer["ET"] >= preset_ms
                            values[instruction["tag"]] = timer["Q"]
                        elif instruction_type == "branch":
                            branch_power = any(
                                self._contact_path_power(path, values)
                                for path in instruction["branches"]
                            )
                            rung_power = rung_power and branch_power
                        else:
                            signal = bool(values.get(instruction["tag"], False))
                            rung_power = rung_power and (signal if instruction_type == "contact" else not signal)

        for zone_id, maintenance in self.maintenance_zones.items():
            if not maintenance.get("shutdown"):
                continue
            zone_code = zone_id[-1]
            inhibited_outputs = [f"Zone{zone_code}.Run"]
            if zone_code == "D":
                inhibited_outputs.append("ZoneD.RejectRun")
            elif zone_code == "L":
                inhibited_outputs.append("ZoneL.ControlReady")
            for output_name in inhibited_outputs:
                if output_name in values:
                    values[output_name] = False

        self.inputs = {
            tag["name"]: values[tag["name"]]
            for tag in self.project["tags"]
            if tag["scope"] == "input"
        }
        self.outputs = {
            tag["name"]: values[tag["name"]]
            for tag in self.project["tags"]
            if tag["scope"] == "output"
        }
        self.tag_values = values
        self.pending_product_completions = 0
        self.pending_zone_exits = {}
        self.scan_count += 1
        self.state_revision += 1
        return self.snapshot()

    @staticmethod
    def _contact_path_power(path: list, values: dict) -> bool:
        power = True
        for contact in path:
            signal = bool(values.get(contact["tag"], False))
            power = power and (signal if contact["type"] == "contact" else not signal)
        return power

    @staticmethod
    def _flatten_contacts(instructions: list):
        for instruction in instructions:
            if instruction["type"] == "branch":
                for path in instruction["branches"]:
                    yield from path
            else:
                yield instruction

    def snapshot(self) -> dict:
        machine_states = {}
        if self.project is not None:
            for tag in self.project["tags"]:
                machine_tag = tag.get("machineTag")
                if tag.get("source") != "machine_status" or not machine_tag:
                    continue
                tag_name = tag["name"]
                is_ready = bool(self.forced_inputs.get(tag_name, self.tag_values.get(tag_name, False)))
                zone_id = tag.get("zoneId") or MACHINE_ZONE_BY_TAG.get(machine_tag)
                if zone_id == "ZONE-L":
                    is_running = is_ready
                elif zone_id in ZONE_IDS:
                    zone_code = zone_id[-1]
                    is_running = is_ready and bool(self.outputs.get(f"Zone{zone_code}.Run", False))
                else:
                    is_running = bool(self.tag_values.get("System.AutoRequest", False)) and is_ready
                if self.maintenance_zones.get(zone_id, {}).get("shutdown"):
                    is_running = False
                machine_states[machine_tag] = self.mode == "RUNNING" and is_running
        return {
            "mode": self.mode,
            "compiled": self.project is not None,
            "scan_count": self.scan_count,
            "state_revision": self.state_revision,
            "inputs": dict(self.inputs),
            "outputs": dict(self.outputs),
            "tag_values": dict(self.tag_values),
            "forced_inputs": dict(self.forced_inputs),
            "line_active": self.mode == "RUNNING" and bool(self.tag_values.get("System.AutoRequest", False)),
            "machine_states": machine_states,
            "counters": copy.deepcopy(self.counters),
            "timers": copy.deepcopy(self.timers),
            "pending_product_completions": self.pending_product_completions,
            "zone_capacity": dict(self.zone_capacity),
            "zone_presence": dict(self.zone_presence),
            "zone_occupancy_counts": dict(self.zone_occupancy_counts),
            "pending_zone_exits": dict(self.pending_zone_exits),
            "maintenance_zones": copy.deepcopy(self.maintenance_zones),
            "twin_connected": bool(self.last_input_update and time.monotonic() - self.last_input_update <= 2.5),
            "last_error": self.last_error,
            "last_scan": self.last_scan,
        }

    @staticmethod
    def _validate_project(project: dict) -> None:
        if not isinstance(project, dict) or project.get("format") != PROJECT_FORMAT or project.get("version") != PROJECT_VERSION:
            raise ProjectValidationError("Unsupported PLC project format or version.")
        tags = project.get("tags")
        blocks = project.get("blocks")
        if not isinstance(tags, list) or not isinstance(blocks, list):
            raise ProjectValidationError("Project tags and blocks must be arrays.")

        tag_by_name = {}
        for tag in tags:
            if not isinstance(tag, dict):
                raise ProjectValidationError("Invalid PLC tag definition.")
            name = tag.get("name")
            scope = tag.get("scope")
            if not isinstance(name, str) or not TAG_PATTERN.fullmatch(name) or tag.get("dataType") != "BOOL":
                raise ProjectValidationError("Only named BOOL tags are supported.")
            if scope not in {"input", "output", "internal"} or not isinstance(tag.get("initialValue"), bool):
                raise ProjectValidationError(f"Invalid scope or initial value for tag {name}.")
            key = name.casefold()
            if key in tag_by_name:
                raise ProjectValidationError(f"Duplicate tag {name}.")
            tag_by_name[key] = tag
            source = tag.get("source")
            if scope == "input":
                if source == "machine_status" and not isinstance(tag.get("machineTag"), str):
                    raise ProjectValidationError(f"Machine status input {name} has no machine mapping.")
                if source == "machine_status" and "zoneId" in tag and tag["zoneId"] not in ZONE_IDS:
                    raise ProjectValidationError(f"Machine status input {name} has an invalid zone mapping.")
                if source in {"zone_capacity", "zone_occupancy", "zone_slot", "zone_event"} and tag.get("zoneId") not in ZONE_IDS:
                    raise ProjectValidationError(f"Twin input {name} has an invalid zone mapping.")
                if source == "zone_slot" and (
                    not isinstance(tag.get("slot"), int) or not 1 <= tag["slot"] <= 5
                ):
                    raise ProjectValidationError(f"Buffer slot input {name} has an invalid slot number.")
                if source not in {
                    "machine_status",
                    "zone_capacity",
                    "zone_occupancy",
                    "zone_slot",
                    "zone_event",
                    "runtime",
                    "simulated",
                    "product_event",
                }:
                    raise ProjectValidationError(f"Unsupported input source for {name}.")

        main_block = next((block for block in blocks if isinstance(block, dict) and block.get("id") == "OB1_Main"), None)
        if not main_block or main_block.get("type") != "OB" or main_block.get("language") != "LAD":
            raise ProjectValidationError("Project must contain an OB1_Main Ladder block.")
        networks = main_block.get("networks")
        if not isinstance(networks, list) or not networks:
            raise ProjectValidationError("OB1_Main must contain at least one network.")

        instruction_ids = set()
        output_types = {"coil", "set", "reset", "ctu", "ton"}

        def validate_instruction(instruction: dict, network_index: int, in_branch: bool = False) -> None:
            if not isinstance(instruction, dict):
                raise ProjectValidationError(f"Network {network_index} contains a malformed instruction.")
            instruction_type = instruction.get("type")
            if instruction_type not in {"contact", "nc", "branch", *output_types}:
                raise ProjectValidationError(f"Network {network_index} contains an unsupported instruction.")
            instruction_id = instruction.get("id")
            if not isinstance(instruction_id, str) or not instruction_id or instruction_id in instruction_ids:
                raise ProjectValidationError(f"Network {network_index} contains a missing or duplicate instruction ID.")
            instruction_ids.add(instruction_id)

            if instruction_type == "branch":
                branches = instruction.get("branches")
                if in_branch or not isinstance(branches, list) or len(branches) < 2:
                    raise ProjectValidationError(f"Network {network_index} has an invalid parallel branch.")
                for path in branches:
                    if not isinstance(path, list) or not path:
                        raise ProjectValidationError(f"Network {network_index} contains an empty parallel path.")
                    for contact in path:
                        if not isinstance(contact, dict) or contact.get("type") not in {"contact", "nc"}:
                            raise ProjectValidationError(f"Network {network_index} parallel paths may contain contacts only.")
                        validate_instruction(contact, network_index, in_branch=True)
                return

            tag = instruction.get("tag")
            definition = tag_by_name.get(tag.casefold()) if isinstance(tag, str) else None
            if definition is None:
                raise ProjectValidationError(f"Network {network_index} references an undefined tag.")
            if instruction_type in output_types and definition["scope"] not in {"output", "internal"}:
                raise ProjectValidationError(f"Network {network_index} cannot write input {tag}.")
            if in_branch and instruction_type not in {"contact", "nc"}:
                raise ProjectValidationError(f"Network {network_index} parallel paths may contain contacts only.")
            if instruction_type == "ctu":
                preset = instruction.get("preset")
                reset_tag = instruction.get("resetTag")
                reset_definition = tag_by_name.get(reset_tag.casefold()) if isinstance(reset_tag, str) else None
                if not isinstance(preset, int) or isinstance(preset, bool) or not 1 <= preset <= 1_000_000:
                    raise ProjectValidationError(f"Network {network_index} has an invalid CTU preset.")
                if reset_definition is None:
                    raise ProjectValidationError(f"Network {network_index} references an undefined CTU reset tag.")
            if instruction_type == "ton":
                preset_ms = instruction.get("presetMs")
                if not isinstance(preset_ms, int) or isinstance(preset_ms, bool) or not 1 <= preset_ms <= 3_600_000:
                    raise ProjectValidationError(f"Network {network_index} has an invalid TON preset.")

        for network_index, network in enumerate(networks, start=1):
            instructions = network.get("instructions") if isinstance(network, dict) else None
            if not isinstance(instructions, list) or not instructions:
                raise ProjectValidationError(f"Network {network_index} is empty.")
            if any(not isinstance(instruction, dict) for instruction in instructions):
                raise ProjectValidationError(f"Network {network_index} contains a malformed instruction.")
            outputs = [index for index, instruction in enumerate(instructions) if instruction.get("type") in output_types]
            if outputs != [len(instructions) - 1]:
                raise ProjectValidationError(f"Network {network_index} must end with exactly one output instruction.")
            for instruction in instructions:
                validate_instruction(instruction, network_index)


def build_factory_project(name: str = "Smart Factory Automation") -> dict:
    tags = []

    def add_tag(tag_name: str, scope: str, comment: str, initial_value=None, **mapping):
        tags.append({
            "id": f"{scope}:{tag_name}",
            "name": tag_name,
            "dataType": "BOOL",
            "scope": scope,
            "initialValue": (scope == "input" and mapping.get("source") == "simulated") if initial_value is None else initial_value,
            "comment": comment,
            **mapping,
        })

    def contact(instruction_id: str, tag: str, instruction_type: str = "contact") -> dict:
        return {"id": instruction_id, "type": instruction_type, "tag": tag}

    def branch(instruction_id: str, *paths: list) -> dict:
        return {"id": instruction_id, "type": "branch", "branches": list(paths)}

    def add_network(network_id: str, title: str, comment: str, instructions: list) -> None:
        networks.append({
            "id": network_id,
            "title": title,
            "comment": comment,
            "instructions": instructions,
        })

    add_tag("System.CPUInRun", "input", "True only while the virtual PLC CPU is in RUN mode.", source="runtime")
    add_tag("System.StartPB", "input", "Momentary virtual line start pushbutton.", source="simulated", initial_value=False)
    add_tag("System.StopPB", "input", "Momentary virtual line stop pushbutton.", source="simulated", initial_value=False)
    add_tag("System.FaultResetPB", "input", "Virtual fault reset pushbutton; reset only after equipment is ready.", source="simulated", initial_value=False)
    add_tag("Safety.EStopOK", "input", "Virtual safety input; defaults safe in this software simulation.", source="simulated")
    add_tag("System.AutoRequest", "internal", "Master start/stop seal-in latch.")
    add_tag("System.PLCHealthy", "output", "Main virtual PLC permissive indicator.")
    add_tag("Production.PartCompletePulse", "input", "Counted event for a virtual product completing dispatch.", source="product_event")
    add_tag("Production.CounterResetPB", "input", "Momentary virtual batch and zone-counter reset pushbutton.", source="simulated", initial_value=False)
    add_tag("Production.BatchDone", "internal", "CTU done bit; stops the line when the dispatch preset is reached.")

    zone_machine_map = ZONE_MACHINE_MAP
    zone_names = dict(zip(ZONE_IDS, [
        "Raw Material Warehouse", "Feeding and Sorting", "Machining", "Quality Inspection",
        "Intermediate Buffer", "Robotic Assembly", "Pressing and Fastening", "Final Testing",
        "Packaging", "Finished Goods Warehouse", "Dispatch", "Control and Engineering",
    ]))

    networks = []
    machine_input_tags = set()

    add_tag("Sensor.ZoneD.RejectRequest", "input", "Virtual reject request for testing the reject-spur rung; not sourced from physical QC hardware.", source="simulated", initial_value=False)
    add_tag("ZoneD.RejectRun", "output", "Virtual reject conveyor command consumed by the Digital Twin.")

    def add_machine_ready(machine_tag: str, zone_id: str) -> str:
        tag_name = f"Machine.{machine_tag.replace('-', '')}.Ready"
        if tag_name not in machine_input_tags:
            add_tag(
                tag_name,
                "input",
                f"Virtual readiness mapped from {machine_tag} status == RUNNING; not a physical I/O point.",
                source="machine_status",
                machineTag=machine_tag,
                zoneId=zone_id,
            )
            machine_input_tags.add(tag_name)
        return tag_name

    add_network(
        "NW_RUN_LATCH",
        "System · Start/stop seal-in latch",
        "Classic seal-in rung: StartPB is in parallel with the AutoRequest holding contact. Stop, E-stop, CPU stop, or batch complete drops the request.",
        [
            contact("RUN_CPU", "System.CPUInRun"),
            contact("RUN_SAFE", "Safety.EStopOK"),
            contact("RUN_BATCH_OK", "Production.BatchDone", "nc"),
            contact("RUN_STOP_OK", "System.StopPB", "nc"),
            branch(
                "RUN_SEAL_IN_BRANCH",
                [contact("RUN_START", "System.StartPB")],
                [contact("RUN_HOLD", "System.AutoRequest")],
            ),
            contact("RUN_COIL", "System.AutoRequest", "set"),
        ],
    )
    add_network(
        "NW_SYSTEM_HEALTH",
        "System · Virtual PLC healthy",
        "The status coil is diagnostic only; it is not a safety-rated permissive.",
        [
            contact("SYS_CPU", "System.CPUInRun"),
            contact("SYS_SAFE", "Safety.EStopOK"),
            contact("SYS_COIL", "System.PLCHealthy", "coil"),
        ],
    )

    add_network(
        "NW_BATCH_COUNTER",
        "Production · Dispatch batch CTU",
        "Counts actual Twin dispatch completions while AutoRequest is latched. PV 10 stops the master latch; reset with CounterResetPB.",
        [
            contact("BATCH_RUN", "System.AutoRequest"),
            contact("BATCH_EVENT", "Production.PartCompletePulse"),
            {
                "id": "BATCH_CTU",
                "type": "ctu",
                "tag": "Production.BatchDone",
                "preset": 10,
                "resetTag": "Production.CounterResetPB",
            },
        ],
    )
    add_network(
        "NW_RUN_RESET",
        "System · Master latch reset",
        "Parallel reset conditions give StopPB, unsafe E-stop, CPU STOP, or completed batch reset priority over the start seal-in.",
        [
            branch(
                "RUN_RESET_CAUSES",
                [contact("RESET_STOP", "System.StopPB")],
                [contact("RESET_ESTOP", "Safety.EStopOK", "nc")],
                [contact("RESET_CPU", "System.CPUInRun", "nc")],
                [contact("RESET_BATCH", "Production.BatchDone")],
            ),
            contact("RUN_RESET_COIL", "System.AutoRequest", "reset"),
        ],
    )

    zone_sensor_tags = {
        "ZONE-A": ("Sensor.SEN001.ProductPresent", "Sensor.SEN001.TransferComplete"),
        "ZONE-B": ("Sensor.SEN002.ProductPresent", "Sensor.SEN003.TransferComplete"),
        "ZONE-C": ("Sensor.SEN004.ProductPresent", "Sensor.SEN005.TransferComplete"),
        "ZONE-D": ("Sensor.SEN006.ProductPresent", "Sensor.SEN007.TransferComplete"),
        "ZONE-E": ("Sensor.ZoneE.ProductPresent", "Sensor.ZoneE.TransferComplete"),
        "ZONE-F": ("Sensor.SEN018.PickupPresent", "Sensor.ZoneF.TransferComplete"),
        "ZONE-G": ("Sensor.ZoneG.ProductPresent", "Sensor.ZoneG.TransferComplete"),
        "ZONE-H": ("Sensor.ZoneH.ProductPresent", "Sensor.ZoneH.TransferComplete"),
        "ZONE-I": ("Sensor.ZoneI.ProductPresent", "Sensor.ZoneI.TransferComplete"),
        "ZONE-J": ("Sensor.ZoneJ.ProductPresent", "Sensor.ZoneJ.TransferComplete"),
        "ZONE-K": ("Sensor.ZoneK.ProductPresent", "Sensor.ZoneK.TransferComplete"),
    }

    add_tag("ZoneE.BufferFull", "internal", "True when all five simulated FIFO buffer positions are occupied.")
    for slot in range(1, 6):
        add_tag(
            f"Sensor.BUFP0{slot}.Occupied",
            "input",
            f"Twin-derived virtual occupancy for FIFO buffer position {slot}; not a physical sensor.",
            source="zone_slot",
            zoneId="ZONE-E",
            slot=slot,
        )

    for zone_id, machine_tags in zone_machine_map.items():
        if zone_id == "ZONE-L":
            continue
        zone_code = zone_id[-1]
        presence_tag, transfer_tag = zone_sensor_tags[zone_id]
        capacity_tag = f"Sensor.Zone{zone_code}.CapacityAvailable"
        ready_tag = f"Zone{zone_code}.ProcessReady"
        route_ready_tag = f"Zone{zone_code}.RouteReady"
        active_tag = f"Zone{zone_code}.CycleActive"
        timeout_tag = f"Zone{zone_code}.ReadyTimeout"
        fault_tag = f"Zone{zone_code}.Fault"
        run_tag = f"Zone{zone_code}.Run"
        count_tag = f"Production.Zone{zone_code}.TargetReached"

        add_tag(
            presence_tag,
            "input",
            f"Twin-derived virtual product-present sensor for {zone_names[zone_id]}; not physical sensor data.",
            source="zone_occupancy",
            zoneId=zone_id,
        )
        add_tag(
            transfer_tag,
            "input",
            f"Twin-generated one-scan zone-exit event for {zone_names[zone_id]}.",
            source="zone_event",
            zoneId=zone_id,
        )
        add_tag(
            capacity_tag,
            "input",
            f"Twin-derived virtual capacity permissive for {zone_names[zone_id]}.",
            source="zone_capacity",
            zoneId=zone_id,
        )
        for machine_tag in machine_tags:
            add_machine_ready(machine_tag, zone_id)
        add_tag(ready_tag, "internal", f"All required {zone_names[zone_id]} equipment is ready.")
        add_tag(route_ready_tag, "internal", f"Zone {zone_code} and all upstream process zones are ready.")
        add_tag(active_tag, "internal", f"Latched process cycle for {zone_names[zone_id]}.")
        add_tag(timeout_tag, "internal", f"TON Q after 5 s of product present with equipment not ready in {zone_names[zone_id]}.")
        add_tag(fault_tag, "internal", f"Latched equipment-start timeout fault for {zone_names[zone_id]}.")
        add_tag(run_tag, "output", f"Virtual run command for {zone_names[zone_id]}; consumed by the Digital Twin.")
        add_tag(count_tag, "internal", f"Zone {zone_code} CTU Q after 10 Twin transfer events.")

        readiness_contacts = [
            contact(f"{zone_code}_M{index}_READY", add_machine_ready(machine_tag, zone_id))
            for index, machine_tag in enumerate(machine_tags, start=1)
        ]
        if zone_code == "C":
            readiness_contacts = [
                readiness_contacts[2],
                branch(
                    "C_CNC_REDUNDANT_BRANCH",
                    [contact("C_CNC001_READY", "Machine.CNC001.Ready")],
                    [contact("C_CNC002_READY", "Machine.CNC002.Ready")],
                ),
                readiness_contacts[3],
            ]
        add_network(
            f"NW_ZONE_{zone_code}_READY",
            f"ZONE-{zone_code} · Equipment ready",
            f"{zone_names[zone_id]} ready chain. Zone C permits either of its two CNC stations while requiring transfer equipment healthy.",
            [*readiness_contacts, contact(f"{zone_code}_READY_COIL", ready_tag, "coil")],
        )
        route_interlocks = []
        if zone_code != "A":
            previous_zone_code = chr(ord(zone_code) - 1)
            route_interlocks.append(
                contact(f"{zone_code}_UPSTREAM_READY", f"Zone{previous_zone_code}.RouteReady")
            )
        route_interlocks.append(contact(f"{zone_code}_LOCAL_READY", ready_tag))
        add_network(
            f"NW_ZONE_{zone_code}_ROUTE",
            f"ZONE-{zone_code} · Upstream transfer permissive",
            "This handshake is true only when this zone and the complete upstream route are equipment-ready.",
            [*route_interlocks, contact(f"{zone_code}_ROUTE_COIL", route_ready_tag, "coil")],
        )
        if zone_code == "E":
            add_network(
                "NW_ZONE_E_FIFO_FULL",
                "ZONE-E · Five-position FIFO full detector",
                "All five simulated buffer-position contacts in series indicate the five-place FIFO is full.",
                [
                    *[
                        contact(f"E_SLOT{slot}", f"Sensor.BUFP0{slot}.Occupied")
                        for slot in range(1, 6)
                    ],
                    contact("E_FIFO_FULL_COIL", "ZoneE.BufferFull", "coil"),
                ],
            )
        add_network(
            f"NW_ZONE_{zone_code}_START_TIMEOUT",
            f"ZONE-{zone_code} · Start watchdog TON",
            "If a product is present while an automatic run is requested but mapped equipment is not ready, the non-retentive TON times out after 5 s.",
            [
                contact(f"{zone_code}_TIMEOUT_AUTO", "System.AutoRequest"),
                contact(f"{zone_code}_TIMEOUT_PART", presence_tag),
                contact(f"{zone_code}_TIMEOUT_READY", ready_tag, "nc"),
                {
                    "id": f"{zone_code}_TON",
                    "type": "ton",
                    "tag": timeout_tag,
                    "presetMs": 5000,
                },
            ],
        )
        add_network(
            f"NW_ZONE_{zone_code}_FAULT_SET",
            f"ZONE-{zone_code} · Equipment timeout fault latch",
            "Latch a zone fault when the 5 s equipment-ready watchdog expires.",
            [
                contact(f"{zone_code}_FAULT_TIMEOUT", timeout_tag),
                contact(f"{zone_code}_FAULT_SET_COIL", fault_tag, "set"),
            ],
        )
        add_network(
            f"NW_ZONE_{zone_code}_FAULT_RESET",
            f"ZONE-{zone_code} · Fault recovery",
            "A cleared equipment-start timeout automatically resets once mapped equipment is ready; the operator reset remains available.",
            [
                branch(
                    f"{zone_code}_FAULT_RESET_CAUSES",
                    [
                        contact(f"{zone_code}_FAULT_RESET_PB", "System.FaultResetPB"),
                        contact(f"{zone_code}_FAULT_RESET_READY", ready_tag),
                    ],
                    [
                        contact(f"{zone_code}_FAULT_RECOVERED_READY", ready_tag),
                        contact(f"{zone_code}_FAULT_RECOVERED_TIMEOUT", timeout_tag, "nc"),
                    ],
                ),
                contact(f"{zone_code}_FAULT_RESET_COIL", fault_tag, "reset"),
            ],
        )
        add_network(
            f"NW_ZONE_{zone_code}_CYCLE_SET",
            f"ZONE-{zone_code} · Product cycle latch SET",
            "Start a retained zone cycle only when a Twin product is present, safety is healthy, equipment is ready, capacity is available, and no stop/fault/batch condition is active.",
            [
                contact(f"{zone_code}_CYCLE_AUTO", "System.AutoRequest"),
                contact(f"{zone_code}_CYCLE_SAFE", "Safety.EStopOK"),
                contact(f"{zone_code}_CYCLE_BATCH", "Production.BatchDone", "nc"),
                contact(f"{zone_code}_CYCLE_READY", route_ready_tag),
                contact(f"{zone_code}_CYCLE_PRESENT", presence_tag),
                contact(f"{zone_code}_CYCLE_CAPACITY", capacity_tag),
                contact(f"{zone_code}_CYCLE_FAULT", fault_tag, "nc"),
                contact(f"{zone_code}_CYCLE_SET_COIL", active_tag, "set"),
            ],
        )
        add_network(
            f"NW_ZONE_{zone_code}_CYCLE_RESET",
            f"ZONE-{zone_code} · Product cycle latch RESET",
            "Parallel reset legs clear the retained zone cycle on Stop, E-stop, CPU stop, product leaving, zone fault, or completed batch.",
            [
                branch(
                    f"{zone_code}_CYCLE_RESET_CAUSES",
                    [contact(f"{zone_code}_RESET_STOP", "System.StopPB")],
                    [contact(f"{zone_code}_RESET_ESTOP", "Safety.EStopOK", "nc")],
                    [contact(f"{zone_code}_RESET_CPU", "System.CPUInRun", "nc")],
                    [contact(f"{zone_code}_RESET_EMPTY", presence_tag, "nc")],
                    [contact(f"{zone_code}_RESET_FAULT", fault_tag)],
                    [contact(f"{zone_code}_RESET_BATCH", "Production.BatchDone")],
                ),
                contact(f"{zone_code}_CYCLE_RESET_COIL", active_tag, "reset"),
            ],
        )
        add_network(
            f"NW_ZONE_{zone_code}_RUN",
            f"ZONE-{zone_code} · Run output interlocks",
            "The Twin conveyor/process output is energized only while the zone cycle is latched and every run permissive remains true.",
            [
                contact(f"{zone_code}_RUN_AUTO", "System.AutoRequest"),
                contact(f"{zone_code}_RUN_SAFE", "Safety.EStopOK"),
                contact(f"{zone_code}_RUN_BATCH", "Production.BatchDone", "nc"),
                contact(f"{zone_code}_RUN_ACTIVE", active_tag),
                contact(f"{zone_code}_RUN_READY", route_ready_tag),
                contact(f"{zone_code}_RUN_CAPACITY", capacity_tag),
                *(
                    [contact("E_RUN_NOT_FULL", "ZoneE.BufferFull", "nc")]
                    if zone_code == "E"
                    else []
                ),
                contact(f"{zone_code}_RUN_FAULT", fault_tag, "nc"),
                contact(f"{zone_code}_RUN_COIL", run_tag, "coil"),
            ],
        )
        add_network(
            f"NW_ZONE_{zone_code}_COUNTER",
            f"ZONE-{zone_code} · Transfer CTU",
            "Count products transferred out of this zone. CV is visible in Runtime Information; reset the zone and batch counters with CounterResetPB.",
            [
                contact(f"{zone_code}_COUNT_AUTO", "System.AutoRequest"),
                contact(f"{zone_code}_COUNT_EVENT", transfer_tag),
                {
                    "id": f"{zone_code}_CTU",
                    "type": "ctu",
                    "tag": count_tag,
                    "preset": 10,
                    "resetTag": "Production.CounterResetPB",
                },
            ],
        )
        if zone_code == "D":
            add_network(
                "NW_ZONE_D_REJECT",
                "ZONE-D · Reject/rework spur",
                "The reject request routes only when safety, batch, zone capacity, and at least one of the two reject diverters are ready.",
                [
                    contact("D_REJECT_AUTO", "System.AutoRequest"),
                    contact("D_REJECT_SAFE", "Safety.EStopOK"),
                    contact("D_REJECT_BATCH", "Production.BatchDone", "nc"),
                    contact("D_REJECT_REQUEST", "Sensor.ZoneD.RejectRequest"),
                    contact("D_REJECT_CAPACITY", "Sensor.ZoneD.CapacityAvailable"),
                    branch(
                        "D_REJECT_DIVERTER_BRANCH",
                        [contact("D_REJ001_READY", "Machine.REJ001.Ready")],
                        [contact("D_REJ002_READY", "Machine.REJ002.Ready")],
                    ),
                    contact("D_REJECT_FAULT", "ZoneD.Fault", "nc"),
                    contact("D_REJECT_COIL", "ZoneD.RejectRun", "coil"),
                ],
            )

    control_room_machines = zone_machine_map["ZONE-L"]
    control_ready_contacts = [
        contact(f"L_READY_{index}", add_machine_ready(machine_tag, "ZONE-L"))
        for index, machine_tag in enumerate(control_room_machines, start=1)
    ]
    add_tag("ZoneL.ControlReady", "output", "Control-room availability indicator; does not drive production equipment.")
    add_network(
        "NW_ZONE_L_CONTROL",
        "ZONE-L · Control and engineering availability",
        "Control-room readiness is monitored independently from the production start latch.",
        [*control_ready_contacts, contact("L_CONTROL_READY", "ZoneL.ControlReady", "coil")],
    )

    return {
        "format": PROJECT_FORMAT,
        "version": PROJECT_VERSION,
        "metadata": {"name": name, "createdAt": None, "updatedAt": None},
        "configuration": {"cpu": {"kind": "software", "vendorHardware": False}, "scanPeriodMs": 100},
        "tags": tags,
        "blocks": [{"id": "OB1_Main", "name": "OB1_Main", "type": "OB", "language": "LAD", "networks": networks}],
    }


plc_runtime = VirtualPlcRuntime()
