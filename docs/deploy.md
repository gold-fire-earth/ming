# 上线交接文档

> 面向接手部署的 agent。目标：在一台干净的 Linux 服务器上把 ming 跑起来，挂到域名下，验收通过。
> 本文以 Ubuntu 22.04/24.04 + systemd + Caddy 为例；Nginx 方案见第 7 节。

## 0. 一句话

ming 是一个 FastAPI 服务 + 纯静态前端。前端只负责收集输入和展示 JSON；所有排盘由后端调用仓库里的 Python 脚本完成。

- 监听地址：127.0.0.1:8765（只给本机反代，不直接暴露）
- 进程：uvicorn，2 个 worker
- 无数据库、无用户体系、无持久化上传
- 运行依赖只有 5 个（见 requirements.txt）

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
      ~/code/mine/ming/ ming@<SERVER_IP>:/opt/ming/

说明：

- 排除 Master-skill：它只是安装器，Web 应用不依赖，能省 19 MB。
- 排除 docs/screenshots：只是文档图，不影响运行。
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
      -d '{"subject":{"gender":"男","birth":{"date":"2000-02-10","time":"08:30","place":"湖北"}},"question":{"text":"测试","type":"事业","asked_at":"2026-11-27T10:20"},"engines":["bazi","ziwei","qimen","tarot"]}' \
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

## 7. 反向代理与 HTTPS

### 7.1 Caddy（推荐，自动证书）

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

### 7.2 Nginx 替代

    sudo apt install -y nginx
    sudo cp /opt/ming/deploy/nginx.conf /etc/nginx/sites-available/ming
    sudo sed -i 's/ming.example.com/<DOMAIN>/' /etc/nginx/sites-available/ming
    sudo ln -s /etc/nginx/sites-available/ming /etc/nginx/sites-enabled/ming
    sudo nginx -t && sudo systemctl reload nginx

HTTPS 用 certbot：

    sudo apt install -y certbot python3-certbot-nginx
    sudo certbot --nginx -d <DOMAIN>

## 8. 验收清单

按顺序打勾：

- [ ] curl -s https://<DOMAIN>/api/health 返回 ready=true（checks 全 true）
- [ ] 首页 https://<DOMAIN>/ 能打开
- [ ] https://<DOMAIN>/?demo=1 能出五术
- [ ] https://<DOMAIN>/?demo=2&tab=ziwei 能出六术（姻缘 + 飞星）
- [ ] 报告 tab 能渲染表格与引用
- [ ] 解读 tab 能复制/下载提示词
- [ ] 手机宽度 390px 无横向滚动
- [ ] journalctl -u ming 无 traceback
- [ ] 服务器重启后服务自动起来（systemctl is-enabled ming）

自动化冒烟（推荐每次部署后跑）：

    cd /opt/ming
    bash deploy/smoke.sh
    BASE_URL=https://<DOMAIN> bash deploy/smoke.sh

脚本会检查 /api/health、demo-002、首页和一次 bazi+tarot 起盘；任何一步失败都会非零退出。

## 9. 更新与回滚

### 9.1 更新

在本机重新 rsync（此时可加 --delete，但要排除 cases 里用户新增的案例）：

    rsync -av --delete \
      --exclude '.venv' --exclude '.tmp' --exclude '.git' \
      --exclude '__pycache__' --exclude '.pytest_cache' \
      --exclude 'Master-skill' --exclude 'docs/screenshots' \
      --exclude 'cases/*/outputs' \
      ~/code/mine/ming/ ming@<SERVER_IP>:/opt/ming/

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

## 10. 日志与监控

- 应用日志：journalctl -u ming
- Caddy 日志：journalctl -u caddy
- 健康检查：GET /api/health
- 建议加一个外部 uptime 监控打 /api/health，5 分钟一次
- 没有内置指标；需要时在 Caddy 侧加 access log 或接 Cloudflare Analytics

## 11. 安全与隐私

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
- 如果以后接在线 LLM，Key 只放服务端环境变量，不要进前端。

## 12. 已知限制

- 姻缘只到生肖层；没有对方八字/紫微合盘。
- Web 端不调用 LLM；「解读」tab 只生成提示词，需要用户自己粘到任意模型。
- 报告里的「综合解读」在 Web 请求中通常是占位，除非案例目录有 interpretation.md（CLI 跑法）。
- 没有账号、历史记录、收藏；刷新即丢。
- 塔罗牌义靠模型，脚本只保证抽牌可复现。
- 奇门/紫微的解释依赖模型对盘面的理解，脚本只保证排盘。

## 13. 故障排查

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

## 14. 交接确认

接手 agent 完成后请回报：

- 部署路径、运行用户、域名
- systemctl is-enabled ming 的结果
- /api/health 的返回
- 验收清单第 8 节的勾选结果
- 是否启用了 basic_auth / Access
- 备份目录位置与回滚命令

本机开发环境（仅供参考，不要照搬到服务器）：

- macOS + .venv + Python 3.14
- Edge headless 做页面冒烟
- 本地预览：http://127.0.0.1:8765
