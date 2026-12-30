// Canvas colors come from the CSS tokens. light-dark() only resolves on a real
// property, so each token is read through a hidden helper element. The cache
// is dropped when the system theme changes.

export interface Palette {
  foreground: string;
  muted: string;
  primary: string;
  primaryTint: string;
  border: string;
}

let cachedPalette: Palette | null = null;
let probeElement: HTMLElement | null = null;

matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  cachedPalette = null;
});

export function palette(): Palette {
  if (cachedPalette) return cachedPalette;
  if (!probeElement) {
    probeElement = document.createElement("span");
    probeElement.hidden = true;
    document.body.append(probeElement);
  }
  const probe = probeElement;
  const resolveToken = (token: string) => {
    probe.style.color = `var(${token})`;
    return getComputedStyle(probe).color;
  };
  cachedPalette = {
    foreground: resolveToken("--foreground"),
    muted: resolveToken("--muted"),
    primary: resolveToken("--primary"),
    primaryTint: resolveToken("--primary-tint"),
    border: resolveToken("--border"),
  };
  return cachedPalette;
}

/** The same color with an opacity, from a computed `rgb(r, g, b)` value. */
export function withAlpha(color: string, alpha: number): string {
  return `rgb(${channelsOf(color).join(" ")} / ${alpha})`;
}

/** The color `amount` of the way from one to another, both computed `rgb(r, g, b)` values. */
export function mixColors(from: string, to: string, amount: number): string {
  const toChannels = channelsOf(to);
  const mixed = channelsOf(from).map((channel, index) => {
    const toChannel = toChannels[index] ?? channel;
    return Math.round(channel + (toChannel - channel) * amount);
  });
  return `rgb(${mixed.join(", ")})`;
}

/** Red, green, and blue. */
function channelsOf(color: string): number[] {
  return (color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
}
