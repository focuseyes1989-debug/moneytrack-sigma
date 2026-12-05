import type { init, ErrorEvent } from "@sentry/nextjs";

export const privateDataCollection: NonNullable<
  NonNullable<Parameters<typeof init>[0]>["dataCollection"]
> = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  databaseQueryData: false,
  stackFrameVariables: false,
  frameContextLines: 0,
  queues: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
};

// Financial notes, tokens, email addresses and SQL can appear in error messages.
// Preserve grouping/stack locations, discard contextual payloads before transport.
export function scrubError(event: ErrorEvent): ErrorEvent {
  // Allowlist rather than trying to anticipate every future SDK context field.
  return {
    type: undefined,
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    level: "error",
    release: event.release,
    environment: event.environment,
    exception: {
      values: event.exception?.values?.map((exception) => ({
        type: "Error",
        value: "MoneyTrack operation failed",
        stacktrace: {
          frames: exception.stacktrace?.frames?.map((frame) => ({
            filename: frame.filename?.split(/[?#]/)[0],
            lineno: frame.lineno,
            colno: frame.colno,
            function: frame.function,
            in_app: frame.in_app,
          })),
        },
      })),
    },
  };
}
