<?php
// SPDX-License-Identifier: GPL-3.0-or-later
// Disposable FreshRSS test installations only. This script writes synthetic data.
require ($argv[1] ?? '/var/www/FreshRSS') . '/cli/_cli.php';
cliInitUser('demo');

$categories = FreshRSS_Factory::createCategoryDao();
$feeds = FreshRSS_Factory::createFeedDao();
$entries = FreshRSS_Factory::createEntryDao();
$mapping = [];
$ids = [];
$titles = [
    'news' => ['Research team releases a new battery study', 'New battery study released by research team', 'City garden opens with community workshops'],
    'youtube' => ['Public API demonstration', 'A second player demonstration'],
    'newsletters' => ['A thoughtful weekly reading list', 'Practical ideas for everyday learning'],
    'blogs' => ['An independent library reopens', 'The art of reading slowly'],
    'podcasts' => ['Episode 1: A conversation about libraries', 'Episode 2: Learning by listening'],
];
foreach ($titles as $stream => $headlines) {
    $name = $stream === 'youtube' ? 'YouTube' : ucfirst($stream);
    $id = $categories->addCategory(['name' => $name]);
    $mapping[$stream] = $id;
    $feed = new FreshRSS_Feed('https://example.org/' . $stream . '/feed.xml', false);
    $feed->_name($name . ' Sample');
    $feed->_categoryId($id);
    $feedId = $feeds->addFeedObject($feed);
    foreach ($headlines as $n => $title) {
        $html = '<p>Synthetic article content created for the Content Studio demo.</p>' .
            '<h2>A useful comparison</h2><p>Two ways to organize an experiment for a reading group.</p>' .
            '<table><tr><th>Approach</th><th>Purpose</th></tr><tr><td>Focused</td><td>Choose what to read next</td></tr></table>';
        $url = $stream === 'youtube' ? 'https://www.youtube.com/watch?v=' . ['M7lc1UVf-VE', 'aqz-KE-bpKQ'][$n] : 'https://example.org/' . $stream . '/article-' . $n;
        $date = time() - 3600 * (1 + $n);
        $entry = new FreshRSS_Entry($feedId, 'demo-' . $stream . '-' . $n, $title, 'Demo Author', $html, $url, $date, false, false, ['Learning']);
        $entry->_id((string)((int)(microtime(true) * 1000000) + $n));
        if ($stream === 'podcasts') {
            $entry->_attribute('enclosures', [['url' => $argv[2] ?? 'https://example.org/episode.mp3', 'type' => 'audio/wav']]);
        }
        $ids[$stream][] = $entry->id();
        $entries->addEntry($entry->toArray(), false);
    }
}
$feeds->updateCachedValues();
$conf = FreshRSS_Context::userConf();
$conf->extensions_enabled = ['Content Studio' => true];
$conf->extensions = ['Content Studio' => $mapping + [
    'language' => 'en', 'deduplicate' => true, 'full_text' => false, 'model_review' => true, 'sync_playback' => true,
    'indicators' => json_encode([['label' => 'Sample index', 'unit' => 'pts', 'points' => [
        ['date' => '2026-01-01', 'value' => 100], ['date' => '2026-01-02', 'value' => 102],
        ['date' => '2026-01-03', 'value' => 101], ['date' => '2026-01-04', 'value' => 106],
    ]]]),
]];
$conf->view_mode = 'normal';
$conf->save();
echo json_encode(['categories' => $mapping, 'ids' => $ids]) . "\n";
