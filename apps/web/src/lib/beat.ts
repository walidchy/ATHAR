/** A short knock, made by the browser itself: there is no sound file to fetch. */
let speaker: AudioContext | null = null;

/** To be called from a press: a browser stays silent until somebody has touched the page. */
export function openSpeaker() {
  speaker ??= new AudioContext();
  void speaker.resume();
}

export function knock() {
  if (!speaker) return;
  const now = speaker.currentTime;
  const tone = speaker.createOscillator();
  const loud = speaker.createGain();
  tone.frequency.setValueAtTime(880, now);
  tone.frequency.exponentialRampToValueAtTime(330, now + 0.06);
  loud.gain.setValueAtTime(0.25, now);
  loud.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  tone.connect(loud).connect(speaker.destination);
  tone.start(now);
  tone.stop(now + 0.1);
}
