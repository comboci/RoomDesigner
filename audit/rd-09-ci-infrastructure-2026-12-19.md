# Final CI infrastructure

One push-triggered workflow restricted to the electrical development branch and workflow path. No standalone build or merge. Full existing unit and browser suites requested, with no automatic retries. Static review found obsolete browser assertions in actuator-catalog, connection-model and equipment-menu (retired combined bus, destructive reset, old palette counts and selectors). These are not silently disabled or marked passing; comprehensive rewrite remains outstanding. CI results must be verified separately. V485 application source unchanged.
