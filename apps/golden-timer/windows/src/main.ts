// aGoldenTimer for Windows (the portable .exe). All the main-process code is in @agoldenhub/golden-timer-desktop (../desktop), shared with
// the other desktop app; this file only starts it.
import { clean, start } from '@agoldenhub/golden-timer-desktop';

// loading it read this app's own portable/AppImage settings; this removes them from the environment so nothing the
// app starts takes this app's file for its own
clean();
start();
