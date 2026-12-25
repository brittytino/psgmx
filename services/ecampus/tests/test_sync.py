def test_saves_attendance_and_timetable(start, backend):
    response = start()()
    assert response.status_code == 200, response.text
    assert response.json()["attendance_subjects"] == 2
    attendance = backend.state["written"]["ecampus_attendance"]
    first, second = attendance["data"]["subjects"]
    assert attendance["reg_no"] == "R001"
    assert (first["course_title"], first["can_bunk"], first["classes_to_attend"]) == ("Data Structures", 2, 0)
    assert (second["course_title"], second["can_bunk"], second["classes_to_attend"]) == ("CS102", 0, 40)
    assert attendance["data"]["summary"]["overall_percentage"] == 65
    timetable = backend.state["written"]["ecampus_weekly_timetable"]["data"]
    assert timetable["headers"] == ["Day", "1", "2"]
    assert timetable["rows"][0] == ["MON", "CS101", ""]


def test_requires_the_shared_secret(start, backend):
    sync = start()
    assert sync(secret=None).status_code == 401
    assert sync(secret="wrong").status_code == 401
    assert sync(secret="wröng".encode()).status_code == 401
    assert backend.state["written"] == {}


def test_wrong_portal_password(start, backend):
    assert start()("R003").status_code == 422
    assert backend.state["written"] == {}


def test_date_of_birth_is_only_tried_when_enabled(start):
    assert start()("R002").status_code == 422
    assert start(ECAMPUS_DOB_PASSWORD_FALLBACK="true")("R002").status_code == 200


def test_register_number_pattern(start):
    sync = start(REG_NO_PATTERN=r"R\d{3}")
    assert sync("R001").status_code == 200
    assert sync("R0011").status_code == 422


def test_timetable_problems_do_not_lose_attendance_or_old_timetable(start, backend):
    backend.state["classic_status"] = 500
    assert start()().status_code == 200
    assert set(backend.state["written"]) == {"ecampus_attendance"}


def test_timetable_is_optional(start, backend):
    assert start(ECAMPUS_TIMETABLE_PORTAL_PATH="")().status_code == 200
    assert set(backend.state["written"]) == {"ecampus_attendance"}


def test_changed_page_and_failing_database(start, backend):
    sync = start()
    backend.state["write_status"] = 409
    assert sync().status_code == 503
    backend.state["attendance"] = "<p>Maintenance</p>"
    assert sync().status_code == 502


def test_passwords_stay_out_of_the_logs(start, backend, caplog):
    caplog.set_level("DEBUG")
    sync = start()
    sync()
    sync("R003")
    backend.state["write_status"] = 409
    sync()
    assert "correct horse" not in caplog.text and "service-key" not in caplog.text
