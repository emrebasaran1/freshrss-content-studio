<?php
// SPDX-License-Identifier: GPL-3.0-or-later
declare(strict_types=1);

require __DIR__ . '/../xExtension-ContentStudio/StudioState.php';
require __DIR__ . '/../xExtension-ContentStudio/Indicators.php';
function check(bool $ok): void {
    if (!$ok) { throw new RuntimeException('Assertion failed'); }
}
function reject(callable $test): void {
    try {
        $test();
    } catch (InvalidArgumentException $error) {
        return;
    }
    throw new RuntimeException('Invalid input accepted');
}

$firstPath = sys_get_temp_dir() . '/studio-fixture-' . bin2hex(random_bytes(6));
register_shutdown_function(static function () use ($firstPath): void {
    foreach (glob($firstPath . '/*') ?: [] as $file) {
        unlink($file);
    }
    if (is_dir($firstPath)) {
        rmdir($firstPath);
    }
});
$first = new StudioState($firstPath);
$secondPath = sys_get_temp_dir() . '/studio-fixture-' . bin2hex(random_bytes(6));
$second = new StudioState($secondPath);
check($second->read() === ['media' => [], 'news' => []]);
$record = StudioState::record('podcasts', 'fixture', [
    'seconds' => 12, 'duration' => 100, 'finished' => false, 'observed' => (int)round(microtime(true) * 1000),
]);
$first->change(static function ($state) use ($record) {
    $state['media']['123'] = $record;
    return $state;
});
check($first->read()['media']['123']['seconds'] === 12);
check($second->read()['media'] === []);
reject(fn () => StudioState::record('podcasts', 'fixture', [
    'seconds' => 101, 'duration' => 50, 'finished' => false, 'observed' => time() * 1000,
]));
reject(fn () => StudioState::record('podcasts', 'fixture', [
    'seconds' => 12, 'duration' => 50, 'finished' => false, 'observed' => 1,
]));
$news = ['id' => '12', 'group' => 'battery-study', 'hide' => false, 'topics' => ['Science']];
$batch = StudioState::newsBatch(['version' => 1, 'items' => [$news, ['id' => '13'] + $news]]);
check($batch[12]['group'] === $batch[13]['group']);
check($batch[12]['topics'] === ['Science']);
reject(fn () => StudioState::newsBatch(['version' => 1, 'items' => [$news, $news]]));
reject(fn () => StudioState::newsBatch(['version' => 1, 'items' => [['hide' => 'true'] + $news]]));
$settings = StudioIndicators::settings('[{"label":"Demo","points":[{"date":"2026-01-02","value":104},{"date":"2026-01-01","value":100}]}]');
check(StudioIndicators::load($settings[0])[0]['value'] === 100.0);
reject(fn () => StudioIndicators::settings('[{"label":"Bad","points":[{"date":"2026-02-31","value":100}]}]'));
reject(fn () => StudioIndicators::settings('[{"label":"Bad","url":"https://user@example.org/sample.json","format":"json"}]'));
reject(fn () => StudioIndicators::settings('[{"label":"Bad","url":"http://example.org/sample.json","format":"json"}]'));
echo "Per-user state, checkpoints, model validation and indicator data tests passed\n";
