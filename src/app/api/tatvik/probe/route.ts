import { NextResponse } from "next/server";
import net from "node:net";

function checkTcpPort(port: number, host = "127.0.0.1", timeoutMs = 150): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;

    const done = (result: boolean) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    };

    socket.setTimeout(timeoutMs);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
    socket.connect(port, host);
  });
}

export async function GET() {
  const ports = Array.from({ length: 21 }, (_, idx) => 11100 + idx);
  const results = await Promise.all(
    ports.map(async (port) => ({ port, open: await checkTcpPort(port) }))
  );
  const openPorts = results.filter((r) => r.open).map((r) => r.port);

  return NextResponse.json({ openPorts });
}

