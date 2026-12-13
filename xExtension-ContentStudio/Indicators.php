<?php
// SPDX-License-Identifier: GPL-3.0-or-later
declare(strict_types=1);

final class StudioIndicators {
    private const DATE = '/^\d{4}-\d{2}-\d{2}$/D';
    public const MAX_SERIES = 12;
    public const MAX_POINTS = 1000;

    public static function settings(string $json): array {
        if (trim($json) === '') {
            return [];
        }
        $data = json_decode($json, true, 10, JSON_THROW_ON_ERROR);
        if (!is_array($data) || !array_is_list($data) || count($data) > self::MAX_SERIES) {
            throw new InvalidArgumentException('invalid_indicators');
        }
        $result = [];
        foreach ($data as $series) {
            if (!is_array($series) || !is_string($series['label'] ?? null) ||
                trim($series['label']) === '' || mb_strlen($series['label']) > 80 ||
                !is_string($series['unit'] ?? '') || mb_strlen($series['unit'] ?? '') > 20 ||
                (isset($series['url']) === isset($series['points']))) {
                throw new InvalidArgumentException('invalid_indicators');
            }
            $item = ['label' => trim($series['label']), 'unit' => $series['unit'] ?? ''];
            if (isset($series['points'])) {
                if (!is_array($series['points'])) {
                    throw new InvalidArgumentException('invalid_indicators');
                }
                $item['points'] = self::points($series['points']);
            } else {
                if (!is_string($series['url']) || strlen($series['url']) > 2000 ||
                    !in_array($series['format'] ?? '', ['json', 'csv'], true)) {
                    throw new InvalidArgumentException('invalid_indicators');
                }
                $url = parse_url($series['url']);
                if (!is_array($url) || ($url['scheme'] ?? '') !== 'https' ||
                    !preg_match('/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*$/iD', $url['host'] ?? '') ||
                    isset($url['user']) || isset($url['pass']) || isset($url['fragment']) ||
                    (isset($url['port']) && $url['port'] !== 443)) {
                    throw new InvalidArgumentException('invalid_indicators');
                }
                $item['url'] = $series['url'];
                $item['format'] = $series['format'];
            }
            $result[] = $item;
        }
        return $result;
    }

    public static function points(array $items): array {
        if (!array_is_list($items) || count($items) > self::MAX_POINTS || !$items) {
            throw new InvalidArgumentException('invalid_indicators');
        }
        $byDate = [];
        foreach ($items as $row) {
            $day = is_array($row) ? ($row['date'] ?? null) : null;
            $value = is_array($row) ? ($row['value'] ?? null) : null;
            if (!is_string($day) || !preg_match(self::DATE, $day) ||
                !checkdate((int)substr($day, 5, 2), (int)substr($day, 8, 2), (int)substr($day, 0, 4)) ||
                !is_numeric($value) || !is_finite((float)$value)) {
                throw new InvalidArgumentException('invalid_indicators');
            }
            $byDate[$day] = ['date' => $day, 'value' => (float)$value];
        }
        ksort($byDate);
        return array_values($byDate);
    }

    public static function load(array $series): array {
        if (isset($series['points'])) {
            return $series['points'];
        }
        $url = $series['url'];
        $types = $series['format'] === 'json' ? 'application/json' : 'text/csv|text/plain|application/csv|application/octet-stream';
        $body = StudioReader::fetch($url, [(string)parse_url($url, PHP_URL_HOST)], $types, 262144)['html'];
        if ($series['format'] === 'json') {
            $data = json_decode($body, true, 10, JSON_THROW_ON_ERROR);
            $points = is_array($data) ? ($data['points'] ?? $data) : [];
            return self::points(is_array($points) ? $points : []);
        }
        $file = fopen('php://temp', 'w+');
        try {
            fwrite($file, str_starts_with($body, "\xEF\xBB\xBF") ? substr($body, 3) : $body);
            rewind($file);
            if (fgetcsv($file, 0, ',', '"', '') !== ['date', 'value']) {
                throw new InvalidArgumentException('invalid_indicators');
            }
            $items = [];
            while (($row = fgetcsv($file, 0, ',', '"', '')) !== false) {
                if ($row === [null]) {
                    continue;
                }
                if (count($row) !== 2 || count($items) >= self::MAX_POINTS) {
                    throw new InvalidArgumentException('invalid_indicators');
                }
                $items[] = ['date' => trim($row[0]), 'value' => trim($row[1])];
            }
            return self::points($items);
        } finally {
            fclose($file);
        }
    }
}
