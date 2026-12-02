// aGoldenHub for Windows (the portable .exe): every aGolden app in one window, the version installed on this computer, the newest version on GitHub,
// one-click install / update, and a notification when something has an update. All the main-process code is in
// @agoldenhub/desktop (packages/desktop), shared with the other desktop app; this file only starts it.
import { clean, start } from '@agoldenhub/desktop';

// loading @agoldenhub/desktop read this app's own portable/AppImage settings; this removes them from the environment
// so nothing the app starts (apps it opens, tools, games) takes this app's file for its own.
clean();
start();
