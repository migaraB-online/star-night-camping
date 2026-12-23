const running = new Set<Promise<void>>();

/**
 * For work that goes on after the answer is sent, such as an email with a secret link. The server
 * waits for it before it stops, so a deploy does not lose it.
 */
export function inBackground(work: Promise<unknown>, onError: (error: unknown) => void): void {
  const task = work.then(() => {}, onError).finally(() => running.delete(task));
  running.add(task);
}

/** Resolves when nothing is running any more. */
export async function backgroundDone(): Promise<void> {
  while (running.size) await Promise.all(running);
}
