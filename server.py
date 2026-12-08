"""Entry point of the API on Vercel. Locally, run backend/main.py (see README)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent / "backend"))
from main import app  # noqa: E402, F401
