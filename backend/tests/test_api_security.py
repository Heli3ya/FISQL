from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def _login(username: str = "admin", password: str = "Admin@1405") -> dict:
    res = client.post("/api/v1/auth/login", json={"username": username, "password": password})
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}

def test_health_and_security_headers():
    res = client.get("/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["database"]["database_name"] == "FinancialCreditDB"
    assert res.headers.get("X-Content-Type-Options") == "nosniff"
    assert res.headers.get("X-Frame-Options") == "DENY"
    assert res.headers.get("X-Request-ID")

def test_auth_required_on_protected_routes():
    res = client.get("/api/v1/customers")
    assert res.status_code == 401

def test_auditor_account_removed():
    res = client.post("/api/v1/auth/login", json={"username": "auditor", "password": "Auditor@1405"})
    assert res.status_code == 401

def test_rbac_customer_restricted_to_portal():
    headers = _login("heliya", "heliya84")
    assert client.get("/api/v1/customers", headers=headers).status_code == 403
    assert client.get("/api/v1/analytics/activity-logs", headers=headers).status_code == 403
    assert client.get("/api/v1/portal/overview", headers=headers).status_code == 200

def test_dashboard_and_analytics_live():
    headers = _login()
    res = client.get("/api/v1/analytics/dashboard", headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert body["kpis"]["TotalCustomers"] >= 15
    assert "cash_flow_forecast" in body
    assert "city_risk_ranking" in body

def test_defense_sql_injection_probe():
    headers = _login()
    res = client.post("/api/v1/defense/test-sql-injection", json={"payload": "' OR 1=1 --"}, headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert body["passed"] is True
    assert body["returned_rows"] == 0

def test_defense_prevent_delete_trigger():
    headers = _login()
    res = client.post("/api/v1/defense/test-prevent-delete", headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert body["passed"] is True
    assert body["sql_error_number"] == 50001
    assert body["rows_before"] == body["rows_after"]

def test_defense_duplicate_sayadi_check():
    headers = _login()
    res = client.post("/api/v1/defense/test-duplicate-check", json={}, headers=headers)
    assert res.status_code == 200
    assert res.json()["passed"] is True

def test_defense_bounced_check_block():
    headers = _login()
    res = client.post("/api/v1/defense/test-bounced-check-block", headers=headers)
    assert res.status_code == 200
    assert res.json()["passed"] is True

def test_defense_wallet_rollback():
    headers = _login()
    res = client.post("/api/v1/defense/test-wallet-rollback", headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert body["passed"] is True
    assert body["wallet_before"] == body["wallet_after"]
    assert body["status_before"] == body["status_after"]