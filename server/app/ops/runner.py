"""Run the scheduler on its own, outside the web server (for example as a Render background worker or a cron job):
    python -m app.ops.runner          keep running, one pass every OPS_TICK_SECONDS
    python -m app.ops.runner --once   one pass, then exit (for an outside cron)
The same database locks and run keys stop it from clashing with a scheduler inside the web server."""
import asyncio
import sys

from ..db import init_db
from . import capture, core


async def main(once: bool) -> None:
    init_db()
    capture.install()
    if once:
        print(await core.tick("runner"))
        return
    await core.scheduler_loop(asyncio.Event())


if __name__ == "__main__":
    asyncio.run(main("--once" in sys.argv))
