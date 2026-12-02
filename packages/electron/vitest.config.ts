import { defineConfig } from 'vitest/config';

// tested in Node without Electron: the parts that need it are given a stub (vi.mock('electron'))
export default defineConfig({ test: { include: ['tests/**/*.test.ts'], environment: 'node' } });
