-- 发起申请时把流程定义快照存一份，
-- 这样定义后来被改过（比如单人改成会签），历史申请仍能显示当时的节点与模式。
ALTER TABLE "workflow_instances" ADD COLUMN "schema_snapshot" JSONB;

-- 已有实例用当前定义补齐，至少保证回填后不再显示错乱
UPDATE "workflow_instances" i
SET "schema_snapshot" = d."schema"
FROM "workflow_definitions" d
WHERE d."id" = i."definition_id" AND i."schema_snapshot" IS NULL;
