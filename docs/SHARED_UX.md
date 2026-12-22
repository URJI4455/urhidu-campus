# Shared UX infrastructure

## Architecture impact

The frontend uses a single TypeScript shell and feature modules. The current shell owns a timer driven toast and two dialogs. Publication, verification and feedback forms each manage loading and errors separately. API errors retain status, code and field names. The existing theme module owns the platform preference and CSS variables.

The shared UX module will live in `apps/web/src/shared/ux`. It will provide notifications and dialogs, form validation and field messages, loading actions with configurable stages, and error mapping. The shell and feature modules will consume these interfaces. The existing theme variables, API contracts, routes and database remain in use.

Integration will cover authentication, verification, publishing, account actions, administrative actions and feedback. Browser installation prompts and image gallery controls retain their platform specific behavior. The repository currently has no product editing screen, so existing listing management actions will use the shared interactions.

## Shared interfaces

The module exports its public interfaces from `shared/ux/index.ts`.

- `feedback.ts` provides notifications, alert dialogs, confirmation dialogs and text entry dialogs.
- `validation.ts` prepares forms, displays field and form errors and clears errors as users edit.
- `async-action.ts` provides action wrappers, loading labels and delayed messages.
- `errors.ts` maps API errors, network failures and timeouts to user messages.
- `ux.css` uses the existing Campus theme variables and respects reduced motion.

Sign in displays “Signing you in...” immediately, “Connecting securely...” after 3 seconds and “This is taking longer than usual. Please wait...” after 8 seconds. Callers can supply their own stages. Timers stop when the original action finishes. The API client uses a configurable 60 second request timeout and does not automatically retry.

Forms retain their values after errors. Backend field names are associated with matching inputs where available. Other errors appear in the form summary. Destructive listing, report and account actions use the shared confirmation dialog. The existing browser installation prompt remains controlled by the browser.

## Integration notes

The shell uses shared loading messages during page loads. Authentication, email confirmation and resend, verification, publishing, uploads, account actions, admin actions and student feedback use the shared interfaces. Search retains its inline result status and debouncing. Image galleries retain their own navigation controls. There is no product editing screen in the current application.

No backend, database or deployment configuration changes are required. The existing theme preference controls the shared colors.

## Validation

TypeScript, the production build, 68 unit tests and 17 browser tests passed. Browser coverage includes delayed sign in messages, duplicate username feedback, preserved publication fields and existing navigation. Browser API responses are mocked.

Changed frontend files include the shell, API client, feedback dialog and inbox, theme and shared styles. The new module lives in `apps/web/src/shared/ux`. Tests live alongside the module and in `tests/e2e/shared-ux.spec.ts`.
