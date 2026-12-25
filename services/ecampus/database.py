"""The few database calls this service makes, through PostgREST."""

from __future__ import annotations

from datetime import date

import requests


TIMEOUT = (5, 15)


class DatabaseError(RuntimeError):
    pass


class Database:
    def __init__(self, url: str, service_key: str) -> None:
        self._rest = f"{url}/rest/v1"
        self._headers = {"apikey": service_key, "Authorization": f"Bearer {service_key}"}

    def _call(self, method: str, path: str, **options) -> requests.Response:
        headers = {**self._headers, **options.pop("headers", {})}
        try:
            response = requests.request(method, f"{self._rest}/{path}", headers=headers, timeout=TIMEOUT, **options)
        except requests.RequestException as error:
            raise DatabaseError(f"{method} {path}: {type(error).__name__}") from None
        if not response.ok:
            # The status is enough to act on; the body can repeat the row we sent.
            raise DatabaseError(f"{method} {path}: HTTP {response.status_code}")
        return response

    def saved_password(self, reg_no: str) -> str | None:
        value = self._call("POST", "rpc/get_ecampus_password", json={"p_reg_no": reg_no}).json()
        return value.strip() or None if isinstance(value, str) else None

    def date_of_birth(self, reg_no: str) -> date | None:
        for table in ("users", "whitelist"):
            rows = self._call("GET", table, params={"select": "dob", "reg_no": f"eq.{reg_no}", "limit": "1"}).json()
            if rows and rows[0].get("dob"):
                return date.fromisoformat(str(rows[0]["dob"])[:10])
        return None

    def save(self, table: str, row: dict) -> None:
        self._call(
            "POST", table, params={"on_conflict": "reg_no"}, json=row,
            headers={"Prefer": "resolution=merge-duplicates,return=minimal"},
        )
