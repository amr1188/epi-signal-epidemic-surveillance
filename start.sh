#!/usr/bin/env bash
# ============================================================
#  Epi-Signal — Unified Startup Script
#  Starts the FastAPI backend + Vite dev server (frontend)
#  together on a single command.
#
#  Backend → http://localhost:8000  (API)
#  Frontend → http://localhost:8080 (Vite dev, with proxy to backend)
#
#  Usage:  ./start.sh          (recommended, no sudo needed)
#          ./start.sh --build  (build frontend & serve from backend only)
# ============================================================

set -e

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
BUILD_MODE=false

# Parse arguments
if [ "$1" = "--build" ]; then
    BUILD_MODE=true
fi

# ----------------------------------------------------------
# Resolve npm/node even when running under sudo or if nvm is used
# ----------------------------------------------------------
resolve_npm() {
    # 1. Already in PATH?
    if command -v npm &>/dev/null; then
        NPM_BIN="npm"
        return 0
    fi

    # 2. Check common nvm locations for the invoking user
    local REAL_HOME="$HOME"
    # If running as sudo, $HOME might be /root – try $SUDO_USER's home
    if [ -n "$SUDO_USER" ]; then
        REAL_HOME=$(getent passwd "$SUDO_USER" | cut -d: -f6)
    fi

    local NVM_DIR="${REAL_HOME}/.nvm"
    if [ -d "$NVM_DIR" ]; then
        # Find the latest node version installed
        local NODE_DIR
        NODE_DIR=$(find "$NVM_DIR/versions/node" -maxdepth 1 -mindepth 1 -type d 2>/dev/null | sort -V | tail -1)
        if [ -n "$NODE_DIR" ] && [ -x "$NODE_DIR/bin/npm" ]; then
            export PATH="$NODE_DIR/bin:$PATH"
            NPM_BIN="$NODE_DIR/bin/npm"
            echo "  Found nvm npm: $NPM_BIN"
            return 0
        fi
    fi

    # 3. Check fnm
    local FNM_DIR="${REAL_HOME}/.local/share/fnm"
    if [ -d "$FNM_DIR" ]; then
        local NODE_DIR
        NODE_DIR=$(find "$FNM_DIR/node-versions" -maxdepth 2 -name "bin" -type d 2>/dev/null | head -1)
        if [ -n "$NODE_DIR" ] && [ -x "$NODE_DIR/npm" ]; then
            export PATH="$NODE_DIR:$PATH"
            NPM_BIN="$NODE_DIR/npm"
            echo "  Found fnm npm: $NPM_BIN"
            return 0
        fi
    fi

    # 4. Common system paths
    for p in /usr/local/bin/npm /usr/bin/npm; do
        if [ -x "$p" ]; then
            NPM_BIN="$p"
            return 0
        fi
    done

    return 1
}

# ----------------------------------------------------------
# Cleanup: kill background jobs on exit
# ----------------------------------------------------------
cleanup() {
    echo ""
    echo "→ Shutting down …"
    # Kill all child processes
    kill $(jobs -p) 2>/dev/null || true
    wait 2>/dev/null || true
    echo "  Bye!"
}
trap cleanup EXIT INT TERM

echo ""
echo "╔══════════════════════════════════════════════════╗"
echo "║          Epi-Signal Startup Script               ║"
echo "╚══════════════════════════════════════════════════╝"
echo ""

# ----------------------------------------------------------
# 1. Backend virtual environment
# ----------------------------------------------------------
echo "→ Checking Python virtual environment …"
if [ ! -d "$BACKEND_DIR/venv" ]; then
    echo "  Creating virtual environment …"
    python3 -m venv "$BACKEND_DIR/venv"
fi
# shellcheck disable=SC1091
source "$BACKEND_DIR/venv/bin/activate"
pip install -q -r "$BACKEND_DIR/requirements.txt"

# ----------------------------------------------------------
# 2. Initialize database (no-op if tables already exist)
# ----------------------------------------------------------
echo "→ Ensuring database is ready …"
python "$BACKEND_DIR/init_db.py"

# ----------------------------------------------------------
# 3. Run data ingestion if the DB is empty
# ----------------------------------------------------------
DB_FILE="$BACKEND_DIR/epidemic.db"
if [ ! -s "$DB_FILE" ] || python -c "
import sqlite3, sys
conn = sqlite3.connect('$DB_FILE')
count = conn.execute('SELECT COUNT(*) FROM outbreaks').fetchone()[0]
conn.close()
sys.exit(0 if count == 0 else 1)
" 2>/dev/null; then
    echo "→ Database is empty — running initial data ingestion …"
    python "$BACKEND_DIR/run_ingestion.py"
else
    echo "→ Database already has data (skip ingestion)."
    echo "  Tip: click 'Fetch Data' button in the dashboard to refresh."
fi

# ----------------------------------------------------------
# 4. Resolve npm
# ----------------------------------------------------------
echo "→ Locating npm …"
NPM_BIN=""
if resolve_npm; then
    echo "  ✓ npm found: $NPM_BIN ($(${NPM_BIN} --version))"
else
    echo "  ⚠  npm not found — only the backend will start."
    echo "     Install Node.js: https://nodejs.org/"
fi

# ----------------------------------------------------------
# 5. Frontend: build or dev server
# ----------------------------------------------------------
BACKEND_PORT="${PORT:-8000}"
FRONTEND_PORT="${FRONTEND_PORT:-8080}"

if [ -n "$NPM_BIN" ]; then
    # Install deps if node_modules is missing
    if [ ! -d "$ROOT_DIR/node_modules" ]; then
        echo "→ Installing frontend dependencies …"
        (cd "$ROOT_DIR" && $NPM_BIN install)
    fi

    if [ "$BUILD_MODE" = true ]; then
        # --- Production build mode ---
        echo "→ Building frontend for production …"
        (cd "$ROOT_DIR" && VITE_API_URL="" $NPM_BIN run build)

        echo ""
        echo "============================================================"
        echo "  ✓ Starting Epi-Signal on http://localhost:$BACKEND_PORT"
        echo "  ✓ Frontend + API served from a single port"
        echo "============================================================"
        echo ""

        cd "$BACKEND_DIR"
        exec uvicorn main:app --host 0.0.0.0 --port "$BACKEND_PORT"
    else
        # --- Development mode: backend + Vite dev server ---
        echo ""
        echo "============================================================"
        echo "  ✓ Backend API  → http://localhost:$BACKEND_PORT"
        echo "  ✓ Frontend     → http://localhost:$FRONTEND_PORT"
        echo "  ✓ Open http://localhost:$FRONTEND_PORT in your browser"
        echo "============================================================"
        echo ""

        # Start backend in background
        echo "→ Starting backend …"
        (cd "$BACKEND_DIR" && uvicorn main:app --host 0.0.0.0 --port "$BACKEND_PORT") &
        BACKEND_PID=$!

        # Give the backend a moment to start
        sleep 1

        # Start Vite dev server in foreground
        echo "→ Starting frontend dev server …"
        (cd "$ROOT_DIR" && $NPM_BIN run dev -- --port "$FRONTEND_PORT")
    fi
else
    # --- No npm: backend only ---
    echo ""
    echo "============================================================"
    echo "  ✓ Starting Epi-Signal API on http://localhost:$BACKEND_PORT"
    echo "  ⚠ No npm found. Run 'npm run dev' in another terminal"
    echo "    for frontend, or install Node.js and re-run."
    echo "============================================================"
    echo ""

    cd "$BACKEND_DIR"
    exec uvicorn main:app --host 0.0.0.0 --port "$BACKEND_PORT"
fi
