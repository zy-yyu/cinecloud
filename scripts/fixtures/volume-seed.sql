-- 规模数据：用于性能基准测试（仅本地/测试库）
-- 幂等：以 bulk- 前缀识别，重复执行不会重复插入

DO $$
DECLARE
  v_tenant text;
  v_dept   text;
  v_def    text;
  v_role   text;
  v_hash   text;
  v_user   text;
BEGIN
  SELECT tenant_id INTO v_tenant FROM users WHERE email = 'student@demo.edu' LIMIT 1;
  SELECT id INTO v_dept FROM departments WHERE tenant_id = v_tenant ORDER BY code LIMIT 1;
  SELECT id INTO v_def FROM workflow_definitions WHERE tenant_id = v_tenant AND code = 'leave-approval' LIMIT 1;
  SELECT id INTO v_role FROM roles WHERE tenant_id = v_tenant AND code = 'student' LIMIT 1;
  SELECT password_hash INTO v_hash FROM users WHERE email = 'student@demo.edu' LIMIT 1;

  IF v_tenant IS NULL OR v_def IS NULL THEN
    RAISE EXCEPTION '请先执行种子数据，找不到租户或流程定义';
  END IF;

  -- 300 个用户
  INSERT INTO users (id, tenant_id, name, email, password_hash, status, department_id, created_at, updated_at)
  SELECT 'bulk_user_' || g, v_tenant, '批量用户' || g, 'bulk-u' || g || '@demo.edu', v_hash, 'ACTIVE', v_dept,
         (now() AT TIME ZONE 'UTC') - (g || ' minutes')::interval,
         (now() AT TIME ZONE 'UTC')
  FROM generate_series(1, 300) g
  WHERE NOT EXISTS (SELECT 1 FROM users WHERE id = 'bulk_user_' || g);

  INSERT INTO user_roles (user_id, role_id)
  SELECT 'bulk_user_' || g, v_role
  FROM generate_series(1, 300) g
  WHERE NOT EXISTS (SELECT 1 FROM user_roles WHERE user_id = 'bulk_user_' || g);

  -- 2000 条流程实例，分布在最近 90 天
  INSERT INTO workflow_instances (id, tenant_id, definition_id, definition_version, initiator_id,
                                  form_code, form_data, schema_snapshot, status, current_node_id, started_at, ended_at)
  SELECT 'bulk_inst_' || g, v_tenant, v_def, 1,
         'bulk_user_' || (1 + (g % 300)),
         'leave',
         jsonb_build_object('reason', '批量基准测试申请 ' || g, 'leaveType', 'personal', 'days', 1 + (g % 5)),
         NULL,
         (CASE WHEN g % 10 < 3 THEN 'APPROVED' WHEN g % 10 < 4 THEN 'REJECTED' ELSE 'RUNNING' END)::"InstanceStatus",
         'counselor',
         (now() AT TIME ZONE 'UTC') - ((g % 90) || ' days')::interval - ((g % 24) || ' hours')::interval,
         CASE WHEN g % 10 < 4 THEN (now() AT TIME ZONE 'UTC') - ((g % 90) || ' days')::interval END
  FROM generate_series(1, 2000) g
  WHERE NOT EXISTS (SELECT 1 FROM workflow_instances WHERE id = 'bulk_inst_' || g);

  -- 每单一条待办
  INSERT INTO workflow_tasks (id, tenant_id, instance_id, node_id, node_name, assignee_id, status, comment, created_at, completed_at)
  SELECT 'bulk_task_' || g, v_tenant, 'bulk_inst_' || g, 'counselor', '辅导员审批',
         (SELECT id FROM users WHERE tenant_id = v_tenant AND email = 'teacher@demo.edu'),
         (CASE WHEN g % 10 < 3 THEN 'APPROVED' WHEN g % 10 < 4 THEN 'REJECTED' ELSE 'PENDING' END)::"TaskStatus",
         NULL,
         (now() AT TIME ZONE 'UTC') - ((g % 90) || ' days')::interval,
         CASE WHEN g % 10 < 4 THEN (now() AT TIME ZONE 'UTC') - ((g % 90) || ' days')::interval + interval '2 hours' END
  FROM generate_series(1, 2000) g
  WHERE NOT EXISTS (SELECT 1 FROM workflow_tasks WHERE id = 'bulk_task_' || g);

  -- 2 万条审计日志
  INSERT INTO audit_logs (id, tenant_id, user_id, action, resource, resource_id, detail, ip, user_agent, created_at)
  SELECT 'bulk_audit_' || g, v_tenant, 'bulk_user_' || (1 + (g % 300)), 'LOGIN', 'session', NULL,
         NULL, '10.0.0.' || (g % 250), 'Mozilla/5.0 (bench)',
         (now() AT TIME ZONE 'UTC') - ((g % 60) || ' days')::interval - ((g % 1440) || ' minutes')::interval
  FROM generate_series(1, 20000) g
  WHERE NOT EXISTS (SELECT 1 FROM audit_logs WHERE id = 'bulk_audit_' || g);

  -- 3000 条通知
  INSERT INTO notifications (id, tenant_id, user_id, type, title, body, link, read_at, created_at)
  SELECT 'bulk_note_' || g, v_tenant, 'bulk_user_' || (1 + (g % 300)), 'TASK_ASSIGNED'::"NotificationType",
         '待办：辅导员审批', '批量基准测试通知', '/console/workflow',
         CASE WHEN g % 3 = 0 THEN (now() AT TIME ZONE 'UTC') ELSE NULL END,
         (now() AT TIME ZONE 'UTC') - ((g % 30) || ' days')::interval
  FROM generate_series(1, 3000) g
  WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE id = 'bulk_note_' || g);
END $$;

SELECT
  (SELECT count(*) FROM users WHERE id LIKE 'bulk_user_%') AS users,
  (SELECT count(*) FROM workflow_instances WHERE id LIKE 'bulk_inst_%') AS instances,
  (SELECT count(*) FROM workflow_tasks WHERE id LIKE 'bulk_task_%') AS tasks,
  (SELECT count(*) FROM audit_logs WHERE id LIKE 'bulk_audit_%') AS audits,
  (SELECT count(*) FROM notifications WHERE id LIKE 'bulk_note_%') AS notifications;
