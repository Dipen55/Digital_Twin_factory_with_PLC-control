import unittest
from unittest.mock import patch

from plc_runtime import ProjectValidationError, VirtualPlcRuntime, build_factory_project


class VirtualPlcRuntimeTests(unittest.TestCase):
    def setUp(self):
        self.runtime = VirtualPlcRuntime()
        self.project = build_factory_project()
        self.runtime.compile(self.project)
        machine_tags = {
            tag["machineTag"]
            for tag in self.project["tags"]
            if tag.get("source") == "machine_status"
        }
        self.machines = {tag: {"status": "RUNNING"} for tag in machine_tags}
        self.runtime.update_zone_capacity({
            f"ZONE-{letter}": True for letter in "ABCDEFGHIJKL"
        }, zone_presence={
            f"ZONE-{letter}": True for letter in "ABCDEFGHIJKL"
        }, zone_occupancy_counts={
            f"ZONE-{letter}": 1 for letter in "ABCDEFGHIJKL"
        })

    def start_line(self):
        self.runtime.start()
        self.runtime.force_input("System.StartPB", True)
        snapshot = self.runtime.scan(self.machines)
        self.runtime.release_input_force("System.StartPB")
        return snapshot

    def test_factory_networks_are_grouped_in_zone_order(self):
        networks = self.project["blocks"][0]["networks"]
        zone_codes = [
            network["id"].split("_")[2]
            for network in networks
            if network["id"].startswith("NW_ZONE_")
        ]
        zone_positions = [
            index for index, network in enumerate(networks)
            if network["id"].startswith("NW_ZONE_")
        ]

        self.assertEqual(zone_codes, sorted(zone_codes))
        self.assertEqual(zone_positions, list(range(zone_positions[0], zone_positions[-1] + 1)))
        network_ids = [network["id"] for network in networks]
        self.assertLess(network_ids.index("NW_ZONE_D_REJECT"), network_ids.index("NW_ZONE_E_READY"))
        self.assertEqual(network_ids[-1], "NW_ZONE_L_CONTROL")

    def test_factory_program_stops_at_existing_fault_and_blocks_downstream(self):
        self.machines["CV-005"]["status"] = "FAULT"
        self.machines["MTR-003"]["status"] = "WARNING"
        self.machines["DSP-001"]["status"] = "OFFLINE"

        outputs = self.start_line()["outputs"]

        self.assertTrue(outputs["ZoneA.Run"])
        self.assertTrue(outputs["ZoneE.Run"])
        self.assertFalse(outputs["ZoneF.Run"])
        self.assertFalse(outputs["ZoneG.Run"])
        self.assertFalse(outputs["ZoneK.Run"])

    def test_zone_capacity_feedback_stops_only_the_full_zone(self):
        self.runtime.update_zone_capacity({"ZONE-B": False})
        outputs = self.start_line()["outputs"]

        self.assertTrue(outputs["ZoneA.Run"])
        self.assertFalse(outputs["ZoneB.Run"])
        self.assertTrue(outputs["ZoneC.Run"])

    def test_due_maintenance_holds_selected_zone_and_mapped_machines_off(self):
        self.start_line()
        self.runtime.set_maintenance_zones({
            "ZONE-A": {
                "schedule_id": "schedule-a",
                "zone_id": "ZONE-A",
                "status": "due",
                "seconds_remaining": -1,
                "manual_override": False,
                "shutdown": True,
            }
        })

        snapshot = self.runtime.scan(self.machines)

        self.assertFalse(snapshot["outputs"]["ZoneA.Run"])
        self.assertTrue(snapshot["outputs"]["ZoneB.Run"])
        self.assertFalse(snapshot["machine_states"]["RAW-001"])
        self.assertTrue(snapshot["machine_states"]["FEED-001"])
        self.assertTrue(snapshot["maintenance_zones"]["ZONE-A"]["shutdown"])

    def test_operator_override_preserves_overdue_schedule_but_restores_plc_control(self):
        self.start_line()
        self.runtime.set_maintenance_zones({
            "ZONE-A": {
                "schedule_id": "schedule-a",
                "zone_id": "ZONE-A",
                "status": "due",
                "seconds_remaining": -30,
                "manual_override": True,
                "shutdown": False,
            }
        })

        snapshot = self.runtime.scan(self.machines)

        self.assertTrue(snapshot["outputs"]["ZoneA.Run"])
        self.assertTrue(snapshot["machine_states"]["RAW-001"])
        self.assertFalse(snapshot["maintenance_zones"]["ZONE-A"]["shutdown"])
        self.assertTrue(snapshot["maintenance_zones"]["ZONE-A"]["manual_override"])
        self.assertEqual(snapshot["maintenance_zones"]["ZONE-A"]["seconds_remaining"], -30)

    def test_running_factory_program_energizes_clear_healthy_zones(self):
        self.runtime.force_input("Sensor.ZoneD.RejectRequest", True)
        outputs = self.start_line()["outputs"]

        self.assertTrue(outputs["System.PLCHealthy"])
        self.assertTrue(outputs["ZoneA.Run"])
        self.assertTrue(outputs["ZoneK.Run"])
        self.assertTrue(outputs["ZoneD.RejectRun"])
        self.assertTrue(outputs["ZoneL.ControlReady"])

    def test_stale_twin_feedback_deenergizes_zone_outputs(self):
        self.start_line()
        self.runtime.last_input_update = 0

        outputs = self.runtime.scan(self.machines)["outputs"]

        self.assertTrue(outputs["System.PLCHealthy"])
        self.assertFalse(outputs["ZoneA.Run"])
        self.assertFalse(outputs["ZoneK.Run"])

    def test_stop_clears_all_outputs(self):
        self.start_line()

        outputs = self.runtime.stop()["outputs"]

        self.assertTrue(outputs)
        self.assertFalse(any(outputs.values()))

    def test_start_does_not_require_live_twin_feedback(self):
        runtime = VirtualPlcRuntime()
        runtime.compile(build_factory_project())

        snapshot = runtime.start()

        self.assertEqual(snapshot["mode"], "RUNNING")
        self.assertFalse(snapshot["line_active"])
        self.assertFalse(snapshot["twin_connected"])

    def test_line_control_activates_only_after_start_latch_and_releases_on_stop(self):
        self.runtime.start()
        idle = self.runtime.scan(self.machines)
        self.assertFalse(idle["line_active"])

        running = self.start_line()
        self.assertTrue(running["line_active"])

        stopped = self.runtime.stop()
        self.assertFalse(stopped["line_active"])

    def test_forced_input_drives_ladder_and_release_restores_source(self):
        tag = "Sensor.ZoneA.CapacityAvailable"
        self.runtime.update_zone_capacity({"ZONE-A": False})
        self.runtime.force_input(tag, True)
        self.runtime.start()

        self.runtime.force_input("System.StartPB", True)
        running = self.runtime.scan(self.machines)
        self.assertTrue(running["inputs"][tag])
        self.assertTrue(running["forced_inputs"][tag])
        self.assertTrue(running["outputs"]["ZoneA.Run"])

        self.runtime.release_input_force("System.StartPB")
        self.runtime.release_input_force(tag)
        stopped_by_capacity = self.runtime.scan(self.machines)

        self.assertFalse(stopped_by_capacity["inputs"][tag])
        self.assertNotIn(tag, stopped_by_capacity["forced_inputs"])
        self.assertFalse(stopped_by_capacity["outputs"]["ZoneA.Run"])

    def test_force_api_returns_state_after_an_immediate_scan(self):
        import asyncio
        import main

        with patch.object(main, "plc_runtime", self.runtime), patch.object(main, "machines_data", self.machines):
            snapshot = asyncio.run(main.force_virtual_plc_input(
                main.PlcInputForce(tag="Sensor.ZoneD.RejectRequest", value=True)
            ))

        self.assertEqual(snapshot["scan_count"], 1)
        self.assertTrue(snapshot["inputs"]["Sensor.ZoneD.RejectRequest"])

    def test_machine_run_states_follow_zone_outputs_and_machine_input_forces(self):
        machine_input = "Machine.RAW001.Ready"
        self.runtime.start()

        self.runtime.force_input(machine_input, True)
        idle = self.runtime.scan(self.machines)
        self.assertFalse(idle["tag_values"]["System.AutoRequest"])
        self.assertFalse(idle["outputs"]["ZoneA.Run"])
        self.assertFalse(idle["machine_states"]["RAW-001"])

        running = self.start_line()
        self.assertTrue(running["outputs"]["ZoneA.Run"])
        self.assertTrue(running["machine_states"]["RAW-001"])

        self.runtime.force_input(machine_input, False)
        machine_off = self.runtime.scan(self.machines)
        self.assertFalse(machine_off["outputs"]["ZoneA.Run"])
        self.assertFalse(machine_off["machine_states"]["RAW-001"])

        self.runtime.force_input(machine_input, True)
        machine_on = self.runtime.scan(self.machines)
        self.assertTrue(machine_on["outputs"]["ZoneA.Run"])
        self.assertTrue(machine_on["machine_states"]["RAW-001"])

        stopped = self.runtime.stop()
        self.assertFalse(stopped["machine_states"]["RAW-001"])

    def test_downstream_zones_recover_after_upstream_machine_is_restored(self):
        zone_inputs = {f"ZONE-{letter}": True for letter in "ABCDEFGHIJKL"}
        zone_presence = {f"ZONE-{letter}": True for letter in "ABCDEFGHIJKL"}
        occupancy = {f"ZONE-{letter}": 1 for letter in "ABCDEFGHIJKL"}
        clock = [100.0]
        with patch("plc_runtime.time.monotonic", side_effect=lambda: clock[0]):
            self.runtime.update_zone_capacity(
                zone_inputs,
                zone_presence=zone_presence,
                zone_occupancy_counts=occupancy,
            )
            self.start_line()
            self.runtime.force_input("Machine.FEED001.Ready", False)

            for _ in range(60):
                clock[0] += 0.1
                self.runtime.update_zone_capacity(
                    zone_inputs,
                    zone_presence=zone_presence,
                    zone_occupancy_counts=occupancy,
                )
                stopped = self.runtime.scan(self.machines)

            self.assertTrue(stopped["tag_values"]["ZoneB.Fault"])
            self.assertFalse(stopped["outputs"]["ZoneB.Run"])
            self.assertFalse(stopped["outputs"]["ZoneC.Run"])
            self.assertTrue(stopped["outputs"]["ZoneA.Run"])
            self.assertTrue(stopped["outputs"]["ZoneL.ControlReady"])

            self.runtime.force_input("Machine.FEED001.Ready", True)
            clock[0] += 0.1
            self.runtime.update_zone_capacity(
                zone_inputs,
                zone_presence=zone_presence,
                zone_occupancy_counts=occupancy,
            )
            restored = self.runtime.scan(self.machines)

        self.assertFalse(restored["tag_values"]["ZoneB.Fault"])
        self.assertTrue(restored["outputs"]["ZoneB.Run"])
        self.assertTrue(restored["outputs"]["ZoneC.Run"])

    def test_control_room_machine_states_do_not_depend_on_auto_request(self):
        self.runtime.start()

        snapshot = self.runtime.scan(self.machines)

        self.assertFalse(snapshot["tag_values"]["System.AutoRequest"])
        self.assertTrue(snapshot["outputs"]["ZoneL.ControlReady"])
        self.assertTrue(snapshot["machine_states"]["PLC-001"])
        self.assertFalse(snapshot["machine_states"]["RAW-001"])

    def test_snapshot_revision_advances_on_controls_and_scans(self):
        revision = self.runtime.snapshot()["state_revision"]

        started = self.runtime.start()
        self.assertGreater(started["state_revision"], revision)
        revision = started["state_revision"]

        forced = self.runtime.force_input("Machine.RAW001.Ready", False)
        self.assertGreater(forced["state_revision"], revision)
        revision = forced["state_revision"]

        scanned = self.runtime.scan(self.machines)
        self.assertGreater(scanned["state_revision"], revision)

    def test_legacy_machine_status_tags_use_their_zone_output(self):
        project = build_factory_project()
        for tag in project["tags"]:
            if tag.get("source") == "machine_status":
                tag.pop("zoneId", None)
        runtime = VirtualPlcRuntime()
        runtime.compile(project)
        runtime.update_zone_capacity(
            {"ZONE-A": True},
            zone_presence={"ZONE-A": True},
        )
        runtime.start()
        runtime.force_input("System.StartPB", True)

        snapshot = runtime.scan(self.machines)

        self.assertTrue(snapshot["outputs"]["ZoneA.Run"])
        self.assertTrue(snapshot["machine_states"]["RAW-001"])

    def test_twin_sensor_inputs_can_be_forced_then_released(self):
        presence_tag = "Sensor.SEN001.ProductPresent"
        capacity_tag = "Sensor.ZoneA.CapacityAvailable"
        self.runtime.update_zone_capacity(
            {"ZONE-A": False},
            zone_presence={"ZONE-A": False},
        )
        self.runtime.force_input(presence_tag, True)
        self.runtime.force_input(capacity_tag, True)
        self.runtime.start()

        forced = self.runtime.scan(self.machines)
        self.assertTrue(forced["inputs"][presence_tag])
        self.assertTrue(forced["inputs"][capacity_tag])

        self.runtime.release_input_force(presence_tag)
        self.runtime.release_input_force(capacity_tag)
        released = self.runtime.scan(self.machines)
        self.assertFalse(released["inputs"][presence_tag])
        self.assertFalse(released["inputs"][capacity_tag])

    def test_runtime_managed_start_input_cannot_be_forced(self):
        with self.assertRaises(ProjectValidationError):
            self.runtime.force_input("System.CPUInRun", False)

    def test_run_latch_retains_until_stop_or_estop(self):
        self.start_line()
        self.assertTrue(self.runtime.scan(self.machines)["tag_values"]["System.AutoRequest"])

        self.runtime.force_input("System.StopPB", True)
        stopped = self.runtime.scan(self.machines)
        self.assertFalse(stopped["tag_values"]["System.AutoRequest"])
        self.runtime.release_input_force("System.StopPB")
        self.assertFalse(self.runtime.scan(self.machines)["tag_values"]["System.AutoRequest"])

        self.runtime.force_input("Safety.EStopOK", False)
        self.runtime.force_input("System.StartPB", True)
        estopped = self.runtime.scan(self.machines)
        self.assertFalse(estopped["tag_values"]["System.AutoRequest"])
        self.runtime.release_input_force("Safety.EStopOK")
        self.runtime.release_input_force("System.StartPB")

    def test_batch_ctu_counts_dispatch_events_and_stops_at_preset(self):
        self.start_line()
        self.runtime.update_zone_capacity(
            {f"ZONE-{letter}": True for letter in "ABCDEFGHIJKL"},
            completed_products=2,
        )
        snapshot = self.runtime.scan(self.machines)
        self.assertEqual(snapshot["counters"]["BATCH_CTU"]["CV"], 2)

        for expected_count in range(3, 11):
            self.runtime.update_zone_capacity(
                {f"ZONE-{letter}": True for letter in "ABCDEFGHIJKL"},
                completed_products=1,
            )
            snapshot = self.runtime.scan(self.machines)
            self.assertEqual(snapshot["counters"]["BATCH_CTU"]["CV"], expected_count)

        self.assertTrue(snapshot["counters"]["BATCH_CTU"]["Q"])
        self.assertTrue(snapshot["tag_values"]["Production.BatchDone"])
        self.assertFalse(snapshot["tag_values"]["System.AutoRequest"])
        process_outputs = {
            name: value
            for name, value in snapshot["outputs"].items()
            if name.endswith(".Run")
        }
        self.assertFalse(any(process_outputs.values()))

    def test_batch_ctu_reset_clears_value_and_done_bit(self):
        self.start_line()
        self.runtime.update_zone_capacity(
            {f"ZONE-{letter}": True for letter in "ABCDEFGHIJKL"},
            completed_products=10,
        )
        self.runtime.scan(self.machines)

        self.runtime.force_input("Production.CounterResetPB", True)
        snapshot = self.runtime.scan(self.machines)

        self.assertEqual(snapshot["counters"]["BATCH_CTU"]["CV"], 0)
        self.assertFalse(snapshot["counters"]["BATCH_CTU"]["Q"])
        self.assertFalse(snapshot["tag_values"]["Production.BatchDone"])

    def test_ctu_counts_rising_edges_and_reset_does_not_create_an_edge(self):
        project = build_factory_project()
        project["tags"].extend([
            {
                "id": "input:Test.CounterCU",
                "name": "Test.CounterCU",
                "dataType": "BOOL",
                "scope": "input",
                "initialValue": False,
                "source": "simulated",
            },
            {
                "id": "internal:Test.CounterQ",
                "name": "Test.CounterQ",
                "dataType": "BOOL",
                "scope": "internal",
                "initialValue": False,
            },
        ])
        project["blocks"][0]["networks"].append({
            "id": "NW_TEST_COUNTER",
            "title": "Test counter",
            "instructions": [
                {"id": "TEST_COUNTER_CU", "type": "contact", "tag": "Test.CounterCU"},
                {
                    "id": "TEST_COUNTER",
                    "type": "ctu",
                    "tag": "Test.CounterQ",
                    "preset": 3,
                    "resetTag": "Production.CounterResetPB",
                },
            ],
        })
        runtime = VirtualPlcRuntime()
        runtime.compile(project)
        runtime.start()

        runtime.force_input("Test.CounterCU", True)
        self.assertEqual(runtime.scan({})["counters"]["TEST_COUNTER"]["CV"], 1)
        self.assertEqual(runtime.scan({})["counters"]["TEST_COUNTER"]["CV"], 1)

        runtime.force_input("Production.CounterResetPB", True)
        self.assertEqual(runtime.scan({})["counters"]["TEST_COUNTER"]["CV"], 0)
        runtime.release_input_force("Production.CounterResetPB")
        self.assertEqual(runtime.scan({})["counters"]["TEST_COUNTER"]["CV"], 0)

        runtime.force_input("Test.CounterCU", False)
        runtime.scan({})
        runtime.force_input("Test.CounterCU", True)
        self.assertEqual(runtime.scan({})["counters"]["TEST_COUNTER"]["CV"], 1)

    def test_ton_accumulates_while_energized_and_resets_when_rung_drops(self):
        project = build_factory_project()
        project["tags"].extend([
            {
                "id": "input:Test.TimerEnable",
                "name": "Test.TimerEnable",
                "dataType": "BOOL",
                "scope": "input",
                "initialValue": False,
                "source": "simulated",
            },
            {
                "id": "internal:Test.TimerQ",
                "name": "Test.TimerQ",
                "dataType": "BOOL",
                "scope": "internal",
                "initialValue": False,
            },
        ])
        project["blocks"][0]["networks"].append({
            "id": "NW_TEST_TIMER",
            "title": "Test timer",
            "instructions": [
                {"id": "TEST_TIMER_ENABLE", "type": "contact", "tag": "Test.TimerEnable"},
                {"id": "TEST_TIMER", "type": "ton", "tag": "Test.TimerQ", "presetMs": 250},
            ],
        })
        runtime = VirtualPlcRuntime()
        runtime.compile(project)
        runtime.start()
        runtime.force_input("Test.TimerEnable", True)

        now = [100.0]
        with patch("plc_runtime.time.monotonic", side_effect=lambda: now[0]):
            first = runtime.scan({})
            now[0] += 0.1
            second = runtime.scan({})
            now[0] += 0.1
            done = runtime.scan({})
            self.assertFalse(first["timers"]["TEST_TIMER"]["Q"])
            self.assertFalse(second["timers"]["TEST_TIMER"]["Q"])
            self.assertTrue(done["timers"]["TEST_TIMER"]["Q"])
            self.assertEqual(done["timers"]["TEST_TIMER"]["ET"], 250)

            runtime.force_input("Test.TimerEnable", False)
            now[0] += 0.1
            reset = runtime.scan({})

        self.assertEqual(reset["timers"]["TEST_TIMER"]["ET"], 0)
        self.assertFalse(reset["tag_values"]["Test.TimerQ"])

    def test_twin_zone_events_count_and_five_buffer_slots_are_mapped(self):
        self.start_line()
        self.runtime.update_zone_capacity(
            {"ZONE-E": True},
            zone_presence={"ZONE-E": True},
            zone_occupancy_counts={"ZONE-E": 5},
            zone_exit_counts={"ZONE-A": 2},
        )

        snapshot = self.runtime.scan(self.machines)

        self.assertTrue(snapshot["inputs"]["Sensor.ZoneE.ProductPresent"])
        self.assertTrue(snapshot["inputs"]["Sensor.BUFP01.Occupied"])
        self.assertTrue(snapshot["inputs"]["Sensor.BUFP05.Occupied"])
        self.assertTrue(snapshot["tag_values"]["ZoneE.BufferFull"])
        self.assertEqual(snapshot["counters"]["A_CTU"]["CV"], 2)

    def test_forced_product_completion_counts_once_until_rearmed(self):
        self.start_line()
        tag = "Production.PartCompletePulse"

        self.runtime.force_input(tag, True)
        first = self.runtime.scan(self.machines)
        held = self.runtime.scan(self.machines)
        self.assertEqual(first["counters"]["BATCH_CTU"]["CV"], 1)
        self.assertEqual(held["counters"]["BATCH_CTU"]["CV"], 1)

        self.runtime.force_input(tag, False)
        self.runtime.scan(self.machines)
        self.runtime.force_input(tag, True)
        second = self.runtime.scan(self.machines)
        self.assertEqual(second["counters"]["BATCH_CTU"]["CV"], 2)

    def test_start_releases_stale_momentary_start_force(self):
        self.runtime.force_input("System.StartPB", True)

        snapshot = self.runtime.start()
        self.assertNotIn("System.StartPB", snapshot["forced_inputs"])
        self.assertFalse(snapshot["line_active"])

    def test_forced_zone_transfer_event_counts_once_until_rearmed(self):
        self.start_line()
        tag = "Sensor.SEN001.TransferComplete"

        self.runtime.force_input(tag, True)
        first = self.runtime.scan(self.machines)
        held = self.runtime.scan(self.machines)
        self.assertEqual(first["counters"]["A_CTU"]["CV"], 1)
        self.assertEqual(held["counters"]["A_CTU"]["CV"], 1)

        self.runtime.force_input(tag, False)
        self.runtime.scan(self.machines)
        self.runtime.force_input(tag, True)
        second = self.runtime.scan(self.machines)
        self.assertEqual(second["counters"]["A_CTU"]["CV"], 2)

    def test_counter_preset_must_be_positive_integer(self):
        project = build_factory_project()
        counter = next(
            instruction
            for network in project["blocks"][0]["networks"]
            for instruction in network["instructions"]
            if instruction["type"] == "ctu"
        )
        counter["preset"] = 0

        with self.assertRaises(ProjectValidationError):
            self.runtime.compile(project)

    def test_invalid_project_cannot_compile(self):
        project = build_factory_project()
        project["blocks"][0]["networks"][0]["instructions"][-1]["tag"] = "Safety.EStopOK"

        with self.assertRaises(ProjectValidationError):
            self.runtime.compile(project)


if __name__ == "__main__":
    unittest.main()
