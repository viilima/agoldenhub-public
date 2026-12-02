package com.agolden.goldenspecs;

import android.app.ActivityManager;
import android.app.UiModeManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.FeatureInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.hardware.Sensor;
import android.hardware.SensorManager;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.hardware.display.DisplayManager;
import android.media.AudioDeviceInfo;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.MediaCodecInfo;
import android.media.MediaCodecList;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.opengl.EGL14;
import android.opengl.EGLConfig;
import android.opengl.EGLContext;
import android.opengl.EGLDisplay;
import android.opengl.EGLSurface;
import android.opengl.GLES20;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Environment;
import android.os.StatFs;
import android.os.SystemClock;
import android.os.storage.StorageManager;
import android.os.storage.StorageVolume;
import android.provider.Settings;
import android.util.DisplayMetrics;
import android.util.Size;
import android.util.SizeF;
import android.view.Display;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileReader;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

/*
 * The `scan` call (host-bridge.md): reads this phone / tablet / TV's hardware into the report the page shows, the wire
 * shape `WireReport` in apps/golden-specs/svelte-app/src/lib/contract/report.ts, the same JSON the desktop collector sends:
 * {device:{name,kind,os,maker,model}, sections:[{id,title,icon,items:[{name,vendor,lvl,fields:[[label,value,lvl]]}]}]}
 * lvl 1 = General, 2 = Detailed, 3 = Highly detailed; `icon` is one of ICON_NAMES there. Every section is in its own
 * try, so one failure never stops the report. No serial numbers, no MAC addresses: nothing here reads them.
 * Runs on a background thread (MainActivity's pool), never the UI thread: the GPU probe, the codec list and the root
 * shell (up to 8 s) take a while.
 * Ported from the released aGoldenSpecs's Specs.java (github.com/SirGoldenTaco/agoldenspecs-public,
 * android/…/Specs.java); the readings and their words are the same. Fixed: a missing Wi-Fi service no longer drops the
 * whole Connectivity section, the Device section is in its own try like the others, the root shell's output is read as
 * UTF-8 and its watchdog no longer outlives it.
 */
final class Specs {
    private final Context ctx;
    private final JSONArray sections = new JSONArray();
    private final boolean tv;

    private Specs(Context c) {
        ctx = c;
        boolean isTv = false;
        try {
            UiModeManager ui = (UiModeManager) c.getSystemService(Context.UI_MODE_SERVICE);
            isTv = ui != null && ui.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION;
        } catch (Exception ignored) {
        }
        tv = isTv || c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_LEANBACK);
    }

    static JSONObject collect(Context c) throws Exception {
        return new Specs(c).run();
    }

    /* ------------------------------------------------------------------ helpers */
    private static final class Item {
        final String name, vendor;
        final int lvl;
        final JSONArray fields = new JSONArray();

        Item(String name, String vendor, int lvl) {
            this.name = name == null || name.trim().isEmpty() ? "Unknown" : name.trim();
            this.vendor = vendor == null ? "" : vendor.trim();
            this.lvl = lvl;
        }

        Item f(String label, Object value, int lvl) {
            if (value == null) return this;
            String v = String.valueOf(value).trim();
            if (v.isEmpty() || v.equals("unknown") || v.equals("0")) return this;
            fields.put(new JSONArray().put(label).put(v).put(lvl));
            return this;
        }

        JSONObject json() throws Exception {
            return new JSONObject().put("name", name).put("vendor", vendor).put("lvl", lvl).put("fields", fields);
        }
    }

    private void add(String id, String title, String icon, List<Item> items) {
        try {
            JSONArray a = new JSONArray();
            for (Item i : items) if (i != null) a.put(i.json());
            if (a.length() > 0) sections.put(new JSONObject().put("id", id).put("title", title).put("icon", icon).put("items", a));
        } catch (Exception ignored) {
        }
    }

    private static List<Item> one(Item i) {
        List<Item> l = new ArrayList<>();
        l.add(i);
        return l;
    }

    private static String gb(long bytes) {
        double g = bytes / 1073741824.0;
        return (g >= 10 ? String.valueOf(Math.round(g)) : String.format(Locale.US, "%.1f", g)) + " GB";
    }

    /** Storage the way it's sold (decimal): 128 GB, 1 TB. */
    private static String disk(long bytes) {
        double g = bytes / 1e9;
        int[] sizes = {8, 16, 32, 64, 128, 256, 512, 1024, 2048};
        for (int s : sizes) if (g <= s * 1.0) return s >= 1024 ? (s / 1024) + " TB" : s + " GB";
        return Math.round(g) + " GB";
    }

    private static String readFile(String path) {
        try (BufferedReader r = new BufferedReader(new FileReader(path))) {
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = r.readLine()) != null) sb.append(line).append('\n');
            return sb.toString().trim();
        } catch (Exception e) {
            return "";
        }
    }

    private static String cap(String s) {
        if (s == null || s.isEmpty()) return "";
        return s.substring(0, 1).toUpperCase(Locale.US) + s.substring(1);
    }

    private static String prop(String key) {
        try {
            Class<?> sp = Class.forName("android.os.SystemProperties");
            return String.valueOf(sp.getMethod("get", String.class).invoke(null, key)).trim();
        } catch (Exception e) {
            return "";
        }
    }

    /* ------------------------------------------------------------------ the report */
    private JSONObject run() throws Exception {
        String maker = cap(Build.MANUFACTURER);
        String model = Build.MODEL;
        String product = model.toLowerCase(Locale.US).startsWith(Build.MANUFACTURER.toLowerCase(Locale.US)) ? model : maker + " " + model;
        String name = null;
        try {
            name = Settings.Global.getString(ctx.getContentResolver(), Settings.Global.DEVICE_NAME);
        } catch (Exception ignored) {
        }
        if (name == null || name.trim().isEmpty()) name = product;
        boolean tablet = !tv && (ctx.getResources().getConfiguration().screenLayout & Configuration.SCREENLAYOUT_SIZE_MASK) >= Configuration.SCREENLAYOUT_SIZE_LARGE;
        String kind = tv ? "Android TV" : tablet ? "Android tablet" : "Android phone";
        String os = "Android " + Build.VERSION.RELEASE;

        try { device(product, maker); } catch (Exception ignored) { }
        try { cpu(); } catch (Exception ignored) { }
        try { gpu(); } catch (Exception ignored) { }
        try { memory(); } catch (Exception ignored) { }
        try { storage(); } catch (Exception ignored) { }
        try { display(); } catch (Exception ignored) { }
        try { battery(); } catch (Exception ignored) { }
        try { cameras(); } catch (Exception ignored) { }
        try { network(); } catch (Exception ignored) { }
        try { audio(); } catch (Exception ignored) { }
        try { media(); } catch (Exception ignored) { }
        try { sensors(); } catch (Exception ignored) { }
        try { software(); } catch (Exception ignored) { }
        try { rooted(); } catch (Exception ignored) { }

        return new JSONObject()
                .put("device", new JSONObject().put("name", name).put("kind", kind).put("os", os).put("maker", maker).put("model", model))
                .put("sections", sections);
    }

    private void device(String product, String maker) {
        PackageManager pm = ctx.getPackageManager();
        List<String> extras = new ArrayList<>();
        if (pm.hasSystemFeature(PackageManager.FEATURE_FINGERPRINT)) extras.add("fingerprint reader");
        if (pm.hasSystemFeature(PackageManager.FEATURE_NFC)) extras.add("NFC");
        if (pm.hasSystemFeature(PackageManager.FEATURE_CONSUMER_IR)) extras.add("IR blaster");
        if (pm.hasSystemFeature(PackageManager.FEATURE_TELEPHONY)) extras.add("mobile network");
        if (pm.hasSystemFeature("android.hardware.type.automotive")) extras.add("car");
        Item i = new Item(product, maker, 1)
                .f("Type", tv ? "TV / TV box" : "Phone or tablet", 1)
                .f("Brand", cap(Build.BRAND), 2)
                .f("Model number", Build.MODEL, 2)
                .f("Has", String.join(", ", extras), 2)
                .f("Device code", Build.DEVICE, 3)
                .f("Product", Build.PRODUCT, 3)
                .f("Board", Build.BOARD, 3)
                .f("Hardware", Build.HARDWARE, 3);
        add("system", "Device", tv ? "tv" : "phone", one(i));
    }

    /* SoC part numbers people know by name (the most common ones) */
    private static final Map<String, String> SOC = new TreeMap<>(String.CASE_INSENSITIVE_ORDER);
    static {
        String[][] m = {
                {"SM8750", "Snapdragon 8 Elite"}, {"SM8650", "Snapdragon 8 Gen 3"}, {"SM8550", "Snapdragon 8 Gen 2"}, {"SM8475", "Snapdragon 8+ Gen 1"},
                {"SM8450", "Snapdragon 8 Gen 1"}, {"SM8350", "Snapdragon 888"}, {"SM8250", "Snapdragon 865"}, {"SM8150", "Snapdragon 855"},
                {"SM7675", "Snapdragon 7+ Gen 3"}, {"SM7550", "Snapdragon 7 Gen 3"}, {"SM7475", "Snapdragon 7+ Gen 2"}, {"SM7450", "Snapdragon 7 Gen 1"},
                {"SM7325", "Snapdragon 778G"}, {"SM7225", "Snapdragon 750G"}, {"SM7150", "Snapdragon 730"}, {"SM6375", "Snapdragon 695"},
                {"SM6450", "Snapdragon 6 Gen 1"}, {"SM6225", "Snapdragon 680"}, {"SM6115", "Snapdragon 662"}, {"SM4350", "Snapdragon 480"},
                {"SM4375", "Snapdragon 4 Gen 1"}, {"SM4450", "Snapdragon 4 Gen 2"}, {"SDM845", "Snapdragon 845"}, {"SDM660", "Snapdragon 660"},
                {"MT6989", "Dimensity 9300"}, {"MT6985", "Dimensity 9200"}, {"MT6983", "Dimensity 9000"}, {"MT6895", "Dimensity 8100"},
                {"MT6896", "Dimensity 8200"}, {"MT6897", "Dimensity 8300"}, {"MT6893", "Dimensity 1200"}, {"MT6877", "Dimensity 900 / 1080"},
                {"MT6878", "Dimensity 7300"}, {"MT6886", "Dimensity 7200"}, {"MT6855", "Dimensity 930 / 7050"}, {"MT6853", "Dimensity 720"},
                {"MT6833", "Dimensity 700 / 6020"}, {"MT6835", "Dimensity 6100+ / 6300"}, {"MT6789", "Helio G99"}, {"MT6785", "Helio G90T / G95"},
                {"MT6781", "Helio G96"}, {"MT6769", "Helio G85 / G88"}, {"MT6768", "Helio G85"}, {"MT6765", "Helio G35 / P35"}, {"MT6762", "Helio P22"},
                {"MT8696", "MediaTek MT8696 (TV)"}, {"MT8695", "MediaTek MT8695 (TV)"}, {"MT9653", "MediaTek Pentonic"},
                {"S905X4", "Amlogic S905X4"}, {"S905Y4", "Amlogic S905Y4"}, {"S905X3", "Amlogic S905X3"}, {"S905Y2", "Amlogic S905Y2"},
                {"S922X", "Amlogic S922X"}, {"T210", "NVIDIA Tegra X1+"}, {"Tensor G4", "Google Tensor G4"}, {"Tensor G3", "Google Tensor G3"},
        };
        for (String[] p : m) SOC.put(p[0], p[1]);
    }

    private void cpu() {
        String socMaker = "", socModel = "";
        if (Build.VERSION.SDK_INT >= 31) {
            socMaker = Build.SOC_MANUFACTURER;
            socModel = Build.SOC_MODEL;
        }
        String info = readFile("/proc/cpuinfo");
        String hw = "";
        Map<String, Integer> parts = new LinkedHashMap<>();
        for (String line : info.split("\n")) {
            String[] kv = line.split(":", 2);
            if (kv.length < 2) continue;
            String k = kv[0].trim(), v = kv[1].trim();
            if (k.equals("Hardware")) hw = v;
            if (k.equals("CPU part")) parts.put(v, parts.containsKey(v) ? parts.get(v) + 1 : 1);
        }
        int cores = Runtime.getRuntime().availableProcessors();
        // core clusters by max speed
        TreeMap<Long, Integer> clusters = new TreeMap<>();
        for (int i = 0; i < cores; i++) {
            String f = readFile("/sys/devices/system/cpu/cpu" + i + "/cpufreq/cpuinfo_max_freq");
            try {
                long k = Long.parseLong(f.trim());
                clusters.put(k, clusters.containsKey(k) ? clusters.get(k) + 1 : 1);
            } catch (Exception ignored) {
            }
        }
        StringBuilder layout = new StringBuilder();
        for (Long k : clusters.descendingKeySet()) {
            if (layout.length() > 0) layout.append(" + ");
            layout.append(clusters.get(k)).append(" × ").append(String.format(Locale.US, "%.2f GHz", k / 1e6));
        }
        String code = !socModel.isEmpty() && !socModel.equalsIgnoreCase("unknown") ? socModel : hw;
        String known = "";
        for (Map.Entry<String, String> e : SOC.entrySet()) if (code.toUpperCase(Locale.US).contains(e.getKey().toUpperCase(Locale.US))) known = e.getValue();
        String vendor = socMaker.isEmpty() || socMaker.equalsIgnoreCase("unknown") ? guessSocMaker(code) : cap(socMaker);
        if (vendor.equalsIgnoreCase("QTI")) vendor = "Qualcomm";
        String name = !known.isEmpty() ? (known.startsWith("Snapdragon") ? "Qualcomm " : known.startsWith("Dimensity") || known.startsWith("Helio") ? "MediaTek " : "") + known
                : code.isEmpty() ? "Processor" : (vendor.isEmpty() ? "" : vendor + " ") + code;
        String maxClock = clusters.isEmpty() ? "" : String.format(Locale.US, "%.2f GHz", clusters.lastKey() / 1e6);
        Item i = new Item(name, vendor, 1)
                .f("Cores", cores + " cores", 1)
                .f("Top speed", maxClock, 1)
                .f("Core layout", layout.toString(), 2)
                .f("Chip code", code.equals(name) ? "" : code, 2)
                .f("Instruction sets", String.join(", ", Build.SUPPORTED_ABIS), 3)
                .f("Core designs", parts.isEmpty() ? "" : armCores(parts), 3)
                .f("Board platform", prop("ro.board.platform"), 3);
        add("cpu", "Processor", "cpu", one(i));
    }

    private static String guessSocMaker(String code) {
        String c = code.toUpperCase(Locale.US);
        if (c.startsWith("SM") || c.startsWith("SDM") || c.contains("QCOM") || c.contains("QUALCOMM")) return "Qualcomm";
        if (c.startsWith("MT")) return "MediaTek";
        if (c.startsWith("S9") || c.contains("AMLOGIC")) return "Amlogic";
        if (c.contains("EXYNOS") || c.startsWith("S5E")) return "Samsung";
        if (c.contains("TENSOR") || c.startsWith("GS")) return "Google";
        if (c.startsWith("RK")) return "Rockchip";
        if (c.startsWith("UMS") || c.startsWith("T6") || c.startsWith("T7")) return "Unisoc";
        return "";
    }

    private static String armCores(Map<String, Integer> parts) {
        Map<String, String> names = new TreeMap<>(String.CASE_INSENSITIVE_ORDER);
        String[][] m = {{"0xd03", "Cortex-A53"}, {"0xd04", "Cortex-A35"}, {"0xd05", "Cortex-A55"}, {"0xd07", "Cortex-A57"}, {"0xd08", "Cortex-A72"},
                {"0xd09", "Cortex-A73"}, {"0xd0a", "Cortex-A75"}, {"0xd0b", "Cortex-A76"}, {"0xd0d", "Cortex-A77"}, {"0xd41", "Cortex-A78"},
                {"0xd44", "Cortex-X1"}, {"0xd46", "Cortex-A510"}, {"0xd47", "Cortex-A710"}, {"0xd48", "Cortex-X2"}, {"0xd4d", "Cortex-A715"},
                {"0xd4e", "Cortex-X3"}, {"0xd80", "Cortex-A520"}, {"0xd81", "Cortex-A720"}, {"0xd82", "Cortex-X4"}, {"0xd85", "Cortex-X925"},
                {"0xd87", "Cortex-A725"}, {"0x800", "Kryo Gold"}, {"0x801", "Kryo Silver"}, {"0x802", "Kryo Gold"}, {"0x803", "Kryo Silver"},
                {"0x804", "Kryo Gold"}, {"0x805", "Kryo Silver"}, {"0x001", "Oryon"}};
        for (String[] p : m) names.put(p[0], p[1]);
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, Integer> e : parts.entrySet()) {
            if (sb.length() > 0) sb.append(" + ");
            String n = names.get(e.getKey());
            sb.append(e.getValue()).append(" × ").append(n == null ? e.getKey() : n);
        }
        return sb.toString();
    }

    private void gpu() {
        String renderer = "", vendor = "", version = "";
        EGLDisplay dpy = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY);
        int[] ver = new int[2];
        if (dpy != EGL14.EGL_NO_DISPLAY && EGL14.eglInitialize(dpy, ver, 0, ver, 1)) {
            EGLConfig[] cfg = new EGLConfig[1];
            int[] n = new int[1];
            int[] attrs = {EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT, EGL14.EGL_SURFACE_TYPE, EGL14.EGL_PBUFFER_BIT, EGL14.EGL_NONE};
            if (EGL14.eglChooseConfig(dpy, attrs, 0, cfg, 0, 1, n, 0) && n[0] > 0) {
                EGLContext c = EGL14.eglCreateContext(dpy, cfg[0], EGL14.EGL_NO_CONTEXT, new int[]{EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE}, 0);
                EGLSurface s = EGL14.eglCreatePbufferSurface(dpy, cfg[0], new int[]{EGL14.EGL_WIDTH, 1, EGL14.EGL_HEIGHT, 1, EGL14.EGL_NONE}, 0);
                if (c != EGL14.EGL_NO_CONTEXT && s != EGL14.EGL_NO_SURFACE && EGL14.eglMakeCurrent(dpy, s, s, c)) {
                    renderer = String.valueOf(GLES20.glGetString(GLES20.GL_RENDERER));
                    vendor = String.valueOf(GLES20.glGetString(GLES20.GL_VENDOR));
                    version = String.valueOf(GLES20.glGetString(GLES20.GL_VERSION));
                    EGL14.eglMakeCurrent(dpy, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT);
                }
                if (s != EGL14.EGL_NO_SURFACE) EGL14.eglDestroySurface(dpy, s);
                if (c != EGL14.EGL_NO_CONTEXT) EGL14.eglDestroyContext(dpy, c);
            }
            EGL14.eglTerminate(dpy);
        }
        if (renderer.isEmpty() || renderer.equals("null")) return;
        String vk = "";
        for (FeatureInfo fi : ctx.getPackageManager().getSystemAvailableFeatures()) {
            if ("android.hardware.vulkan.version".equals(fi.name)) {
                int v = fi.version;
                vk = (v >> 22) + "." + ((v >> 12) & 0x3ff);
            }
        }
        String v = vendor.equalsIgnoreCase("ARM") ? "Arm" : vendor;
        String name = renderer.toLowerCase(Locale.US).startsWith(v.toLowerCase(Locale.US).split(" ")[0]) || renderer.startsWith("Adreno") && v.contains("Qualcomm") ? renderer : (v.isEmpty() ? "" : v + " ") + renderer;
        if (renderer.startsWith("Adreno")) name = "Qualcomm " + renderer;
        Item i = new Item(name, v, 1)
                .f("Vulkan", vk.isEmpty() ? "" : "Version " + vk, 2)
                .f("OpenGL ES", version.replaceAll("^OpenGL ES ", "").split(" ")[0], 2)
                .f("Driver", version, 3);
        add("gpu", "Graphics", "gpu", one(i));
    }

    private void memory() {
        ActivityManager am = (ActivityManager) ctx.getSystemService(Context.ACTIVITY_SERVICE);
        ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
        am.getMemoryInfo(mi);
        long total = mi.totalMem;
        // the sold size (6, 8, 12 GB…) is a little above what Android reports
        int[] sold = {1, 2, 3, 4, 6, 8, 10, 12, 16, 18, 20, 24, 32};
        String marketed = "";
        for (int s : sold) if (total <= s * 1073741824L) { marketed = s + " GB"; break; }
        String type = prop("ro.boot.ddr_type");
        if (type.isEmpty()) type = prop("ro.vendor.boot.ddr_type");
        String zram = readFile("/sys/block/zram0/disksize");
        long zr = 0;
        try { zr = Long.parseLong(zram.trim()); } catch (Exception ignored) { }
        Item i = new Item((marketed.isEmpty() ? gb(total) : marketed) + " RAM", "", 1)
                .f("Installed", marketed.isEmpty() ? gb(total) : marketed, 1)
                .f("Usable", gb(total), 2)
                .f("Type", type.toUpperCase(Locale.US), 2)
                .f("Free right now", gb(mi.availMem), 3)
                .f("Extra swap (zRAM)", zr > 0 ? gb(zr) : "", 3)
                .f("Low-memory device", am.isLowRamDevice() ? "Yes" : "", 3)
                .f("Memory per app", am.getLargeMemoryClass() + " MB", 3);
        add("ram", "Memory", "ram", one(i));
    }

    private void storage() {
        List<Item> items = new ArrayList<>();
        StatFs st = new StatFs(Environment.getDataDirectory().getPath());
        long total = st.getTotalBytes(), free = st.getAvailableBytes();
        String type = new File("/sys/block/sda").exists() ? "UFS" : new File("/sys/block/mmcblk0").exists() ? "eMMC" : "";
        items.add(new Item(disk(total) + " storage", "", 1)
                .f("Capacity", disk(total), 1)
                .f("Type", type, 2)
                .f("Free", gb(free) + " of " + gb(total), 2)
                .f("Encryption", prop("ro.crypto.type").isEmpty() ? "" : cap(prop("ro.crypto.type")) + " based", 3));
        try {
            StorageManager sm = (StorageManager) ctx.getSystemService(Context.STORAGE_SERVICE);
            for (StorageVolume v : sm.getStorageVolumes()) {
                if (v.isPrimary() || !v.isRemovable()) continue;
                File dir = Build.VERSION.SDK_INT >= 30 ? v.getDirectory() : null;
                Item it = new Item(v.getDescription(ctx), "", 1).f("Kind", "Removable (SD card / USB)", 1);
                if (dir != null) {
                    StatFs s = new StatFs(dir.getPath());
                    it.f("Capacity", disk(s.getTotalBytes()), 1).f("Free", gb(s.getAvailableBytes()), 2);
                }
                items.add(it);
            }
        } catch (Exception ignored) {
        }
        add("storage", "Storage", "disk", items);
    }

    private void display() {
        DisplayManager dm = (DisplayManager) ctx.getSystemService(Context.DISPLAY_SERVICE);
        List<Item> items = new ArrayList<>();
        for (Display d : dm.getDisplays()) {
            Display.Mode mode = d.getMode();
            int w = mode.getPhysicalWidth(), h = mode.getPhysicalHeight();
            Set<String> rates = new LinkedHashSet<>();
            int maxW = w, maxH = h;
            for (Display.Mode m : d.getSupportedModes()) {
                rates.add(Math.round(m.getRefreshRate()) + " Hz");
                if ((long) m.getPhysicalWidth() * m.getPhysicalHeight() > (long) maxW * maxH) { maxW = m.getPhysicalWidth(); maxH = m.getPhysicalHeight(); }
            }
            DisplayMetrics dmx = new DisplayMetrics();
            d.getRealMetrics(dmx);
            double inches = Math.sqrt(Math.pow(dmx.widthPixels / dmx.xdpi, 2) + Math.pow(dmx.heightPixels / dmx.ydpi, 2));
            List<String> hdr = new ArrayList<>();
            Display.HdrCapabilities hc = d.getHdrCapabilities();
            if (hc != null) for (int t : hc.getSupportedHdrTypes()) {
                if (t == Display.HdrCapabilities.HDR_TYPE_DOLBY_VISION) hdr.add("Dolby Vision");
                else if (t == Display.HdrCapabilities.HDR_TYPE_HDR10) hdr.add("HDR10");
                else if (t == Display.HdrCapabilities.HDR_TYPE_HLG) hdr.add("HLG");
                else if (t == Display.HdrCapabilities.HDR_TYPE_HDR10_PLUS) hdr.add("HDR10+");
            }
            String res = Math.max(w, h) + " × " + Math.min(w, h);
            String label = Math.max(maxW, maxH) >= 3800 ? "4K" : Math.max(maxW, maxH) >= 2500 ? "QHD" : Math.max(maxW, maxH) >= 1900 ? "Full HD" : Math.max(maxW, maxH) >= 1260 ? "HD" : "";
            String nm = d.getDisplayId() == Display.DEFAULT_DISPLAY ? (tv ? "TV output" : "Built-in screen") : d.getName();
            Item it = new Item(nm, "", d.getDisplayId() == Display.DEFAULT_DISPLAY ? 1 : 2)
                    .f("Resolution", res + (label.isEmpty() ? "" : " (" + label + ")"), 1)
                    .f("Refresh rate", String.join(", ", rates), 1)
                    .f("Size", !tv && inches > 3 && inches < 20 ? String.format(Locale.US, "%.1f\"", inches) : "", 1)
                    .f("Best mode", maxW * maxH > w * h ? Math.max(maxW, maxH) + " × " + Math.min(maxW, maxH) : "", 2)
                    .f("HDR", String.join(", ", hdr), 2)
                    .f("Wide colour", d.isWideColorGamut() ? "Yes" : "", 2)
                    .f("Pixel density", dmx.densityDpi + " dpi", 3)
                    .f("Peak brightness", hc != null && hc.getDesiredMaxLuminance() > 0 ? Math.round(hc.getDesiredMaxLuminance()) + " nits" : "", 3);
            items.add(it);
        }
        add("display", tv ? "Display" : "Screen", "display", items);
    }

    private void battery() {
        Intent b = ctx.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        if (b == null || !b.getBooleanExtra(BatteryManager.EXTRA_PRESENT, false)) return;
        int level = b.getIntExtra(BatteryManager.EXTRA_LEVEL, -1), scale = b.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
        int health = b.getIntExtra(BatteryManager.EXTRA_HEALTH, 0);
        int status = b.getIntExtra(BatteryManager.EXTRA_STATUS, 0);
        int temp = b.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0), volt = b.getIntExtra(BatteryManager.EXTRA_VOLTAGE, 0);
        double capacity = 0;
        try {
            Class<?> pp = Class.forName("com.android.internal.os.PowerProfile");
            Object o = pp.getConstructor(Context.class).newInstance(ctx);
            capacity = (double) pp.getMethod("getBatteryCapacity").invoke(o);
        } catch (Exception ignored) {
        }
        int cycles = Build.VERSION.SDK_INT >= 34 ? b.getIntExtra(BatteryManager.EXTRA_CYCLE_COUNT, -1) : -1;
        String h = health == BatteryManager.BATTERY_HEALTH_GOOD ? "Good" : health == BatteryManager.BATTERY_HEALTH_OVERHEAT ? "Overheating"
                : health == BatteryManager.BATTERY_HEALTH_DEAD ? "Worn out" : health == BatteryManager.BATTERY_HEALTH_COLD ? "Cold" : "";
        if (capacity <= 0 && level < 0) return;
        Item i = new Item(capacity > 0 ? Math.round(capacity) + " mAh battery" : "Battery", "", 1)
                .f("Capacity", capacity > 0 ? Math.round(capacity) + " mAh" : "", 1)
                .f("Charge", level >= 0 ? (level * 100 / scale) + "%" + (status == BatteryManager.BATTERY_STATUS_CHARGING ? " (charging)" : "") : "", 1)
                .f("Health", h, 2)
                .f("Chemistry", b.getStringExtra(BatteryManager.EXTRA_TECHNOLOGY), 2)
                .f("Charge cycles", cycles > 0 ? cycles : "", 2)
                .f("Temperature", temp > 0 ? (temp / 10.0) + " °C" : "", 3)
                .f("Voltage", volt > 0 ? String.format(Locale.US, "%.2f V", volt / 1000.0) : "", 3);
        add("battery", "Battery", "battery", one(i));
    }

    private void cameras() {
        CameraManager cm = (CameraManager) ctx.getSystemService(Context.CAMERA_SERVICE);
        if (cm == null) return;
        List<Item> items = new ArrayList<>();
        try {
            for (String id : cm.getCameraIdList()) {
                CameraCharacteristics c = cm.getCameraCharacteristics(id);
                Integer facing = c.get(CameraCharacteristics.LENS_FACING);
                Size px = c.get(CameraCharacteristics.SENSOR_INFO_PIXEL_ARRAY_SIZE);
                SizeF phys = c.get(CameraCharacteristics.SENSOR_INFO_PHYSICAL_SIZE);
                float[] focal = c.get(CameraCharacteristics.LENS_INFO_AVAILABLE_FOCAL_LENGTHS);
                float[] ap = c.get(CameraCharacteristics.LENS_INFO_AVAILABLE_APERTURES);
                Boolean flash = c.get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
                int[] stab = c.get(CameraCharacteristics.LENS_INFO_AVAILABLE_OPTICAL_STABILIZATION);
                double mp = px == null ? 0 : px.getWidth() * (double) px.getHeight() / 1e6;
                String side = facing == null ? "Camera" : facing == CameraCharacteristics.LENS_FACING_FRONT ? "Front camera" : facing == CameraCharacteristics.LENS_FACING_BACK ? "Back camera" : "External camera";
                // 35mm-equivalent focal length tells main / wide / zoom apart
                String lens = "";
                if (focal != null && focal.length > 0 && phys != null && phys.getWidth() > 0) {
                    double diag = Math.sqrt(phys.getWidth() * phys.getWidth() + phys.getHeight() * phys.getHeight());
                    double eq = focal[0] * 43.27 / diag;
                    lens = Math.round(eq) + " mm equivalent" + (facing != null && facing == CameraCharacteristics.LENS_FACING_BACK ? (eq < 18 ? " (ultra-wide)" : eq > 45 ? " (zoom)" : " (main)") : "");
                }
                boolean ois = false;
                if (stab != null) for (int s : stab) if (s == CameraCharacteristics.LENS_OPTICAL_STABILIZATION_MODE_ON) ois = true;
                Item it = new Item(side + (mp > 0 ? " " + Math.round(mp) + " MP" : ""), "", 1)
                        .f("Resolution", mp > 0 ? String.format(Locale.US, "%.1f MP (%d × %d)", mp, px.getWidth(), px.getHeight()) : "", 1)
                        .f("Lens", lens, 2)
                        .f("Aperture", ap != null && ap.length > 0 ? "f/" + ap[0] : "", 2)
                        .f("Stabilization", ois ? "Optical (OIS)" : "", 2)
                        .f("Flash", flash != null && flash ? "Yes" : "", 2)
                        .f("Sensor size", phys != null ? String.format(Locale.US, "%.1f × %.1f mm", phys.getWidth(), phys.getHeight()) : "", 3)
                        .f("Camera ID", id, 3);
                items.add(it);
            }
        } catch (Exception ignored) {
        }
        add("camera", "Cameras", "camera", items);
    }

    private void network() {
        PackageManager pm = ctx.getPackageManager();
        List<Item> items = new ArrayList<>();
        WifiManager wm = (WifiManager) ctx.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        if (wm != null && pm.hasSystemFeature(PackageManager.FEATURE_WIFI)) {
            String std = "", bands = "";
            int link = 0;
            try {
                WifiInfo wi = wm.getConnectionInfo();
                if (wi != null) {
                    link = wi.getLinkSpeed();
                    if (Build.VERSION.SDK_INT >= 30) {
                        int s = wi.getWifiStandard();
                        std = s == 8 ? "Wi-Fi 7" : s == 6 ? "Wi-Fi 6" : s == 5 ? "Wi-Fi 5" : s == 4 ? "Wi-Fi 4" : "";
                    }
                }
                List<String> b = new ArrayList<>();
                b.add("2.4 GHz");
                if (wm.is5GHzBandSupported()) b.add("5 GHz");
                if (Build.VERSION.SDK_INT >= 30 && wm.is6GHzBandSupported()) b.add("6 GHz");
                bands = String.join(" + ", b);
            } catch (Exception ignored) {
            }
            String best = Build.VERSION.SDK_INT >= 30 && wm.isWifiStandardSupported(8) ? "Wi-Fi 7"
                    : Build.VERSION.SDK_INT >= 30 && wm.isWifiStandardSupported(6) ? "Wi-Fi 6" + (Build.VERSION.SDK_INT >= 30 && wm.is6GHzBandSupported() ? "E" : "")
                    : Build.VERSION.SDK_INT >= 30 && wm.isWifiStandardSupported(5) ? "Wi-Fi 5" : "";
            items.add(new Item(best.isEmpty() ? "Wi-Fi" : best, "", 1)
                    .f("Bands", bands, 1)
                    .f("Connected with", std, 2)
                    .f("Link speed", link > 0 ? link + " Mb/s" : "", 3)
                    .f("Wi-Fi Direct", pm.hasSystemFeature(PackageManager.FEATURE_WIFI_DIRECT) ? "Yes" : "", 3));
        }
        if (pm.hasSystemFeature(PackageManager.FEATURE_ETHERNET)) items.add(new Item("Ethernet", "", 1).f("Wired network", "Yes", 1));
        if (pm.hasSystemFeature(PackageManager.FEATURE_BLUETOOTH)) {
            String ver = Build.VERSION.SDK_INT >= 33 && pm.hasSystemFeature("android.hardware.bluetooth_le.audio") ? "LE Audio" : "";
            items.add(new Item("Bluetooth", "", 1)
                    .f("Low Energy", pm.hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE) ? "Yes" : "", 2)
                    .f("Audio", ver, 2));
        }
        if (pm.hasSystemFeature(PackageManager.FEATURE_TELEPHONY)) {
            items.add(new Item("Mobile network", "", 1)
                    .f("eSIM", pm.hasSystemFeature("android.hardware.telephony.euicc") ? "Yes" : "", 2)
                    .f("Radio", prop("gsm.version.baseband").split(",")[0], 3));
        }
        if (pm.hasSystemFeature(PackageManager.FEATURE_NFC)) items.add(new Item("NFC", "", 2).f("Tap to pay", pm.hasSystemFeature("android.hardware.nfc.hce") ? "Supported" : "", 2));
        if (pm.hasSystemFeature("android.hardware.uwb")) items.add(new Item("Ultra-wideband", "", 2));
        add("net", "Connectivity", "net", items);
    }

    private void audio() {
        AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        List<Item> items = new ArrayList<>();
        Set<String> seen = new LinkedHashSet<>();
        for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
            String kind;
            switch (d.getType()) {
                case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER: kind = "Speaker"; break;
                case AudioDeviceInfo.TYPE_BUILTIN_EARPIECE: kind = "Earpiece"; break;
                case AudioDeviceInfo.TYPE_HDMI: case AudioDeviceInfo.TYPE_HDMI_ARC: case AudioDeviceInfo.TYPE_HDMI_EARC: kind = "HDMI audio"; break;
                case AudioDeviceInfo.TYPE_WIRED_HEADPHONES: case AudioDeviceInfo.TYPE_WIRED_HEADSET: kind = "Headphone jack"; break;
                case AudioDeviceInfo.TYPE_USB_DEVICE: case AudioDeviceInfo.TYPE_USB_HEADSET: kind = "USB audio"; break;
                case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP: kind = "Bluetooth audio"; break;
                default: kind = "";
            }
            if (kind.isEmpty()) continue;
            String nm = kind.equals("Bluetooth audio") || kind.equals("USB audio") ? String.valueOf(d.getProductName()) : kind;
            if (!seen.add(nm)) continue;
            List<String> enc = new ArrayList<>();
            for (int e : d.getEncodings()) {
                String n = e == AudioFormat.ENCODING_AC3 ? "Dolby Digital" : e == AudioFormat.ENCODING_E_AC3 ? "Dolby Digital Plus"
                        : e == AudioFormat.ENCODING_E_AC3_JOC ? "Dolby Atmos" : e == AudioFormat.ENCODING_DTS ? "DTS" : e == AudioFormat.ENCODING_DTS_HD ? "DTS-HD"
                        : e == AudioFormat.ENCODING_DOLBY_TRUEHD ? "Dolby TrueHD" : "";
                if (!n.isEmpty() && !enc.contains(n)) enc.add(n);
            }
            int maxCh = 0;
            for (int c : d.getChannelCounts()) maxCh = Math.max(maxCh, c);
            int maxRate = 0;
            for (int r : d.getSampleRates()) maxRate = Math.max(maxRate, r);
            items.add(new Item(nm, "", kind.equals("Speaker") || kind.equals("HDMI audio") ? 1 : 2)
                    .f("Kind", kind, 2)
                    .f("Surround formats", String.join(", ", enc), 2)
                    .f("Channels", maxCh > 2 ? maxCh + "" : "", 3)
                    .f("Sample rate", maxRate > 0 ? (maxRate / 1000) + " kHz" : "", 3));
        }
        if (Build.VERSION.SDK_INT >= 32 && am.getSpatializer() != null && am.getSpatializer().getImmersiveAudioLevel() > 0)
            items.add(new Item("Spatial audio", "", 2).f("Supported", "Yes", 2));
        add("audio", "Audio", "audio", items);
    }

    private void media() {
        Map<String, String> want = new LinkedHashMap<>();
        want.put("video/av01", "AV1");
        want.put("video/hevc", "HEVC (H.265)");
        want.put("video/x-vnd.on2.vp9", "VP9");
        want.put("video/avc", "H.264");
        want.put("video/dolby-vision", "Dolby Vision");
        Map<String, Integer> best = new LinkedHashMap<>();
        for (MediaCodecInfo ci : new MediaCodecList(MediaCodecList.ALL_CODECS).getCodecInfos()) {
            if (ci.isEncoder() || !ci.isHardwareAccelerated()) continue;
            for (String t : ci.getSupportedTypes()) {
                String n = want.get(t.toLowerCase(Locale.US));
                if (n == null) continue;
                int px = 0;
                try {
                    MediaCodecInfo.VideoCapabilities vc = ci.getCapabilitiesForType(t).getVideoCapabilities();
                    if (vc != null) px = Math.max(vc.getSupportedWidths().getUpper(), vc.getSupportedHeights().getUpper());
                } catch (Exception ignored) {
                }
                Integer prev = best.get(n);
                if (prev == null || px > prev) best.put(n, px);
            }
        }
        if (best.isEmpty()) return;
        Item it = new Item("Hardware video decoding", "", 2);
        for (Map.Entry<String, Integer> e : best.entrySet()) {
            int px = e.getValue();
            it.f(e.getKey(), px >= 7600 ? "Up to 8K" : px >= 3800 ? "Up to 4K" : px >= 1900 ? "Up to 1080p" : "Yes", 2);
        }
        add("media", "Video playback", "media", one(it));
    }

    private void sensors() {
        SensorManager sm = (SensorManager) ctx.getSystemService(Context.SENSOR_SERVICE);
        if (sm == null) return;
        List<Item> items = new ArrayList<>();
        Set<String> names = new LinkedHashSet<>();
        Item summary = new Item("Sensors", "", 2);
        int n = 0;
        for (Sensor s : sm.getSensorList(Sensor.TYPE_ALL)) {
            String t = s.getStringType();
            if (t.contains("uncalibrated") || t.startsWith("com.") || t.contains("wake")) continue;
            String nice = t.replace("android.sensor.", "").replace('_', ' ');
            if (!names.add(nice)) continue;
            n++;
            items.add(new Item(s.getName(), s.getVendor(), 3).f("Measures", cap(nice), 3).f("Maker", s.getVendor(), 3));
        }
        if (n == 0) return;
        summary.f("Count", n + "", 2).f("Kinds", cap(String.join(", ", names)), 2);
        List<Item> all = new ArrayList<>();
        all.add(summary);
        all.addAll(items);
        add("sensor", "Sensors", "sensor", all);
    }

    private void software() {
        long up = SystemClock.elapsedRealtime() / 60000;
        String upTime = up >= 1440 ? (up / 1440) + " days " + ((up % 1440) / 60) + " h" : (up / 60) + " h " + (up % 60) + " min";
        String skin = prop("ro.build.version.oneui").isEmpty() ? "" : "One UI";
        if (!prop("ro.miui.ui.version.name").isEmpty()) skin = "MIUI / HyperOS";
        if (!prop("ro.build.version.emui").isEmpty()) skin = "EMUI";
        Item i = new Item((tv ? "Google TV / Android TV " : "Android ") + Build.VERSION.RELEASE, "Google", 1)
                .f("Version", "Android " + Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + ")", 1)
                .f("Security update", Build.VERSION.SECURITY_PATCH, 1)
                .f("Interface", skin, 2)
                .f("Build", Build.DISPLAY, 2)
                .f("Kernel", System.getProperty("os.version"), 3)
                .f("Google Play system update", playVersion(), 3)
                .f("Up for", upTime, 3);
        add("os", "Software", "android", one(i));
    }

    /* ------------------------------------------------------------------ extra readings a rooted phone gives */
    private static final String ROOT_SCRIPT =
            "b=/sys/class/power_supply/battery\n"
            + "for k in cycle_count charge_full charge_full_design charge_counter health temp current_now; do [ -r $b/$k ] && echo \"bat.$k=$(cat $b/$k 2>/dev/null)\"; done\n"
            + "for z in /sys/class/thermal/thermal_zone*; do t=$(cat $z/temp 2>/dev/null); n=$(cat $z/type 2>/dev/null); [ -n \"$t\" ] && echo \"temp.$n=$t\"; done\n"
            + "for h in $(ls -d /sys/devices/platform/*/health_descriptor /sys/devices/platform/soc/*/health_descriptor 2>/dev/null | head -n1); do\n"
            + " echo \"ufs.a=$(cat $h/life_time_estimation_a 2>/dev/null)\"; echo \"ufs.b=$(cat $h/life_time_estimation_b 2>/dev/null)\"; echo \"ufs.eol=$(cat $h/eol_info 2>/dev/null)\"; done\n"
            + "[ -r /sys/block/mmcblk0/device/life_time ] && echo \"mmc.life=$(cat /sys/block/mmcblk0/device/life_time)\"\n"
            + "echo \"slot=$(getprop ro.boot.slot_suffix)\"\n"
            + "echo \"vb=$(getprop ro.boot.verifiedbootstate)\"\n"
            + "echo \"vab=$(getprop ro.virtual_ab.enabled)\"\n"
            + "echo \"dyn=$(getprop ro.boot.dynamic_partitions)\"\n"
            + "echo \"parts=$(ls /dev/block/by-name 2>/dev/null | wc -l)\"\n"
            + "echo \"selinux=$(getenforce 2>/dev/null)\"\n"
            + "echo \"kernel=$(uname -r)\"\n"
            + "echo \"apatch=$(cat /data/adb/ap/version 2>/dev/null)\"\n"
            + "echo \"kp=$(/data/adb/ap/bin/kpatch -v 2>/dev/null || true)\"\n"
            + "echo \"ksu=$(/data/adb/ksud -V 2>/dev/null || true)\"\n"
            + "echo \"magisk=$(magisk -v 2>/dev/null || true)\"\n"
            + "echo \"mods=$(ls -d /data/adb/modules/*/ 2>/dev/null | wc -l)\"\n"
            + "echo \"super=$(blockdev --getsize64 /dev/block/by-name/super 2>/dev/null)\"\n"
            + "echo \"zram=$(cat /sys/block/zram0/disksize 2>/dev/null)\"\n";

    /** Runs ROOT_SCRIPT in `su`: the root manager (Magisk, KernelSU, APatch) asks the user first; refused, or no answer
     *  within 8 s, gives an empty map. The script only reads (cat, getprop, ls, blockdev --getsize64): nothing changes. */
    private static Map<String, String> rootRead() {
        Map<String, String> m = new LinkedHashMap<>();
        Process p = null;
        Thread guard = null;
        try {
            p = new ProcessBuilder("su").redirectErrorStream(true).start();
            final Process fp = p;
            guard = new Thread(() -> { try { Thread.sleep(8000); fp.destroy(); } catch (InterruptedException ignored) { } }, "specs-su-guard");
            guard.setDaemon(true);
            guard.start();
            try (java.io.OutputStream o = p.getOutputStream()) { o.write((ROOT_SCRIPT + "exit\n").getBytes(java.nio.charset.StandardCharsets.UTF_8)); }
            try (BufferedReader r = new BufferedReader(new java.io.InputStreamReader(p.getInputStream(), java.nio.charset.StandardCharsets.UTF_8))) {
                String line;
                while ((line = r.readLine()) != null) {
                    int i = line.indexOf('=');
                    if (i > 0 && line.length() > i + 1) m.put(line.substring(0, i), line.substring(i + 1).trim());
                }
            }
        } catch (Exception ignored) {
        } finally {
            if (guard != null) guard.interrupt();
            if (p != null) p.destroy();
        }
        return m;
    }

    private static long num(String s) {
        try { return Long.parseLong(s.trim()); } catch (Exception e) { return 0; }
    }

    /** UFS/eMMC wear steps: 0x01 = 0-10% used ... 0x0A = 90-100%, 0x0B = past its rated life. */
    private static String wear(String v) {
        if (v == null || v.isEmpty()) return "";
        long n;
        try { n = Long.decode(v.trim().toLowerCase(Locale.US).startsWith("0x") ? v.trim() : "0x" + v.trim()); } catch (Exception e) { return ""; }
        if (n <= 0) return "";
        if (n >= 11) return "past its rated life";
        return ((n - 1) * 10) + "-" + (n * 10) + "% of its life used";
    }

    private void rooted() {
        boolean has = false;
        for (String d : new String[]{"/system/bin/su", "/system/xbin/su", "/sbin/su", "/data/adb/ap", "/data/adb/ksu", "/data/adb/magisk"}) if (new File(d).exists()) has = true;
        String path = System.getenv("PATH");
        if (!has && path != null) for (String d : path.split(":")) if (new File(d, "su").exists()) has = true;
        if (!has) return;
        Map<String, String> m = rootRead();
        if (m.isEmpty()) return;   // root was refused
        List<Item> items = new ArrayList<>();

        long full = num(m.getOrDefault("bat.charge_full", "")), design = num(m.getOrDefault("bat.charge_full_design", ""));
        long cyc = num(m.getOrDefault("bat.cycle_count", "")), cur = num(m.getOrDefault("bat.current_now", ""));
        String healthPct = full > 0 && design > 0 ? Math.min(100, Math.round(full * 100.0 / design)) + "% of the original capacity" : "";
        if (Math.abs(cur) > 100000) cur /= 1000;   // some phones report microamps
        Item bat = new Item("Battery wear", "", 1)
                .f("Health", healthPct, 1)
                .f("Holds now", full > 0 ? Math.round(full / 1000.0) + " mAh" : "", 1)
                .f("Held when new", design > 0 ? Math.round(design / 1000.0) + " mAh" : "", 2)
                .f("Charge cycles", cyc > 0 ? cyc : "", 1)
                .f("Current right now", cur != 0 ? cur + " mA" : "", 3);
        if (bat.fields.length() > 0) items.add(bat);

        String a = wear(m.get("ufs.a")), bb = wear(m.get("ufs.b")), life = m.getOrDefault("mmc.life", "");
        if (a.isEmpty() && !life.isEmpty()) { String[] t = life.split("\\s+"); a = wear(t[0]); if (t.length > 1) bb = wear(t[1]); }
        long eol = 0;
        try { eol = Long.decode(m.getOrDefault("ufs.eol", "0")); } catch (Exception ignored) { }
        Item st = new Item("Storage wear", "", 1)
                .f("Main memory cells", a, 1)
                .f("Fast cache cells", bb, 2)
                .f("Spare blocks", eol == 1 ? "Normal" : eol == 2 ? "Running low" : eol == 3 ? "Almost gone" : "", 2);
        if (st.fields.length() > 0) items.add(st);

        TreeMap<Long, String> hot = new TreeMap<>();
        int zones = 0;
        long cpuT = 0, batT = 0, skinT = 0;
        for (Map.Entry<String, String> e : m.entrySet()) {
            if (!e.getKey().startsWith("temp.")) continue;
            long t = num(e.getValue());
            if (Math.abs(t) > 1000) t = Math.round(t / 1000.0);
            if (t <= 0 || t > 150) continue;
            zones++;
            String n = e.getKey().substring(5).toLowerCase(Locale.US);
            hot.put(t * 1000 + zones, e.getKey().substring(5));
            if (n.contains("cpu") || n.contains("soc") || n.contains("ap_ntc")) cpuT = Math.max(cpuT, t);
            if (n.contains("battery")) batT = Math.max(batT, t);
            if (n.contains("skin") || n.contains("shell") || n.contains("board") || n.contains("quiet")) skinT = Math.max(skinT, t);
        }
        if (zones > 0) {
            Item tp = new Item("Temperatures", "", 1)
                    .f("Processor", cpuT > 0 ? cpuT + " °C" : "", 1)
                    .f("Battery", batT > 0 ? batT + " °C" : "", 1)
                    .f("Body", skinT > 0 ? skinT + " °C" : "", 2);
            int shown = 0;
            for (Map.Entry<Long, String> e : hot.descendingMap().entrySet()) {
                if (shown++ >= 6) break;
                tp.f(e.getValue(), (e.getKey() / 1000) + " °C", 3);
            }
            tp.f("Sensors read", zones, 3);
            items.add(tp);
        }

        String slot = m.getOrDefault("slot", "");
        String vb = m.getOrDefault("vb", "");
        String rootName = !m.getOrDefault("apatch", "").isEmpty() ? "APatch " + m.get("apatch")
                : !m.getOrDefault("ksu", "").isEmpty() ? "KernelSU " + m.get("ksu") : !m.getOrDefault("magisk", "").isEmpty() ? "Magisk " + m.get("magisk") : "Yes";
        Item sys = new Item("System layout", "", 1)
                .f("Root", rootName, 1)
                .f("Modules", num(m.getOrDefault("mods", "")) > 0 ? m.get("mods") : "", 2)
                .f("Running slot", slot.isEmpty() ? "" : slot.replace("_", "").toUpperCase(Locale.US) + ("true".equals(m.get("vab")) ? " (two-slot, virtual)" : " (two-slot)"), 1)
                .f("Boot check reports", vb.equals("green") ? "Locked, original" : vb.equals("orange") ? "Unlocked" : vb.equals("yellow") ? "Custom key" : vb, 2)
                .f("Kernel", m.get("kernel"), 2)
                .f("KernelPatch", m.get("kp"), 3)
                .f("SELinux", m.get("selinux"), 3)
                .f("Partitions", num(m.getOrDefault("parts", "")) > 0 ? m.get("parts") : "", 3)
                .f("Dynamic partition space", num(m.getOrDefault("super", "")) > 0 ? gb(num(m.get("super"))) : "", 3)
                .f("Compressed memory (zram)", num(m.getOrDefault("zram", "")) > 0 ? gb(num(m.get("zram"))) : "", 3);
        items.add(sys);
        add("root", "Root readings", "board", items);
    }

    private String playVersion() {
        try {
            return ctx.getPackageManager().getPackageInfo("com.google.android.modulemetadata", 0).versionName;
        } catch (Exception e) {
            return "";
        }
    }
}
