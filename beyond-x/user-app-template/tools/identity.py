#!/usr/bin/env python3
"""Derive a stable, unique applicationId for a user project (S-3).

applicationId = app.beyondx.user.<first 16 hex of HMAC-SHA256(
    server_secret, user_id + ":" + project_id)>

Stable per (user, project) so that user's own app updates in place;
unique across users/projects; non-guessable without the server secret.
The secret lives only in gateway/backend secret storage — never in the
repo, workflow text, or this file. This module is the reference
implementation + test vector for the gateway port.
"""
import hashlib
import hmac
import re

APP_ID_RE = re.compile(r"^app\.beyondx\.user\.[0-9a-f]{16}$")


def application_id(server_secret: str, user_id: str, project_id: str) -> str:
    if not server_secret or not user_id or not project_id:
        raise ValueError("server_secret, user_id and project_id are required")
    digest = hmac.new(
        server_secret.encode(),
        f"{user_id}:{project_id}".encode(),
        hashlib.sha256,
    ).hexdigest()
    return f"app.beyondx.user.{digest[:16]}"


if __name__ == "__main__":
    # Test vector only (fake secret) — never a real secret.
    print(application_id("test-secret", "user-1", "project-1"))
