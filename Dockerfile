FROM node:22-alpine

WORKDIR /app

COPY package.json pnpm-lock.yaml* ./
RUN corepack enable && corepack pnpm install --frozen-lockfile

COPY . .
RUN corepack pnpm build

EXPOSE 2390

# ponytail: vite preview serves dist/ with SPA fallback — nginx if traffic ever justifies it
CMD ["corepack", "pnpm", "run", "preview"]
