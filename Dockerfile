# Multi-stage build for React Native Expo app
FROM node:20-alpine AS base

# Install dependencies for building
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    openjdk17 \
    git

# Set JAVA_HOME
ENV JAVA_HOME=/usr/lib/jvm/java-17-openjdk
ENV PATH="$PATH:/usr/lib/jvm/java-17-openjdk/bin"

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY tsconfig.json ./
COPY tailwind.config.js ./
COPY metro.config.cjs ./
COPY babel.config.js ./

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY . .

# Build the app
FROM base AS builder

# Install Expo CLI globally
RUN npm install -g @expo/cli

# Set environment for build
ENV NODE_ENV=production
ENV EXPO_NO_DOTENV=1

# Build for Android
RUN npx expo export:embed --platform android --dev false --output-dir dist/android

# Production stage
FROM nginx:alpine AS production

# Copy built app from builder
COPY --from=builder /app/dist/android /usr/share/nginx/html

# Copy nginx config
COPY nginx.conf /etc/nginx/nginx.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
