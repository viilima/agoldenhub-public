// The component-free way in to My speakers: data, words and pure logic, no state, actions or components, so state/
// and other features can import it without a cycle (index.ts is the rest).
export * from './model.js';
export * from './presets.js';
export * from './saved.js';
export { texts as speakerTexts } from './texts.js';
