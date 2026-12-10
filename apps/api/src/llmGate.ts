// X1: one GPU serves everyone, and Ollama runs its queue first come, first served. This gate sits in front
// of it so strangers cannot push the live demo to the back of the line:
// - at most `maxActive` calls run at once;
// - a short queue waits; priority callers (admin, demo account, demo attacks) go ahead of everyone else
//   and are never refused;
// - anything beyond that fails at once with LlmBusyError, so the caller's fallback answers instantly
//   (checker: rules + search, scammer: scripted line) instead of hanging for 30 s.
// No config import, so the unit test runs without .env.

export class LlmBusyError extends Error {
  constructor(readonly reason: 'queue_full' | 'wait_timeout') {
    super(`llm busy: ${reason}`);
    this.name = 'LlmBusyError';
  }
}

type Waiter = { priority: boolean; go: () => void; timer: ReturnType<typeof setTimeout> };

export function createGate(opts: { maxActive: number; maxQueued: number }) {
  let active = 0;
  const queue: Waiter[] = [];

  function release() {
    const next = queue.shift();
    if (next) {
      clearTimeout(next.timer);
      next.go(); // the slot passes straight to the next caller, `active` stays the same
    } else active--;
  }

  function once(f: () => void) {
    let done = false;
    return () => {
      if (!done) {
        done = true;
        f();
      }
    };
  }

  /** Resolves with a release function once a slot is free. Call it exactly when the LLM call is over. */
  function acquire(priority: boolean, maxWaitMs: number): Promise<() => void> {
    if (active < opts.maxActive) {
      active++;
      return Promise.resolve(once(release));
    }
    if (!priority && queue.filter((w) => !w.priority).length >= opts.maxQueued) {
      return Promise.reject(new LlmBusyError('queue_full'));
    }
    return new Promise((resolve, reject) => {
      const w: Waiter = {
        priority,
        go: () => resolve(once(release)),
        timer: setTimeout(() => {
          const i = queue.indexOf(w);
          if (i >= 0) queue.splice(i, 1);
          reject(new LlmBusyError('wait_timeout'));
        }, maxWaitMs),
      };
      if (priority) {
        // behind earlier priority callers, ahead of every stranger
        const i = queue.findIndex((x) => !x.priority);
        queue.splice(i < 0 ? queue.length : i, 0, w);
      } else queue.push(w);
    });
  }

  return { acquire, stats: () => ({ active, queued: queue.length }) };
}
