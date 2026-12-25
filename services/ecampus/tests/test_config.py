import pytest

from config import ConfigurationError, Settings
from scraper import attendance_margin


GOOD = {
    "SUPABASE_URL": "https://db.example.edu/", "SUPABASE_SERVICE_KEY": "key", "API_SECRET": "0123456789abcdef",
    "ECAMPUS_BASE_URL": "https://ecampus.example.edu", "ECAMPUS_ATTENDANCE_PORTAL_PATH": "portal",
}


def test_builds_addresses():
    settings = Settings.from_env({**GOOD, "ECAMPUS_TIMETABLE_PORTAL_PATH": "old"})
    assert settings.supabase_url == "https://db.example.edu"
    assert settings.attendance_portal == "https://ecampus.example.edu/portal"
    assert settings.attendance_page == "https://ecampus.example.edu/portal/Attendance/StudentPercentage"
    assert settings.timetable_portal == "https://ecampus.example.edu/old/"
    assert settings.timetable_page == "https://ecampus.example.edu/old/AttWfStudTimtab.aspx"
    assert "0123456789abcdef" not in repr(settings)


def test_lists_everything_that_is_missing():
    with pytest.raises(ConfigurationError) as error:
        Settings.from_env({})
    for name in GOOD:
        assert name in str(error.value)


@pytest.mark.parametrize("name, value, message", [
    ("API_SECRET", "short", "at least 16"),
    ("ECAMPUS_BASE_URL", "ecampus.example.edu", "must be an address"),
    ("ECAMPUS_BASE_URL", "http://ecampus.example.edu", "uses http"),
    ("REG_NO_PATTERN", "(", "REG_NO_PATTERN"),
    ("REQUIRED_ATTENDANCE_PERCENT", "100", "REQUIRED_ATTENDANCE_PERCENT"),
])
def test_rejects_bad_values(name, value, message):
    with pytest.raises(ConfigurationError, match=message):
        Settings.from_env({**GOOD, name: value})


@pytest.mark.parametrize("present, total, required, expected", [
    (30, 40, 75, (0, 0)), (32, 40, 75, (0, 2)), (20, 40, 75, (40, 0)), (0, 0, 75, (0, 0)), (31, 40, 80, (5, 0)),
])
def test_attendance_margin(present, total, required, expected):
    assert attendance_margin(present, total, required) == expected
