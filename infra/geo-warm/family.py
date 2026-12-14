"""SOCKS5 front that forces IPv4 or IPv6 on the exit node.

The browser asks for a host name; we resolve it to the wanted family here and pass
the bare address to the `ssh -D` tunnel, so the node cannot pick the other family.
Usage: family.py <4|6> <listen_port> <upstream_socks_port>
"""
import asyncio
import socket
import sys

FAMILY = socket.AF_INET if sys.argv[1] == "4" else socket.AF_INET6
LISTEN, UPSTREAM = int(sys.argv[2]), int(sys.argv[3])


async def pipe(r, w):
    try:
        while data := await r.read(65536):
            w.write(data)
            await w.drain()
    except OSError:
        pass
    finally:
        w.close()


async def handle(cr, cw):
    ur = uw = None
    try:
        await cr.readexactly((await cr.readexactly(2))[1])  # greeting
        cw.write(b"\x05\x00")
        _, cmd, _, atyp = await cr.readexactly(4)
        if cmd != 1 or atyp != 3:  # only CONNECT by name: literals would dodge the family
            raise OSError("unsupported")
        host = (await cr.readexactly((await cr.readexactly(1))[0])).decode()
        port = await cr.readexactly(2)
        info = await asyncio.get_running_loop().getaddrinfo(
            host, None, family=FAMILY, type=socket.SOCK_STREAM)
        addr = socket.inet_pton(FAMILY, info[0][4][0])
        ur, uw = await asyncio.open_connection("127.0.0.1", UPSTREAM)
        uw.write(b"\x05\x01\x00")
        await ur.readexactly(2)
        uw.write(b"\x05\x01\x00" + (b"\x01" if FAMILY == socket.AF_INET else b"\x04") + addr + port)
        reply = await ur.readexactly(4)
        await ur.readexactly(6 if reply[3] == 1 else 18)
        if reply[1] != 0:
            raise OSError("upstream refused")
        cw.write(b"\x05\x00\x00\x01\x00\x00\x00\x00\x00\x00")
        await asyncio.gather(pipe(cr, uw), pipe(ur, cw))
    except (OSError, asyncio.IncompleteReadError):
        cw.close()
        if uw:
            uw.close()


async def main():
    async with await asyncio.start_server(handle, "127.0.0.1", LISTEN) as server:
        await server.serve_forever()


asyncio.run(main())
