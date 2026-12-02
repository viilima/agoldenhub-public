// aGoldenNoise for Windows (the portable .exe): long brown, pink or white noise files that loop seamlessly. All the main-process code is in
// @agoldenhub/golden-noise-desktop (apps/golden-noise/desktop), shared with the other desktop shell; this file only
// starts it.
import { clean, start } from '@agoldenhub/golden-noise-desktop';

// loading the kit read this app's own portable/AppImage settings; this removes them from the environment so nothing
// the app starts takes this app's file for its own.
clean();
start();
