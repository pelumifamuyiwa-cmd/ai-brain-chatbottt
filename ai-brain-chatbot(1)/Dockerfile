FROM oven/bun:1

WORKDIR /app

# Install dependencies
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

# Copy prisma schema and generate client
COPY prisma ./prisma/
RUN bunx prisma generate

# Copy source code
COPY . .

# Build Next.js
RUN bun run build

# Create data directory for SQLite
RUN mkdir -p /app/db

# Push database schema
RUN DATABASE_URL="file:/app/db/ai-brain.db" bunx prisma db push --skip-generate

# Expose port
EXPOSE 10000

ENV NODE_ENV=production
ENV DATABASE_URL=file:/app/db/ai-brain.db
ENV PORT=10000

CMD ["sh", "-c", "PORT=${PORT:-10000} node /app/.next/standalone/server.js"]
