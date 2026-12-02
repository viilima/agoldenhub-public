// What several test files share: real temporary folders.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** a new, empty folder under the system's temporary folder */
export const tempDir = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'agnoise-test-'));
