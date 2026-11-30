// Browser-local defaults. Supabase storage exists but is not connected yet.
export const SETTINGS = Object.freeze({
  chicken_enabled: true,
  resurrection_enabled: true,
  sound_enabled: true
});

export const SCENE = Object.freeze({
  width: 320,
  height: 220,
  groundY: 153,
  forestImage: new URL("../assets/forest.png", import.meta.url).href
});
