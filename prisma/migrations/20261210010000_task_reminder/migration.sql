-- 待办催办：记录最近一次催办时间，避免重复打扰
ALTER TABLE "workflow_tasks" ADD COLUMN "reminded_at" TIMESTAMP(3);

-- 催办扫描按「状态 + 创建时间」找超时待办
CREATE INDEX IF NOT EXISTS "workflow_tasks_tenant_id_status_created_at_idx"
  ON "workflow_tasks"("tenant_id", "status", "created_at");
