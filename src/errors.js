export class GitVitalsError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = "GitVitalsError";
    this.exitCode = options.exitCode;
    this.hint = options.hint;
  }
}
