#!/bin/bash

echo "Pulling latest code..."
git pull origin develop

echo "Installing dependencies..."
npm install

echo "Building TypeScript..."
npx tsc

echo "Restarting backend..."
pm2 restart tiles-backend

echo "✅ Deployment Finished!"
