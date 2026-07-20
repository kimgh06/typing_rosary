FROM node:22-alpine

WORKDIR /app

COPY package.json pnpm-lock.yaml* ./
RUN corepack enable && corepack pnpm install --frozen-lockfile

COPY . .

EXPOSE 2390

CMD ["corepack", "pnpm", "run", "dev:frontend"]
