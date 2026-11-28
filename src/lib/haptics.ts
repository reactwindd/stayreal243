export function hapticTap() {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(10);
    } catch {
      // Ignore if blocked by browser policy
    }
  }
}

export function hapticSuccess() {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate([12, 35, 18]);
    } catch {
      // Ignore
    }
  }
}

export function hapticWarning() {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate([20, 30, 20]);
    } catch {
      // Ignore
    }
  }
}

export function hapticError() {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate([35, 30, 35]);
    } catch {
      // Ignore
    }
  }
}
