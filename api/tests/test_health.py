import unittest
import os
from unittest.mock import patch
from config import get_settings
from database import get_engine

from fastapi.testclient import TestClient
from main import app


class HealthTests(unittest.TestCase):
    def test_health_contract(self):
        with TestClient(app) as client:
            response = client.get("/api/v1/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {
            "status": "ok", "service": "duelist-academy-api", "version": "0.1.0",
        })

    def test_openapi_includes_versioned_health_route(self):
        with TestClient(app) as client:
            response = client.get("/openapi.json")
        self.assertEqual(response.status_code, 200)
        self.assertIn("/api/v1/health", response.json()["paths"])


class UnconfiguredDatabaseTests(unittest.TestCase):
    def test_health_stays_live_but_readiness_and_content_return_503(self):
        with patch.dict(os.environ, {"DATABASE_URL": ""}):
            get_settings.cache_clear()
            get_engine.cache_clear()
            try:
                with TestClient(app) as client:
                    self.assertEqual(client.get("/api/v1/health").status_code, 200)
                    self.assertEqual(client.get("/api/v1/ready").json(), {"status": "not_ready", "database": "not_configured"})
                    self.assertEqual(client.get("/api/v1/courses").status_code, 503)
                    self.assertEqual(client.get("/api/v1/cards").status_code, 503)
            finally:
                get_settings.cache_clear()
                get_engine.cache_clear()
