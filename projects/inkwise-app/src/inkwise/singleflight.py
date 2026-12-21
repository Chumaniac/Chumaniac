"""Coalesce concurrent reads in one event loop without detached background work."""

import asyncio


class SingleFlight:
    def __init__(self):
        self.pending = {}

    async def run(self, key, read):
        future = self.pending.get(key)
        if future is not None:
            # A waiter leaving must not cancel another caller's request.
            return await asyncio.shield(future)
        self.pending[key] = future = asyncio.get_running_loop().create_future()
        try:
            result = await read()
            future.set_result(result)
            return result
        except asyncio.CancelledError:
            future.cancel()
            raise
        except BaseException as error:
            future.set_exception(error)
            future.exception()  # Consume even when there were no other waiters.
            raise
        finally:
            del self.pending[key]
