"""Small local command line for the foundation package."""
import argparse
import json
import os

from .database import initialize_database
from .settings import Settings, ConfigurationError
from .crm_reader import CrmReader, CrmReadError, ASSESSMENT_MAPPING


def main() -> None:
    # All commands go through this entry point, including the scheduled daily run.
    parser = argparse.ArgumentParser(description="Ownership reconciliation local foundation")
    parser.add_argument("command", choices=["init-db", "config-status", "crm-ping", "crm-census", "gemini-ping", "run", "daily"])
    args = parser.parse_args()
    # Read configuration from this terminal, not from a committed credentials file.
    settings = Settings.from_env()
    if args.command == "init-db":
        version = initialize_database(settings)
        print(json.dumps({"database_initialized": True, "schema_version": version}))
    # Connectivity and census commands only read the CRM. They are safe setup checks.
    elif args.command in {"crm-ping", "crm-census"}:
        try:
            with CrmReader(settings, ASSESSMENT_MAPPING) as reader:
                result = {"crm_reachable": reader.ping()} if args.command == "crm-ping" else {"accounts_read": len(reader.all_accounts())}
                print(json.dumps(result))
        except (CrmReadError, ConfigurationError) as exc:
            parser.exit(1, f"{exc}\n")
    elif args.command == "gemini-ping":
        from .advice import ping
        result=ping(settings)
        print(json.dumps(result))
        if not result["gemini_reachable"]:
            raise SystemExit(1)
    # Manual and scheduled runs share one pipeline so they cannot drift into different matching behavior.
    elif args.command in {"run","daily"}:
        from .reconciliation import run_reconciliation
        try:
            rid=run_reconciliation(settings,trigger="daily" if args.command=="daily" else "manual")
            from .database import connect_database
            conn=connect_database(settings)
            try:
                status=conn.execute('SELECT status FROM runs WHERE id=?',(rid,)).fetchone()[0]
            finally:
                conn.close()
            print(json.dumps({"run_id":rid,"status":status}))
            # A scheduler must see a failed exit code when coverage is incomplete, even if a run record was saved.
            if status!='completed':
                parser.exit(1,"Reconciliation coverage is incomplete. Check local run history; no new approvals.\n")
        except Exception:
            parser.exit(1,"Reconciliation did not complete. Check local run history and configuration.\n")
        # The optional digest runs after reconciliation succeeds. Provider failure does not undo the completed run.
        if args.command=="daily" and os.getenv("GEMINI_DAILY_DIGEST")=="true":
            from .advice import analyze
            from .database import connect_database
            conn=connect_database(settings)
            try:
                result=analyze(conn,settings,run_id=rid)
                print(json.dumps({"digest_status":result["status"]}))
            except Exception:
                print(json.dumps({"digest_status":"unavailable"}))
            finally:conn.close()
    else:
        # Configuration readiness is not a connectivity check.
        print(json.dumps({"crm_configured": settings.crm_configured,
                          "gemini_configured": settings.gemini_configured}))


if __name__ == "__main__":
    main()
