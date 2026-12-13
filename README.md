# Content Studio for FreshRSS

[English](README.md) · [Türkçe](README.tr.md)

Read news, newsletters and blogs, watch YouTube, and listen to podcasts in one FreshRSS extension. An optional dashboard displays the indicators you configure. Each stream uses a category from your own account.

<p>
  <img src="docs/screenshots/news.png" width="68%" alt="News">
  <img src="docs/screenshots/podcasts-mobile.png" width="26%" alt="Podcasts">
</p>

Synthetic FreshRSS demo with sample headlines and a podcast progress marker.

## Quick start

1. Download **content-studio-1.0.0.zip** from the project’s **GitHub → Releases → v1.0.0** page.
2. Unzip it. Copy **xExtension-ContentStudio** into FreshRSS’s extensions directory. The extension’s metadata.json should be directly inside that folder.
3. In FreshRSS, open **Settings → Extensions**, enable **Content Studio**, then open its settings.
4. Select a different existing category for **News**, **YouTube**, **Newsletters**, **Blogs** and **Podcasts**. Leave a category blank to hide the stream. To make a Podcast category, add the original podcast RSS feeds to it in FreshRSS.
5. Save and reload the normal feed view. Use the stream links to switch categories and the appearance controls to change theme or colour mode.

Alternatively, use **Code → Download ZIP** and copy only the inner **xExtension-ContentStudio** folder. When upgrading, disable the extension and replace its entire folder before enabling it again. Check your category assignments.

Use **☰ Sources** for subscriptions, **◐** to toggle themes and **⚙ → Content Studio · Tools** for topic filters. The News strip shows the latest two manual observations as a value and change. Select a remote series to load it on demand.

On Docker, mount the extracted folder at /var/www/FreshRSS/extensions/xExtension-ContentStudio or copy it into your existing persistent extensions mount. Use a folder that the web server can read. Other FreshRSS extensions can stay in their own folders. Disable competing layout extensions on the same categories.

FreshRSS **1.30.4** is the integration test target. Use PHP 8.1+ with DOM, mbstring and cURL. A FreshRSS login is required for synced progress, model result imports, indicators and the optional public full-text reader. You can view basic cards without these options.

## What you can do

- **News.** Browse compact cards, read in the stream, select topics, or keep only headlines that match your rules. Similar headlines are grouped locally. Use the optional model workflow for a second pass on which headlines cover the same concrete event.
- **YouTube.** Open a player deliberately, search loaded entries or filter by playback state, and continue from your last saved position. Closing the player removes the embed and stops playback. Browser and publisher restrictions can affect individual embeds.
- **Newsletters and blogs.** Read in a focused reading panel. Choose whether to enable on-demand full text from exact, public source hosts. The RSS version stays available if the source is restricted or unreachable.
- **Podcasts.** Play episodes from standard RSS audio attachments. Skip by 5 or 15 seconds, filter by playback state, or pick an unfinished episode from Continue playing. Media files stream from their original source.
- **Indicators.** Show a chart and table for each series you choose. Paste date/value observations or configure a public HTTPS CSV or JSON source. The dashboard starts empty.
- **Appearance.** Minimalist, Brutalism, Luxury, App-specific, Blue Face and iOS themes each have Day, Night and Dark modes. The extension keeps its English, Turkish, German, French, Spanish and Simplified Chinese interface.

**Playback sync** is enabled by default for signed-in readers. Use the same FreshRSS account on each device. Toggle it in extension settings for temporary, page-only positions. Use **Playback history** to clear your saved positions. No audio or video files are copied to FreshRSS.

## Optional setup

### Indicators

Paste this synthetic series into **Indicators JSON** in the extension settings:

~~~json
[
  {
    "label": "Sample index",
    "unit": "pts",
    "points": [
      {"date": "2026-01-01", "value": 100},
      {"date": "2026-01-02", "value": 103},
      {"date": "2026-01-03", "value": 101}
    ]
  }
]
~~~

For a public source, replace points with url and format. Set format to csv for a file with a date,value header, or json for an array of the same date/value objects or an object containing a points array. Use a trusted public HTTPS URL on port 443. The dashboard loads the selected series when you press **Load series**. Requests do not include user credentials. Sources requiring API keys, cookies or authenticated proxies should be prepared outside the extension and added as data points.

### News grouping and filtering with a model

Enable **News review with a model**. In News, open **⚙ → Content Studio · Tools → News review with a model** and export a batch. Check the file before sharing it. It contains the titles and FreshRSS entry IDs of up to 60 loaded articles. Import the returned JSON to apply grouping, topic tags or a hide decision. This changes the extension’s display, while the original FreshRSS entries and read/favorite flags are preserved.

[Model setup guide](docs/MODELS.md) covers ChatGPT Desktop, Codex CLI, Claude Desktop, Claude Code, Gemini, hosted APIs and local Ollama. A model is optional. FreshRSS does not call any model automatically.

### Linkding and full text

For Linkding, enter your own new-bookmark page URL in the settings. The save button opens that page with the article URL and title. Linkding handles its own login.

For full text, first enable the feature and list the exact allowed public HTTPS hostnames, including any redirect destinations. If a source needs a custom article XPath, use a single XPath or map hostnames to XPath strings. Unsupported, restricted or inaccessible pages keep their feed summaries. The full-text cache lasts 24 hours.

## Development and removal

Disable Content Studio in FreshRSS to restore the standard view. Existing feed entries, favorites and categories stay in FreshRSS. To remove stored playback or model classifications, use the clear buttons before disabling the extension.

Run the checks in [the release guide](docs/RELEASING.md). For data boundaries and reporting a security issue, see [SECURITY.md](SECURITY.md). The code is GPL-3.0-or-later. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
