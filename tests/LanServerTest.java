// SPDX-License-Identifier: GPL-3.0-only
package io.github.elmalandro.cadre.libre.v16;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;

// In-memory HTTP checks: no device, socket listener or access to a real network.
public class LanServerTest {
    static final String HOST = "192.168.10.20:8901";
    static final String TOKEN = "0123456789abcdef0123456789abcdef0123456789abcdef";
    static final String BODY = "{\"op\":\"show\",\"id\":\"Été\"}";
    static int calls = 0;
    static final LanServer.Handler HANDLER = new LanServer.Handler() {
        public byte[] asset(String filename) { return filename.getBytes(StandardCharsets.UTF_8); }
        public String api(String body) {
            if (!body.equals(BODY)) throw new AssertionError("Unexpected body");
            calls++;
            return "{\"ok\":true}";
        }
    };
    static String request(String text, int expected) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        LanServer.serve(new ByteArrayInputStream(text.getBytes(StandardCharsets.UTF_8)), out, HOST,TOKEN,HANDLER);
        String s = out.toString("UTF-8");
        if (!s.startsWith("HTTP/1.1 "+expected+" ") || s.contains(TOKEN)
                || !s.contains("Cache-Control: no-store") || !s.contains("frame-ancestors 'none'"))
            throw new AssertionError("Bad response: expected "+expected);
        return s;
    }
    public static void main(String[] args) throws Exception {
        String get = "GET / HTTP/1.1\r\nHost: "+HOST+"\r\n\r\n";
        if (!request(get,200).endsWith("index.html")) throw new AssertionError();
        request(get.replace(" / "," /phone.js "),200);
        request(get.replace(" / "," /phone.css "),200);
        request(get.replace(" / "," /catalog.js "),404);
        request(get.replace(" / "," /api "),404);
        request(get.replace(" / "," /index.html?query "),404);
        request(get.replace(HOST,"different.invalid:8901"),403);
        String length = Integer.toString(BODY.getBytes(StandardCharsets.UTF_8).length);
        String post = "POST /api HTTP/1.1\r\nHost: "+HOST+"\r\nOrigin: http://"+HOST+
            "\r\nX-Cadre: "+TOKEN+"\r\nContent-Type: application/json\r\nContent-Length: "+length+"\r\n\r\n"+BODY;
        request(post,200);
        request(post.replace(TOKEN, "expired"),403);
        request(post.replace("\r\nX-Cadre: "+TOKEN,""),403);
        request(post.replace("http://"+HOST, "https://different.invalid"),403);
        request(post.replace("http://"+HOST, "null"),403);
        request(post.replace("Origin:", "Sec-Fetch-Site: cross-site\r\nOrigin:"),403);
        request(post.replace("Origin:", "Host: "+HOST+"\r\nOrigin:"),400);
        request(post.replace("Origin:", "Transfer-Encoding: chunked\r\nOrigin:"),400);
        request(post.replace("Length: "+length,"Length: 65537"),413);
        request(post.replace("application/json","text/plain"),415);
        if (calls!=1) throw new AssertionError("Requests reached handler");
        LanServer server = new LanServer(HANDLER);
        for (byte[] bytes : new byte[][]{{127,0,0,1},{0,0,0,0},{(byte)169,(byte)254,0,1},{(byte)192,0,2,1}}) {
            try { server.start(InetAddress.getByAddress(bytes)); throw new AssertionError("Invalid address"); }
            catch (IOException expected) {}
        }
        server.stop(); server.stop();
        System.out.println("OK: LAN HTTP, private addresses, auth, host, origin, UTF-8, bounds, asset isolation.");
    }
}
