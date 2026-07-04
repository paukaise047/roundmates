# ---- Build stage: compile the Vite app into static files ----
FROM node:22-alpine AS build
WORKDIR /app

# Copy only the manifest files first so Docker can cache "npm ci" and skip it
# on rebuilds where only source (not dependencies) changed.
COPY package.json package-lock.json ./
RUN npm ci

# Copy the rest of the source and build. Vite writes the output to /app/dist.
COPY . .
RUN npm run build

# ---- Serve stage: hand the built files to a small nginx image ----
FROM nginx:alpine AS serve

# Our nginx config adds SPA routing (see nginx.conf).
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Take just the static build output from the previous stage; none of the
# node_modules or source code ends up in the final image.
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
