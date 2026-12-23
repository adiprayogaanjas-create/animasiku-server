FROM mcr.microsoft.com/playwright:v1.49.0-jammy

# Install FFmpeg & Python edge-tts
RUN apt-get update && apt-get install -y ffmpeg python3 python3-pip && rm -rf /var/lib/apt/lists/*
RUN pip3 install edge-tts

WORKDIR /app
COPY package*.json ./
RUN npm install

COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
