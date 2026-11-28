# NOTE: Node 24+ publishes no linux/arm/v7 image. Building this for the 32-bit
# Raspberry Pi (deploy.yml) needs a 64-bit (arm64) OS or a Node 22 image.
FROM node:26-slim

WORKDIR /usr/src/app

# Install dependencies first to take advantage of layer caching
COPY package*.json ./
RUN npm install

# Copy the rest of the code (minus what is in .dockerignore) and compile it
COPY . .
RUN npm run build

EXPOSE 8081

CMD ["npm", "run", "start"]
