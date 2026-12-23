"""Local application HTTP foundation; only implemented endpoints are exposed."""
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import connect_database, initialize_database
from .settings import Settings


def create_app(settings: Settings | None = None) -> FastAPI:
    config = settings or Settings.from_env()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        initialize_database(config)
        yield

    app = FastAPI(title="Ownership Reconciliation — development", version="0.1.0", lifespan=lifespan)
    app.add_middleware(CORSMiddleware, allow_origins=["http://127.0.0.1:5173", "http://localhost:5173"],
                       allow_methods=["GET"], allow_headers=["Content-Type"])

    @app.get("/api/v1/health")
    def health():
        conn = connect_database(config)
        try:
            ready = conn.execute("PRAGMA user_version").fetchone()[0] == 1
        finally:
            conn.close()
        return {"status": "ok" if ready else "degraded",
                "database": "ready" if ready else "unavailable",
                "gemini_configured": config.gemini_configured}

    return app


app = create_app()
