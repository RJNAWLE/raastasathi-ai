"""Pytest fixtures for RaastaSathi AI backend tests."""

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.transport_data import transport_data_service


@pytest.fixture(autouse=True)
def reset_transport_data():
    """Ensure every test starts with clean sample demo data and empty verified cache."""
    transport_data_service.load_all(db=None)
    yield
    transport_data_service.load_all(db=None)


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        yield test_client
