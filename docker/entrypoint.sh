#!/bin/sh
set -e

echo "Applying database migrations..."
node_modules/.bin/prisma migrate deploy

echo "Starting Next.js..."
exec node_modules/.bin/next start -p "${PORT:-3000}" -H 0.0.0.0
