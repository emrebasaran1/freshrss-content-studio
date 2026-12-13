<?php
// SPDX-License-Identifier: GPL-3.0-or-later
declare(strict_types=1);

require_once __DIR__ . '/Reader.php';
require_once __DIR__ . '/StudioState.php';
require_once __DIR__ . '/Indicators.php';

final class ContentStudioExtension extends Minz_Extension {
    public const STREAMS = ['news', 'youtube', 'newsletters', 'blogs', 'podcasts'];
    private const LANGUAGES = ['en', 'tr', 'de', 'fr', 'es', 'zh'];
    public static ?self $instance = null;

    private string $page = '';

    public function init(): void {
        parent::init();
        self::$instance = $this;
        $this->registerController('contentStudio');
        $get = Minz_Request::paramString('get');
        $id = preg_match('/^c_(\d+)$/D', $get, $match) ? (int)$match[1] : 0;
        if (preg_match('/^f_(\d+)$/D', $get, $match)) {
            $id = FreshRSS_Factory::createFeedDao()->searchById((int)$match[1])?->categoryId() ?? 0;
        }
        $streams = array_intersect_key($this->config(), array_flip(self::STREAMS));
        $this->page = array_search($id, array_filter(array_map('intval', $streams)), true) ?: '';
        if (Minz_Request::controllerName() !== 'index') return;
        if ($this->page === '') {
            Minz_View::appendScript($this->asset('launch.js'));
            $this->registerHook('js_vars', [$this, 'variables']);
            return;
        }
        foreach (['cards.css', 'appearance.css', 'panels.css'] as $file) {
            Minz_View::appendStyle($this->asset($file));
        }
        foreach (['headlines.js', 'appearance.js', 'playback.js', 'features.js', 'streams.js'] as $file) {
            Minz_View::appendScript($this->asset($file));
        }
        $this->registerHook('js_vars', [$this, 'variables']);
        $this->registerHook('entry_before_display', [$this, 'entry']);
    }

    public function amendCsp(array &$policies): void {
        parent::amendCsp($policies);
        if ((int)$this->config()['youtube'] > 0) {
            $policies['script-src'] = ($policies['script-src'] ?? "'self'") .
                ' https://www.youtube.com https://s.ytimg.com';
        }
    }

    private function asset(string $file): string {
        return $this->getFileUrl($file) . '&v=' . filemtime(__DIR__ . '/static/' . $file);
    }

    public function config(): array {
        $defaults = [
            'language' => 'auto', 'indicators' => '', 'linkding' => '',
            'full_text' => false, 'deduplicate' => true, 'threshold' => 0.62, 'blocked' => '',
            'interested' => '', 'reader_hosts' => '', 'article_xpath' => '//article | //main',
            'hide_podcasts' => false, 'sync_playback' => true, 'model_review' => false,
        ] + array_fill_keys(self::STREAMS, 0);
        foreach ($defaults as $key => $value) {
            $defaults[$key] = $this->getUserConfigurationValue($key, $value);
        }
        return $defaults;
    }

    public static function messages(string $lang): array {
        $lang = in_array($lang, self::LANGUAGES, true) ? $lang : 'en';
        $base = json_decode((string)file_get_contents(__DIR__ . '/i18n/en.json'), true) ?? [];
        if ($lang === 'en') {
            return $base;
        }
        return (json_decode((string)file_get_contents(__DIR__ . '/i18n/' . $lang . '.json'), true) ?? []) + $base;
    }

    public function language(): string {
        $lang = (string)$this->config()['language'];
        if ($lang === 'auto') {
            $lang = substr((string)(FreshRSS_Context::userConf()->language ?? 'en'), 0, 2);
        }
        return in_array($lang, self::LANGUAGES, true) ? $lang : 'en';
    }

    public function store(): StudioState {
        return new StudioState($this->getExtensionUserPath());
    }

    public function variables(array $vars): array {
        $c = $this->config();
        $lang = $this->language();
        $signedIn = FreshRSS_Auth::hasAccess() && Minz_User::name();
        $indicators = array_map(
            static fn (array $s): array => array_intersect_key($s, array_flip(['label', 'unit'])) +
                ['recent' => array_slice($s['points'] ?? [], -2)],
            $signedIn ? StudioIndicators::settings((string)$c['indicators']) : []
        );
        $vars['contentStudio'] = [
            'page' => $this->page, 'language' => $lang, 'messages' => self::messages($lang),
            'categories' => array_intersect_key($c, array_flip(self::STREAMS)),
            'linkding' => $signedIn ? $c['linkding'] : '', 'fullText' => (bool)$c['full_text'],
            'deduplicate' => (bool)$c['deduplicate'], 'threshold' => (float)$c['threshold'],
            'blocked' => array_values(array_filter(array_map('trim', explode(',', (string)$c['blocked'])))),
            'interested' => array_values(array_filter(array_map('trim', explode(',', (string)$c['interested'])))),
            'hidePodcasts' => (bool)$c['hide_podcasts'], 'syncPlayback' => (bool)$c['sync_playback'],
            'modelReview' => (bool)$c['model_review'], 'indicators' => $indicators,
        ];
        return $vars;
    }

    public function stream(FreshRSS_Entry $entry): ?string {
        $categories = array_filter(array_map('intval', array_intersect_key($this->config(), array_flip(self::STREAMS))));
        $stream = array_search($entry->feed()->categoryId(), $categories, true);
        return $stream === false ? null : $stream;
    }

    public static function webUrl(string $url): ?string {
        $url = html_entity_decode($url, ENT_QUOTES, 'UTF-8');
        $parts = parse_url($url);
        if (!is_array($parts) || !in_array($parts['scheme'] ?? '', ['http', 'https'], true) ||
            empty($parts['host']) || isset($parts['user']) || isset($parts['pass']) ||
            preg_match('/[\x00-\x20\x7f]/', $url)) {
            return null;
        }
        return $url;
    }

    public static function media(FreshRSS_Entry $entry, string $stream): ?array {
        if ($stream === 'podcasts') {
            foreach ($entry->enclosures() as $enclosure) {
                $url = self::webUrl((string)($enclosure['url'] ?? ''));
                if ($url !== null && (str_starts_with(strtolower($enclosure['type'] ?? ''), 'audio/') ||
                    strtolower($enclosure['medium'] ?? '') === 'audio' ||
                    preg_match('/\.(?:mp3|m4a|aac|ogg|opus|wav|flac)(?:[?#]|$)/i', $url))) {
                    return ['kind' => 'podcasts', 'key' => hash('sha256', $url), 'url' => $url];
                }
            }
        }
        if ($stream === 'youtube' && ($url = self::webUrl($entry->link())) !== null) {
            $parts = parse_url($url);
            $host = strtolower($parts['host']);
            $path = $parts['path'] ?? '';
            if ($host === 'youtu.be') {
                $video = trim($path, '/');
            } elseif (preg_match('/^(?:(?:www|m)\.)?youtube(?:-nocookie)?\.com$/D', $host)) {
                parse_str($parts['query'] ?? '', $query);
                $video = $query['v'] ?? (preg_match('~^/(?:embed|shorts|live)/([^/]+)~', $path, $match) ? $match[1] : '');
            } else {
                return null;
            }
            if (is_string($video) && preg_match('/^[\w-]{11}$/D', $video)) {
                return ['kind' => 'youtube', 'key' => $video];
            }
        }
        return null;
    }

    public function entry(FreshRSS_Entry $entry): FreshRSS_Entry {
        $kind = $this->stream($entry);
        if ($kind !== null) {
            $data = [
                'id' => (string)$entry->id(), 'kind' => $kind, 'tags' => $entry->tags(),
                'cover' => $entry->attributeArray('thumbnail')['url'] ?? '',
                'media' => self::media($entry, $kind),
            ];
            $entry->_content($entry->content(false) . '<span hidden data-studio-entry="' .
                htmlspecialchars(json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE), ENT_QUOTES, 'UTF-8') .
                '"></span>');
        }
        return $entry;
    }

    public function handleConfigureAction(): void {
        if (!Minz_Request::isPost()) {
            return;
        }
        $csrf = FreshRSS_Auth::csrfToken();
        if (!is_string($csrf) || $csrf === '' || !hash_equals($csrf, Minz_Request::paramString('_csrf'))) {
            throw new RuntimeException('Invalid CSRF token');
        }
        $c = $this->config();
        foreach (self::STREAMS as $kind) {
            $c[$kind] = max(0, (int)Minz_Request::paramString($kind, true));
        }
        $ids = array_filter(array_intersect_key($c, array_flip(self::STREAMS)));
        if (count($ids) !== count(array_unique($ids))) {
            throw new RuntimeException('Choose a different category for each stream.');
        }
        $lang = Minz_Request::paramString('language') ?: 'auto';
        $c['language'] = in_array($lang, ['auto', ...self::LANGUAGES], true) ? $lang : 'auto';
        $link = trim(Minz_Request::paramString('linkding', true));
        if ($link !== '' && self::webUrl($link) === null) {
            throw new RuntimeException('Invalid bookmark URL');
        }
        $c['linkding'] = $link;
        foreach (['blocked', 'interested', 'reader_hosts', 'article_xpath'] as $key) {
            $c[$key] = mb_substr(Minz_Request::paramString($key, true), 0, 4000);
        }
        foreach (['full_text', 'deduplicate', 'hide_podcasts', 'sync_playback', 'model_review'] as $key) {
            $c[$key] = Minz_Request::paramBoolean($key);
        }
        $c['threshold'] = min(0.95, max(0.4, (float)(Minz_Request::paramString('threshold') ?: '0.62')));
        $json = trim(Minz_Request::paramString('indicators', true));
        if (strlen($json) > 100000) {
            throw new RuntimeException('Indicator configuration is too large.');
        }
        try {
            StudioIndicators::settings($json);
        } catch (Throwable $e) {
            throw new RuntimeException('Check the indicator JSON and the date/value format.', 0, $e);
        }
        $c['indicators'] = $json;
        foreach ($c as $key => $value) {
            $this->setUserConfigurationValue($key, $value);
        }
    }
}
