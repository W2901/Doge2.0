import { connect } from "cloudflare:sockets";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/wisp/") && request.headers.get("Upgrade") === "websocket") {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);

      server.accept();
      handleWispSession(server);

      return new Response(null, { status: 101, webSocket: client });
    }

    return env.ASSETS.fetch(request);
  }
};

function sendContinue(ws, streamId, bufferRemaining = 127) {
  if (ws.readyState !== 1) return;
  const packet = new Uint8Array(9);
  const view = new DataView(packet.buffer);
  packet[0] = 0x03; // CONTINUE
  view.setUint32(1, streamId, true);
  view.setUint32(5, bufferRemaining, true);
  ws.send(packet);
}

function sendClose(ws, streamId, reason) {
  if (ws.readyState !== 1) return;
  const packet = new Uint8Array(6);
  packet[0] = 0x04; // CLOSE
  new DataView(packet.buffer).setUint32(1, streamId, true);
  packet[5] = reason;
  ws.send(packet);
}

function handleWispSession(ws) {
  const streams = new Map();

  // Initial session-level CONTINUE
  sendContinue(ws, 0, 127);

  ws.addEventListener("message", async (event) => {
    const data = new Uint8Array(event.data);
    if (data.byteLength < 5) return;

    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const packetType = data[0];
    const streamId = view.getUint32(1, true);
    const payload = data.subarray(5);

    // 0x01: CONNECT
    if (packetType === 0x01 && payload.byteLength >= 3) {
      const payloadView = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
      const streamType = payload[0];
      const port = payloadView.getUint16(1, true);
      const hostname = new TextDecoder().decode(payload.subarray(3));

      if (streamType !== 0x01) {
        sendClose(ws, streamId, 0x03);
        return;
      }

      try {
        const socket = connect({ hostname, port });
        const writer = socket.writable.getWriter();
        streams.set(streamId, { socket, writer, unacked: 0 });
        sendContinue(ws, streamId, 127);

        (async () => {
          const reader = socket.readable.getReader();
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              const frame = new Uint8Array(5 + value.byteLength);
              frame[0] = 0x02; // DATA
              new DataView(frame.buffer).setUint32(1, streamId, true);
              frame.set(value, 5);
              ws.send(frame);
            }
          } catch (_) {
            // Stream ended
          } finally {
            streams.delete(streamId);
            sendClose(ws, streamId, 0x02);
          }
        })();
      } catch (_) {
        sendClose(ws, streamId, 0x03);
      }
    }

    // 0x02: DATA
    else if (packetType === 0x02) {
      const entry = streams.get(streamId);
      if (entry) {
        try {
          await entry.writer.write(payload);
          entry.unacked++;
          if (entry.unacked >= 32) {
            entry.unacked = 0;
            sendContinue(ws, streamId, 127);
          }
        } catch (_) {
          streams.delete(streamId);
          sendClose(ws, streamId, 0x03);
        }
      }
    }

    // 0x04: CLOSE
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
