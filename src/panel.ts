let listener: (() => void) | null = null;
let pending = false;

export function requestPanelOpen() {
  if (listener) listener();
  else pending = true;
}

export function subscribePanelOpen(callback: () => void): () => void {
  listener = callback;
  if (pending) { pending = false; callback(); }
  return () => { if (listener === callback) listener = null; };
}
