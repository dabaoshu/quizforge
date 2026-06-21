# 发布 quizforge 到 Docker Hub 操作指南

本文档说明如何将本地 `ai-quiz` 项目构建为 Docker 镜像 `dabaoshu/quizforge`，并推送到 [Docker Hub](https://hub.docker.com)，供他人拉取部署。

| 项 | 值 |
|----|-----|
| Docker Hub 用户名 | `dabaoshu` |
| 镜像仓库名 | `quizforge` |
| 完整镜像名 | `dabaoshu/quizforge` |

---

## 一、前置条件

| 项目 | 说明 |
|------|------|
| Docker | 已安装 [Docker Desktop](https://www.docker.com/products/docker-desktop/)（Windows）或 Docker Engine |
| Docker Hub 账号 | 使用账号 `dabaoshu` 登录 [hub.docker.com](https://hub.docker.com) |
| 项目目录 | 本仓库根目录，包含 `Dockerfile` |

在 PowerShell 中进入项目：

```powershell
cd "c:\Users\qq478\Desktop\新建文件夹\11\ai-quiz"
```

---

## 二、登录 Docker Hub

### 交互式登录（推荐）

```powershell
docker login
```

输入用户名 `dabaoshu` 和 **密码**（或 Access Token）。

### 使用 Access Token（更安全）

1. 打开 Docker Hub → **Account Settings** → **Security** → **New Access Token**
2. 复制生成的 token
3. 执行 `docker login -u dabaoshu`，密码处粘贴 token

登录成功会显示 `Login Succeeded`。

---

## 三、构建镜像

### 镜像命名规则

```
dabaoshu/quizforge:标签
```

示例：`dabaoshu/quizforge:latest`

### 构建命令

```powershell
# 仅打 latest 标签
docker build -t dabaoshu/quizforge:latest .

# 同时打版本号与 latest（推荐）
docker build -t dabaoshu/quizforge:1.0.0 -t dabaoshu/quizforge:latest .
```

### 本项目构建说明

`Dockerfile` 采用两阶段构建：

1. **builder**：安装依赖，编译 Vue 前端（`npm run build`）
2. **production**：仅保留生产依赖，运行 Express 服务（端口 `3000`）

### 本地验证

```powershell
# 查看镜像是否生成
docker images dabaoshu/quizforge

# 可选：本地试运行
docker run --rm -p 3000:3000 -e JWT_SECRET=test-secret dabaoshu/quizforge:latest
```

浏览器访问 `http://localhost:3000`，或检查健康接口：

```powershell
curl http://localhost:3000/api/health
```

---

## 四、打标签（可选）

若构建时未指定 Hub 格式名称，可事后追加标签：

```powershell
docker tag quizforge:latest dabaoshu/quizforge:latest
docker tag quizforge:latest dabaoshu/quizforge:1.0.0
```

### 标签建议

| 标签 | 用途 |
|------|------|
| `latest` | 默认拉取标签，方便快速部署 |
| `1.0.0`、`1.0.1` | 固定版本，便于回滚 |
| `v1.0.0-main-abc1234` | 与 Git 提交对应（CI 常用） |

---

## 五、推送到 Docker Hub

```powershell
docker push dabaoshu/quizforge:latest
docker push dabaoshu/quizforge:1.0.0
```

首次推送会自动在 Hub 创建 `quizforge` 仓库，也可事先在网页手动创建。

推送完成后访问：

```
https://hub.docker.com/r/dabaoshu/quizforge/tags
```

确认标签已出现在列表中。

---

## 六、拉取与运行

### 方式 A：最小运行（数据在镜像内）

```powershell
docker pull dabaoshu/quizforge:latest

docker run -d `
  --name quizforge `
  -p 3000:3000 `
  -e JWT_SECRET=请替换为强随机密钥 `
  -e EXAM_ID=AI训练师_三级 `
  -e EXAM_TITLE=AI训练师_三级 `
  dabaoshu/quizforge:latest
```

访问地址：`http://服务器IP:3000`

### 方式 B：挂载题库与进度（推荐生产）

与项目 `docker-compose.yml` 行为一致，题库和刷题进度保存在宿主机：

```powershell
docker run -d `
  --name quizforge `
  -p 3000:3000 `
  -e JWT_SECRET=请替换为强随机密钥 `
  -e EXAM_ID=AI训练师_三级 `
  -v "${PWD}/server/data/questions.json:/app/server/data/questions.json:ro" `
  -v "${PWD}/server/data/runtime:/app/server/data/runtime" `
  dabaoshu/quizforge:latest
```

### 方式 C：使用 Compose 拉取 Hub 镜像

新建 `docker-compose.hub.yml`（不本地 build，直接从 Hub 拉取）：

```yaml
services:                       # 定义一个或多个服务（即容器）
  quizforge:                    # 服务名，给这个容器起的名字
    image: dabaoshu/quizforge:latest   # 使用的镜像名，冒号后是标签（TAG）
    container_name: quizforge   # 容器在宿主机的名字（可自定义）
    ports:                      # 端口映射：宿主机端口:容器端口
      - "${PORT:-3000}:3000"    # 变量PORT未定义时，默认用3000；冒号分隔（左：主机端口，右：容器内端口）
    environment:                # 设置环境变量（等同于docker run的-e参数）
      PORT: 3000
      EXAM_ID: ${EXAM_ID:-AI训练师_三级}     # 从宿主机环境变量取值，否则用默认
      EXAM_TITLE: ${EXAM_TITLE:-AI训练师_三级}
      JWT_SECRET: ${JWT_SECRET:zhangguoshu}
    volumes:                     # 卷挂载，把宿主机文件夹/文件映射到容器内
      - ./server/data/questions.json:/app/server/data/questions.json:ro   # 冒号左边为宿主机路径，右为容器路径，:ro表示只读
      - ./server/data/runtime:/app/server/data/runtime                   # 持久化刷题进度，冒号不带参数为可读写
    restart: unless-stopped      # 容器自动重启策略，除非手动停止
```

启动：

```powershell
docker compose -f docker-compose.hub.yml pull
docker compose -f docker-compose.hub.yml up -d
```

---

## 七、一条龙脚本（PowerShell）

可直接复制执行：

```powershell
cd "c:\Users\qq478\Desktop\新建文件夹\11\ai-quiz"

$DOCKER_USER = "dabaoshu"
$IMAGE_NAME = "quizforge"
$VERSION = "1.0.0"

docker login
docker build -t "${DOCKER_USER}/${IMAGE_NAME}:${VERSION}" -t "${DOCKER_USER}/${IMAGE_NAME}:latest" .
docker push "${DOCKER_USER}/${IMAGE_NAME}:${VERSION}"
docker push "${DOCKER_USER}/${IMAGE_NAME}:latest"

Write-Host "发布完成: https://hub.docker.com/r/${DOCKER_USER}/${IMAGE_NAME}/tags"
```

---

## 八、生产环境注意事项

| 项 | 说明 |
|----|------|
| **JWT_SECRET** | 必须使用强随机密钥，不要使用 `docker-compose.yml` 中的默认占位符 |
| **题库更新** | 不挂载 volume 时，更新题库需重新 build 并 push 镜像 |
| **用户进度** | 建议挂载 `server/data/runtime`，避免容器删除后数据丢失 |
| **敏感文件** | `.dockerignore` 已排除 `.env`，请勿将密钥打入镜像 |
| **跨平台构建** | 在 Mac（Apple Silicon）为 Linux 服务器构建时，加 `--platform linux/amd64` |

```powershell
docker build --platform linux/amd64 -t dabaoshu/quizforge:latest .
```

---

## 九、常见问题

### `denied: requested access to the resource is denied`

- 镜像名前缀必须是 `dabaoshu`，与 `docker login` 的用户名一致
- 确认已成功登录：`docker login -u dabaoshu`

### `authentication required`

```powershell
docker logout
docker login -u dabaoshu
```

### 推送速度慢

- 首次推送需上传全部层，属正常现象
- 后续构建会利用缓存，仅推送变更层

### 容器启动失败或健康检查不通过

```powershell
docker logs quizforge
```

检查端口 `3000` 是否被占用，环境变量是否正确。

### 如何发布新版本

1. 修改代码
2. 重新 `docker build`，打新版本标签（如 `1.0.1`）
3. `docker push` 新标签
4. 服务器执行 `docker pull` 后重启容器

```powershell
docker stop quizforge
docker rm quizforge
docker pull dabaoshu/quizforge:1.0.1
# 再按上文 docker run 或 compose up 启动
```

---

## 十、相关项目文件

| 文件 | 作用 |
|------|------|
| `Dockerfile` | 多阶段构建，暴露端口 3000，内置健康检查 |
| `.dockerignore` | 排除 `node_modules`、`.env` 等，减小镜像体积 |
| `docker-compose.yml` | 本地构建 + 挂载题库与进度目录 |

---

## 十一、可选：GitHub Actions 自动发布

在 GitHub 仓库 **Settings → Secrets** 中添加：

- `DOCKERHUB_USERNAME` = `dabaoshu`
- `DOCKERHUB_TOKEN`（Docker Hub Access Token）

创建 `.github/workflows/docker-publish.yml`：

```yaml
name: Publish to Docker Hub

on:
  push:
    tags:
      - "v*"

jobs:
  build-and-push:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: docker/login-action@v3
        with:
          username: ${{ secrets.DOCKERHUB_USERNAME }}
          password: ${{ secrets.DOCKERHUB_TOKEN }}

      - uses: docker/build-push-action@v6
        with:
          context: .
          push: true
          tags: |
            dabaoshu/quizforge:latest
            dabaoshu/quizforge:${{ github.ref_name }}
```

推送 Git 标签（如 `v1.0.0`）后，将自动构建并发布到 `dabaoshu/quizforge`。

---

**文档版本**：1.0.0（与 `package.json` 中版本号对齐时可使用镜像标签 `1.0.0`）
