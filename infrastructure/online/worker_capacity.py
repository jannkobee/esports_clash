"""How many matches a worker may simulate at once: what its container allows, not what the host machine has."""
import os
from pathlib import Path

CGROUP = Path('/sys/fs/cgroup')
# What a match process holds beyond its V8 heap.
OVERHEAD_MB = 64


def _read(path):
    try:
        return path.read_text().split()
    except OSError:
        return []


def allowed_cpus(host_cpus=None, cgroup=CGROUP):
    """Processors this container may use, as a fraction: its CPU quota, or every core of the host without one."""
    host = host_cpus or os.cpu_count() or 1
    quota = _read(cgroup / 'cpu.max')
    if len(quota) < 2:
        quota = _read(cgroup / 'cpu/cpu.cfs_quota_us')[:1] + _read(cgroup / 'cpu/cpu.cfs_period_us')[:1]
    try:
        allowed, period = float(quota[0]), float(quota[1])
    except (IndexError, ValueError):
        return float(host)
    return min(float(host), allowed / period) if allowed > 0 and period > 0 else float(host)


def allowed_memory_mb(cgroup=CGROUP):
    """Memory this container may use, or None without a limit."""
    for name in ('memory.max', 'memory/memory.limit_in_bytes'):
        try:
            limit = int(_read(cgroup / name)[0]) / 2**20
        except (IndexError, ValueError):
            continue
        # Version 1 reports an unlimited group as a number near the top of the address space.
        return limit if limit < 2**30 else None
    return None


def default_matches(heap_mb, host_cpus=None, cgroup=CGROUP):
    """One match a processor, and no more than fit in three quarters of the memory."""
    matches = int(allowed_cpus(host_cpus, cgroup))
    memory = allowed_memory_mb(cgroup)
    if memory is not None:
        matches = min(matches, int(memory * 0.75 / (heap_mb + OVERHEAD_MB)))
    return max(1, matches)
