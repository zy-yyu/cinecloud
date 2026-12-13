-- 数据范围测试夹具：造一个跨部门的 SELF 用户 + 一个部门管理员角色
-- 仅在本地/测试库执行，不要在生产库运行

-- 1. 教务处下的普通用户（staff 角色，SELF 范围）
INSERT INTO users (id, tenant_id, name, email, password_hash, status, department_id, created_at, updated_at)
SELECT 'scope_test_user', u.tenant_id, '他部门用户', 'other@demo.edu', u.password_hash, 'ACTIVE',
       (SELECT id FROM departments WHERE code = 'jwc' AND tenant_id = u.tenant_id LIMIT 1), now(), now()
FROM users u WHERE u.email = 'student@demo.edu'
LIMIT 1
ON CONFLICT (tenant_id, email) DO NOTHING;

INSERT INTO user_roles (user_id, role_id)
SELECT 'scope_test_user', r.id FROM roles r
WHERE r.code = 'staff' AND r.tenant_id = (SELECT tenant_id FROM users WHERE id = 'scope_test_user')
LIMIT 1
ON CONFLICT DO NOTHING;

-- 2. 部门管理员：有系统权限，但数据范围仅本部门
INSERT INTO roles (id, tenant_id, code, name, description, data_scope, created_at, updated_at)
SELECT 'role_dept_admin', t.id, 'dept_admin', '部门管理员',
       '只管理本部门，用于验证数据范围', 'DEPARTMENT', now(), now()
FROM tenants t WHERE t.code = 'demo'
ON CONFLICT (tenant_id, code) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT 'role_dept_admin', p.id FROM permissions p
WHERE p.code IN ('console', 'system', 'system.audit', 'system.user')
ON CONFLICT DO NOTHING;

INSERT INTO user_roles (user_id, role_id)
SELECT 'scope_test_user', 'role_dept_admin'
ON CONFLICT DO NOTHING;
