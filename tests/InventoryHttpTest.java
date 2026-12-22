// SPDX-License-Identifier: GPL-3.0-only
package io.github.elmalandro.cadre.libre.v16;

// Compile and run with android.jar on the classpath. No emulator or requests needed.
public final class InventoryHttpTest {
    private static void check(String path, String expected) {
        String actual = InventoryHttp.endpoint(path);
        if (expected == null ? actual != null : !expected.equals(actual))
            throw new AssertionError("Unexpected inventory endpoint for " + path);
    }
    public static void main(String[] args) {
        String addr = "1" + "A123456789" + "B123456789" + "C123456789";
        String btc = "inventory/btc/" + addr + "/";
        String tokenScan = "https://tokenscan.io/api/balances/";
        for (int page = 1; page <= 60; page++)
            check(btc + page, tokenScan + addr + "/" + page + "/100");
        String bech = "bc1q" + "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
        check("inventory/btc/" + bech + "/6", tokenScan + bech + "/6/100");
        for (String page : new String[]{"", "0", "01", "61", "-1", "1a", "1/100", "1?next=x", "1#x", "1\n"})
            check(btc + page, null);
        check(btc.replace('A', 'O') + "1", null);
        check("inventory/btc/bc1wrongb1111111111/1", null);
        check("inventory/btc/" + addr + "%2f/1", null);
        String owner = "0xABCDEF1234567890abcdef1234567890abcdef12";
        String eth = "inventory/eth/" + owner + "/";
        String route = "https://api.routescan.io/v2/network/mainnet/evm/1/address/" + owner + "/erc";
        String cursor = "x-_!.%2F%2b%3D%26foo%3D123%20%25";
        check(eth + "721", route + "721-holdings?limit=100");
        check(eth + "1155?next=" + cursor, route + "1155-holdings?limit=100&next=" + cursor);
        for (String bad : new String[]{"", "x#f", "x&next=1", "%", "%0", "%Q1", "%0D", "%0a", "%7f", "%00",
                "x+y", "x/y", "x?y", "x=y", "x y", "x\r\n", "%ＦＡ", "https://invalid.invalid/",
                new String(new char[4097]).replace('\0', 'a')})
            check(eth + "721?next=" + bad, null);
        for (String bad : new String[]{null, "", "https://invalid.invalid/", "../" + btc + "2",
                eth + "20", eth + "721/", eth + "1155?limit=101", eth + "721?next=x&limit=1",
                eth.replace(owner, owner + "0") + "721", eth.replace("0x", "0z") + "1155"})
            check(bad, null);
        System.out.println("OK inventory endpoints");
    }
}
