<?php
// SPDX-License-Identifier: GPL-3.0-or-later
declare(strict_types=1);

final class StudioState {
    public const MAX_MEDIA = 250;
    public const MAX_NEWS = 500;
    public const BATCH = 60;

    public function __construct(private string $directory) {}

    public static function validId(mixed $id): bool {
        return is_string($id) && preg_match('/^\d{1,24}$/D', $id) === 1;
    }

    public function read(): array {
        $file = $this->directory . '/studio-state.json';
        if (!is_file($file)) {
            return ['media' => [], 'news' => []];
        }
        $data = json_decode((string)file_get_contents($file), true, 20, JSON_THROW_ON_ERROR);
        return ['media' => $data['media'] ?? [], 'news' => $data['news'] ?? []];
    }

    public function change(callable $update): array {
        if (!is_dir($this->directory) && !@mkdir($this->directory, 0700, true) && !is_dir($this->directory)) {
            throw new RuntimeException('state_unavailable');
        }
        $lock = fopen($this->directory . '/studio-state.lock', 'c');
        if ($lock === false) {
            throw new RuntimeException('state_unavailable');
        }
        $temp = null;
        try {
            if (!flock($lock, LOCK_EX)) {
                throw new RuntimeException('state_unavailable');
            }
            $data = $update($this->read());
            $temp = tempnam($this->directory, 'studio-');
            if ($temp === false ||
                file_put_contents($temp, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)) === false ||
                !rename($temp, $this->directory . '/studio-state.json')) {
                throw new RuntimeException('state_unavailable');
            }
            return $data;
        } finally {
            if (is_string($temp) && is_file($temp)) {
                unlink($temp);
            }
            fclose($lock);
        }
    }

    public static function record(string $kind, string $key, array $body): array {
        $max = 7 * 24 * 3600;
        $seconds = $body['seconds'] ?? null;
        $duration = $body['duration'] ?? null;
        if ((!is_int($seconds) && !is_float($seconds)) || !is_finite($seconds) || $seconds < 0 || $seconds > $max ||
            (!is_int($duration) && !is_float($duration)) || !is_finite($duration) || $duration < 0 || $duration > $max ||
            ($duration > 0 && $seconds > $duration + 2) || !is_bool($body['finished'] ?? null) ||
            !is_int($body['observed'] ?? null)) {
            throw new InvalidArgumentException('invalid_data');
        }
        // Reject stale events racing with a checkpoint sent from another tab or device.
        $now = (int)round(microtime(true) * 1000);
        $observed = $body['observed'];
        if ($observed < $now - 300000 || $observed > $now + 30000) {
            throw new InvalidArgumentException('invalid_data');
        }
        return [
            'kind' => $kind, 'key' => $key, 'seconds' => round($seconds, 1),
            'duration' => round($duration, 1), 'finished' => $body['finished'], 'observed' => $observed,
        ];
    }

    public static function newsBatch(array $body): array {
        $items = $body['items'] ?? null;
        if (($body['version'] ?? null) !== 1 || !is_array($items) || !array_is_list($items) || count($items) > self::BATCH || !$items) {
            throw new InvalidArgumentException('invalid_data');
        }
        $out = [];
        $groups = [];
        foreach ($items as $item) {
            if (!is_array($item) || !self::validId($item['id'] ?? null) || isset($out[$item['id']]) ||
                !is_bool($item['hide'] ?? null) || !is_string($item['group'] ?? null) ||
                !preg_match('/^[a-z0-9_-]{0,40}$/D', $item['group']) ||
                !is_array($item['topics'] ?? null) || !array_is_list($item['topics']) || count($item['topics']) > 4) {
                throw new InvalidArgumentException('invalid_data');
            }
            foreach ($item['topics'] as $topic) {
                if (!is_string($topic) || $topic === '' || mb_strlen($topic) > 40 || preg_match('/[\p{C}]/u', $topic)) {
                    throw new InvalidArgumentException('invalid_data');
                }
            }
            $group = $item['group'];
            if ($group !== '' && !isset($groups[$group])) {
                $groups[$group] = bin2hex(random_bytes(8));
            }
            $out[$item['id']] = [
                'hide' => $item['hide'], 'group' => $groups[$group] ?? '', 'topics' => array_values(array_unique($item['topics'])),
            ];
        }
        return $out;
    }
}
