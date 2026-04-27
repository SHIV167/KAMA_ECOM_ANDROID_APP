#!/bin/bash

# Docker Hub push script

set -e

# Variables
DOCKER_USERNAME="shivjaweb"
IMAGE_NAME="expo-native-ecom"
TAG="latest"

# Build the image
echo "� Pulling from shivjaweb Docker Hub..."
docker build -t ${DOCKER_USERNAME}/${IMAGE_NAME}:${TAG} .
docker tag ${DOCKER_USERNAME}/${IMAGE_NAME}:${TAG} ${DOCKER_USERNAME}/${IMAGE_NAME}:$(git rev-parse --short HEAD)

# Push to Docker Hub
echo "📤 Pushing to Docker Hub..."
docker push ${DOCKER_USERNAME}/${IMAGE_NAME}:${TAG}
docker push ${DOCKER_USERNAME}/${IMAGE_NAME}:$(git rev-parse --short HEAD)

echo "✅ Successfully pushed to Docker Hub!"
echo "🔗 Available at: https://hub.docker.com/r/shivjaweb/${IMAGE_NAME}"
