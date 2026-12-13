-- 把数据量补到：5000 用户 / 20000 流程 / 50000 待办 / 200000 审计 / 20000 通知
DO $$
DECLARE
  v_tenant text; v_dept text; v_def text; v_role text; v_hash text; v_teacher text;
BEGIN
  SELECT tenant_id INTO v_tenant FROM users WHERE email = 'student@demo.edu' LIMIT 1;
  SELECT id INTO v_dept FROM departments WHERE tenant_id = v_tenant ORDER BY code LIMIT 1;
  SELECT id INTO v_def FROM workflow_definitions WHERE tenant_id = v_tenant AND code = 'leave-approval' LIMIT 1;
  SELECT id INTO v_role FROM roles WHERE tenant_id = v_tenant AND code = 'student' LIMIT 1;
  SELECT password_hash INTO v_hash FROM users WHERE email = 'student@demo.edu' LIMIT 1;
  SELECT id INTO v_teacher FROM users WHERE tenant_id = v_tenant AND email = 'teacher@demo.edu' LIMIT 1;

  INSERT INTO users (id, tenant_id, name, email, password_hash, status, department_id, created_at, updated_at)
  SELECT 'bulk_user_' || g, v_tenant, '批量用户' || g, 'bulk-u' || g || '@demo.edu', v_hash, 'ACTIVE', v_dept,
         (now() AT TIME ZONE 'UTC') - (g || ' minutes')::interval, (now() AT TIME ZONE 'UTC')
  FROM generate_series(301, 5000) g
  WHERE NOT EXISTS (SELECT 1 FROM users WHERE id = 'bulk_user_' || g);

  INSERT INTO user_roles (user_id, role_id)
  SELECT 'bulk_user_' || g, v_role FROM generate_series(301, 5000) g
  WHERE NOT EXISTS (SELECT 1 FROM user_roles WHERE user_id = 'bulk_user_' || g);

  INSERT INTO workflow_instances (id, tenant_id, definition_id, definition_version, initiator_id,
                                  form_code, form_data, schema_snapshot, status, current_node_id, started_at, ended_at)
  SELECT 'bulk_inst_' || g, v_tenant, v_def, 1, 'bulk_user_' || (1 + (g % 5000)), 'leave',
         jsonb_build_object('reason', '批量基准测试申请 ' || g, 'leaveType', 'personal'),
         NULL,
         (CASE WHEN g % 10 < 3 THEN 'APPROVED' WHEN g % 10 < 4 THEN 'REJECTED' ELSE 'RUNNING' END)::"InstanceStatus",
         'counselor',
         (now() AT TIME ZONE 'UTC') - ((g % 180) || ' days')::interval - ((g % 24) || ' hours')::interval,
         CASE WHEN g % 10 < 4 THEN (now() AT TIME ZONE 'UTC') - ((g % 180) || ' days')::interval END
  FROM generate_series(2001, 20000) g
  WHERE NOT EXISTS (SELECT 1 FROM workflow_instances WHERE id = 'bulk_inst_' || g);

  INSERT INTO workflow_tasks (id, tenant_id, instance_id, node_id, node_name, assignee_id, status, created_at, completed_at)
  SELECT 'bulk_task_' || g, v_tenant, 'bulk_inst_' || g, 'counselor', '辅导员审批', v_teacher,
         (CASE WHEN g % 10 < 3 THEN 'APPROVED' WHEN g % 10 < 4 THEN 'REJECTED' ELSE 'PENDING' END)::"TaskStatus",
         (now() AT TIME ZONE 'UTC') - ((g % 180) || ' days')::interval,
         CASE WHEN g % 10 < 4 THEN (now() AT TIME ZONE 'UTC') - ((g % 180) || ' days')::interval + interval '2 hours' END
  FROM generate_series(2001, 20000) g
  WHERE NOT EXISTS (SELECT 1 FROM workflow_tasks WHERE id = 'bulk_task_' || g);

  INSERT INTO audit_logs (id, tenant_id, user_id, action, resource, ip, user_agent, created_at)
  SELECT 'bulk_audit_' || g, v_tenant, 'bulk_user_' || (1 + (g % 5000)), 'LOGIN', 'session',
         '10.0.' || (g % 250) || '.' || (g % 200), 'Mozilla/5.0 (bench)',
         (now() AT TIME ZONE 'UTC') - ((g % 180) || ' days')::interval - ((g % 1440) || ' minutes')::interval
  FROM generate_series(20001, 200000) g
  WHERE NOT EXISTS (SELECT 1 FROM audit_logs WHERE id = 'bulk_audit_' || g);

  INSERT INTO notifications (id, tenant_id, user_id, type, title, body, link, read_at, created_at)
  SELECT 'bulk_note_' || g, v_tenant, 'bulk_user_' || (1 + (g % 5000)), 'TASK_ASSIGNED'::"NotificationType",
         '待办：辅导员审批', '批量基准测试通知', '/console/workflow',
         CASE WHEN g % 3 = 0 THEN (now() AT TIME ZONE 'UTC') ELSE NULL END,
         (now() AT TIME ZONE 'UTC') - ((g % 60) || ' days')::interval
  FROM generate_series(3001, 20000) g
  WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE id = 'bulk_note_' || g);
END $$;

SELECT
  (SELECT count(*) FROM users) AS users,
  (SELECT count(*) FROM workflow_instances) AS instances,
  (SELECT count(*) FROM workflow_tasks) AS tasks,
  (SELECT count(*) FROM audit_logs) AS audits;
