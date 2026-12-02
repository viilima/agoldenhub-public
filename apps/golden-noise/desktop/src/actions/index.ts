// The way in to this folder from outside it. What the page asks for: the call table. Imports base/, platform/ and
// core/. Files inside the folder import each other directly; other folders import from here.

export { calls, registerCalls } from './calls.js';
