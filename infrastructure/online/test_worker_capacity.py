"""A worker's match limit follows its container: python -m unittest infrastructure/online/test_worker_capacity.py"""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from worker_capacity import allowed_cpus, allowed_memory_mb, default_matches  # noqa: E402


class WorkerCapacity(unittest.TestCase):
    def group(self, **files):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        root = Path(folder.name)
        for name, text in files.items():
            path = root / name.replace('__', '/').replace('_dot_', '.')
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text)
        return root

    def test_the_development_container_runs_two_matches_not_twelve(self):
        # Two processors and 3 GB on a twelve-thread machine: it used to start twelve and run out of both.
        group = self.group(cpu_dot_max='200000 100000\n', memory_dot_max=f'{3 * 2**30}\n')
        self.assertEqual(allowed_cpus(12, group), 2)
        self.assertEqual(default_matches(192, 12, group), 2)

    def test_memory_can_be_the_tighter_limit(self):
        group = self.group(cpu_dot_max='800000 100000', memory_dot_max=str(1024 * 2**20))
        self.assertEqual(default_matches(192, 12, group), 3)

    def test_without_limits_it_uses_the_machine(self):
        group = self.group(cpu_dot_max='max 100000', memory_dot_max='max')
        self.assertEqual(allowed_cpus(12, group), 12)
        self.assertIsNone(allowed_memory_mb(group))
        self.assertEqual(default_matches(192, 12, group), 12)
        self.assertEqual(default_matches(192, 12, self.group()), 12)

    def test_version_one_groups(self):
        group = self.group(**{'cpu__cpu_dot_cfs_quota_us': '250000', 'cpu__cpu_dot_cfs_period_us': '100000',
                              'memory__memory_dot_limit_in_bytes': str(2 * 2**30)})
        self.assertEqual(allowed_cpus(12, group), 2.5)
        self.assertEqual(default_matches(192, 12, group), 2)
        unlimited = self.group(**{'cpu__cpu_dot_cfs_quota_us': '-1', 'cpu__cpu_dot_cfs_period_us': '100000',
                                  'memory__memory_dot_limit_in_bytes': '9223372036854771712'})
        self.assertEqual(default_matches(192, 12, unlimited), 12)

    def test_there_is_always_room_for_one(self):
        self.assertEqual(default_matches(192, 12, self.group(cpu_dot_max='50000 100000', memory_dot_max=str(64 * 2**20))), 1)
        self.assertEqual(default_matches(192, 12, self.group(cpu_dot_max='nonsense', memory_dot_max='')), 12)

    def test_match_worker_starts_vite_lazily_only_for_browser_workers(self):
        source = (Path(__file__).resolve().parent / 'server.py').read_text(encoding='utf-8')
        main_body = source.split('async def main():', 1)[1]
        self.assertNotIn('vite.js', main_body, 'main() must not eagerly spawn a Vite dev server for FPS workers')
        self.assertIn('def ensure_vite():', source)
        self.assertIn('ensure_vite()', source.split('def start_worker(', 1)[1].split('def sweep_replays(', 1)[0])


if __name__ == '__main__':
    unittest.main()
