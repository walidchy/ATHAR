"""The commands an operator types."""

from __future__ import annotations

import sys

import uvicorn

from app import cli


def test_the_api_starts_with_connections_that_stay_open(monkeypatch):
    """The web app uses its connections again: one that is closed early takes a visitor's request with it."""
    started = {}
    monkeypatch.setattr(uvicorn, "run", lambda app, **how: started.update(how, app=app))
    monkeypatch.setattr(sys, "argv", ["app.cli", "serve", "--port", "8123"])
    assert cli.main() == 0
    assert (started["app"], started["host"], started["port"]) == ("app.main:app", "127.0.0.1", 8123)
    assert started["timeout_keep_alive"] >= 600
