// aGolden helper: the few Windows things an Electron app can't do by itself, in one small program built from this file
// by the app's own GitHub build (csc.exe that comes with Windows; no prebuilt .exe is kept in the repository).
// It has no window at all (a "winexe"), runs no script, and starts a program only when asked to (runas: after Windows' own prompt). The app starts it and asks it
// one-line questions on its standard input; each answer is one line on its standard output. When the app closes its
// side, the helper ends. Nothing is sent anywhere: it only answers the app that started it.
//
//   ps                 the names of the running programs, separated by |
//   fg                 the name of the program whose window is in front
//   front|<name>       brings that program's window to the front: 1 done, 2 it has a window but Windows refused, 0 none
//   ver|<file>         the version stamped into that .exe (major.minor.build)
//   fgrect             the window in front: {"x","y","w","h"} in real pixels
//   app                the program in front as Task Manager names it: {"name","exe"}
//   wins               the visible windows, front to back: [{"x","y","w","h"},…]
//   wheel|<x>|<y>|<n>  puts the mouse at x,y and turns the wheel n notches (negative = down), for scrolling captures
//   ocr|<file>         the text in a picture, by Windows' own text recognition (no internet): {"text"} or {"error"}
//   clipfiles|<file>   puts that file on the clipboard as a file (to paste into Discord, Explorer…): 1 or 0
//   changed|<area>     tells Windows a setting changed (WM_SETTINGCHANGE, like Settings does): only "Control Panel\Keyboard"
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

[assembly: AssemblyTitle("aGolden helper")]
[assembly: AssemblyDescription("Answers its aGolden app's questions about windows, programs, versions, the clipboard and text recognition")]
[assembly: AssemblyCompany("SirGoldenTaco")]
[assembly: AssemblyProduct("aGolden")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

static class W {
    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
    public delegate bool EnumProc(IntPtr h, IntPtr l);
    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f, IntPtr l);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr h);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, int data, UIntPtr extra);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr h, int c);
    [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint a, uint b, bool f);
    [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr h);
    [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr SendMessageTimeoutW(IntPtr h, uint msg, UIntPtr w, string l, uint flags, uint ms, out UIntPtr res);
    [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out RECT r, int size);
    [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int size);
}

static class AgHelper {
    static string Esc(string s) {
        var b = new StringBuilder();
        foreach (char c in s ?? "") {
            if (c == '"' || c == '\\') b.Append('\\').Append(c);
            else if (c == '\n') b.Append("\\n");
            else if (c >= ' ') b.Append(c);
        }
        return b.ToString();
    }
    static bool Rect(IntPtr h, out W.RECT r) {
        if (W.DwmGetWindowAttribute(h, 9, out r, Marshal.SizeOf(typeof(W.RECT))) == 0 && r.R > r.L) return true;      // the visible frame, without the invisible resize border
        return W.GetWindowRect(h, out r);
    }
    static string One(W.RECT r) { return "{\"x\":" + r.L + ",\"y\":" + r.T + ",\"w\":" + (r.R - r.L) + ",\"h\":" + (r.B - r.T) + "}"; }

    static string Ps() {
        var s = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var p in Process.GetProcesses()) { try { s.Add(p.ProcessName); } catch { } p.Dispose(); }
        return string.Join("|", new List<string>(s).ToArray());
    }
    static Process FgProcess() {
        uint pid; IntPtr h = W.GetForegroundWindow();
        if (h == IntPtr.Zero || W.GetWindowThreadProcessId(h, out pid) == 0) return null;
        try { return Process.GetProcessById((int)pid); } catch { return null; }
    }
    static string Fg() { var p = FgProcess(); if (p == null) return ""; try { return p.ProcessName; } finally { p.Dispose(); } }
    static bool Front(IntPtr h) {
        if (W.IsIconic(h)) W.ShowWindowAsync(h, 9);
        IntPtr fg = W.GetForegroundWindow(); if (fg == h) return true;
        uint p; uint t1 = W.GetWindowThreadProcessId(fg, out p), t2 = W.GetCurrentThreadId();
        bool a = t1 != 0 && t1 != t2 && W.AttachThreadInput(t2, t1, true);
        W.BringWindowToTop(h); W.SetForegroundWindow(h);
        if (a) W.AttachThreadInput(t2, t1, false);
        if (W.GetForegroundWindow() == h) return true;
        W.keybd_event(0x12, 0, 0, UIntPtr.Zero); W.keybd_event(0x12, 0, 2, UIntPtr.Zero);      // an Alt tap: Windows then lets the window come forward
        W.SetForegroundWindow(h); Thread.Sleep(60);
        return W.GetForegroundWindow() == h;
    }
    static string FrontByName(string name) {
        foreach (var p in Process.GetProcessesByName(name)) {
            try { IntPtr h = p.MainWindowHandle; if (h != IntPtr.Zero) return Front(h) ? "1" : "2"; } catch { } finally { p.Dispose(); }
        }
        return "0";
    }
    static string Ver(string file) {
        try { var v = FileVersionInfo.GetVersionInfo(file); return v.FileMajorPart + "." + v.FileMinorPart + "." + v.FileBuildPart; } catch { return ""; }
    }
    static string FgRect() { W.RECT r; IntPtr h = W.GetForegroundWindow(); if (h == IntPtr.Zero || !Rect(h, out r)) return "{}"; return One(r); }
    static string App() {
        var p = FgProcess(); if (p == null) return "{}";
        try {
            string name = p.ProcessName, desc = "";
            try { desc = p.MainModule.FileVersionInfo.FileDescription; } catch { }          // not readable for programs run as administrator
            if (name.Equals("ApplicationFrameHost", StringComparison.OrdinalIgnoreCase)) { desc = ""; name = p.MainWindowTitle.Length > 0 ? p.MainWindowTitle : name; }
            return "{\"name\":\"" + Esc(string.IsNullOrWhiteSpace(desc) ? name : desc.Trim()) + "\",\"exe\":\"" + Esc(p.ProcessName) + "\"}";
        } catch { return "{}"; } finally { p.Dispose(); }
    }
    static string Wins() {
        var list = new List<string>();
        W.EnumWindows(delegate (IntPtr h, IntPtr l) {
            if (!W.IsWindowVisible(h) || W.IsIconic(h) || W.GetWindowTextLength(h) == 0) return true;
            int cloaked = 0; W.DwmGetWindowAttribute(h, 14, out cloaked, 4);
            if (cloaked != 0) return true;                                        // on another virtual desktop, or a hidden store app
            if ((W.GetWindowLong(h, -20) & 0x80) != 0) return true;               // tool windows (tooltips, overlays)
            W.RECT r; if (!Rect(h, out r)) return true;
            if (r.R - r.L < 40 || r.B - r.T < 30) return true;
            list.Add(One(r));
            return list.Count < 60;
        }, IntPtr.Zero);
        return "[" + string.Join(",", list.ToArray()) + "]";
    }
    static string Wheel(int x, int y, int n) { W.SetCursorPos(x, y); Thread.Sleep(30); W.mouse_event(0x0800, 0, 0, n * 120, UIntPtr.Zero); return "{\"ok\":true}"; }

    // Windows' own text recognition (Windows.Media.Ocr), reached the way .NET reaches Windows' newer parts, by name at
    // run time: nothing extra is needed to build this file, and nothing is downloaded.
    static Type RT(string name, string ns) { return Type.GetType(name + ", " + ns + ", ContentType=WindowsRuntime", true); }
    static MethodInfo asTask;
    static object Await(object op, Type result) {
        if (asTask == null) {
            var ext = Type.GetType("System.WindowsRuntimeSystemExtensions, System.Runtime.WindowsRuntime, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b77a5c561934e089", true);
            foreach (var m in ext.GetMethods()) {
                var ps = m.GetParameters();
                if (m.Name == "AsTask" && ps.Length == 1 && ps[0].ParameterType.Name == "IAsyncOperation`1") { asTask = m; break; }
            }
        }
        var task = asTask.MakeGenericMethod(result).Invoke(null, new object[] { op });
        task.GetType().GetMethod("Wait", Type.EmptyTypes).Invoke(task, null);
        return task.GetType().GetProperty("Result").GetValue(task, null);
    }
    static string Ocr(string file) {
        try {
            Type engineT = RT("Windows.Media.Ocr.OcrEngine", "Windows.Foundation"), fileT = RT("Windows.Storage.StorageFile", "Windows.Storage");
            Type decT = RT("Windows.Graphics.Imaging.BitmapDecoder", "Windows.Graphics"), bmpT = RT("Windows.Graphics.Imaging.SoftwareBitmap", "Windows.Graphics");
            Type resT = RT("Windows.Media.Ocr.OcrResult", "Windows.Foundation"), streamT = RT("Windows.Storage.Streams.IRandomAccessStream", "Windows.Storage.Streams");
            Type modeT = RT("Windows.Storage.FileAccessMode", "Windows.Storage");
            object engine = engineT.GetMethod("TryCreateFromUserProfileLanguages").Invoke(null, null);
            if (engine == null) return "{\"error\":\"Windows has no text recognition language installed. Add one in Settings > Time & language > Language.\"}";
            object sf = Await(fileT.GetMethod("GetFileFromPathAsync").Invoke(null, new object[] { Path.GetFullPath(file) }), fileT);
            object stream = Await(fileT.GetMethod("OpenAsync", new[] { modeT }).Invoke(sf, new object[] { Enum.ToObject(modeT, 0) }), streamT);
            try {
                object dec = Await(decT.GetMethod("CreateAsync", new[] { streamT }).Invoke(null, new object[] { stream }), decT);
                object bmp = Await(decT.GetMethod("GetSoftwareBitmapAsync", Type.EmptyTypes).Invoke(dec, null), bmpT);
                object res = Await(engineT.GetMethod("RecognizeAsync").Invoke(engine, new object[] { bmp }), resT);
                var lines = new List<string>();
                foreach (object line in (System.Collections.IEnumerable)resT.GetProperty("Lines").GetValue(res, null))
                    lines.Add((string)line.GetType().GetProperty("Text").GetValue(line, null));
                return "{\"text\":\"" + Esc(string.Join("\n", lines.ToArray())) + "\"}";
            } finally { var d = stream as IDisposable; if (d != null) d.Dispose(); }
        } catch (Exception e) {
            while (e.InnerException != null) e = e.InnerException;
            return "{\"error\":\"" + Esc(e.Message) + "\"}";
        }
    }

    // a file on the clipboard, as a file: the clipboard needs a thread of its own in "single-threaded" mode
    static string ClipFiles(string file) {
        if (!File.Exists(file)) return "0";
        string ok = "0";
        var t = new Thread(delegate () {
            try {
                var list = new System.Collections.Specialized.StringCollection(); list.Add(Path.GetFullPath(file));
                System.Windows.Forms.Clipboard.SetFileDropList(list); ok = "1";
            } catch { }
        });
        t.SetApartmentState(ApartmentState.STA); t.Start(); t.Join(10000);
        return ok;
    }

    // runas|<exe>: starts that program as administrator. Windows asks first (its own prompt); nothing starts without a Yes there.
    // "1" started, "c" the prompt was answered No, "0" it couldn't be started
    static string RunAs(string file) {
        try {
            if (!File.Exists(file)) return "0";
            var si = new ProcessStartInfo(file) { UseShellExecute = true, Verb = "runas", WorkingDirectory = Path.GetDirectoryName(file) };
            Process.Start(si); return "1";
        } catch (System.ComponentModel.Win32Exception e) { return e.NativeErrorCode == 1223 ? "c" : "0"; }
        catch { return "0"; }
    }

    // changed|<area>: tells every window that a setting changed, the way Windows' own Settings does after it writes one
    // (WM_SETTINGCHANGE to all top windows), so Windows picks it up right away. Only the areas listed here; nothing else is sent.
    static readonly string[] AREAS = { "Control Panel\\Keyboard" };
    static string Changed(string area) {
        if (Array.IndexOf(AREAS, area) < 0) return "0";
        try { UIntPtr r; W.SendMessageTimeoutW((IntPtr)0xFFFF, 0x001A, UIntPtr.Zero, area, 0x0002 /* skip windows that hang */, 3000, out r); return "1"; }
        catch { return "0"; }
    }

    static string Answer(string line) {
        string[] p = line.Split('|');
        switch (p[0]) {
            case "ps": return Ps();
            case "fg": return Fg();
            case "front": return p.Length > 1 ? FrontByName(p[1]) : "0";
            case "ver": return p.Length > 1 ? Ver(line.Substring(4)) : "";
            case "fgrect": return FgRect();
            case "app": return App();
            case "wins": return Wins();
            case "wheel": { int x, y, n; return p.Length > 3 && int.TryParse(p[1], out x) && int.TryParse(p[2], out y) && int.TryParse(p[3], out n) ? Wheel(x, y, n) : "{}"; }
            case "ocr": return p.Length > 1 ? Ocr(line.Substring(4)) : "{}";
            case "clipfiles": return p.Length > 1 ? ClipFiles(line.Substring(10)) : "0";
            case "runas": return p.Length > 1 ? RunAs(line.Substring(6)) : "0";
            case "changed": return p.Length > 1 ? Changed(line.Substring(8)) : "0";
            default: return "";
        }
    }

    [STAThread]
    static int Main(string[] args) {
        // only for its own app: started with nothing to read from (double-clicked, or by any other program), it ends
        if (args.Length != 1 || args[0] != "--agolden") return 2;
        try { W.SetProcessDPIAware(); } catch { }
        var input = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false));
        var output = new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false)); output.AutoFlush = true;
        output.WriteLine("ready");
        string line;
        while ((line = input.ReadLine()) != null) {
            string a; try { a = Answer(line.Trim()); } catch { a = ""; }
            output.WriteLine(a.Replace("\r", "").Replace("\n", "\\n"));
        }
        return 0;
    }
}
