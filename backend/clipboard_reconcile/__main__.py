"""Small local command line for the foundation package."""
import argparse
import json

from .database import initialize_database
from .settings import Settings, ConfigurationError
from .crm_reader import CrmReader, CrmReadError, ASSESSMENT_MAPPING


def main() -> None:
    parser = argparse.ArgumentParser(description="Ownership reconciliation local foundation")
    parser.add_argument("command", choices=["init-db", "config-status", "crm-ping", "crm-census"])
    args = parser.parse_args()
    settings = Settings.from_env()
    if args.command == "init-db":
        version = initialize_database(settings)
        print(json.dumps({"database_initialized": True, "schema_version": version}))
    elif args.command in {"crm-ping", "crm-census"}:
        try:
            with CrmReader(settings, ASSESSMENT_MAPPING) as reader:
                result = {"crm_reachable": reader.ping()} if args.command == "crm-ping" else {"accounts_read": len(reader.all_accounts())}
                print(json.dumps(result))
        except (CrmReadError, ConfigurationError) as exc:
            parser.exit(1, f"{exc}\n")
    else:
        # Configuration readiness is not a connectivity check.
        print(json.dumps({"crm_configured": settings.crm_configured,
                          "gemini_configured": settings.gemini_configured}))


if __name__ == "__main__":
    main()
