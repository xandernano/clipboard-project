"""Local configuration; no external requests or secret output."""
from dataclasses import dataclass, field
import os
import sys
from pathlib import Path
from typing import Mapping
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = ROOT / ".env"
LOCAL_KEYS = (
    "RECONCILE_DB_PATH",
    "CRM_API_BASE_URL",
    "CRM_API_TOKEN",
    "OPERATOR_NAME",
    "OPERATOR_SOURCE_URL",
    "GEMINI_API_KEY",
    "GEMINI_MODEL",
    "GEMINI_DAILY_DIGEST",
    "CRM_WRITES_ENABLED",
    "DAILY_SCHEDULE_ENABLED",
    "DAILY_SCHEDULE_TIME",
    "DAILY_OS_SCHEDULE",
)


class ConfigurationError(ValueError):
    """Invalid local configuration."""


def running_tests() -> bool:
    if "pytest" in sys.modules:
        return True
    main = sys.modules.get("__main__")
    spec = getattr(getattr(main, "__spec__", None), "name", "") or ""
    argv0 = Path(sys.argv[0]).name.lower() if sys.argv else ""
    return spec.startswith("unittest") or argv0 == "unittest" or "unittest" in Path(getattr(main, "__file__", "") or "").parts


def _read_env_file(path: Path) -> dict[str, str]:
    found: dict[str, str] = {}
    if not path.is_file():
        return found
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in {'"', "'"}:
            value = value[1:-1]
        if key:
            found[key] = value
    return found


def load_local_env(path: Path | None = None) -> None:
    """Load the private local .env without overriding values already set in the process."""
    if running_tests() and path is None:
        return
    target = path or ENV_FILE
    for key, value in _read_env_file(target).items():
        if key in LOCAL_KEYS and value and not os.environ.get(key):
            os.environ[key] = value


def remember_local_env(settings: "Settings", path: Path | None = None) -> Path | None:
    """Keep the private local configuration so a later scheduled run can reuse it."""
    if running_tests() and path is None:
        return None
    target = path or ENV_FILE
    current = _read_env_file(target)
    values = {
        "RECONCILE_DB_PATH": str(settings.database_path.expanduser().resolve()),
        "CRM_API_BASE_URL": settings.crm_base_url or "",
        "CRM_API_TOKEN": settings.crm_token or "",
        "OPERATOR_NAME": os.environ.get("OPERATOR_NAME", ""),
        "OPERATOR_SOURCE_URL": os.environ.get("OPERATOR_SOURCE_URL", ""),
        "GEMINI_API_KEY": settings.gemini_api_key or "",
        "GEMINI_MODEL": settings.gemini_model or "",
        "GEMINI_DAILY_DIGEST": os.environ.get("GEMINI_DAILY_DIGEST", "true"),
        "CRM_WRITES_ENABLED": os.environ.get("CRM_WRITES_ENABLED", "true"),
        "DAILY_SCHEDULE_ENABLED": os.environ.get("DAILY_SCHEDULE_ENABLED", "true"),
        "DAILY_SCHEDULE_TIME": os.environ.get("DAILY_SCHEDULE_TIME", "06:00"),
        "DAILY_OS_SCHEDULE": os.environ.get("DAILY_OS_SCHEDULE", "true"),
    }
    changed = False
    for key, value in values.items():
        if value and current.get(key) != value:
            current[key] = value
            changed = True
    if not changed and target.is_file():
        return target
    lines = ["# Private local configuration. Do not commit this file."]
    for key in LOCAL_KEYS:
        if current.get(key):
            lines.append(f"{key}={current[key]}")
    target.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return target


# Keep credentials off the object representation so ordinary logging cannot print them.
@dataclass(frozen=True)
class Settings:
    database_path: Path
    crm_base_url: str | None = field(default=None, repr=False)
    crm_token: str | None = field(default=None, repr=False)
    gemini_api_key: str | None = field(default=None, repr=False)
    gemini_model: str | None = None

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None) -> "Settings":
        if env is None:
            load_local_env()
        # Tests pass their own environment mapping rather than borrowing real credentials.
        values = os.environ if env is None else env

        def optional(name: str) -> str | None:
            return values.get(name, "").strip() or None

        # The database is local state. Change this path to run an isolated exercise without touching the review history.
        path = optional("RECONCILE_DB_PATH") or "state/reconciliation.sqlite3"
        crm_base = optional("CRM_API_BASE_URL")
        if crm_base:
            # Accept only HTTPS endpoints without embedded secrets. The token belongs in the authorization header.
            parsed = urlsplit(crm_base)
            if (parsed.scheme != "https" or not parsed.hostname or parsed.username
                    or parsed.password or parsed.query or parsed.fragment):
                raise ConfigurationError("CRM_API_BASE_URL must be an HTTPS base URL without credentials, query or fragment.")
            crm_base = crm_base.rstrip("/")
        return cls(
            database_path=Path(path).expanduser(),
            crm_base_url=crm_base,
            crm_token=optional("CRM_API_TOKEN"),
            gemini_api_key=optional("GEMINI_API_KEY"),
            gemini_model=optional("GEMINI_MODEL"),
        )

    @property
    def crm_configured(self) -> bool:
        return bool(self.crm_base_url and self.crm_token)

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key and self.gemini_model)
