-- 清理规模数据，恢复演示环境
DELETE FROM notifications WHERE id LIKE 'bulk_note_%';
DELETE FROM audit_logs WHERE id LIKE 'bulk_audit_%';
DELETE FROM workflow_tasks WHERE id LIKE 'bulk_task_%';
DELETE FROM workflow_instances WHERE id LIKE 'bulk_inst_%';
DELETE FROM user_roles WHERE user_id LIKE 'bulk_user_%';
DELETE FROM users WHERE id LIKE 'bulk_user_%';
DELETE FROM sessions WHERE id LIKE 'bench_%';

SELECT
  (SELECT count(*) FROM users) AS users,
  (SELECT count(*) FROM workflow_instances) AS instances,
  (SELECT count(*) FROM audit_logs) AS audits;
