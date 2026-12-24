// Own a classroom request for exactly one study context. Aborting fetch alone
// cannot guarantee a stale response will not reach its old continuation.
export function createStudyRequestSlot() {
  let current = null;
  return {
    begin() {
      if (current) return null;
      current = new AbortController();
      return current;
    },
    owns(request) { return current === request; },
    finish(request) {
      if (current !== request) return false;
      current = null;
      return true;
    },
    cancel() {
      const old = current;
      current = null;
      old?.abort();
      return Boolean(old);
    },
  };
}

export async function fetchStudyAnswer(payload, { controller, fetcher = globalThis.fetch, timeoutMs = 45000 }) {
  const signal = controller.signal;
  if (signal.aborted) throw new Error("Study request cancelled.");
  let timer, abortListener;
  const interrupted = new Promise((_, reject) => {
    abortListener = () => reject(new Error("Study request cancelled."));
    signal.addEventListener("abort", abortListener, { once: true });
    timer = setTimeout(() => {
      reject(new Error("Chavruta took too long to answer. Your question is still here; please try again."));
      controller.abort();
    }, timeoutMs);
  });
  const load = async () => {
    let response;
    try {
      response = await fetcher("/.netlify/functions/chavruta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal,
      });
    } catch {
      throw new Error("Unable to reach Chavruta. Check your connection and try again.");
    }
    let data;
    try { data = await response.json(); }
    catch { throw new Error("Chavruta returned an unreadable response. Please try again."); }
    if (!response.ok) {
      const explanation = typeof data?.error === "string" && data.error.trim();
      throw new Error(explanation ? data.error.slice(0, 400) : `Chavruta could not answer (status ${response.status}). Please try again.`);
    }
    const answer = data?.answer || data?.response;
    if (typeof answer !== "string" || !answer.trim()) {
      throw new Error("Chavruta answered, but no answer text came back.");
    }
    return answer;
  };
  try {
    return await Promise.race([load(), interrupted]);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abortListener);
  }
}
