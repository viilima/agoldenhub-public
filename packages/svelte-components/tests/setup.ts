// toBeInTheDocument(), toBeDisabled()… on expect
import '@testing-library/jest-dom/vitest';
// showModal() and close(), which jsdom lacks (Modal)
import '../src/testing/jsdom-dialog.js';
