"""Bamgboye 70 — RSVP API.

Simple FastAPI app that serves the invitation page and stores RSVPs in SQLite.
"""
import io
import os
import sqlite3
from datetime import datetime
from typing import List, Optional

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from pydantic import BaseModel

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.join(BASE_DIR, "public")
DB_PATH = os.environ.get("DB_PATH", os.path.join(BASE_DIR, "rsvp.db"))
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "bamgboye70")

app = FastAPI(title="Bamgboye 70 RSVP")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    conn = get_db()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS rsvps (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                first_name TEXT NOT NULL,
                last_name TEXT,
                email TEXT NOT NULL,
                mobile TEXT,
                ip_address TEXT,
                user_agent TEXT,
                referrer TEXT,
                invited_by TEXT,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            CREATE TABLE IF NOT EXISTS guests (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                rsvp_id INTEGER NOT NULL,
                full_name TEXT NOT NULL,
                age_group TEXT NOT NULL,
                email TEXT,
                mobile TEXT,
                FOREIGN KEY (rsvp_id) REFERENCES rsvps(id) ON DELETE CASCADE
            );
            """
        )
        conn.commit()
    finally:
        conn.close()


init_db()


class GuestIn(BaseModel):
    fullName: str
    ageGroup: str
    email: Optional[str] = None
    mobile: Optional[str] = None


class RSVPIn(BaseModel):
    firstName: str
    lastName: Optional[str] = ""
    email: str
    mobile: Optional[str] = ""
    guests: Optional[List[GuestIn]] = []
    referrer: Optional[str] = ""
    invitedBy: Optional[str] = ""


class AdminLogin(BaseModel):
    password: str


def get_client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    real = request.headers.get("x-real-ip")
    if real:
        return real.strip()
    return request.client.host if request.client else ""


def require_admin(password: Optional[str]) -> None:
    if not password or password != ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Unauthorized")


@app.post("/api/rsvp")
async def create_rsvp(payload: RSVPIn, request: Request):
    first = (payload.firstName or "").strip()
    email = (payload.email or "").strip()
    if not first:
        raise HTTPException(status_code=400, detail="First name is required")
    if not email or "@" not in email:
        raise HTTPException(status_code=400, detail="A valid email is required")

    ip = get_client_ip(request)
    ua = request.headers.get("user-agent", "")

    conn = get_db()
    try:
        cur = conn.execute(
            """
            INSERT INTO rsvps (first_name, last_name, email, mobile, ip_address, user_agent, referrer, invited_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                first,
                (payload.lastName or "").strip(),
                email,
                (payload.mobile or "").strip(),
                ip,
                ua,
                (payload.referrer or "").strip(),
                (payload.invitedBy or "").strip(),
            ),
        )
        rsvp_id = cur.lastrowid

        for g in payload.guests or []:
            name = (g.fullName or "").strip()
            if not name:
                continue
            age = g.ageGroup if g.ageGroup in ("under15", "16+") else "under15"
            g_email = (g.email or "").strip() if age == "16+" else None
            g_mobile = (g.mobile or "").strip() if age == "16+" else None
            conn.execute(
                "INSERT INTO guests (rsvp_id, full_name, age_group, email, mobile) VALUES (?, ?, ?, ?, ?)",
                (rsvp_id, name, age, g_email, g_mobile),
            )

        conn.commit()
        return {"success": True, "id": rsvp_id}
    finally:
        conn.close()


@app.post("/api/admin/login")
async def admin_login(payload: AdminLogin):
    if payload.password != ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Invalid password")
    return {"success": True}


@app.get("/api/admin/rsvps")
async def list_rsvps(x_admin_password: Optional[str] = Header(default=None)):
    require_admin(x_admin_password)
    conn = get_db()
    try:
        rsvps = [dict(r) for r in conn.execute(
            "SELECT * FROM rsvps ORDER BY datetime(created_at) DESC"
        ).fetchall()]
        guests = [dict(g) for g in conn.execute("SELECT * FROM guests").fetchall()]
        by_rsvp = {}
        for g in guests:
            by_rsvp.setdefault(g["rsvp_id"], []).append(g)
        for r in rsvps:
            r["guests"] = by_rsvp.get(r["id"], [])
        return {"rsvps": rsvps, "count": len(rsvps), "total_guests": len(guests)}
    finally:
        conn.close()


@app.delete("/api/admin/rsvps/{rsvp_id}")
async def delete_rsvp(
    rsvp_id: int,
    x_admin_password: Optional[str] = Header(default=None),
):
    """Delete a single RSVP and all of its additional guests."""
    require_admin(x_admin_password)
    conn = get_db()
    try:
        conn.execute("DELETE FROM guests WHERE rsvp_id = ?", (rsvp_id,))
        cur = conn.execute("DELETE FROM rsvps WHERE id = ?", (rsvp_id,))
        conn.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="RSVP not found")
        return {"success": True, "deleted_id": rsvp_id}
    finally:
        conn.close()


@app.get("/api/admin/export")
async def export_xlsx(password: Optional[str] = None):
    require_admin(password)
    conn = get_db()
    try:
        rsvps = conn.execute(
            "SELECT * FROM rsvps ORDER BY datetime(created_at) DESC"
        ).fetchall()
        guests = conn.execute("SELECT * FROM guests").fetchall()
    finally:
        conn.close()

    wb = Workbook()
    ws = wb.active
    ws.title = "RSVPs"

    header_font = Font(bold=True, color="F5F1E8")
    header_fill = PatternFill(start_color="34206D", end_color="34206D", fill_type="solid")
    center = Alignment(horizontal="center", vertical="center")

    headers = [
        "ID",
        "First Name",
        "Last Name",
        "Email",
        "Mobile",
        "Invited By",
        "Guests Count",
        "IP Address",
        "User Agent",
        "Referrer",
        "Submitted At",
    ]
    ws.append(headers)
    for c in ws[1]:
        c.font = header_font
        c.fill = header_fill
        c.alignment = center

    guests_by_rsvp: dict = {}
    for g in guests:
        guests_by_rsvp.setdefault(g["rsvp_id"], []).append(g)

    for r in rsvps:
        ws.append([
            r["id"],
            r["first_name"],
            r["last_name"] or "",
            r["email"],
            r["mobile"] or "",
            r["invited_by"] or "",
            len(guests_by_rsvp.get(r["id"], [])),
            r["ip_address"] or "",
            (r["user_agent"] or "")[:200],
            r["referrer"] or "",
            r["created_at"],
        ])

    for col in ws.columns:
        max_len = max((len(str(c.value)) for c in col if c.value is not None), default=10)
        ws.column_dimensions[col[0].column_letter].width = min(max(max_len + 2, 12), 60)

    ws2 = wb.create_sheet("Additional Guests")
    headers2 = ["Guest ID", "RSVP ID", "Main Guest", "Full Name", "Age Group", "Email", "Mobile"]
    ws2.append(headers2)
    for c in ws2[1]:
        c.font = header_font
        c.fill = header_fill
        c.alignment = center

    rsvp_lookup = {r["id"]: f"{r['first_name']} {r['last_name'] or ''}".strip() for r in rsvps}
    for g in guests:
        ws2.append([
            g["id"],
            g["rsvp_id"],
            rsvp_lookup.get(g["rsvp_id"], ""),
            g["full_name"],
            "16 yrs & above" if g["age_group"] == "16+" else "Under 15 yrs",
            g["email"] or "",
            g["mobile"] or "",
        ])
    for col in ws2.columns:
        max_len = max((len(str(c.value)) for c in col if c.value is not None), default=10)
        ws2.column_dimensions[col[0].column_letter].width = min(max(max_len + 2, 12), 50)

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    filename = f"bamgboye-70-rsvps-{datetime.now().strftime('%Y%m%d-%H%M%S')}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/")
async def root():
    return FileResponse(os.path.join(PUBLIC_DIR, "index.html"))


@app.get("/admin")
async def admin():
    return FileResponse(os.path.join(PUBLIC_DIR, "admin.html"))


@app.get("/health")
async def health():
    return {"status": "ok"}


app.mount("/static", StaticFiles(directory=PUBLIC_DIR), name="static")


@app.get("/{path:path}")
async def serve_asset(path: str):
    safe = path.lstrip("/")
    full = os.path.join(PUBLIC_DIR, safe)
    if os.path.isfile(full):
        return FileResponse(full)
    raise HTTPException(status_code=404, detail="Not found")
