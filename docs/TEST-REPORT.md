# Verification

CI covers syntax, title rules, reader boundaries, authorized reader requests, extension settings, per-user state, news classification validation, indicator parsing, model helper adapters and the two archive manifests. Tests use synthetic data.

The extension is exercised in a disposable FreshRSS 1.30.4 installation. The test user has synthetic categories and articles, an audio fixture and a sample indicator. Browser smoke coverage includes all five streams, model JSON export/import and invalid account access, YouTube teardown with a player double, podcast playback across browser contexts, the indicator table and chart, and mobile controls. The demo does not use a production database or contact a model service. See [RELEASING.md](RELEASING.md) for the repeatable checks.

Browser extensions, third-party embeds and provider credentials can affect a particular installation. No model is required for local content grouping, video, podcast or indicator features.
