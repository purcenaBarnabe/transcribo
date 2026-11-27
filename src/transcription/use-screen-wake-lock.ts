import { useEffect, useState } from "react";

export function useScreenWakeLock(active: boolean) {
  const [awake, setAwake] = useState(false);

  useEffect(() => {
    const wakeLock = navigator.wakeLock;
    if (!active || !wakeLock) {
      setAwake(false);
      return;
    }

    let stopped = false;
    let requesting = false;
    let lock: WakeLockSentinel | undefined;

    async function request() {
      if (document.hidden || requesting || (lock && !lock.released)) return;
      requesting = true;
      try {
        const acquired = await wakeLock.request("screen");
        if (stopped || document.hidden) {
          await acquired.release();
          return;
        }
        lock = acquired;
        acquired.addEventListener(
          "release",
          () => {
            if (!stopped && lock === acquired) setAwake(false);
          },
          { once: true },
        );
        setAwake(!acquired.released);
      } catch {
        // The operating system can deny a wake lock, for example in battery saver.
      } finally {
        requesting = false;
      }
    }

    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, [active]);

  return awake;
}
