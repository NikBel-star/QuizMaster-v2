#!/bin/bash

# Start the dev environment (Frontend + Backend) in the background
echo "Starting Development Environment..."

# Run npm start in the background and redirect output to a log file
npm start > dev.log 2>&1 &

# Save the PID of the background process
echo $! > .dev.pid

echo "Dev environment started in the background."
echo "Frontend: http://localhost:5173"
echo "Backend: http://localhost:3001"
echo "PID saved in .dev.pid. Use ./stop-dev.sh to stop."
