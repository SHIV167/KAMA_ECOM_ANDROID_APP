#!/bin/bash

# Docker run script for pulling and running Expo app

set -e

# Variables
DOCKER_USERNAME="shivjaweb"
IMAGE_NAME="expo-native-ecom"
TAG="latest"

echo "📥 Pulling Docker image..."
docker pull shivjaweb/${IMAGE_NAME}:${TAG}

echo "🚀 Starting Expo development server..."
docker run -d \
  --name expo-dev \
  -p 8081:8081 \
  -p 19000:19000 \
  -p 19001:19001 \
  -p 19002:19002 \
  -e NODE_ENV=development \
  -e EXPO_DEV_CLIENT_LISTEN_ADDRESS=0.0.0.0 \
  shivjaweb/${IMAGE_NAME}:${TAG}

echo "✅ Expo server started!"
echo "📱 Access at: http://localhost:19000"
echo "📊 Metro bundler at: http://localhost:8081"
echo ""
echo "To stop: docker stop expo-dev"
echo "To remove: docker rm expo-dev"
