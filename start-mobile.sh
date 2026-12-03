#!/bin/bash

echo "========================================"
echo "   KASA GAMES MOBILE SERVER LAUNCHER"
echo "========================================"
echo

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "ERROR: Node.js is not installed"
    echo "Please install Node.js from https://nodejs.org/"
    exit 1
fi

echo "Node.js found: $(node --version)"
echo

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "ERROR: npm is not installed"
    echo "Please install npm"
    exit 1
fi

echo "Installing dependencies..."
npm install

echo
echo "Starting mobile-optimized server..."
echo
echo "========================================"
echo " MOBILE CONNECTION INSTRUCTIONS:"
echo "========================================"
echo "1. Make sure your mobile device is on the same WiFi"
echo "2. Look for the 'Mobile URL' in the output below"
echo "3. Open that URL in your mobile browser"
echo "4. For testing, add '/mobile-test' to the URL"
echo "========================================"
echo

node mobile-server.js