-- Init script: run once on first postgres startup
-- Creates the test database alongside the main one

SELECT 'CREATE DATABASE managementos_test'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'managementos_test')\gexec
