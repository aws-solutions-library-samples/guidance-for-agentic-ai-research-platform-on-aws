import { createResumableStreamContext } from "./redis";

export const streamContext = createResumableStreamContext({
  waitUntil: (promise: Promise<unknown>) => {
    // In development, we can just catch errors to prevent unhandled rejections
    promise.catch((error) => {
      console.error("Background task error:", error);
    });
  },
});
