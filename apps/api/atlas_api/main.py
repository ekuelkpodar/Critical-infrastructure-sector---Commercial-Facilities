"""Commercial Facilities Intelligence Atlas API."""
from __future__ import annotations

import asyncio
import json
import logging
import sys
import time
import uuid

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.datastructures import MutableHeaders

from sector_core.settings import get_settings

from .deps import client_ip, is_internal_render, limiter
from .routers import interactive, private, public


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload = {"ts": self.formatTime(record, "%Y-%m-%dT%H:%M:%S%z"), "level": record.levelname, "logger": record.name, "msg": record.getMessage()}
        payload.update(getattr(record, "extra_fields", {}))
        if record.exc_info:
            payload["exc"] = self.formatException(record.exc_info)
        return json.dumps(payload)


def configure_logging() -> logging.Logger:
    log = logging.getLogger("atlas")
    if not log.handlers:
        h = logging.StreamHandler(sys.stdout)
        h.setFormatter(JsonFormatter())
        log.addHandler(h)
        log.setLevel(logging.INFO)
        log.propagate = False
    return log


log = configure_logging()
settings = get_settings()

app = FastAPI(
    title="Commercial Facilities Intelligence Atlas API",
    version="0.1.0",
    description=("Public, educational and statistical data about the U.S. Commercial Facilities Sector. Every statistical observation carries its "
                 "source, reporting period and limitations. Public endpoints return only published records with a public classification."),
    docs_url="/api/docs", openapi_url="/api/openapi.json", redoc_url=None,
)
app.add_middleware(CORSMiddleware, allow_origins=[o.strip() for o in settings.cors_origins.split(",") if o.strip()],
                   allow_credentials=True, allow_methods=["GET", "POST", "PUT", "DELETE"], allow_headers=["Content-Type", "X-CSRF-Token"])


class Guard:
    """Rate limiting, security headers and request logging as a plain ASGI middleware.

    A plain ASGI middleware rather than ``@app.middleware("http")``: BaseHTTPMiddleware cancels a request when its client
    disconnects (the web tier aborts prefetches all the time) while a sync endpoint keeps running in its worker thread.
    """

    def __init__(self, app) -> None:
        self.app = app
        if settings.max_concurrent_requests >= settings.db_pool_size + settings.db_max_overflow:
            raise ValueError("ATLAS_MAX_CONCURRENT_REQUESTS must be smaller than ATLAS_DB_POOL_SIZE + ATLAS_DB_MAX_OVERFLOW")
        # Sync endpoints hold their session's connection until FastAPI has serialized the response, which needs a second
        # worker thread. Without a cap, a burst fills every worker thread with requests waiting for a connection while the
        # connections sit with finished requests waiting for a thread - a deadlock only the pool timeout breaks. Capping
        # in-flight requests below the pool size guarantees each one a connection; the rest wait here without a thread.
        self.slots = asyncio.Semaphore(settings.max_concurrent_requests)

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        start = time.perf_counter()
        rid = uuid.uuid4().hex[:12]
        request = Request(scope)
        path = scope["path"]
        if path.startswith("/api/") and not is_internal_render(request) and not limiter.allow(f"all:{client_ip(request)}", settings.rate_limit_per_minute):
            await JSONResponse({"detail": "Rate limit exceeded"}, status_code=429, headers={"Retry-After": "60"})(scope, receive, send)
            return
        status = 500
        started = False

        async def send_with_headers(message) -> None:
            nonlocal status, started
            if message["type"] == "http.response.start":
                started, status = True, message["status"]
                headers = MutableHeaders(scope=message)
                headers.update({
                    "X-Request-ID": rid, "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "strict-origin-when-cross-origin",
                    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'" if not path.startswith("/api/docs") else
                    "default-src 'self' https://cdn.jsdelivr.net 'unsafe-inline'; img-src 'self' data: https://fastapi.tiangolo.com",
                })
                if any(path.startswith(p) for p in PRIVATE_PREFIXES):
                    headers["Cache-Control"] = "no-store"
                    headers["X-Robots-Tag"] = "noindex, nofollow"
            await send(message)

        try:
            async with self.slots:
                await self.app(scope, receive, send_with_headers)
        except Exception:
            log.exception("unhandled error", extra={"extra_fields": {"request_id": rid, "path": path}})
            status = 500
            if not started:
                await JSONResponse({"detail": "Internal error", "request_id": rid}, status_code=500)(scope, receive, send_with_headers)
        log.info("request", extra={"extra_fields": {"request_id": rid, "method": scope["method"], "path": path, "status": status,
                                                     "ms": round((time.perf_counter() - start) * 1000, 1)}})


PRIVATE_PREFIXES = ("/api/v1/auth", "/api/v1/assessments", "/api/v1/admin", "/api/v1/me")
app.add_middleware(Guard)


@app.get("/api/health", tags=["operations"])
def health() -> dict:
    return {"status": "ok", "version": app.version}


app.include_router(public.router, prefix="/api/v1")
app.include_router(interactive.router, prefix="/api/v1")
app.include_router(private.router, prefix="/api/v1")
