import { ConvexError } from 'convex/values';

export function userMessage(error: unknown): string {
  if (error instanceof ConvexError && typeof error.data === 'string') return error.data;
  return 'Something went wrong. Check your connection and try again.';
}
