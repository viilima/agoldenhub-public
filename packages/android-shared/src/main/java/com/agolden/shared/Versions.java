package com.agolden.shared;

/** Version numbers. The twin of compareVersions in packages/types/src/versions.ts. */
public final class Versions {
    private Versions() { }

    /** -1, 0, 1 as version a is older, the same, newer than b ("v" in front is ignored; a missing part counts as 0). */
    public static int cmp(String a, String b) {
        String[] x = a.replaceFirst("^v", "").split("\\."), y = b.replaceFirst("^v", "").split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = i < x.length ? num(x[i]) : 0, q = i < y.length ? num(y[i]) : 0;
            if (p != q) return p > q ? 1 : -1;
        }
        return 0;
    }

    /** The leading digits of a version part ("3rc1" → 3); 0 when there are none or the number is too big. */
    private static int num(String s) {
        int value = 0;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c < '0' || c > '9') break;
            int digit = c - '0';
            if (value > (Integer.MAX_VALUE - digit) / 10) return 0;
            value = value * 10 + digit;
        }
        return value;
    }
}
