export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public field?: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function messageFor(error: unknown, fallback = "Something went wrong. Try again.") {
  if (error instanceof AppError) return error.message;
  if (error instanceof Error) {
    if (/Unique constraint/i.test(error.message)) return "That value is already taken.";
    if (error.message.includes("P2002")) return "That value is already taken.";
  }
  console.error("[unhandled]", error);
  return fallback;
}

export function fieldFor(error: unknown) {
  return error instanceof AppError ? error.field : undefined;
}
