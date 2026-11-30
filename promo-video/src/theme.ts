import { loadFont as loadSans } from "@remotion/google-fonts/NotoSans";
import { loadFont as loadDeva } from "@remotion/google-fonts/NotoSansDevanagari";
import { loadFont as loadKannada } from "@remotion/google-fonts/NotoSansKannada";

const sans = loadSans("normal", { weights: ["400", "600", "700", "800"], subsets: ["latin"] });
const deva = loadDeva("normal", { weights: ["400", "600", "700"], subsets: ["devanagari", "latin"] });
const kannada = loadKannada("normal", { weights: ["400", "700"], subsets: ["kannada"] });

export const FONT = `${sans.fontFamily}, ${deva.fontFamily}, ${kannada.fontFamily}, sans-serif`;

export const C = {
  green: "#1f4d3a",
  deep: "#10291f",
  mint: "#7fd3a8",
  cream: "#fbf6ec",
  paper: "#f3ecdf",
  yellow: "#f6c453",
  ink: "#1d2420",
  muted: "#5b6660",
  line: "#e3d9c6",
  support: "#3b5bdb",
  elder: "#b7791f",
};

// Scene lengths in frames at 30 fps. Transitions overlap neighbouring scenes.
export const FPS = 30;
export const TITLE_FRAMES = 150;
export const PROBLEM_FRAMES = 180;
export const CLOSING_FRAMES = 240;
export const TRANSITION_FRAMES = 15;
// The demo starts at TITLE + PROBLEM - 2 transitions = 300 frames = 10 s (prepare_demo.py uses this for the .srt).
export const DEMO_START_MS = ((TITLE_FRAMES + PROBLEM_FRAMES - 2 * TRANSITION_FRAMES) / FPS) * 1000;
