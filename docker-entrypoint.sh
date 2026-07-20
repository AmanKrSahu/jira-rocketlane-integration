#!/bin/sh
set -e

echo "$(date '+%Y-%m-%d %H:%M:%S') [info] : Running database migrations..."
npx prisma migrate deploy

echo "$(date '+%Y-%m-%d %H:%M:%S') [info] : Starting application..."
exec node dist/server.js
