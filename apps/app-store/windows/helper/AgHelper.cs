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
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

[assembly: AssemblyTitle("aGolden helper")]
[assembly: AssemblyDescription("Answers its aGolden app's questions about windows, programs and versions")]
[assembly: AssemblyCompany("SirGoldenTaco")]
[assembly: AssemblyProduct("aGolden")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

static class W {
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr h, int c);
    [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint a, uint b, bool f);
    [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr h);
    [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
}

static class AgHelper {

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


    static string Answer(string line) {
        string[] p = line.Split('|');
        switch (p[0]) {
            case "ps": return Ps();
            case "fg": return Fg();
            case "front": return p.Length > 1 ? FrontByName(p[1]) : "0";
            case "ver": return p.Length > 1 ? Ver(line.Substring(4)) : "";
            case "runas": return p.Length > 1 ? RunAs(line.Substring(6)) : "0";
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
