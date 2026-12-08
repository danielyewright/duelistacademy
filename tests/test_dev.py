"""Real-process lifecycle checks for the development launcher (macOS/Linux)."""
import json
import os
from pathlib import Path
import signal
import socket
import subprocess
import sys
import tempfile
import time
import unittest
from urllib.error import URLError
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]


def available_port():
    with socket.socket() as probe:
        probe.bind(('127.0.0.1', 0))
        return probe.getsockname()[1]


def listening(port):
    with socket.socket() as probe:
        probe.settimeout(0.2)
        return probe.connect_ex(('127.0.0.1', port)) == 0


@unittest.skipIf(os.name == 'nt', 'POSIX process-group integration tests; Windows uses taskkill /T')
class DevLifecycleTests(unittest.TestCase):
    def setUp(self):
        self.web_port, self.api_port = available_port(), available_port()
        while self.api_port == self.web_port:
            self.api_port = available_port()
        self.output = tempfile.TemporaryFile(mode='w+')
        self.process = None
        self.groups = []

    def logs(self):
        self.output.flush()
        self.output.seek(0)
        return self.output.read()

    def launch(self):
        # Deliberately use a different cwd: dev.py must locate its own repo.
        self.process = subprocess.Popen(
            [sys.executable, str(ROOT / 'dev.py'), '--web-port', str(self.web_port), '--api-port', str(self.api_port)],
            cwd=tempfile.gettempdir(), stdout=self.output, stderr=subprocess.STDOUT,
            start_new_session=True,
        )

    def await_ready(self):
        deadline = time.monotonic() + 30
        while time.monotonic() < deadline:
            if self.process.poll() is not None:
                self.fail(self.logs())
            try:
                with urlopen(f'http://127.0.0.1:{self.web_port}/api/v1/health', timeout=0.3) as response:
                    if json.load(response)['service'] == 'duelist-academy-api':
                        self.groups = [pid for pid, _ in self.children()]
                        self.assertEqual(len(self.groups), 2, self.logs())
                        return
            except (OSError, URLError, ValueError):
                pass
            time.sleep(0.1)
        self.fail('Servers did not become ready.\n' + self.logs())

    def children(self):
        rows = subprocess.check_output(['ps', '-axo', 'pid=,ppid=,command='], text=True)
        result = []
        for row in rows.splitlines():
            pid, ppid, command = row.strip().split(None, 2)
            if int(ppid) == self.process.pid:
                result.append((int(pid), command))
        return result

    def assert_stopped(self):
        self.assertFalse(listening(self.web_port), self.logs())
        self.assertFalse(listening(self.api_port), self.logs())
        for group in self.groups:
            with self.assertRaises(ProcessLookupError, msg=f'Process group {group} survived shutdown'):
                os.killpg(group, 0)

    def tearDown(self):
        if self.process is not None and self.process.poll() is None:
            self.process.send_signal(signal.SIGTERM)
            try:
                self.process.wait(timeout=15)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait()
        for group in self.groups:
            try:
                os.killpg(group, signal.SIGKILL)
            except ProcessLookupError:
                pass
        self.output.close()

    def test_ctrl_c_stops_both_servers_and_reload_workers(self):
        self.launch()
        self.await_ready()
        self.process.send_signal(signal.SIGINT)
        self.assertEqual(self.process.wait(timeout=15), 0, self.logs())
        self.assert_stopped()

    def test_one_service_exit_stops_its_sibling(self):
        self.launch()
        self.await_ready()
        web_pid = next(pid for pid, command in self.children() if 'vite.js' in command)
        os.kill(web_pid, signal.SIGTERM)
        self.assertNotEqual(self.process.wait(timeout=15), 0, self.logs())
        self.assert_stopped()

    def test_busy_port_does_not_start_services_or_kill_existing_listener(self):
        with socket.socket() as occupied:
            occupied.bind(('127.0.0.1', self.web_port))
            occupied.listen()
            self.launch()
            self.assertEqual(self.process.wait(timeout=10), 1, self.logs())
            self.assertIn('unavailable', self.logs())
            self.assertTrue(listening(self.web_port))
            self.assertFalse(listening(self.api_port))


    def test_ctrl_c_leaves_external_database_listener_running(self):
        # A listener that the launcher did not create must survive shutdown.
        with socket.socket() as database:
            database.bind(('127.0.0.1', 0))
            database.listen()
            port = database.getsockname()[1]
            self.launch()
            self.await_ready()
            self.process.send_signal(signal.SIGINT)
            self.assertEqual(self.process.wait(timeout=15), 0, self.logs())
            self.assert_stopped()
            self.assertTrue(listening(port))


    def test_immediate_restart_reuses_the_same_ports(self):
        for _ in range(2):
            self.launch()
            self.await_ready()
            self.process.send_signal(signal.SIGINT)
            self.assertEqual(self.process.wait(timeout=15), 0, self.logs())
            self.assert_stopped()

    def test_preflight_accepts_recently_closed_connection(self):
        from dev import check_port
        with socket.socket() as server:
            server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            server.bind(('127.0.0.1', 0))
            port = server.getsockname()[1]
            server.listen()
            with socket.create_connection(('127.0.0.1', port)) as client:
                connection, _ = server.accept()
                connection.close()  # Server actively closes; its port enters TIME_WAIT.
                self.assertEqual(client.recv(1), b'')
        self.assertFalse(listening(port))
        check_port(port)
