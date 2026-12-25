"""Settings, read once from the environment and checked at startup."""

from __future__ import annotations

import os
import re
from collections.abc import Mapping
from dataclasses import dataclass, field
from urllib.parse import urljoin, urlsplit


class ConfigurationError(RuntimeError):
    pass


def _flag(env: Mapping[str, str], name: str) -> bool:
    return env.get(name, "").strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    supabase_url: str
    supabase_service_key: str = field(repr=False)
    api_secret: str = field(repr=False)
    attendance_portal: str
    attendance_page: str
    timetable_portal: str | None
    timetable_page: str | None
    reg_no_pattern: re.Pattern[str]
    required_attendance: float
    dob_password_fallback: bool

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None) -> "Settings":
        env = os.environ if env is None else env
        problems: list[str] = []

        def required(name: str) -> str:
            value = env.get(name, "").strip()
            if not value:
                problems.append(f"{name} is not set")
            return value

        supabase_url = required("SUPABASE_URL").rstrip("/")
        service_key = required("SUPABASE_SERVICE_KEY")
        api_secret = required("API_SECRET")
        if api_secret and len(api_secret) < 16:
            problems.append("API_SECRET must be at least 16 characters")

        base_url = required("ECAMPUS_BASE_URL").rstrip("/") + "/"
        attendance_path = required("ECAMPUS_ATTENDANCE_PORTAL_PATH").strip("/")
        timetable_path = env.get("ECAMPUS_TIMETABLE_PORTAL_PATH", "").strip().strip("/")
        parts = urlsplit(base_url)
        if base_url != "/":
            if parts.scheme not in {"http", "https"} or not parts.hostname:
                problems.append("ECAMPUS_BASE_URL must be an address like https://ecampus.example.edu")
            elif parts.scheme == "http" and not _flag(env, "ECAMPUS_ALLOW_HTTP"):
                problems.append(
                    "ECAMPUS_BASE_URL uses http, which sends student passwords unencrypted. "
                    "Use https, or set ECAMPUS_ALLOW_HTTP=true if the portal is only reachable that way"
                )

        pattern = None
        try:
            pattern = re.compile(env.get("REG_NO_PATTERN", "").strip() or r"[A-Za-z0-9][A-Za-z0-9/_.-]{0,31}")
        except re.error as error:
            problems.append(f"REG_NO_PATTERN is not a valid regular expression: {error}")

        percent = 0.0
        try:
            percent = float(env.get("REQUIRED_ATTENDANCE_PERCENT", "").strip() or 75)
            if not 0 < percent < 100:
                raise ValueError
        except ValueError:
            problems.append("REQUIRED_ATTENDANCE_PERCENT must be a number between 0 and 100")

        if problems:
            raise ConfigurationError("eCampus sync cannot start: " + "; ".join(problems) + ".")

        attendance_portal = urljoin(base_url, attendance_path)
        timetable_portal = urljoin(base_url, timetable_path) + "/" if timetable_path else None
        return cls(
            supabase_url=supabase_url,
            supabase_service_key=service_key,
            api_secret=api_secret,
            attendance_portal=attendance_portal,
            attendance_page=urljoin(
                attendance_portal + "/",
                env.get("ECAMPUS_ATTENDANCE_PAGE", "").strip().lstrip("/") or "Attendance/StudentPercentage",
            ),
            timetable_portal=timetable_portal,
            timetable_page=urljoin(
                timetable_portal,
                env.get("ECAMPUS_TIMETABLE_PAGE", "").strip().lstrip("/") or "AttWfStudTimtab.aspx",
            ) if timetable_portal else None,
            reg_no_pattern=pattern,
            required_attendance=percent,
            dob_password_fallback=_flag(env, "ECAMPUS_DOB_PASSWORD_FALLBACK"),
        )
