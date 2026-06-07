"""Backend tests for Sana Bıraktığım Zaman capsule API."""
import os
import pytest
import requests

BASE_URL = "https://future-letters-10.preview.emergentagent.com"
ADMIN_PW = "dariaforever"


@pytest.fixture(scope="module")
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def capsules(client):
    r = client.get(f"{BASE_URL}/api/capsules")
    assert r.status_code == 200, r.text
    return r.json()


# ----- Public capsule listing -----
class TestPublicCapsules:
    def test_list_returns_10(self, capsules):
        assert len(capsules) == 10, f"Expected 10, got {len(capsules)}"

    def test_split_7_date_3_hidden(self, capsules):
        date_caps = [c for c in capsules if c["type"] == "date"]
        hidden_caps = [c for c in capsules if c["type"] == "hidden"]
        assert len(date_caps) == 7
        assert len(hidden_caps) == 3

    def test_hidden_all_unlocked(self, capsules):
        for c in capsules:
            if c["type"] == "hidden":
                assert c["is_unlocked"] is True, f"Hidden capsule {c['id']} should be unlocked"

    def test_future_date_locked(self, capsules):
        # All seeded date capsules are 2026-07-24+ (future from Jan 2026)
        for c in capsules:
            if c["type"] == "date":
                # All seeded are future
                assert c["is_unlocked"] is False, f"Future date capsule {c['title']} should be locked"

    def test_no_mongo_id_leak(self, capsules):
        for c in capsules:
            assert "_id" not in c

    def test_public_capsule_fields(self, capsules):
        for c in capsules:
            assert "id" in c and "title" in c and "type" in c
            assert "is_unlocked" in c and "has_video" in c


# ----- Single capsule fetch -----
class TestCapsuleDetail:
    def test_hidden_returns_full_body(self, client, capsules):
        hidden = next(c for c in capsules if c["type"] == "hidden")
        r = client.get(f"{BASE_URL}/api/capsules/{hidden['id']}")
        assert r.status_code == 200, r.text
        data = r.json()
        assert "_id" not in data
        assert data["body"] and len(data["body"]) > 10
        assert data["type"] == "hidden"

    def test_locked_date_returns_423(self, client, capsules):
        locked = next(c for c in capsules if c["type"] == "date" and not c["is_unlocked"])
        r = client.get(f"{BASE_URL}/api/capsules/{locked['id']}")
        assert r.status_code == 423, f"Expected 423, got {r.status_code}: {r.text}"
        assert "Zamanı gelmedi" in r.json().get("detail", "")

    def test_not_found(self, client):
        r = client.get(f"{BASE_URL}/api/capsules/nonexistent-id")
        assert r.status_code == 404


# ----- Admin login -----
class TestAdminLogin:
    def test_correct_password(self, client):
        r = client.post(f"{BASE_URL}/api/admin/login", json={"password": ADMIN_PW})
        assert r.status_code == 200
        assert r.json().get("token") == ADMIN_PW

    def test_wrong_password(self, client):
        r = client.post(f"{BASE_URL}/api/admin/login", json={"password": "wrong"})
        assert r.status_code == 401


# ----- Admin CRUD auth -----
class TestAdminAuth:
    endpoints_get = ["/api/admin/capsules"]

    def test_admin_list_no_token(self, client):
        r = client.get(f"{BASE_URL}/api/admin/capsules")
        assert r.status_code == 401

    def test_admin_create_no_token(self, client):
        r = client.post(f"{BASE_URL}/api/admin/capsules", json={"title": "x"})
        assert r.status_code == 401

    def test_admin_update_no_token(self, client):
        r = client.put(f"{BASE_URL}/api/admin/capsules/anyid", json={"title": "x"})
        assert r.status_code == 401

    def test_admin_delete_no_token(self, client):
        r = client.delete(f"{BASE_URL}/api/admin/capsules/anyid")
        assert r.status_code == 401

    def test_admin_wrong_token(self, client):
        r = client.get(
            f"{BASE_URL}/api/admin/capsules", headers={"Authorization": "Bearer wrong"}
        )
        assert r.status_code == 401


# ----- Admin CRUD flow -----
class TestAdminCRUD:
    auth = {"Authorization": f"Bearer {ADMIN_PW}"}

    def test_full_crud(self, client):
        # CREATE
        payload = {
            "type": "date",
            "title": "TEST_capsule",
            "body": "TEST body",
            "unlock_date": "2030-01-01T00:00:00+00:00",
            "order": 999,
        }
        r = client.post(
            f"{BASE_URL}/api/admin/capsules", json=payload, headers=self.auth
        )
        assert r.status_code == 200, r.text
        created = r.json()
        assert "_id" not in created
        assert created["title"] == "TEST_capsule"
        cid = created["id"]

        # LIST verifies presence
        r = client.get(f"{BASE_URL}/api/admin/capsules", headers=self.auth)
        assert r.status_code == 200
        all_caps = r.json()
        assert any(c["id"] == cid for c in all_caps)
        for c in all_caps:
            assert "_id" not in c

        # UPDATE
        r = client.put(
            f"{BASE_URL}/api/admin/capsules/{cid}",
            json={"title": "TEST_updated"},
            headers=self.auth,
        )
        assert r.status_code == 200, r.text
        assert r.json()["title"] == "TEST_updated"

        # GET via list confirms update persisted
        r = client.get(f"{BASE_URL}/api/admin/capsules", headers=self.auth)
        updated = next(c for c in r.json() if c["id"] == cid)
        assert updated["title"] == "TEST_updated"

        # DELETE
        r = client.delete(
            f"{BASE_URL}/api/admin/capsules/{cid}", headers=self.auth
        )
        assert r.status_code == 200
        assert r.json().get("ok") is True

        # Verify deletion
        r = client.get(f"{BASE_URL}/api/admin/capsules", headers=self.auth)
        assert not any(c["id"] == cid for c in r.json())

    def test_delete_nonexistent(self, client):
        r = client.delete(
            f"{BASE_URL}/api/admin/capsules/does-not-exist", headers=self.auth
        )
        assert r.status_code == 404
