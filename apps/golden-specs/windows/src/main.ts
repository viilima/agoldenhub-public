// aGoldenSpecs for Windows (the portable .exe): a spec report of this PC. All the main-process code is in
// @agoldenhub/golden-specs-desktop (apps/golden-specs/desktop), shared with the other desktop shell; this file only
// starts it.
import { clean, start } from '@agoldenhub/golden-specs-desktop';

// loading the kit read this app's own portable/AppImage settings; this removes them from the environment so nothing
// the app starts takes this app's file for its own.
clean();
start();
