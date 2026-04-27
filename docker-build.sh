#!/bin/bash

# Docker build script for React Native Expo app

set -e

echo "🐳 Building Docker images..."

# Build base image
echo "Building base image..."
docker build -t expo-app:base --target base .

# Build production image
echo "Building production image..."
docker build -t expo-app:production --target production .

echo "✅ Docker images built successfully!"

# Tag and push to registry (optional)
# docker tag expo-app:production your-registry/expo-app:latest
# docker push your-registry/expo-app:latest

echo "🚀 To run the app:"
echo "Development: docker-compose up dev"
echo "Production:  docker-compose up web"
echo "Android:     docker-compose run --rm android-build"
