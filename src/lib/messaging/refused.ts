/**
 * The provider answered that it did not take the message (a 4xx, a missing key): nothing was sent, so a later try is a first try.
 * Any other failure (no answer, a 5xx) leaves it unknown whether the message went, and the sender treats it as perhaps sent.
 */
export class SendRefusedError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "SendRefusedError"
  }
}
