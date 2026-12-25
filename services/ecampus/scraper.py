"""Adapter for one family of eCampus portals.

It signs in with the student's own password and reads two pages: attendance
percentages and, if configured, the weekly timetable. Addresses come from the
environment. The form fields and tables below belong to this portal software; a
college with a different portal needs its own version of this file that returns
the same AcademicSnapshot.

Nothing is kept: passwords and portal cookies live only as long as one request.
"""

from __future__ import annotations

import logging
import math
from dataclasses import dataclass
from urllib.parse import urlsplit

import requests
from bs4 import BeautifulSoup

from config import Settings


log = logging.getLogger("uvicorn.error")
TIMEOUT = (10, 25)
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; PlacementPlatform-eCampusSync/3.0)"}


class PortalAuthenticationError(RuntimeError):
    pass


class PortalFormatError(RuntimeError):
    pass


@dataclass(frozen=True)
class AcademicSnapshot:
    attendance: dict
    timetable: dict | None  # None: not configured, or could not be read this time


def _hidden(soup: BeautifulSoup, selector: str) -> str:
    element = soup.select_one(selector)
    return str(element.get("value", "")) if element else ""


def _form_headers(portal: str, referer: str) -> dict[str, str]:
    parts = urlsplit(portal)
    return {**HEADERS, "Origin": f"{parts.scheme}://{parts.netloc}", "Referer": referer}


def _attendance_login(portal: str, rollno: str, password: str) -> requests.Session:
    session = requests.Session()
    page = session.get(f"{portal}/", headers=HEADERS, timeout=TIMEOUT)
    page.raise_for_status()
    soup = BeautifulSoup(page.text, "html.parser")
    token = soup.find("input", {"name": "__RequestVerificationToken"})
    response = session.post(
        portal,
        data={
            "rollno": rollno,
            "password": password,
            "chkterms": "on",
            "__RequestVerificationToken": token.get("value", "") if token else "",
        },
        headers=_form_headers(portal, f"{portal}/"),
        timeout=TIMEOUT,
        allow_redirects=True,
    )
    response.raise_for_status()
    result = BeautifulSoup(response.text, "html.parser")
    if result.find("input", {"id": "rollno"}) and result.find("input", {"id": "password"}):
        raise PortalAuthenticationError("eCampus rejected the credentials")
    return session


def _timetable_login(portal: str, rollno: str, password: str) -> requests.Session:
    session = requests.Session()
    page = session.get(portal, headers=HEADERS, timeout=TIMEOUT)
    page.raise_for_status()
    soup = BeautifulSoup(page.text, "html.parser")
    response = session.post(
        portal,
        data={
            "__VIEWSTATE": _hidden(soup, "#__VIEWSTATE"),
            "__VIEWSTATEGENERATOR": _hidden(soup, "#__VIEWSTATEGENERATOR"),
            "__EVENTVALIDATION": _hidden(soup, "#__EVENTVALIDATION"),
            "txtusercheck": rollno,
            "txtpwdcheck": password,
            "abcd3": "Login",
        },
        headers=_form_headers(portal, portal),
        timeout=TIMEOUT,
        allow_redirects=True,
    )
    response.raise_for_status()
    if BeautifulSoup(response.text, "html.parser").find("input", {"name": "txtpwdcheck"}):
        raise PortalAuthenticationError("the timetable portal rejected the password")
    return session


def _load(session: requests.Session, url: str) -> BeautifulSoup:
    page = session.get(url, headers=HEADERS, timeout=TIMEOUT)
    page.raise_for_status()
    return BeautifulSoup(page.text, "html.parser")


def parse_courses(soup: BeautifulSoup) -> dict[str, str]:
    table = soup.find("table", {"id": "TbCourDesc"})
    if not table:
        return {}
    mapping = {}
    for row in table.find_all("tr")[1:]:
        values = [cell.get_text(" ", strip=True) for cell in row.find_all("td")]
        if len(values) >= 2 and values[0]:
            mapping[values[0]] = values[1]
    return mapping


def attendance_margin(present: int, total: int, required: float) -> tuple[int, int]:
    """Hours to attend in a row to reach the required percentage, and hours that
    can be missed in a row before falling below it. One of the two is always 0."""
    target = required * total / 100
    if present < target:
        return math.ceil(round((target - present) / (1 - required / 100), 6)), 0
    return 0, math.floor(round((present - target) / (required / 100), 6))


def parse_attendance(soup: BeautifulSoup, courses: dict[str, str], required: float) -> dict:
    table = soup.find("table", {"class": "table"})
    if not table:
        table = next((item for item in soup.find_all("table") if "attendance" in item.get_text(" ", strip=True).lower()), None)
    if not table:
        raise PortalFormatError("attendance table not found")

    subjects = []
    body = table.find("tbody") or table
    for row in body.find_all("tr"):
        values = [cell.get_text(" ", strip=True) for cell in row.find_all("td")]
        if len(values) < 8:
            continue
        try:
            code = values[0]
            total = int(values[1])
            exception = int(values[2] or 0)
            present = int(values[4])
            percentage = float(values[5])
        except ValueError:
            continue
        need, can_miss = attendance_margin(present, total, required)
        subjects.append({
            "course_code": code,
            "course_title": courses.get(code, code),
            "total_hours": total,
            "exception_hour": exception,
            "total_present": present,
            "percentage": round(percentage, 2),
            "classes_to_attend": need,
            "can_bunk": can_miss,
            "attendance_from": values[8] if len(values) > 8 else "",
            "attendance_to": values[9] if len(values) > 9 else "",
        })
    if not subjects:
        raise PortalFormatError("attendance rows not found")

    total_hours = sum(item["total_hours"] for item in subjects)
    total_present = sum(item["total_present"] for item in subjects)
    need, can_miss = attendance_margin(total_present, total_hours, required)
    return {
        "subjects": subjects,
        "summary": {
            "total_hours": total_hours,
            "total_present": total_present,
            "overall_percentage": round(total_present * 100 / total_hours, 2) if total_hours else 0,
            "overall_can_bunk": can_miss,
            "overall_need_attend": need,
        },
    }


def parse_timetable(soup: BeautifulSoup) -> dict:
    selected = None
    for table in soup.find_all("table"):
        if table.get("id") == "TbCourDesc":
            continue
        content = table.get_text(" ", strip=True).upper()
        if sum(day in content for day in ("MON", "TUE", "WED", "THU", "FRI")) >= 3:
            selected = table
            break
    if not selected:
        return {"headers": [], "rows": []}

    rows = []
    for row in selected.find_all("tr"):
        values = [cell.get_text(" ", strip=True) for cell in row.find_all(["th", "td"])]
        if any(values) and not (len(values) == 1 and values[0].isdigit()):
            rows.append(values)
    if not rows:
        return {"headers": [], "rows": []}
    headers = rows[0]
    normalized = [(row + [""] * len(headers))[:len(headers)] for row in rows[1:] if len(row) >= 2]
    return {"headers": headers, "rows": normalized}


def fetch_academic_snapshot(settings: Settings, rollno: str, password: str) -> AcademicSnapshot:
    attendance_session = _attendance_login(settings.attendance_portal, rollno, password)

    # The timetable also names the courses, but attendance is useful without it.
    courses: dict[str, str] = {}
    timetable = None
    if settings.timetable_portal and settings.timetable_page:
        try:
            session = _timetable_login(settings.timetable_portal, rollno, password)
            page = _load(session, settings.timetable_page)
            courses, timetable = parse_courses(page), parse_timetable(page)
        except (PortalAuthenticationError, requests.RequestException) as error:
            log.warning("Timetable skipped: %s", type(error).__name__)

    return AcademicSnapshot(
        attendance=parse_attendance(
            _load(attendance_session, settings.attendance_page), courses, settings.required_attendance
        ),
        timetable=timetable,
    )
