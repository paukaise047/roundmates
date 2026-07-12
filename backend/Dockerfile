# Node 22 LTS, "slim" = smaller Debian base. We use the Debian (glibc) slim
# image rather than Alpine because sharp ships prebuilt native binaries for
# glibc; npm ci fetches the correct Linux binary during the build below.
FROM node:22-slim

WORKDIR /app

# Copy only the dependency manifests first. Docker caches each step as a layer,
# so as long as these two files don't change, the "npm ci" layer below is
# reused and dependencies are NOT reinstalled on every code change.
COPY package.json package-lock.json ./

# "npm ci" installs the exact versions from package-lock.json (reproducible,
# unlike "npm install"). "--omit=dev" skips devDependencies (nodemon, eslint)
# since they aren't needed to run the server.
RUN npm ci --omit=dev

# Now copy the rest of the source. This layer changes whenever code changes,
# but the dependency layer above stays cached.
COPY . .

# The server listens on 8080 (see PORT in src/config.js).
EXPOSE 8080

# Run the server directly. Using node (instead of "npm start") means signals
# like Ctrl+C / container stop reach the process directly for a clean shutdown.
CMD ["node", "src/index.js"]
