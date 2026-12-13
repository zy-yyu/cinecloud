-- 通知关联到流程实例：实例删除时通知级联删除，避免死链
ALTER TABLE "notifications" ADD COLUMN "instance_id" TEXT;

-- 从历史 link 字段回填（仅回填实例确实存在的记录）
UPDATE "notifications" n
SET "instance_id" = i.id
FROM "workflow_instances" i
WHERE n.link = '/console/workflow/' || i.id
  AND n.instance_id IS NULL;

-- 清掉指向已不存在实例的历史通知
DELETE FROM "notifications" n
WHERE n.link LIKE '/console/workflow/%'
  AND n.instance_id IS NULL;

ALTER TABLE "notifications"
  ADD CONSTRAINT "notifications_instance_id_fkey"
  FOREIGN KEY ("instance_id") REFERENCES "workflow_instances"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "notifications_instance_id_idx" ON "notifications"("instance_id");
