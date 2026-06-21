# 题库 `questions.json` 部署说明

宿主机路径必须是**普通文件**。若路径不存在就 `docker compose up`，Docker 可能创建同名**目录**，导致：

```text
error mounting ".../questions.json": not a directory
```

---

## 推荐：首次用脚本或从镜像导出

**本机上传（公钥已配置）：**

```powershell
cd ai-quiz
.\deploy\server-first-deploy.ps1
```

**服务器上从镜像拷出：**

```bash
cd /vol2/1000/quizforge   # 或你的 DEPLOY_REMOTE_ROOT
docker pull dabaoshu/quizforge:latest
rm -rf server/data/questions.json
docker run --rm dabaoshu/quizforge:latest cat /app/server/data/questions.json > server/data/questions.json
file server/data/questions.json   # 应显示 JSON text
```

---

## 大文件：不要整包 scp 进 deploy 脚本

题库很大时，用下面方式之一，避免 PowerShell 脚本长时间卡在上传。

### 组态历 / 飞牛 文件管理器

1. 浏览器打开 NAS 文件管理，进入 `.../quizforge/server/data/`
2. 上传本机 `ai-quiz/server/data/questions.json`
3. 确认是文件且有体积，不是空文件夹
4. `docker restart quizforge`

### rsync（Linux / WSL / Git Bash）

```bash
rsync -avz --progress \
  ./server/data/questions.json \
  user@host:/vol2/1000/quizforge/server/data/questions.json
```

### 压缩包

```bash
# 本机
gzip -c server/data/questions.json > questions.json.gz
scp questions.json.gz user@host:/tmp/

# 服务器
cd /vol2/1000/quizforge/server/data
gunzip -c /tmp/questions.json.gz > questions.json
docker restart quizforge
```

### 不挂载题库（仅用镜像内题库）

编辑 `docker-compose.hub.yml`，删除 `questions.json` 那一行 volume，只保留：

```yaml
volumes:
  - ./server/data/runtime:/app/server/data/runtime
```

改题库需重新 `build` + `push` + 服务器 `pull`。

---

## 更新题库后

```bash
docker restart quizforge
```

无需重建镜像（在挂载模式下）。

---

## 自检

```bash
ls -la server/data/questions.json
file server/data/questions.json
docker logs quizforge --tail 30
curl -s http://127.0.0.1:18200/api/health
```

`18200` 为默认 `APP_HOST_PORT`，以 `.env` 为准。
