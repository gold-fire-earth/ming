"""项目级配置读取。

配置只来自两处，按优先级从高到低：

1. 进程环境变量（systemd / CI / 临时调试）
2. 项目根目录的 ``config.env``（默认，可被 MING_CONFIG_FILE 覆盖）

不做缓存：文件不到 1 KB，每次请求重读，改完重启即生效。
不写回 os.environ，避免测试之间互相串味。
"""

from __future__ import annotations

import os
import re
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CONFIG_FILE = PROJECT_ROOT / "config.env"
CONFIG_FILE_KEY = "MING_CONFIG_FILE"
CONFIG_PREFIX = "MING_"

_KEY_RE = re.compile(r"^[A-Z][A-Z0-9_]*$")


def config_path() -> Path:
    """config.env 的位置；MING_CONFIG_FILE 可指向别处（测试用）。"""
    override = os.environ.get(CONFIG_FILE_KEY, "").strip()
    if override:
        return Path(override).expanduser()
    return DEFAULT_CONFIG_FILE


def read_config_file(path: Path | None = None) -> tuple[dict[str, str], list[str]]:
    """解析 KEY=VALUE 文件，返回 (键值, 错误列表)。

    规则：跳过空行与 # 注释；允许 export 前缀；值可带同种引号；
    不支行尾注释（避免把 key 里的 # 截断）。
    """
    target = path or config_path()
    values: dict[str, str] = {}
    errors: list[str] = []
    try:
        text = target.read_text(encoding="utf-8")
    except FileNotFoundError:
        return values, errors
    except OSError as exc:
        return values, [f"读取 {target.name} 失败：{exc.strerror or exc}"]

    for number, raw in enumerate(text.splitlines(), start=1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[len("export ") :].strip()
        key, separator, value = line.partition("=")
        key = key.strip()
        if not separator:
            errors.append(f"{target.name} 第 {number} 行缺少 =")
            continue
        if not _KEY_RE.match(key):
            errors.append(f"{target.name} 第 {number} 行键名不合法：{key[:32]}")
            continue
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
            value = value[1:-1]
        values[key] = value
    return values, errors


def load_env(path: Path | None = None) -> tuple[dict[str, str], str, list[str]]:
    """合并配置，返回 (键值, 来源, 错误)。

    来源取值：env（只有环境变量）/ file（只有文件）/ env+file / none。
    """
    file_values, errors = read_config_file(path)
    merged = dict(file_values)
    from_env = False
    for key, value in os.environ.items():
        if key.startswith(CONFIG_PREFIX) and key != CONFIG_FILE_KEY and value.strip():
            merged[key] = value.strip()
            from_env = True

    if from_env and file_values:
        source = "env+file"
    elif from_env:
        source = "env"
    elif file_values:
        source = "file"
    else:
        source = "none"
    return merged, source, errors
