// What the page needs to know about the device it runs on.

/** iPhone, iPod, or iPad (which reports itself as a Mac with a touch screen). */
export function isIos(): boolean {
  const isIphoneOrIpod = /iPhone|iPod/.test(navigator.userAgent);
  const isIpad =
    /iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return isIphoneOrIpod || isIpad;
}
