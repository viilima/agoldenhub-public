// aGoldenFinder for Windows (the portable .exe): finds the biggest, sharpest copy of a picture on the web. All the main-process code is in
// @agoldenhub/golden-finder-desktop (apps/golden-finder/desktop), shared with the other desktop shell; this file only
// starts it.
import { clean, start } from '@agoldenhub/golden-finder-desktop';

// loading the kit read this app's own portable/AppImage settings; this removes them from the environment so nothing
// the app starts takes this app's file for its own.
clean();
start();
