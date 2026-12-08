"""Browser/API tests in a disposable database on the configured test server.

Requires explicit TEST_DATABASE_URL. Never provisions or controls PostgreSQL.
"""
import os
from pathlib import Path
import signal
import shutil
import socket
import subprocess
import sys
import time
from urllib.error import URLError
from urllib.request import urlopen
from uuid import uuid4

import psycopg
from psycopg import sql
from sqlalchemy.engine import make_url

ROOT=Path(__file__).resolve().parents[2]


def free_port():
    with socket.socket() as probe:
        probe.bind(('127.0.0.1',0))
        return probe.getsockname()[1]


def main():
    configured=os.environ.get('TEST_DATABASE_URL')
    if not configured:
        raise RuntimeError('Set TEST_DATABASE_URL for your existing development test server')
    base=make_url(configured)
    name='duelist_browser_'+uuid4().hex
    admin_url=base.set(drivername='postgresql',database='postgres').render_as_string(hide_password=False)
    with psycopg.connect(admin_url,autocommit=True) as connection:
        connection.execute(sql.SQL('CREATE DATABASE {}').format(sql.Identifier(name)))
    server=None
    env={**os.environ,'DATABASE_URL':base.set(database=name).render_as_string(hide_password=False)}
    web_port,api_port=free_port(),free_port()
    while api_port==web_port:api_port=free_port()
    origin=f'http://127.0.0.1:{web_port}'
    try:
        for command in ['migrate','seed']:
            subprocess.run([sys.executable,str(ROOT/'api/manage.py'),command],cwd=ROOT,env=env,check=True)
        kwargs={'creationflags':subprocess.CREATE_NEW_PROCESS_GROUP} if os.name=='nt' else {'start_new_session':True}
        server=subprocess.Popen([sys.executable,str(ROOT/'dev.py'),'--web-port',str(web_port),'--api-port',str(api_port),'--no-reload'],cwd=ROOT,env=env,**kwargs)
        deadline=time.monotonic()+30
        while time.monotonic()<deadline:
            if server.poll() is not None:raise RuntimeError('Development services exited before becoming ready')
            try:
                with urlopen(origin+'/api/v1/ready',timeout=0.5) as response:
                    if response.status==200:break
            except (OSError,URLError):pass
            time.sleep(0.1)
        else:raise RuntimeError('Development services did not become ready')
        node=shutil.which('node')
        return subprocess.run([node,str(ROOT/'web/node_modules/@playwright/test/cli.js'),'test',*sys.argv[1:]],cwd=ROOT/'web',env={**env,'DUELIST_LIVE_WEB_URL':origin}).returncode
    finally:
        if server is not None and server.poll() is None:
            server.send_signal(signal.CTRL_BREAK_EVENT if os.name=='nt' else signal.SIGINT)
            try:server.wait(timeout=15)
            except subprocess.TimeoutExpired:
                server.kill();server.wait()
        with psycopg.connect(admin_url,autocommit=True) as connection:
            connection.execute(sql.SQL('DROP DATABASE {} WITH (FORCE)').format(sql.Identifier(name)))


if __name__=='__main__':
    try:raise SystemExit(main())
    except (RuntimeError,psycopg.Error,subprocess.CalledProcessError):
        print('Browser checks failed. Check the configured development test server and service logs; credentials are not printed.',file=sys.stderr)
        raise SystemExit(1)
