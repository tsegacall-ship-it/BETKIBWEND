#!/bin/bash

echo "========================================"
echo "   Kasa Games - Server Starter"
echo "========================================"
echo ""

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "[1/3] Installing dependencies..."
    npm install
    echo ""
else
    echo "[1/3] Dependencies already installed"
    echo ""
fi

# Check if database exists
if [ ! -f "database/kasa-games.db" ]; then
    echo "[2/3] Initializing database..."
    npm run init-db
    echo ""
else
    echo "[2/3] Database already exists"
    echo ""
fi

echo "[3/3] Starting server..."
echo ""
echo "========================================"
echo "Server will start at: http://localhost:3000"
echo "Press Ctrl+C to stop the server"
echo "========================================"
echo ""

npm start
