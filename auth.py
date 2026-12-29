import hmac
import os
import re
import secrets
import sqlite3
from contextlib import closing
from time import time


COOKIE_NAME = "photo_steward_session"
SESSION_SECONDS = 24 * 60 * 60
TOTP_STEP_SECONDS = 30


def totp_code(seed, counter):
    digest = hmac.digest(seed, counter.to_bytes(8, "big"), "sha1")
    offset = digest[-1] & 15
    value = int.from_bytes(digest[offset:offset + 4], "big") & 0x7fffffff
    return f"{value % 1_000_000:06d}"


def token_seed():
    return os.getenv("AI_BUILDER_TOKEN", "").strip().encode("utf-8")


class SessionStore:
    def __init__(self, state_dir, seed):
        state_dir.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.path = state_dir / "sessions.sqlite3"
        self.seed = seed
        self.seed_id = hmac.digest(seed, b"photo-steward/totp", "sha256")
        with closing(sqlite3.connect(self.path)) as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS sessions (
                    id_hash BLOB PRIMARY KEY,
                    expires_at INTEGER NOT NULL,
                    is_valid INTEGER NOT NULL CHECK (is_valid IN (0, 1))
                );
                CREATE TABLE IF NOT EXISTS totp_usage (
                    seed_id BLOB PRIMARY KEY,
                    last_counter INTEGER NOT NULL
                );
            """)

    def hash_session(self, session_id):
        return hmac.digest(self.seed, b"photo-steward/session/" + session_id.encode("ascii"), "sha256")

    def issue(self, code):
        if not isinstance(code, str) or not re.fullmatch(r"[0-9]{6}", code):
            return None
        now = int(time())
        current = now // TOTP_STEP_SECONDS
        for counter in (current, current - 1):
            if hmac.compare_digest(totp_code(self.seed, counter), code):
                break
        else:
            return None

        session_id = secrets.token_urlsafe(32)
        with closing(sqlite3.connect(self.path)) as db, db:
            used = db.execute("""
                INSERT INTO totp_usage (seed_id, last_counter) VALUES (?, ?)
                ON CONFLICT (seed_id) DO UPDATE SET last_counter = excluded.last_counter
                WHERE excluded.last_counter > totp_usage.last_counter
            """, (self.seed_id, counter))
            if used.rowcount == 0:
                return None
            db.execute("UPDATE sessions SET is_valid = 0 WHERE is_valid = 1 AND expires_at <= ?", (now,))
            db.execute("INSERT INTO sessions VALUES (?, ?, 1)", (self.hash_session(session_id), now + SESSION_SECONDS))
        return session_id

    def is_valid(self, session_id):
        if not re.fullmatch(r"[A-Za-z0-9_-]{43}", session_id):
            return False
        id_hash = self.hash_session(session_id)
        with closing(sqlite3.connect(self.path)) as db, db:
            row = db.execute("SELECT expires_at, is_valid FROM sessions WHERE id_hash = ?", (id_hash,)).fetchone()
            if not row or not row[1]:
                return False
            if row[0] > int(time()):
                return True
            db.execute("UPDATE sessions SET is_valid = 0 WHERE id_hash = ?", (id_hash,))
            return False


if __name__ == "__main__":
    seed = token_seed()
    if not seed:
        raise SystemExit("请先设置 AI_BUILDER_TOKEN。")
    print(totp_code(seed, int(time()) // TOTP_STEP_SECONDS))
