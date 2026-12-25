"""Optional service that copies a student's attendance and weekly timetable
from the college's eCampus portal into the platform's database.

Only the web server calls it, with the shared API_SECRET.
"""

from __future__ import annotations

import hmac
import logging
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta, timezone

import requests
from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request

from config import Settings
from database import Database, DatabaseError
from scraper import PortalAuthenticationError, PortalFormatError, fetch_academic_snapshot


log = logging.getLogger("uvicorn.error")


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.settings = Settings.from_env()
    app.state.database = Database(app.state.settings.supabase_url, app.state.settings.supabase_service_key)
    if app.state.settings.dob_password_fallback:
        log.warning("ECAMPUS_DOB_PASSWORD_FALLBACK is on: students without a saved password are tried with their date of birth")
    yield


app = FastAPI(title="eCampus sync", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


def authorize(request: Request, x_api_secret: str | None = Header(default=None)) -> None:
    expected = request.app.state.settings.api_secret
    if not hmac.compare_digest((x_api_secret or "").encode(), expected.encode()):
        raise HTTPException(status_code=401, detail="Invalid service credential")


def dob_password(dob: date) -> str:
    """The initial password some portals issue: 05mar03 for 5 March 2003."""
    months = ("jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec")
    return f"{dob.day:02d}{months[dob.month - 1]}{dob.year % 100:02d}"


def password_for(database: Database, settings: Settings, reg_no: str) -> str:
    password = database.saved_password(reg_no)
    if password is None and settings.dob_password_fallback:
        dob = database.date_of_birth(reg_no)
        password = dob_password(dob) if dob else None
    if password is None:
        raise HTTPException(status_code=422, detail="No eCampus password is saved")
    return password


@app.get("/health")
def health():
    return {"ok": True, "service": "ecampus-sync"}


@app.post("/api/ecampus/sync", dependencies=[Depends(authorize)])
def sync(request: Request, rollno: str = Query(max_length=64)):
    settings: Settings = request.app.state.settings
    database: Database = request.app.state.database
    if not settings.reg_no_pattern.fullmatch(rollno):
        raise HTTPException(status_code=422, detail="Invalid register number")

    now = datetime.now(timezone.utc)
    synced_at = now.isoformat()
    try:
        snapshot = fetch_academic_snapshot(settings, rollno, password_for(database, settings, rollno))
        database.save("ecampus_attendance", {"reg_no": rollno, "data": snapshot.attendance, "synced_at": synced_at})
        if snapshot.timetable is not None:
            week_start = now.date() - timedelta(days=now.weekday())
            database.save("ecampus_weekly_timetable", {
                "reg_no": rollno, "week_start": week_start.isoformat(),
                "data": snapshot.timetable, "synced_at": synced_at,
            })
    except PortalAuthenticationError as error:
        raise HTTPException(status_code=422, detail="eCampus rejected the saved password") from error
    except PortalFormatError as error:
        log.error("eCampus page not understood: %s", error)
        raise HTTPException(status_code=502, detail="The eCampus page has an unexpected format") from error
    except requests.RequestException as error:
        log.error("eCampus is unavailable: %s", type(error).__name__)
        raise HTTPException(status_code=502, detail="eCampus is unavailable") from error
    except DatabaseError as error:
        log.error("Database call failed: %s", error)
        raise HTTPException(status_code=503, detail="The database is unavailable") from error

    return {
        "ok": True,
        "attendance_subjects": len(snapshot.attendance["subjects"]),
        "timetable_rows": len(snapshot.timetable["rows"]) if snapshot.timetable else 0,
        "synced_at": synced_at,
    }
