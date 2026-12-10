// The one module of the Workers runtime that the Worker imports, typed as far as it is used: the
// project carries no types of the runtime's.
declare module 'cloudflare:email' {
  export class EmailMessage {
    constructor(from: string, to: string, raw: string)
  }
}
