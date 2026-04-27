#!/bin/bash

# Multi-platform Docker build using buildx

set -e

# Variables
DOCKER_USERNAME="shivjaweb"
IMAGE_NAME="expo-native-ecom"
TAG="latest"

# Setup buildx
echo "🔧 Setting up buildx..."
docker buildx create --name multiarch --driver docker-container --use
docker buildx inspect --bootstrap

# Build for multiple platforms
echo "🐳 Building for multiple platforms..."
docker buildx build \
  --platform linux/amd64,linux/arm64 \
  --tag ${DOCKER_USERNAME}/${IMAGE_NAME}:${TAG} \
  --tag ${DOCKER_USERNAME}/${IMAGE_NAME}:$(git rev-parse --short HEAD) \
  --push \
  .

echo "✅ Multi-platform image built and pushed!"
echo "🔗 Available at: https://hub.docker.com/r/shivjaweb/${IMAGE_NAME}"

# Cleanup
docker buildx rm multiarch
