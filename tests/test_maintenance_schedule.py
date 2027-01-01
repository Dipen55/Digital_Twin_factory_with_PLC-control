import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import main


class MaintenanceScheduleTests(unittest.TestCase):
    def setUp(self):
        self.original_schedules = main.maintenance_schedules
        self.original_events = main.maintenance_events
        main.maintenance_schedules = []
        main.maintenance_events = []
        main.plc_runtime.set_maintenance_zones({})
        self.save_patch = patch.object(main, "_save_maintenance_store")
        self.save_patch.start()
        self.addCleanup(self.save_patch.stop)
        self.addCleanup(self.restore_state)

    def restore_state(self):
        main.maintenance_schedules = self.original_schedules
        main.maintenance_events = self.original_events
        main.plc_runtime.set_maintenance_zones({})

    def create_due_schedule(self):
        request = main.MaintenanceScheduleCreate(
            zone_id="ZONE-A",
            scheduled_at=datetime.now(timezone.utc) - timedelta(seconds=2),
            note="Inspect conveyor",
        )
        return main._create_maintenance_schedule(request)["schedules"][0]

    def test_schedule_becomes_due_once_and_holds_its_zone(self):
        schedule = self.create_due_schedule()

        self.assertEqual(schedule["status"], "due")
        self.assertLess(schedule["seconds_remaining"], 0)
        self.assertTrue(schedule["shutdown"])
        self.assertTrue(main.plc_runtime.snapshot()["maintenance_zones"]["ZONE-A"]["shutdown"])
        due_events = [event for event in main.maintenance_events if event["event"] == "maintenance_due"]

        main._refresh_maintenance_state(datetime.now(timezone.utc) + timedelta(minutes=1))

        self.assertEqual(
            len([event for event in main.maintenance_events if event["event"] == "maintenance_due"]),
            len(due_events),
        )

    def test_operator_override_is_audited_and_keeps_overdue_countdown(self):
        schedule = self.create_due_schedule()

        result = main._set_maintenance_override(schedule["id"], True)
        updated = result["schedules"][0]

        self.assertTrue(updated["manual_override"])
        self.assertFalse(updated["shutdown"])
        self.assertLess(updated["seconds_remaining"], 0)
        self.assertEqual(
            len([event for event in result["events"] if event["event"] == "operator_override"]),
            1,
        )

    def test_completion_clears_hold_without_restarting_virtual_plc(self):
        schedule = self.create_due_schedule()

        result = main._complete_maintenance_schedule(schedule["id"])

        self.assertEqual(result["schedules"][0]["status"], "completed")
        self.assertFalse(result["maintenance_zones"])
        self.assertIn("maintenance_completed", [event["event"] for event in main.maintenance_events])

    def test_duplicate_active_zone_schedule_is_rejected(self):
        self.create_due_schedule()
        request = main.MaintenanceScheduleCreate(
            zone_id="ZONE-A",
            scheduled_at=datetime.now(timezone.utc) + timedelta(hours=1),
        )

        with self.assertRaises(main.HTTPException) as error:
            main._create_maintenance_schedule(request)

        self.assertEqual(error.exception.status_code, 409)

    def test_naive_schedule_time_is_rejected(self):
        request = main.MaintenanceScheduleCreate(
            zone_id="ZONE-A",
            scheduled_at=datetime.now(),
        )

        with self.assertRaises(main.HTTPException) as error:
            main._create_maintenance_schedule(request)

        self.assertEqual(error.exception.status_code, 422)


if __name__ == "__main__":
    unittest.main()
