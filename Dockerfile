FROM node:18-alpine

WORKDIR /app

# Install imapflow and discord-webhook-helper
RUN npm install imapflow

# Create config directory
RUN mkdir -p /app/config

# Copy application
COPY package*.json ./
COPY src ./src

# Set permissions
RUN chmod +x src/index.js

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 CMD node -e "console.log('healthy')" || exit 1

# Run the application
CMD ["node", "src/index.js"]
