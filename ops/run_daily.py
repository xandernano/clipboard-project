"""Entry point used by the operating system daily schedule."""
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.clipboard_reconcile.scheduler import main

if __name__ == "__main__":
    raise SystemExit(main())
