import net from "node:net";
import tls from "node:tls";

export interface SmtpMessage {
  host: string;
  port: number;
  username: string;
  password: string;
  from: string;
  fromName?: string;
  to: string;
  subject: string;
  html: string;
  text: string;
}

function encodeHeaderWord(value: string): string {
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

function dotStuff(body: string): string {
  return body.replace(/\r?\n/g, "\r\n").replace(/(^|\r\n)\./g, "$1..");
}

function readSmtpResponse(
  socket: net.Socket | tls.TLSSocket
): Promise<{ code: number; lines: string[] }> {
  return new Promise((resolve, reject) => {
    let buffer = "";
    const lines: string[] = [];

    const onData = (chunk: Buffer) => {
      buffer += chunk.toString("utf8");
      let newlineIdx = buffer.indexOf("\n");
      while (newlineIdx !== -1) {
        const line = buffer.slice(0, newlineIdx).replace(/\r$/, "");
        buffer = buffer.slice(newlineIdx + 1);
        lines.push(line);
        if (/^\d{3} /.test(line)) {
          cleanup();
          resolve({ code: Number(line.slice(0, 3)), lines });
          return;
        }
        newlineIdx = buffer.indexOf("\n");
      }
    };

    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };

    const onClose = () => {
      cleanup();
      reject(new Error("SMTP connection closed unexpectedly."));
    };

    const cleanup = () => {
      socket.off("data", onData);
      socket.off("error", onError);
      socket.off("close", onClose);
    };

    socket.on("data", onData);
    socket.on("error", onError);
    socket.on("close", onClose);
  });
}

async function sendCommand(
  socket: net.Socket | tls.TLSSocket,
  command: string,
  expectedCodes: number[]
) {
  socket.write(`${command}\r\n`);
  const res = await readSmtpResponse(socket);
  if (!expectedCodes.includes(res.code)) {
    throw new Error(`SMTP error ${res.code}`);
  }
  return res;
}

/**
 * Minimal zero-dependency STARTTLS SMTP sender for Amazon SES (port 587).
 */
export async function sendSmtpMail(msg: SmtpMessage): Promise<void> {
  const plainSocket = net.createConnection({ host: msg.host, port: msg.port });
  let tlsSocket: tls.TLSSocket | undefined;
  plainSocket.setTimeout(10_000, () => {
    plainSocket.destroy(new Error("SMTP connection timed out."));
  });

  try {
    await new Promise<void>((resolve, reject) => {
      plainSocket.once("connect", () => resolve());
      plainSocket.once("error", reject);
    });

    const greeting = await readSmtpResponse(plainSocket);
    if (greeting.code !== 220) {
      throw new Error(`SMTP greeting error ${greeting.code}`);
    }

    await sendCommand(plainSocket, "EHLO goodturncampus.me", [250]);
    await sendCommand(plainSocket, "STARTTLS", [220]);

    tlsSocket = tls.connect({
      socket: plainSocket,
      servername: msg.host,
      minVersion: "TLSv1.2",
    });
    tlsSocket.setTimeout(10_000, () => {
      tlsSocket?.destroy(new Error("SMTP TLS timed out."));
    });

    await new Promise<void>((resolve, reject) => {
      tlsSocket!.once("secureConnect", () => resolve());
      tlsSocket!.once("error", reject);
    });

    await sendCommand(tlsSocket, "EHLO goodturncampus.me", [250]);
    await sendCommand(tlsSocket, "AUTH LOGIN", [334]);
    await sendCommand(
      tlsSocket,
      Buffer.from(msg.username, "utf8").toString("base64"),
      [334]
    );
    await sendCommand(
      tlsSocket,
      Buffer.from(msg.password, "utf8").toString("base64"),
      [235]
    );
    await sendCommand(tlsSocket, `MAIL FROM:<${msg.from}>`, [250]);
    await sendCommand(tlsSocket, `RCPT TO:<${msg.to}>`, [250, 251]);
    await sendCommand(tlsSocket, "DATA", [354]);

    const boundary = `gt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const fromHeader = msg.fromName
      ? `"${msg.fromName.replace(/["\r\n]/g, "")}" <${msg.from}>`
      : msg.from;

    const mimeLines = [
      `From: ${fromHeader}`,
      `To: <${msg.to}>`,
      `Subject: ${encodeHeaderWord(msg.subject)}`,
      `Date: ${new Date().toUTCString()}`,
      `MIME-Version: 1.0`,
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      ``,
      `--${boundary}`,
      `Content-Type: text/plain; charset=UTF-8`,
      `Content-Transfer-Encoding: 8bit`,
      ``,
      dotStuff(msg.text),
      ``,
      `--${boundary}`,
      `Content-Type: text/html; charset=UTF-8`,
      `Content-Transfer-Encoding: 8bit`,
      ``,
      dotStuff(msg.html),
      ``,
      `--${boundary}--`,
      `.`,
    ].join("\r\n");

    await sendCommand(tlsSocket, mimeLines, [250]);
    await sendCommand(tlsSocket, "QUIT", [221]).catch(() => undefined);
  } finally {
    tlsSocket?.destroy();
    plainSocket.destroy();
  }
}
