#!/usr/bin/env bash
cd /opt/nexbase/app
docker compose up -d
sleep 6
docker ps --format '{{.Names}} {{.Status}} {{.Image}}'
curl -s -o /dev/null -w "health=%{http_code}\n" http://127.0.0.1:3000/api/health
