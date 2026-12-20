// SPDX-License-Identifier: GPL-3.0-only
package io.github.elmalandro.cadre.libre.v16;

import java.io.*;
import java.net.*;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.*;
import java.util.concurrent.*;

/**
 * Ephemeral HTTP control channel for a trusted private network. The fragment
 * is read by the phone, never sent in the URL. HTTP does not provide secrecy
 * from local network observers. Stop the listener when the TV leaves the app.
 */
public final class LanServer {
    public interface Handler {
        byte[] asset(String filename) throws Exception;
        String api(String body) throws Exception;
    }

    private final Handler handler;
    private Session current;

    public LanServer(Handler handler) {
        if (handler == null) throw new IllegalArgumentException();
        this.handler = handler;
    }

    public synchronized String start(InetAddress addr) throws IOException {
        stop();
        if (!privateIPv4(addr)) throw new IOException("Réseau local IPv4 requis.");
        Session s = new Session(addr, handler);
        current = s;
        Thread listener = new Thread(s, "Cadre-LAN");
        listener.setDaemon(true);
        listener.start();
        return "http://" + s.host + "/#" + s.token;
    }

    public synchronized void stop() {
        if (current != null) current.shutdown();
        current = null;
    }

    private static boolean privateIPv4(InetAddress a) {
        if (!(a instanceof Inet4Address)) return false;
        byte[] b = a.getAddress();
        int x = b[0] & 255, y = b[1] & 255;
        return x == 10 || (x == 172 && y >= 16 && y <= 31) || (x == 192 && y == 168);
    }

    private static String newToken() {
        byte[] bytes = new byte[24];
        new SecureRandom().nextBytes(bytes);
        String digits = "0123456789abcdef";
        StringBuilder s = new StringBuilder(48);
        for (byte b : bytes) s.append(digits.charAt((b & 255) >>> 4)).append(digits.charAt(b & 15));
        return s.toString();
    }

    private static void close(Closeable socket) {
        try { socket.close(); } catch (IOException ignored) {}
    }

    private static final class Session implements Runnable {
        final String host, token = newToken();
        final Handler handler;
        final ServerSocket server = new ServerSocket();
        final Set<Socket> clients = new HashSet<>();
        final ThreadPoolExecutor workers = new ThreadPoolExecutor(4, 4, 0, TimeUnit.MILLISECONDS,
                new ArrayBlockingQueue<Runnable>(8));
        final ScheduledThreadPoolExecutor deadline = new ScheduledThreadPoolExecutor(1);
        volatile boolean stopped;

        Session(InetAddress addr, Handler handler) throws IOException {
            this.handler = handler;
            deadline.setRemoveOnCancelPolicy(true);
            try {
                server.bind(new InetSocketAddress(addr, 0), 12);
            } catch (IOException | RuntimeException e) {
                shutdown();
                throw e;
            }
            host = addr.getHostAddress() + ":" + server.getLocalPort();
        }

        public void run() {
            try {
                while (!stopped) accept(server.accept());
            } catch (IOException ignored) {
                // In particular, closing server interrupts a blocking accept().
            } finally { shutdown(); }
        }

        private synchronized void accept(final Socket socket) {
            if (stopped || !privateIPv4(socket.getInetAddress())) { close(socket); return; }
            clients.add(socket);
            final FutureTask<Void> task = new FutureTask<Void>(new Callable<Void>() {
                public Void call() throws Exception {
                    socket.setSoTimeout(5000);
                    serve(socket.getInputStream(), socket.getOutputStream(), host, token, handler);
                    return null;
                }
            }) {
                protected void done() { release(socket); }
            };
            // Wall-clock cap also covers slow uploads, queued work and stalled writes.
            final ScheduledFuture<?> timer = deadline.schedule(new Runnable() {
                public void run() { task.cancel(true); }
            }, 20, TimeUnit.SECONDS);
            try {
                workers.execute(new Runnable() {
                    public void run() {
                        try { task.run(); } finally { timer.cancel(false); }
                    }
                });
            } catch (RejectedExecutionException full) {
                timer.cancel(false);
                task.cancel(false);
            }
        }

        private synchronized void release(Socket socket) {
            clients.remove(socket);
            close(socket);
        }

        synchronized void shutdown() {
            if (stopped) return;
            stopped = true;
            close(server);
            for (Socket s : clients) close(s);
            clients.clear();
            workers.shutdownNow();
            deadline.shutdownNow();
        }
    }

    private static final String JSON = "application/json; charset=utf-8";
    private static final String POLICY =
            "Connection: close\r\nCache-Control: no-store, private\r\nReferrer-Policy: no-referrer\r\n" +
            "X-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\n" +
            "Cross-Origin-Resource-Policy: same-origin\r\n" +
            "Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; " +
            "connect-src 'self'; img-src data:; frame-ancestors 'none'; form-action 'none'; base-uri 'none'\r\n";

    private static void send(OutputStream out, String status, String mime, byte[] body) throws IOException {
        String headers = "HTTP/1.1 " + status + "\r\n" + POLICY + "Content-Type: " + mime +
                "\r\nContent-Length: " + body.length + "\r\n\r\n";
        out.write(headers.getBytes(StandardCharsets.US_ASCII));
        out.write(body);
        out.flush();
    }

    private static void fail(OutputStream out, String status) throws IOException {
        String msg = status.startsWith("403") ? "Session refusée. Scanne à nouveau le QR code."
                : "Demande non traitée.";
        send(out, status, JSON, ("{\"ok\":false,\"error\":\"" + msg + "\"}").getBytes(StandardCharsets.UTF_8));
    }

    // One HTTP/1.1 request per socket. No redirects, cookies, chunked bodies or file paths.
    static void serve(InputStream stream, OutputStream out, String host, String token, Handler handler)
            throws IOException {
        BufferedInputStream in = new BufferedInputStream(stream);
        StringBuilder raw = new StringBuilder();
        while (raw.length() < 16384) {
            int c = in.read();
            if (c < 0) return;
            if ((c < 32 && c != 10 && c != 13 && c != 9) || c == 127) {
                fail(out, "400 Bad Request"); return;
            }
            raw.append((char)c);
            int n = raw.length();
            if (c == 10 && n >= 4 && raw.substring(n-4).equals("\r\n\r\n")) break;
        }
        if (raw.length() >= 16384) { fail(out, "431 Request Header Fields Too Large"); return; }
        String[] lines = raw.toString().split("\r\n");
        if (lines.length < 2 || lines.length > 100) { fail(out, "400 Bad Request"); return; }
        Map<String,String> headers = new HashMap<>();
        for (int i=1; i<lines.length; i++) {
            String line = lines[i];
            int colon = line.indexOf(':');
            if (colon < 1 || line.indexOf('\r') >= 0 || line.indexOf('\n') >= 0) {
                fail(out, "400 Bad Request"); return;
            }
            String name = line.substring(0,colon).toLowerCase(Locale.US);
            if (!name.matches("[a-z0-9_-]+") || headers.put(name,line.substring(colon+1).trim()) != null) {
                fail(out, "400 Bad Request"); return;
            }
        }
        String origin = headers.get("origin");
        if (!host.equals(headers.get("host")) || (origin != null && !origin.equals("http://" + host))) {
            fail(out,"403 Forbidden"); return;
        }
        if (headers.containsKey("transfer-encoding") || headers.containsKey("expect")
                || headers.containsKey("content-encoding")) {
            fail(out, "400 Bad Request"); return;
        }
        String mime, filename;
        switch (lines[0]) {
            case "GET / HTTP/1.1":
            case "GET /index.html HTTP/1.1": filename = "index.html"; mime = "text/html"; break;
            case "GET /phone.css HTTP/1.1": filename = "phone.css"; mime = "text/css"; break;
            case "GET /phone.js HTTP/1.1": filename = "phone.js"; mime = "application/javascript"; break;
            case "POST /api HTTP/1.1": api(in,out,headers,token,handler); return;
            default: fail(out, "404 Not Found"); return;
        }
        if (headers.containsKey("content-length") && !"0".equals(headers.get("content-length"))) {
            fail(out,"400 Bad Request"); return;
        }
        byte[] asset;
        try { asset = handler.asset(filename); }
        catch (Exception e) { fail(out,"500 Internal Server Error"); return; }
        send(out,"200 OK",mime+"; charset=utf-8",asset);
    }

    private static void api(InputStream in, OutputStream out, Map<String,String> h,
                            String token, Handler handler) throws IOException {
        String key = h.get("x-cadre"), site = h.get("sec-fetch-site");
        if (key == null || !MessageDigest.isEqual(token.getBytes(StandardCharsets.US_ASCII),
                key.getBytes(StandardCharsets.US_ASCII)) || (site != null && !site.equals("same-origin"))) {
            fail(out, "403 Forbidden"); return;
        }
        String type = h.get("content-type"), len = h.get("content-length");
        if (type == null || !type.toLowerCase(Locale.US).matches("application/json(; *charset=utf-8)?")) {
            fail(out,"415 Unsupported Media Type"); return;
        }
        if (len == null || !len.matches("[1-9][0-9]{0,4}") || Integer.parseInt(len)>65536) {
            fail(out,"413 Payload Too Large"); return;
        }
        byte[] body = new byte[Integer.parseInt(len)];
        new DataInputStream(in).readFully(body);
        String reply;
        try {
            String text = StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(body)).toString();
            if (Thread.currentThread().isInterrupted()) return;
            reply = handler.api(text);
        } catch (Exception e) { fail(out,"503 Service Unavailable"); return; }
        if (reply == null) { fail(out,"503 Service Unavailable"); return; }
        send(out,"200 OK",JSON,reply.getBytes(StandardCharsets.UTF_8));
    }
}
