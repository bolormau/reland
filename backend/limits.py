"""A small rate limit for the routes that call Gemini (/ask, /explain), so one caller cannot use up the free quota.

It counts in memory, per server instance: enough to stop one script hammering the API during a demo, with no
database. A Vercel instance serves many requests in turn, but several instances do not share counts.
"""
import time
from collections import defaultdict, deque

# (requests, seconds) per caller, and for all callers together on one instance
PER_CALLER = [(30, 60), (300, 24 * 3600)]  # high enough that a demo room on one address is not stopped
ALL = (300, 3600)

_seen: dict[str, deque] = defaultdict(deque)
_all: deque = deque()


def _full(times: deque, limit: int, window: int, now: float) -> bool:
    return sum(1 for t in times if now - t < window) >= limit


def allow(caller: str, now: float | None = None) -> bool:
    """True and counted if the caller may call Gemini now; False if a limit is reached."""
    now = time.time() if now is None else now
    times = _seen[caller]
    longest = max(w for _, w in PER_CALLER)
    while times and now - times[0] >= longest:
        times.popleft()
    while _all and now - _all[0] >= ALL[1]:
        _all.popleft()
    if any(_full(times, n, w, now) for n, w in PER_CALLER) or len(_all) >= ALL[0]:
        return False
    times.append(now)
    _all.append(now)
    return True


def caller(headers, host: str | None) -> str:
    """The first address in x-forwarded-for (set by Vercel), else the direct client."""
    forwarded = headers.get("x-forwarded-for", "")
    return forwarded.split(",")[0].strip() or headers.get("x-real-ip", "") or host or "unknown"


def reset() -> None:
    _seen.clear()
    _all.clear()
