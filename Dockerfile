# FHIRfly MCP server (stdio). Used by MCP directories such as Glama to build,
# start and inspect the server. It runs without an API key: tools are listed
# from the bundled snapshot, and calling one needs FHIRFLY_API_KEY.
#
#   docker build -t fhirfly-mcp-server .
#   docker run -i --rm -e FHIRFLY_API_KEY=ffly_... fhirfly-mcp-server

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY tsconfig.json tsup.config.ts ./
COPY src ./src
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/dist ./dist
COPY package.json ./
USER node
ENTRYPOINT ["node", "dist/cli.js"]
