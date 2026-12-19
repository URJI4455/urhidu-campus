# Future Contact Support integration

Contact Support is not currently available in the student interface.

A future implementation can reuse the signed-in account and existing student profile data. The current feedback dialog already carries service context and optional listing or Lost & Found references through `feedbackContext`. This provides a useful interface pattern for a future support form.

The existing Admin area and feedback inbox provide a place to integrate a future centralized support inbox. Support conversations, assignment, status transitions, retention and notification requirements still need product decisions before implementation. No support routes, tables, roles or messaging are introduced here.

The Help Center is currently maintained as a typed, bundled content collection in `apps/web/src/help-center.ts`.

## Specification discrepancy

The product specification includes reporting public profiles. The current public-profile screen has no Report action, so the Help Center only describes reporting listings and Lost & Found reports. A profile-reporting guide can be added when that action is available.
