# 上线交接文档

> 面向接手部署的 agent。目标：在一台干净的 Linux 服务器上把 ming 跑起来，挂到域名下，验收通过。
> 本文以 Ubuntu 22.04/24.04 + systemd + Caddy 为例；Nginx 方案见第 8 节。

## 0. 一句话

ming 是一个 FastAPI 服务 + 纯静态前端。前端只负责收集输入和展示 JSON；所有排盘由后端调用仓库里的 Python 脚本完成。

- 监听地址：127.0.0.1:8765（只给本机反代，不直接暴露）
- 进程：uvicorn，2 个 worker
- 无数据库、无用户体系、无持久化上传
- 运行依赖只有 6 个（见 requirements.txt，含 liuyao-chart）

## 1. 架构

    浏览器
      │  HTTPS 443
      ▼
    Caddy ──反向代理──▶ uvicorn 127.0.0.1:8765
                          │
                          ├─ pipeline/engines.py 起子进程
                          ├─ Numerologist_skills（奇门/紫微）
                          ├─ fengshui.skill（八字/飞星）
                          ├─ bazi-skill（零依赖交叉校验）
                          ├─ tarot-skill（抽牌）
                          └─ yinyuan-skills（生肖表解析）

每次请求在临时目录里写 qimen/ziwei 的入参，请求结束即删；不落用户数据。

## 2. 服务器前置

- Ubuntu 22.04 或 24.04，1 vCPU / 1 GB 内存起步（排盘是短时 CPU，不常驻）
- 能访问 PyPI（pip 安装）与 GitHub（可选，用私有 git 部署时）
- 安全组放行：22、80、443；不要放行 8765
- 一个域名（可选）：把 A 记录指向服务器公网 IP
- Python 3.11+；Ubuntu 24.04 自带 3.12，22.04 建议升级或装 deadsnakes

检查：

    python3 -V
    # 期望 Python 3.11.x 或更高

## 3. 上传代码

仓库目前只在本机，没有远端。二选一。

### 3.1 从本机 rsync（推荐首次）

在本机执行（把 IP 换成服务器）：

    rsync -av --delete \
      --exclude '.venv' \
      --exclude '.tmp' \
      --exclude '.git' \
      --exclude '__pycache__' \
      --exclude '.pytest_cache' \
      --exclude 'Master-skill' \
      --exclude 'docs/screenshots' \
      --exclude 'config.env' \
      ~/code/projects/ming/ ming@<SERVER_IP>:/opt/ming/

说明：

- 排除 Master-skill：它只是安装器，Web 应用不依赖，能省 19 MB。
- 排除 docs/screenshots：只是文档图，不影响运行。
- 排除 config.env：本机的 key 不要带上服务器，服务器上单独写一份（见第 7 节）。
- 首次不要加 --delete；确认目录对了再加，避免误删服务器上的 cases。
- 服务器上没有 ming 用户时先建：sudo useradd -m -s /bin/bash ming

### 3.2 或私有 git

把仓库推到私有 GitHub/GitLab，然后在服务器：

    sudo mkdir -p /opt/ming
    sudo chown ming:ming /opt/ming
    sudo -u ming git clone <REPO_URL> /opt/ming

### 3.3 权限

    sudo chown -R ming:ming /opt/ming
    sudo -u ming test -r /opt/ming/requirements.txt && echo OK

## 4. 安装依赖

    sudo apt update
    sudo apt install -y python3 python3-venv python3-pip
    cd /opt/ming
    bash deploy/bootstrap.sh

bootstrap.sh 会：

1. 检查 Python >= 3.11；
2. 创建 /opt/ming/.venv；
3. 安装 requirements.txt。

如果系统 Python 不满足版本，先装 3.12，再用 PYTHON=python3.12 重跑：

    PYTHON=python3.12 bash deploy/bootstrap.sh

## 5. 手工试跑（先不装 systemd）

    cd /opt/ming
    .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8765

另开一个终端：

    curl -s http://127.0.0.1:8765/api/health

期望返回 ok=true、ready=true、checks 全为 true，以及 engines 列表。ready=false 说明 rsync 漏了某个仓库目录。

再打一次真实请求：

    curl -s -X POST http://127.0.0.1:8765/api/run \
      -H 'Content-Type: application/json' \
      -d '{"subject":{"gender":"男","birth":{"date":"1998-03-04","time":"08:30","place":"浙江"}},"question":{"text":"测试","type":"事业","asked_at":"2026-11-28T10:20"},"engines":["bazi","ziwei","qimen","tarot"]}' \
      | head -c 300

期望是 JSON，包含 case / results / report / prompt。成功后 Ctrl-C 停掉，进入 systemd。

## 6. systemd

    sudo cp /opt/ming/deploy/ming.service /etc/systemd/system/ming.service
    sudo systemctl daemon-reload
    sudo systemctl enable --now ming
    sudo systemctl status ming --no-pager

如果代码目录不是 /opt/ming、运行用户不是 ming，先改 service 里的：

- WorkingDirectory
- User / Group
- ExecStart 的绝对路径
- ReadWritePaths

常用命令：

    sudo systemctl restart ming
    sudo systemctl stop ming
    journalctl -u ming -n 100 --no-pager
    journalctl -u ming -f

## 7. 接入解读 LLM（可选）

不配置也能用：前端「解读」tab 只显示提示词，复制给任意模型。
配置后多一个「生成解读」按钮，由服务端调用模型并把结果渲染回页面。

只支持 OpenAI 兼容的 `/chat/completions`（DeepSeek 或自建网关）。

### 7.1 写入 config.env

服务器有交互终端时，直接跑配置向导（会隐藏输入 key 并测试连接）：

    cd /opt/ming
    sudo -u ming ./configure

没有 TTY（例如云端 agent 批处理）时，手工复制模板：

    sudo cp /opt/ming/config.example.env /opt/ming/config.env
    sudo nano /opt/ming/config.env

填入（DeepSeek 示例）：

    MING_LLM_PROVIDER=http
    MING_LLM_BASE_URL=https://api.deepseek.com
    MING_LLM_API_KEY=sk-你的key
    MING_LLM_MODEL=deepseek-chat
    MING_LLM_TIMEOUT=120

保存后收紧权限并重启：

    sudo chown ming:ming /opt/ming/config.env
    sudo chmod 600 /opt/ming/config.env
    sudo systemctl restart ming

验证：

    curl -s http://127.0.0.1:8765/api/health | grep -o '"llm":{[^}]*}'
    # 期望 "configured":true，"source":"file"

然后打开 https://<DOMAIN>/?demo=2&tab=prompt，点「生成解读」。

如果用的是自建 OpenAI 兼容网关，把 BASE_URL 改成它的 /v1 地址、API_KEY 按要求填即可，
不需要改代码。

### 7.2 注意

- `config.env` 放在项目根目录，**不在 `/static` 下**，不会被 HTTP 静态托管；但仍要 chmod 600。
- `/api/interpret` 没有鉴权。一旦配置了 Key，**必须**按第 12 节加 basic_auth 或 Cloudflare Access，否则等于把 Key 的额度公开。
- `app/settings.py` 每次请求重读 `config.env`，改完不需要重启；但 systemd 只管环境变量，文件权限变更才需要 restart。
- 未配置 / key 仍是占位符 / base_url 不合法时，`/api/health` 的 `llm.error` 会说明具体原因。
- 提示词约 30–40 KB，模型上下文要够；DeepSeek-chat 足够。
- 默认超时 120 秒；慢模型可调 MING_LLM_TIMEOUT，最大 600。
- 前端只把生成结果当参考，不写回报告文件；报告仍是脚本产物 + 可选 interpretation.md。

## 8. 反向代理与 HTTPS

### 8.1 Caddy（推荐，自动证书）

    sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
    curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
    sudo apt update
    sudo apt install -y caddy

    sudo cp /opt/ming/deploy/Caddyfile /etc/caddy/Caddyfile
    sudo sed -i 's/ming.example.com/<DOMAIN>/' /etc/caddy/Caddyfile
    sudo caddy validate --config /etc/caddy/Caddyfile
    sudo systemctl reload caddy

    sudo ufw allow 80,443/tcp

Caddy 会自动申请 Let's Encrypt 证书；域名 A 记录没生效时会失败，看：

    journalctl -u caddy -n 100 --no-pager

### 8.2 Nginx 替代

    sudo apt install -y nginx
    sudo cp /opt/ming/deploy/nginx.conf /etc/nginx/sites-available/ming
    sudo sed -i 's/ming.example.com/<DOMAIN>/' /etc/nginx/sites-available/ming
    sudo ln -s /etc/nginx/sites-available/ming /etc/nginx/sites-enabled/ming
    sudo nginx -t && sudo systemctl reload nginx

HTTPS 用 certbot：

    sudo apt install -y certbot python3-certbot-nginx
    sudo certbot --nginx -d <DOMAIN>

## 9. 验收清单

按顺序打勾：

- [ ] curl -s https://<DOMAIN>/api/health 返回 ready=true（checks 全 true）
- [ ] 首页 https://<DOMAIN>/ 能打开
- [ ] https://<DOMAIN>/?demo=1 能出五术
- [ ] https://<DOMAIN>/?demo=2&tab=liuyao 能出七术（含六爻、姻缘、飞星）
- [ ] 报告 tab 能渲染表格与引用
- [ ] 解读 tab 的提示词默认收起，能复制/下载
- [ ] 如配置了 LLM：/api/health 的 llm.configured=true，点「生成解读」能返回文本
- [ ] 手机宽度 390px 无横向滚动
- [ ] journalctl -u ming 无 traceback
- [ ] 服务器重启后服务自动起来（systemctl is-enabled ming）

自动化冒烟（推荐每次部署后跑）：

    cd /opt/ming
    bash deploy/smoke.sh
    BASE_URL=https://<DOMAIN> bash deploy/smoke.sh

脚本会检查 /api/health、demo-002、首页和一次 bazi+tarot 起盘；任何一步失败都会非零退出。

## 10. 更新与回滚

### 9.1 更新

在本机重新 rsync（此时可加 --delete，但要排除 cases 里用户新增的案例）：

    rsync -av --delete \
      --exclude '.venv' --exclude '.tmp' --exclude '.git' \
      --exclude '__pycache__' --exclude '.pytest_cache' \
      --exclude 'Master-skill' --exclude 'docs/screenshots' \
      --exclude 'cases/*/outputs' \
      ~/code/projects/ming/ ming@<SERVER_IP>:/opt/ming/

服务器：

    cd /opt/ming
    .venv/bin/pip install -r requirements.txt
    sudo systemctl restart ming
    curl -fsS http://127.0.0.1:8765/api/health

### 9.2 回滚

最稳的是发布目录 + 软链：

    /opt/ming/releases/2026-11-27/
    /opt/ming/current -> releases/2026-11-27

但当前部署用 /opt/ming 直连，简单回滚：

    sudo cp -a /opt/ming /opt/ming.backup-$(date +%F)
    # 恢复时
    sudo rsync -a --delete /opt/ming.backup-YYYY-MM-DD/ /opt/ming/
    sudo systemctl restart ming

建议第一次上线前先备份一份空跑通的目录。

## 11. 日志与监控

- 应用日志：journalctl -u ming
- Caddy 日志：journalctl -u caddy
- 健康检查：GET /api/health
- 建议加一个外部 uptime 监控打 /api/health，5 分钟一次
- 没有内置指标；需要时在 Caddy 侧加 access log 或接 Cloudflare Analytics

## 12. 安全与隐私

重要：当前应用没有登录。公网可访问意味着任何人都能起盘、消耗 CPU。

至少做一层：

1. Caddy basic_auth（见 deploy/Caddyfile 注释）：

       caddy hash-password --plaintext '你的密码'
       # 把输出的哈希填进 Caddyfile 的 basic_auth

2. 或 Cloudflare Access / Tailscale / 只放行公司 IP。

其他：

- 不要放行 8765；只让 Caddy 访问。
- /docs 与 /redoc 是 FastAPI 自动文档；不想公开就在 app/main.py 里设 docs_url=None, redoc_url=None。
- 输入含生日等个人信息；服务端不落库，但反向代理会记录 IP 和路径。不要把 access log 公开。
- 临时目录在 /tmp，请求结束即删；PrivateTmp=true 已隔离。
- 定期 apt upgrade；只开 22/80/443。
- 配置 LLM 后，/api/interpret 会消耗 Key 额度；必须 basic_auth / Cloudflare Access，并建议在代理层限流。
- config.env 只给 ming:ming、chmod 600；不要把 Key 写进 service 文件或仓库。
- 前端只拿生成文本，不拿 Key；Key 永远不出现在响应里。

## 13. 已知限制

- 姻缘只到生肖层；没有对方八字/紫微合盘。
- Web 端默认不调用 LLM；配置 MING_LLM_* 后由 /api/interpret 调用，「解读」tab 才出现「生成解读」。
- 六爻引擎（liuyao-chart 0.1.0）只装卦，不代取用神；用神与吉凶仍需模型或人来取。
- 「生成解读」的结果只在浏览器里显示/并入报告视图，不写回服务器上的 report.md；刷新后需重新生成。
- 报告里的「综合解读」在 Web 请求中通常是占位，除非案例目录有 interpretation.md（CLI 跑法）。
- 没有账号、历史记录、收藏；刷新即丢。
- 塔罗牌义靠模型，脚本只保证抽牌可复现。
- 奇门/紫微的解释依赖模型对盘面的理解，脚本只保证排盘。

## 14. 故障排查

**502 Bad Gateway**
- uvicorn 没起：systemctl status ming
- 端口不对：ss -lntp | grep 8765
- 看 journalctl -u ming -n 200

**500，detail 里是 ModuleNotFoundError: lunar_python**
- 依赖没装到 .venv：cd /opt/ming && .venv/bin/pip install -r requirements.txt
- 或 service 的 ExecStart 用了系统 python 而不是 .venv/bin/uvicorn

**ModuleNotFoundError: pipeline / app**
- WorkingDirectory 不是 /opt/ming
- 或 rsync 漏了 pipeline/、app/

**Caddy 证书失败**
- 域名 A 记录未生效：dig +short <DOMAIN>
- 80 端口被占用：ss -lntp | grep :80
- 看 journalctl -u caddy

**中文乱码 / 时区不对**
- service 已设 TZ=Asia/Shanghai
- 前端 datetime-local 不带时区，后端按 +08:00 解释；服务器时区不影响盘面

**请求很慢**
- 首次请求要 import lunar_python，通常 < 1s
- 2 个 worker 下并发起盘会排队；1C1G 不建议再调大

## 15. 交接确认

接手 agent 完成后请回报：

- 部署路径、运行用户、域名
- systemctl is-enabled ming 的结果
- /api/health 的返回
- 验收清单第 9 节的勾选结果
- 是否启用了 basic_auth / Access
- 备份目录位置与回滚命令

本机开发环境（仅供参考，不要照搬到服务器）：

- macOS + .venv + Python 3.14
- Edge headless 做页面冒烟
- 本地预览：http://127.0.0.1:8765
