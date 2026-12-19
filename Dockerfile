FROM node:22-alpine
WORKDIR /app
COPY mcp-battlecard/package.json ./
COPY mcp-battlecard/bin ./bin
COPY mcp-battlecard/src ./src
ENTRYPOINT ["node", "bin/competitor-battlecard-mcp.js"]
