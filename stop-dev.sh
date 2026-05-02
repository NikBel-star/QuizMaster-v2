#!/bin/bash

echo "Stopping Development Environment..."

# 1. Kill by PID file if it exists
if [ -f .dev.pid ]; then
  PID=$(cat .dev.pid)
  echo "Killing process group for PID $PID..."
  # Kill the process and its children
  pkill -P $PID
  kill $PID
  rm .dev.pid
fi

# 2. Safety kill by ports (Vite: 5173, Server: 3000)
echo "Ensuring ports are cleared..."
lsof -ti:5173 | xargs kill -9 2>/dev/null
lsof -ti:3000 | xargs kill -9 2>/dev/null

echo "Development Environment stopped."
