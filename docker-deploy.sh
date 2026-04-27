#!/bin/bash

# Automated Docker deployment with versioning

set -e

# Configuration
DOCKER_USERNAME="shivjaweb"
IMAGE_NAME="expo-native-ecom"
VERSION=$(node -p "require('./package.json').version")
COMMIT_HASH=$(git rev-parse --short HEAD)
BRANCH=$(git rev-parse --abbrev-ref HEAD)

# Tags to push
TAGS=(
  "${DOCKER_USERNAME}/${IMAGE_NAME}:latest"
  "${DOCKER_USERNAME}/${IMAGE_NAME}:v${VERSION}"
  "${DOCKER_USERNAME}/${IMAGE_NAME}:${COMMIT_HASH}"
  "${DOCKER_USERNAME}/${IMAGE_NAME}:${BRANCH}"
)

echo "🚀 Deploying Docker image..."
echo "Version: ${VERSION}"
echo "Commit: ${COMMIT_HASH}"
echo "Branch: ${BRANCH}"

# Build image
docker build -t ${TAGS[0]} .

# Tag with all versions
for ((i=1; i<${#TAGS[@]}; i++)); do
  docker tag ${TAGS[0]} ${TAGS[i]}
done

# Push all tags
for tag in "${TAGS[@]}"; do
  echo "📤 Pushing ${tag}..."
  docker push ${tag}
done

echo "✅ Deployment complete!"
echo "📋 Tags pushed:"
for tag in "${TAGS[@]}"; do
  echo "  - ${tag}"
done
