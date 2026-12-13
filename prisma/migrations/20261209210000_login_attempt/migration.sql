-- 登录尝试流水（IP 维度限流用，不依赖租户）
CREATE TABLE "login_attempts" (
    "id" TEXT NOT NULL,
    "ip" TEXT,
    "email" TEXT NOT NULL,
    "success" BOOLEAN NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "login_attempts_ip_created_at_idx" ON "login_attempts"("ip", "created_at");
CREATE INDEX "login_attempts_created_at_idx" ON "login_attempts"("created_at");
