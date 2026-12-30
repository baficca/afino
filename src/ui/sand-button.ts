// The button that turns the sand behind the tuner on and off. With reduced
// motion the sand is never shown, whatever was chosen, and the button is
// hidden (tuner.css); the choice is kept for when that's turned off.

export interface SandButtonOptions {
  button: HTMLButtonElement;
  /** The saved choice. */
  isSandOn: boolean;
  /** Called when the choice changes. */
  onChange(isSandOn: boolean): void;
  /** Called now, and whenever the choice or the system's setting changes, with whether to show the sand. */
  onShownChange(isShown: boolean): void;
}

export function mountSandButton({ button, isSandOn, onChange, onShownChange }: SandButtonOptions) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let isOn = isSandOn;

  function sync() {
    button.setAttribute("aria-pressed", String(isOn));
    onShownChange(isOn && !reducedMotion.matches);
  }

  button.addEventListener("click", () => {
    isOn = !isOn;
    onChange(isOn);
    sync();
  });
  reducedMotion.addEventListener("change", sync);
  sync();
}
