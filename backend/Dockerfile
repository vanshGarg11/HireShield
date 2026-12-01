FROM node:22-alpine

WORKDIR /app

# Install dependencies
COPY package.json package-lock.json* ./
RUN npm ci --production

# Copy source code
COPY . .

# Expose backend port
EXPOSE 3001

# Start the application
CMD ["node", "index.js"]