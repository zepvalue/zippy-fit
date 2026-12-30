#!/bin/bash

# 1. Path to Python (Note: Linux/Mac uses 'bin', not 'Scripts')
PYTHON="./.venv/bin/python"

# 2. Check if Venv exists
if [ ! -f "$PYTHON" ]; then
    echo "❌ .venv not found! Run: make install-backend"
    exit 1
fi

# 3. Start Convex in the background BEFORE the Python server
echo -e "\033[0;35m☁️ Starting Convex Database connection...\033[0m"
# Its own process group, so that stopping it also stops the programs it starts
set -m
make --no-print-directory -C .. convex < /dev/null &
CONVEX_PID=$!
set +m

# Stop Convex too when the Python server stops, for any reason
trap 'echo -e "\n\033[0;31m🛑 Shutting down servers...\033[0m"; kill -- -$CONVEX_PID 2>/dev/null' EXIT

# 4. Run Uvicorn
# We use ANSI escape codes for Cyan color output
echo -e "\033[0;36m🚀 Starting Brain...\033[0m"

# Execute uvicorn using the specific venv python
CONVEX_URL=https://fast-chickadee-600.convex.cloud "$PYTHON" -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000