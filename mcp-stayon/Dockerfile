FROM node:20-alpine
WORKDIR /app
COPY package.json manifest.json LICENSE ./
COPY bin ./bin
COPY lib ./lib
ENTRYPOINT ["node", "bin/moodle-student-retention-mcp.js"]
