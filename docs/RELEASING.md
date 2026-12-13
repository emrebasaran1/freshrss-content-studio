# Release checklist

From a clean checkout, run these checks with PHP DOM, mbstring and cURL available:

~~~sh
find xExtension-ContentStudio tests -type f \( -name '*.php' -o -name '*.phtml' \) -exec php -l {} \;
for file in xExtension-ContentStudio/static/*.js; do node --check "$file"; done
node tests/core.test.js
php tests/reader.test.php
php tests/controller.test.php
php tests/settings.test.php
php tests/state.test.php
python3 tests/news_review.test.py
python3 tools/build_release.py
python3 tools/check_release.py --archives
~~~

Use a disposable FreshRSS installation with the extension mounted and a dummy user named demo to exercise the real interface. The synthetic seed is tests/seed-demo.php. Never run the seed against a personal or production database. Check article panels, the playback close/continue paths, podcast enclosures, account isolation, the model JSON import and indicators. Make any screenshots from this disposable account.

The package builder uses an explicit source and installation manifest. Review the Git diff and verify the actual ZIPs with the archive check. Upload content-studio-1.0.0.zip, content-studio-source-1.0.0.zip and SHA256SUMS to GitHub release v1.0.0 after approval. Keep data directories, feed lists, cache, provider settings and user media outside the repository.
