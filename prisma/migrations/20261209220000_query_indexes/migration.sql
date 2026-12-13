-- 性能索引：由真实执行计划得出（2026-12-09 基准，2 万流程 / 20 万日志）
--
-- 1) 工作台的「本月申请数」原本是全表扫描（扫 2 万行只为数 1000 行）
CREATE INDEX IF NOT EXISTS "workflow_instances_tenant_id_started_at_idx"
  ON "workflow_instances"("tenant_id", "started_at");

-- 2) 「近 30 天平均审批时长」需要按状态 + 完成时间过滤
CREATE INDEX IF NOT EXISTS "workflow_tasks_tenant_id_status_completed_at_idx"
  ON "workflow_tasks"("tenant_id", "status", "completed_at");

-- 3) 审计日志按动作筛选时要能走索引，而不是扫描后过滤
CREATE INDEX IF NOT EXISTS "audit_logs_tenant_id_action_created_at_idx"
  ON "audit_logs"("tenant_id", "action", "created_at");
