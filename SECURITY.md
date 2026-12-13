# Security and privacy

If private vulnerability reporting is available, use **Security → Report a vulnerability** in the GitHub repo. Keep private feed lists, browser data, credentials, logs and model batches out of public issues.

## What is stored and transferred

- Playback positions and model classifications belong to the signed-in FreshRSS account and are kept in its extension data directory. A position contains an entry ID, an episode/video key, times and completion status. The clear actions remove positions or classifications from this store.
- Public full text requires FreshRSS authentication, CSRF protection, and an entry in a configured article stream. Indicators use saved settings, authentication and a CSRF token. Both server-side fetchers require public HTTPS on port 443, validate exact hosts and public DNS addresses, pin the request to an approved address and revalidate redirects. Indicators accept only date/value data. No user cookies or account headers are sent to those sources.
- Video playback, podcast audio, links and publisher images can contact external sites. An embedded player is opened by the user. Closing it removes the media element. Use the original page if the embedded player is unavailable.
- Model review exports only an explicit batch of loaded title strings and entry IDs. Import validates the schema and confirms the entries belong to the user’s configured news stream. Model results affect display only. No scheduled model traffic exists. The optional helper processes exported batches outside FreshRSS, uses keys from the user's environment and requires an explicit opt-in for hosted APIs.
- The release package contains public code, instructions and synthetic test data. It carries no feed subscriptions, activity logs, user data, model keys or service settings.

The HTML reader uses the FreshRSS sanitizer. A public host is not necessarily trustworthy. Add sources you control or trust and use normal access controls on your FreshRSS instance.
