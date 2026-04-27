# Docker Hub Workflow Guide

## Setup
1. Create Docker Hub account at https://hub.docker.com
2. Login: `docker login`

## Build and Push
```bash
# Make scripts executable
chmod +x docker-*.sh

# Simple build and push
./docker-push.sh

# Multi-platform build (for ARM64/AMD64)
./docker-buildx.sh

# Versioned deployment
./docker-deploy.sh
```

## Pull and Run
```bash
# Pull the image
docker pull shivjaweb/expo-native-ecom:latest

# Run development server
./docker-run.sh

# Or run manually
docker run -d \
  --name expo-dev \
  -p 8081:8081 \
  -p 19000:19000 \
  -p 19001:19001 \
  -p 19002:19002 \
  shivjaweb/expo-native-ecom:latest
```

## Docker Compose
```bash
# Using Docker Hub image
docker-compose up dev

# Production web server
docker-compose up web

# Android build
docker-compose run --rm android-build
```

## Available Tags
- `latest` - Latest stable version
- `v1.0.0` - Version tagged
- `abc123` - Git commit hash
- `main` - Branch name

## Access Points
- Expo Dev Server: http://localhost:19000
- Metro Bundler: http://localhost:8081
- Production Web: http://localhost:80

## Cleanup
```bash
# Stop container
docker stop expo-dev

# Remove container
docker rm expo-dev

# Remove image
docker rmi shivjaweb/expo-native-ecom:latest
```
