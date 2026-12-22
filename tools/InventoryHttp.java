// SPDX-License-Identifier: GPL-3.0-only
package io.github.elmalandro.cadre.libre.v16;

import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.CookieHandler;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.net.ssl.HttpsURLConnection;

/** Fixed, read-only inventory endpoints. No caller-supplied host, headers or credentials. */
final class InventoryHttp {
    private static final Pattern BTC = Pattern.compile(
            "inventory/btc/([13][1-9A-HJ-NP-Za-km-z]{25,34}|bc1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{11,87})/([1-9]|[1-5][0-9]|60)");
    private static final Pattern ETH = Pattern.compile(
            "inventory/eth/(0x[0-9A-Fa-f]{40})/(721|1155)(?:[?]next=([^\\r\\n]{1,4096}))?");
    private static final int CAP = 4 * 1024 * 1024;

    private InventoryHttp() {}

    // Keep an encodeURIComponent cursor opaque. Do not decode it into a second parameter.
    private static boolean validCursor(String s) {
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c >= 'A' && c <= 'Z' || c >= 'a' && c <= 'z' || c >= '0' && c <= '9'
                    || "-_.!~*'()".indexOf(c) >= 0) continue;
            if (c != '%' || i + 2 >= s.length()) return false;
            int a = Character.digit(s.charAt(++i),16);
            int b = Character.digit(s.charAt(++i),16);
            if (a < 2 || b < 0 || (a == 7 && b == 15)) return false;
        }
        return true;
    }

    static String endpoint(String path) {
        if (path == null || path.length() > 4200 || !path.matches("[!-~]+")) return null;
        Matcher m = BTC.matcher(path);
        if (m.matches()) {
            return "https://tokenscan.io/api/balances/" + m.group(1) + "/" + m.group(2) + "/100";
        }
        m = ETH.matcher(path);
        if (!m.matches()) return null;
        String next = m.group(3);
        if (next != null && !validCursor(next)) return null;
        return "https://api.routescan.io/v2/network/mainnet/evm/1/address/" + m.group(1)
                + "/erc" + m.group(2) + "-holdings?limit=100" + (next == null ? "" : "&next=" + next);
    }

    private static WebResourceResponse response(int status, InputStream bytes) {
        Map<String,String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        headers.put("X-Content-Type-Options", "nosniff");
        headers.put("Cross-Origin-Resource-Policy", "same-origin");
        headers.put("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; sandbox");
        return new WebResourceResponse("application/json", "UTF-8", status,
                status == 200 ? "OK" : "Inventory unavailable", headers, bytes);
    }

    private static WebResourceResponse error(int status) {
        return response(status, new ByteArrayInputStream(new byte[]{'{','}'}));
    }

    // Pass the bounded buffer directly to WebView instead of copying another 4 MiB.
    private static final class Buffer extends ByteArrayOutputStream {
        Buffer() { super(8192); }
        InputStream input() { return new ByteArrayInputStream(buf, 0, count); }
    }

    static WebResourceResponse open(String path) {
        String target = endpoint(path);
        if (target == null) return error(400);
        HttpsURLConnection c = null;
        try {
            // This app does not set a process cookie jar. Never silently inherit one.
            if (CookieHandler.getDefault() != null) return error(503);
            long start = System.nanoTime();
            c = (HttpsURLConnection) new URL(target).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setUseCaches(false);
            c.setConnectTimeout(5000);
            c.setReadTimeout(7000);
            c.setRequestMethod("GET");
            c.setRequestProperty("Accept", "application/json");
            c.setRequestProperty("Cache-Control", "no-store");
            int status = c.getResponseCode();
            if (status != 200) return error(status == 429 ? 429 : 502);
            if (c.getContentLength() > CAP) return error(413);
            Buffer body = new Buffer();
            try (InputStream input = c.getInputStream()) {
                byte[] chunk = new byte[8192];
                int n;
                while ((n = input.read(chunk)) != -1) {
                    if (System.nanoTime() - start > 12000000000L) return error(504);
                    if (n > CAP - body.size()) return error(413);
                    body.write(chunk, 0, n);
                }
            }
            return body.size() == 0 ? error(502) : response(200, body.input());
        } catch (SocketTimeoutException timeout) {
            return error(504);
        } catch (IOException | RuntimeException unavailable) {
            return error(502);
        } finally {
            if (c != null) c.disconnect();
        }
    }
}
