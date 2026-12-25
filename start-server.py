#!/usr/bin/env python3
"""
光学仿真实验室 · 本地静态服务器启动脚本
特性：
- 零第三方依赖（仅 Python 标准库）
- 强制修正 Windows 下 ES Modules (.js/.mjs) MIME 类型，防止浏览器拒绝加载模块
- 禁用静态资源强缓存，修改代码后刷新即刻生效
- 端口被占用时自动顺延寻找可用端口，并自动打开默认浏览器
"""

from __future__ import annotations

import argparse
import functools
import http.server
import socket
import sys
import threading
import time
import webbrowser
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
DEFAULT_HOST = "0.0.0.0"
DEFAULT_PORT = 8000


class OpticsLabRequestHandler(http.server.SimpleHTTPRequestHandler):
    """带 ES Module MIME 修正与防缓存头的静态文件处理器。"""

    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".svg": "image/svg+xml",
        ".wasm": "application/wasm",
    }

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()


class ReusableThreadingHTTPServer(http.server.ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True


def find_available_port(host: str, start_port: int, max_tries: int = 20) -> int:
    for offset in range(max_tries):
        port = start_port + offset
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                sock.bind((host, port))
                return port
            except OSError:
                continue
    raise OSError(f"端口 {start_port}..{start_port + max_tries - 1} 均已被占用")


def get_lan_ip() -> str | None:
    """获取本机局域网 IPv4 地址（仅探测路由，不发送网络数据包）。"""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
            sock.connect(("8.8.8.8", 80))
            ip = sock.getsockname()[0]
            if ip and not ip.startswith("127."):
                return ip
    except OSError:
        pass
    try:
        ip = socket.gethostbyname(socket.gethostname())
        if ip and not ip.startswith("127."):
            return ip
    except OSError:
        pass
    return None


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="启动光学仿真实验室本地 HTTP 服务器")
    parser.add_argument("-p", "--port", type=int, default=DEFAULT_PORT, help=f"监听端口（默认 {DEFAULT_PORT}）")
    parser.add_argument("--host", default=DEFAULT_HOST, help=f"绑定地址（默认 {DEFAULT_HOST}，允许局域网访问）")
    parser.add_argument("--no-browser", action="store_true", help="启动后不自动打开浏览器")
    return parser.parse_args()


def main() -> int:
    args = parse_args()

    try:
        port = find_available_port(args.host, args.port)
    except OSError as exc:
        print(f"[错误] {exc}", file=sys.stderr)
        return 1

    handler = functools.partial(OpticsLabRequestHandler, directory=str(ROOT_DIR))
    server = ReusableThreadingHTTPServer((args.host, port), handler)
    is_wildcard = args.host in ("0.0.0.0", "::", "")
    local_url = f"http://127.0.0.1:{port}/" if is_wildcard else f"http://{args.host}:{port}/"
    lan_ip = get_lan_ip() if is_wildcard else None

    print("=" * 56)
    print("  光学仿真实验室 · 本地服务器已启动")
    print(f"  工作目录   : {ROOT_DIR}")
    print(f"  本机访问   : {local_url}")
    if lan_ip:
        print(f"  局域网访问 : http://{lan_ip}:{port}/")
    elif is_wildcard:
        print(f"  局域网访问 : http://<本机局域网IP>:{port}/")
    if port != args.port:
        print(f"  端口提示   : {args.port} 已被占用，已自动切换至 {port}")
    print("  停止服务   : 按 Ctrl + C")
    print("=" * 56)

    if not args.no_browser:
        def _open() -> None:
            time.sleep(0.4)
            webbrowser.open(local_url)
        threading.Thread(target=_open, daemon=True).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n正在关闭服务器...")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
