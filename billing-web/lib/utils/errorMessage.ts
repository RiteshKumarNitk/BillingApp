// A readable message from anything thrown, for logs. Understands the Razorpay SDK's error shape
// ({ error: { description } }) as well as ordinary Errors.
export function errorMessage(error: unknown): string {
  if (error && typeof error === "object") {
    const e = error as { error?: { description?: unknown }; message?: unknown };
    if (typeof e.error?.description === "string") return e.error.description;
    if (typeof e.message === "string") return e.message;
  }
  return String(error);
}
