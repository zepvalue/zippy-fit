import { ConvexError } from 'convex/values';
import { userMessage } from './userMessage';

test('shows a message that the server wrote for people', () => {
  expect(userMessage(new ConvexError('That duo is already full.'))).toBe('That duo is already full.');
});

test('never shows a raw error', () => {
  expect(userMessage(new Error('[CONVEX M(teams:join)] Server Error'))).not.toMatch(/CONVEX/);
});
