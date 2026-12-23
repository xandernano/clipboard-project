"""Local configuration; no external requests or secret output."""
from dataclasses import dataclass, field
import os
from pathlib import Path
from typing import Mapping
from urllib.parse import urlsplit


class ConfigurationError(ValueError):
    """Invalid local configuration."""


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
