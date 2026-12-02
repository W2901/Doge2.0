import { connect } from "cloudflare:sockets";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Handle WebSocket connections to /wisp/
    if (url.pathname.startsWith("/wisp/") && request.headers.get("Upgrade") === "websocket") {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);

      server.accept();
      handleWispSession(server);

      return new Response(null, { status: 101, webSocket: client });
    }

    // Serve all other files from the ./static directory
    return env.ASSETS.fetch(request);
  }
};

function handleWispSession(ws) {
  const streams = new Map();

  // Send initial Wisp v1 CONTINUE packet (type 0x03, streamId 0, buffer remaining = 127)
  const initPacket = new Uint8Array(9);
  const initView = new DataView(initPacket.buffer);
  initPacket[0] = 0x03;
  initView.setUint32(1, 0, true);
  initView.setUint32(5, 127, true);
  ws.send(initPacket);

  ws.addEventListener("message", async (event) => {
    const data = new Uint8Array(event.data);
    if (data.byteLength < 5) return;

    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const packetType = data[0];
    const streamId = view.getUint32(1, true);
    const payload = data.subarray(5);

    // 0x01: CONNECT (open a new TCP stream)
    if (packetType === 0x01 && payload.byteLength >= 3) {
      const payloadView = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
      const streamType = payload[0]; // 0x01 = TCP
      const port = payloadView.getUint16(1, true);
      const hostname = new TextDecoder().decode(payload.subarray(3));

      if (streamType !== 0x01) {
        sendClose(ws, streamId, 0x03);
        return;
      }

      try {
        const socket = connect({ hostname, port });
        const writer = socket.writable.getWriter();
        streams.set(streamId, { socket, writer });

        // Pipe incoming TCP data back to the Wisp WebSocket client
        (async () => {
          const reader = socket.readable.getReader();
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              const frame = new Uint8Array(5 + value.byteLength);
              frame[0] = 0x02; // DATA packet
              new DataView(frame.buffer).setUint32(1, streamId, true);
              frame.set(value, 5);
              ws.send(frame);
            }
          } catch (_) {
            // Stream closed or reset
          } finally {
            streams.delete(streamId);
            sendClose(ws, streamId, 0x02);
          }
        })();
      } catch (_) {
        sendClose(ws, streamId, 0x03);
      }
    }

    // 0x02: DATA (forward bytes to open TCP stream)
    else if (packetType === 0x02) {
      const entry = streams.get(streamId);
      if (entry) {
        try {
          await entry.writer.write(payload);
        } catch (_) {
          streams.delete(streamId);
          sendClose(ws, streamId, 0x03);
        }
      }
    }

    // 0x04: CLOSE (client closed stream)
    else if (packetType === 0x04) {
      const entry = streams.get(streamId);
      if (entry) {
        try {
          await entry.socket.close();
        } catch (_) {}
        streams.delete(streamId);
      }
    }
  });

  ws.addEventListener("close", () => {
    for (const [, entry] of streams) {
      try {
        entry.socket.close();
      } catch (_) {}
    }
    streams.clear();
  });
}

function sendClose(ws, streamId, reason) {
  if (ws.readyState !== 1) return;
  const packet = new Uint8Array(6);
  packet[0] = 0x04;
  new DataView(packet.buffer).setUint32(1, streamId, true);
  packet[5] = reason;
  ws.send(packet);
}
