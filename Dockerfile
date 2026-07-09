# Cloud Run container for the LQK Workbook Generator.
# Uses Puppeteer's own Chromium, so we install its Linux runtime dependencies.
FROM node:22-slim

ENV NODE_ENV=production
ENV PORT=8080
# Puppeteer downloads Chromium into the image at npm install time.
ENV PUPPETEER_SKIP_DOWNLOAD=false

# Chromium runtime libraries required by headless Chrome.
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates fonts-liberation fonts-noto-color-emoji \
    libasound2 libatk-bridge2.0-0 libatk1.0-0 libc6 libcairo2 libcups2 \
    libdbus-1-3 libexpat1 libfontconfig1 libgbm1 libgcc-s1 libglib2.0-0 \
    libgtk-3-0 libnspr4 libnss3 libpango-1.0-0 libpangocairo-1.0-0 \
    libstdc++6 libx11-6 libx11-xcb1 libxcb1 libxcomposite1 libxcursor1 \
    libxdamage1 libxext6 libxfixes3 libxi6 libxrandr2 libxrender1 \
    libxss1 libxtst6 lsb-release wget xdg-utils \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install dependencies first (better layer caching).
COPY package.json package-lock.json* ./
RUN npm install --omit=dev && npm cache clean --force

# App source.
COPY . .

# Generate Prisma client and build the Remix app.
RUN npx prisma generate && npm run build

EXPOSE 8080

# `docker-start` runs `prisma migrate deploy` then boots the Remix server.
CMD ["npm", "run", "docker-start"]
