// A small, user-triggered instrument. No microphone access or audio uploads.
(() => {
  const panel = document.querySelector(".keyboard");
  const WebAudio = window.AudioContext || window.webkitAudioContext;
  if (!panel || !WebAudio) return;
  const keyboard = panel.querySelector(".keys");
  const keys = [...keyboard.querySelectorAll("button")];
  const pitch = panel.querySelector(".pitch");
  const held = new Map();
  let context;
  let master;

  function strike(key, id) {
    if (held.has(id)) return;
    if (!context) {
      context = new WebAudio();
      master = context.createDynamicsCompressor();
      master.connect(context.destination);
    }
    if (context.state === "suspended") context.resume();
    const now = context.currentTime;
    const frequency = 440 * 2 ** ((keys.indexOf(key) - 9) / 12);
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(.18, now + .008);
    envelope.gain.exponentialRampToValueAtTime(.062, now + .35);
    envelope.gain.exponentialRampToValueAtTime(.0001, now + 3.3);
    envelope.connect(master);
    [1, .34, .14, .06, .025].forEach((level, i) => {
      const oscillator = context.createOscillator();
      const harmonic = context.createGain();
      oscillator.frequency.value = frequency * (i + 1) * (1 + .00028 * i * i);
      harmonic.gain.setValueAtTime(level, now);
      if (i) harmonic.gain.exponentialRampToValueAtTime(.0001, now + 2 / i);
      oscillator.connect(harmonic).connect(envelope);
      oscillator.start(now);
      oscillator.stop(now + 3.4);
    });
    held.set(id, { key, envelope, now });
    pitch.textContent = key.dataset.note;
    key.classList.add("down");
  }

  function release(id) {
    if (!held.has(id)) return;
    const { key, envelope, now } = held.get(id);
    held.delete(id);
    const releaseAt = Math.max(context.currentTime, now + .12);
    if (envelope.gain.cancelAndHoldAtTime) envelope.gain.cancelAndHoldAtTime(releaseAt);
    envelope.gain.setTargetAtTime(.0001, releaseAt, .09);
    const remaining = [...held.values()];
    if (!remaining.some(note => note.key === key)) key.classList.remove("down");
    pitch.textContent = remaining.length ? remaining[remaining.length - 1].key.dataset.note : "";
  }

  keys.forEach(key => {
    key.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      key.setPointerCapture(event.pointerId);
      strike(key, event.pointerId);
    });
    key.addEventListener("lostpointercapture", event => release(event.pointerId));
    key.addEventListener("click", event => {
      if (event.detail) return;
      strike(key, "click");
      setTimeout(() => release("click"), 300);
    });
  });
  window.addEventListener("keydown", event => {
    if (event.metaKey || event.altKey || event.ctrlKey || event.isComposing || event.repeat ||
        document.querySelector("dialog[open]") || event.target.matches("input, textarea, [contenteditable]")) return;
    const key = keys.find(item => item.dataset.letter === event.key.toUpperCase());
    if (key) strike(key, event.code);
  });
  window.addEventListener("keyup", event => release(event.code));
  window.addEventListener("blur", () => Array.from(held.keys()).forEach(release));
  panel.hidden = false;
})();
