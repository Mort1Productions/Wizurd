export function createAudio(settings) {
  const hitSound = new Audio(new URL("../assets/hit.wav", import.meta.url).href);
  hitSound.volume = .22;

  return {
    playHit() {
      if (!settings.sound_enabled) return;
      hitSound.currentTime = 0;
      hitSound.play().catch(() => {});
    }
  };
}
