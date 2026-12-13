-- 初始化智影云开发数据库（幂等）
SELECT 'CREATE ROLE cinecloud LOGIN PASSWORD ''cinecloud'' CREATEDB'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'cinecloud')\gexec

SELECT 'CREATE DATABASE cinecloud OWNER cinecloud ENCODING ''UTF8'''
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'cinecloud')\gexec
