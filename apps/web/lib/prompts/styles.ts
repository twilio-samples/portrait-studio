import { COMPOSITION, PRESERVE } from "./defaults";

// Built-in styles, verbatim from PROMPTS.md §D (sticker excluded, SPEC §8.1).
// Paragraphs are joined with a blank line. Cartoon's hard-coded "Frame from the
// waist up." is replaced by the shared composition (SPEC §9.3). The two
// styles that ask for big expressive eyes yield to sunglasses (D-38).

/** Cartoon and anime paint eyes onto sunglasses without this (D-38). */
export const SUNGLASSES = "If a subject wears sunglasses or other glasses that hide the eyes, keep the lenses opaque and reflective as in the photo, and never draw eyes on or through them.";

/** Anime's own preserve line: PRESERVE says "keep the jaw width", which fights the anime chin and cheeks. The brand path swaps it like PRESERVE (build.ts). */
export const ANIME_PRESERVE =
  "Preserve accurately for every subject: exact skin tone, hair color and hairstyle, eye color, facial hair, glasses, jewelry, and clothing colors and patterns, as in the photo. Do not let natural features shift or lighten. Keep each person recognizable as themselves and distinct from the others, even with the simplified anime face.";

export const STYLE_IDS = ["cartoon", "pop-art", "watercolor", "anime", "sketch", "pixel-art"] as const;
export type StyleId = (typeof STYLE_IDS)[number];

const PARAGRAPHS: Record<StyleId, readonly string[]> = {
  cartoon: [
    "Transform this photo into a 3D animated character portrait in the style of Pixar and Disney Animation Studios (The Incredibles, Coco, Up, Brave). Do not add anyone not in the original photo.",
    PRESERVE,
    `Style: High-quality Pixar-style 3D render with warm, rich color grading. Big round expressive eyes with detailed iris reflections, soft rounded features with a touch of stylization: rounded Pixar forms and smooth skin, but the same jaw width and chin shape as the person. ${SUNGLASSES} Smooth subsurface scattering on skin for that signature Pixar porcelain glow. Rich fabric and hair textures with individual strand detail. Every surface should have the polished, tactile quality of a Pixar film frame.`,
    "Body proportions: Keep the body realistically proportioned — normal adult height, limbs, and torso like The Incredibles characters. Do NOT make the body short, stocky, or compressed. The face and head can be slightly stylized, keeping the person's jaw width, but the body should look natural and well-proportioned.",
    "Lighting: Warm cinematic Pixar-style lighting — soft key light with golden tones, gentle fill light, and a subtle cool rim light. Soft ambient occlusion in creases and under the chin. The warm light tints skin and fabric only: hair keeps the exact color it has in the photo.",
    `${COMPOSITION} Give them a warm, friendly expression.`,
  ],
  "pop-art": [
    // No artist names here (D-57): "Roy Lichtenstein" got the image model to refuse requests on some photos; the look is described below.
    "Transform this photo into a bold, classic pop art portrait. Do not add anyone not in the original photo.",
    PRESERVE,
    "Style: Bold black outlines, flat vibrant colors with high saturation, and Ben-Day dots or halftone patterns for shading. Use a limited but striking color palette with strong contrast. Apply the bold colors to the background, clothing, shadows and highlights, and flatten skin and hair into graphic shapes. Hair and eyes keep their own color family (dark stays dark, light stays light), never swapped for blond, blue or another hue. The overall look should feel like a hand-pulled screen print or comic-book panel.",
    "Lighting: Flat, graphic lighting with strong shadows rendered as solid color blocks.",
    COMPOSITION,
  ],
  watercolor: [
    "Transform this photo into a beautiful watercolor painting portrait. Do not add anyone not in the original photo.",
    PRESERVE,
    "Style: Soft, flowing watercolor washes with visible brush strokes and natural paint bleeding at edges. Use a luminous, translucent color palette with gentle gradients. Allow some areas of white paper to show through for a natural watercolor feel. The painting should look like a professional watercolor portrait by a skilled artist.",
    "Lighting: Soft, diffused natural lighting with gentle shadows built through layered washes.",
    COMPOSITION,
  ],
  anime: [
    "Transform the people in the photo into a classic 2D Japanese anime illustration in a warm slice-of-life josei moe style. Do not add anyone not in the original photo. Completely re-draw the facial structure into simplified anime proportions rather than tracing realistic human anatomy: use large, rounded moe anime eyes with glossy highlights, a minimalist dot-or-tick anime nose without a realistic nose bridge, and a simplified stylized anime mouth (if smiling with an open mouth, render it as a clean, unified anime mouth shape without individually drawn teeth or realistic lip creases). Give the face slightly fuller cheeks and a shorter, softer, more tapered anime chin.",
    ANIME_PRESERVE,
    `Shading & Texture Balance: Use crisp, fine dark-brown ink outlines paired with smooth 2D cel-shading and soft airbrushed rosy cheek blush. Keep a subtle, soft digital-painting texture in the hair strands with a subtle warm ambient light bloom, and gentle fabric shading on clothing, while simplifying heavy photographic wrinkles into clean, stylized anime folds. No semi-realistic 2.5D portraits, no photographic facial proportions, and no Western comic-book realism. If a subject wears sunglasses or other glasses that hide the eyes, keep the lenses opaque and reflective as in the photo, and never draw eyes on or through them. ${SUNGLASSES}`,
    `Composition & Framing: Keep the exact poses, expressions, and only the items the people are wearing, holding, or sitting on from the reference photo. Strictly preserve the exact natural skin tone, hair color, eye color, and clothing colors. Add no extra people or foreground objects. ${COMPOSITION} Draw the subjects large, without big empty gaps at the bottom or sides, but never cut a head or face off at an edge: leave a little space around every head. The background follows the background instruction below.`,
  ],
  sketch: [
    "Transform this photo into a detailed pencil sketch portrait. Do not add anyone not in the original photo.",
    `${PRESERVE} Capture their likeness through precise linework and shading.`,
    "Style: Realistic graphite pencil drawing on white paper with fine cross-hatching and careful tonal shading. Use a full range of values from light to dark for depth and dimension. Show visible pencil strokes and paper texture. The drawing should look like a professional hand-drawn portrait by a skilled artist.",
    "Lighting: Strong directional lighting that creates clear highlights and shadows to define the face and features.",
    COMPOSITION,
  ],
  "pixel-art": [
    "Transform this photo into a pixel art portrait in a retro 16-bit video game style. Do not add anyone not in the original photo.",
    PRESERVE,
    "Style: Crisp pixel art with a visible pixel grid, limited but vibrant color palette, and clean dithering for shading. Hair, eyes and skin keep their real colors, rendered with the nearest palette colors. The style should evoke classic 16-bit era video game character portraits -- detailed enough to capture the person's likeness while maintaining the charming pixelated aesthetic.",
    "Lighting: Simple, clean lighting appropriate for pixel art with defined highlight and shadow areas using distinct color steps.",
    COMPOSITION,
  ],
};

export function stylePrompt(style: StyleId): string {
  return PARAGRAPHS[style].join("\n\n");
}
