# syntax=docker/dockerfile:1

FROM node:24-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV NEXT_TELEMETRY_DISABLED=1
ENV COREPACK_HOME=/corepack
RUN corepack enable && corepack prepare pnpm@10.32.1 --activate
WORKDIR /app

# ---------- 构建 ----------
FROM base AS builder
# 构建期只需要一个占位连接串，不会真正连库
ENV DATABASE_URL="postgresql://build:build@127.0.0.1:5432/build"
# 2 核 2G 的机器上必须限制堆与并发，否则构建会把宿主拖到无响应
ENV NODE_OPTIONS="--max-old-space-size=768"
# 跳过 next build 内置的 TypeScript 检查：这是构建里最吃内存的一步，
# 而 CI 已经跑过 tsc --noEmit，服务器上再跑一遍既慢又容易把机器压垮。
ENV SKIP_TYPE_CHECK=1
# 登录页是否显示演示账号；NEXT_PUBLIC_* 在构建时内联，必须在构建阶段给
ARG NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS=""
ENV NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS=${NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS}

RUN pnpm config set registry https://registry.npmmirror.com
RUN pnpm config set store-dir /pnpm/store

# prisma/ 要在安装前就位：package.json 里的 postinstall 会执行 prisma generate
COPY package.json pnpm-lock.yaml ./
COPY prisma ./prisma
RUN --mount=type=cache,target=/pnpm/store \
    pnpm install --frozen-lockfile --child-concurrency=1 --network-concurrency=4

COPY . .
RUN pnpm exec prisma generate
RUN --mount=type=cache,target=/app/.next/cache \
    pnpm build

# ---------- 运行 ----------
FROM base AS runner
ENV NODE_ENV=production
# 线上跑的是哪个提交：构建时注入，健康检查里能直接看到
ARG GIT_COMMIT=""
ENV APP_COMMIT=${GIT_COMMIT}
WORKDIR /app

COPY --from=builder /app ./

EXPOSE 3000
CMD ["pnpm", "start", "--port", "3000"]
