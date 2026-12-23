"""Small local command line for the foundation package."""
import argparse
import json

from .database import initialize_database
from .settings import Settings


def main() -> None:
    parser = argparse.ArgumentParser(description="Ownership reconciliation local foundation")
    parser.add_argument("command", choices=["init-db", "config-status"])
    args = parser.parse_args()
    settings = Settings.from_env()
    if args.command == "init-db":
        version = initialize_database(settings)
        print(json.dumps({"database_initialized": True, "schema_version": version}))
    else:
        # Configuration readiness is not a connectivity check.
        print(json.dumps({"crm_configured": settings.crm_configured,
                          "gemini_configured": settings.gemini_configured}))


if __name__ == "__main__":
    main()
