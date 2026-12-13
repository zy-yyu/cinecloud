-- 清理测试产生的流程实例（只删明显是自动化测试提交的）
BEGIN;

DELETE FROM workflow_instances
WHERE form_data->>'reason' ~ '^(冒烟测试申请|撤回测试|撤回功能验证申请|多附件提交验证|跨部门数据范围验证|写路径压测提交)';

-- 删除没有被任何表单数据引用的附件记录
DELETE FROM attachments a
WHERE NOT EXISTS (
  SELECT 1 FROM workflow_instances i
  WHERE i.form_data::text LIKE '%' || a.id || '%'
);

COMMIT;

SELECT (SELECT count(*) FROM workflow_instances) AS instances,
       (SELECT count(*) FROM workflow_tasks) AS tasks,
       (SELECT count(*) FROM attachments) AS attachments,
       (SELECT count(*) FROM notifications) AS notifications;
