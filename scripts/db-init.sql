-- 初始化云枢开发数据库（幂等）
SELECT 'CREATE ROLE nexbase LOGIN PASSWORD ''nexbase'' CREATEDB'
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'nexbase')\gexec

SELECT 'CREATE DATABASE nexbase OWNER nexbase ENCODING ''UTF8'''
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'nexbase')\gexec
