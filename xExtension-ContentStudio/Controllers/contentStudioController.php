<?php
// SPDX-License-Identifier: GPL-3.0-or-later
declare(strict_types=1);
final class FreshExtension_contentStudio_Controller extends FreshRSS_ActionController {
 public function readerAction(): void {
  header('Content-Type: application/json; charset=utf-8');header('Cache-Control: no-store');
  if(!FreshRSS_Auth::hasAccess()||($_SERVER['REQUEST_METHOD']??'')!=='POST'||!hash_equals(FreshRSS_Auth::csrfToken(),Minz_Request::paramString('_csrf'))){http_response_code(403);echo '{}';exit;}
  $extension=ContentStudioExtension::$instance;
  if(!$extension||!$extension->config()['full_text']){http_response_code(403);echo json_encode(['error'=>'reader_disabled']);exit;}
  try{
   $entry=FreshRSS_Factory::createEntryDao()->searchById(Minz_Request::paramString('id'));
   if(!$entry)throw new RuntimeException('not_found');
   $config=$extension->config();$allowed=array_map('intval',[$config['news'],$config['newsletters'],$config['blogs']]);
   if(!in_array($entry->feed()->categoryId(),array_filter($allowed),true))throw new RuntimeException('not_found');
   $cache=$entry->attributeArray('content_studio_reader');
   if(($cache['time']??0)>time()-86400&&($cache['url']??'')===$entry->link())$result=$cache['result'];
   else{
    $url=html_entity_decode($entry->link());$hosts=array_filter(array_map('trim',explode(',',(string)$config['reader_hosts'])));
    $page=StudioReader::fetch($url,$hosts);$xpath=(string)$config['article_xpath'];
    if(str_starts_with(trim($xpath),'{')){$map=json_decode($xpath,true);$xpath=is_array($map)?($map[parse_url($page['url'],PHP_URL_HOST)]??$map['default']??'//article | //main'):'//article | //main';}
    $result=StudioReader::extract($page['html'],$page['url'],$xpath);
    $entry->_attribute('content_studio_reader',['time'=>time(),'url'=>$entry->link(),'result'=>$result]);$entry->_lastModified(time());$values=$entry->toArray();unset($values['is_read'],$values['is_favorite'],$values['lastUserModified']);FreshRSS_Factory::createEntryDao()->updateEntry($values);
   }
   echo json_encode($result,JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);
  }catch(Throwable $e){http_response_code(422);echo json_encode(['error'=>in_array($e->getMessage(),['not_found','restricted','host_not_allowed','no_content','too_large','fetch_failed','unsafe_url'],true)?$e->getMessage():'fetch_failed']);}exit;
 }

    private function respond(mixed $result, int $status = 200): never {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        echo json_encode($result, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR);
        exit;
    }

    private function authorize(): ContentStudioExtension {
        $csrf = FreshRSS_Auth::csrfToken();
        if (!FreshRSS_Auth::hasAccess() || !Minz_User::name() || ($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST' ||
            !is_string($csrf) || $csrf === '' || !hash_equals($csrf, Minz_Request::paramString('_csrf')) ||
            ContentStudioExtension::$instance === null) {
            $this->respond(['error' => 'forbidden'], 403);
        }
        return ContentStudioExtension::$instance;
    }

    private function payload(): array {
        $raw = Minz_Request::paramString('payload', true);
        if (strlen($raw) > 64000) {
            throw new InvalidArgumentException('invalid_data');
        }
        $body = json_decode($raw, true, 20, JSON_THROW_ON_ERROR);
        if (!is_array($body)) {
            throw new InvalidArgumentException('invalid_data');
        }
        return $body;
    }

    private function entryFor(ContentStudioExtension $extension, mixed $id): FreshRSS_Entry {
        if (!StudioState::validId($id)) {
            throw new InvalidArgumentException('invalid_data');
        }
        $entry = FreshRSS_Factory::createEntryDao()->searchById($id);
        if (!$entry || $extension->stream($entry) === null) {
            $this->respond(['error' => 'not_found'], 404);
        }
        return $entry;
    }

    private function recent(ContentStudioExtension $extension, array $positions): array {
        $result = [];
        $dao = FreshRSS_Factory::createEntryDao();
        foreach (array_slice($positions, 0, 30, true) as $id => $mark) {
            if ($mark['finished'] || $mark['seconds'] < 2) {
                continue;
            }
            $entry = $dao->searchById((string)$id);
            $stream = $entry ? $extension->stream($entry) : null;
            $medium = $stream === null ? null : ContentStudioExtension::media($entry, $stream);
            if (!$medium || $mark['key'] !== $medium['key'] || $mark['kind'] !== $medium['kind']) {
                continue;
            }
            $result[] = $mark + [
                'id' => (string)$id, 'title' => html_entity_decode($entry->title(), ENT_QUOTES, 'UTF-8'),
                'url' => ContentStudioExtension::webUrl($entry->link()), 'media' => $medium,
            ];
            if (count($result) >= 12) {
                break;
            }
        }
        return $result;
    }

    public function stateAction(): void {
        $extension = $this->authorize();
        $config = $extension->config();
        try {
            $body = $this->payload();
            $store = $extension->store();
            $operation = $body['operation'] ?? 'read';
            if ($operation === 'read') {
                $data = $store->read();
                $media = $config['sync_playback'] ? $data['media'] : [];
                $this->respond([
                    'media' => $media, 'recent' => $this->recent($extension, $media),
                    'news' => $config['model_review'] ? $data['news'] : [],
                    'now' => (int)round(microtime(true) * 1000),
                ]);
            }
            if ($operation === 'save' && $config['sync_playback']) {
                $id = $body['id'] ?? null;
                $entry = $this->entryFor($extension, $id);
                $media = ContentStudioExtension::media($entry, (string)$extension->stream($entry));
                if (!$media || ($body['key'] ?? null) !== $media['key']) {
                    $this->respond(['error' => 'not_found'], 404);
                }
                $record = StudioState::record($media['kind'], $media['key'], $body);
                $data = $store->change(static function (array $data) use ($id, $record): array {
                    if (($data['media'][$id]['observed'] ?? 0) <= $record['observed']) {
                        unset($data['media'][$id]);
                        $data['media'] = [$id => $record] + $data['media'];
                        $data['media'] = array_slice($data['media'], 0, StudioState::MAX_MEDIA, true);
                    }
                    return $data;
                });
                $this->respond($data['media'][$id]);
            }
            if ($operation === 'import' && $config['model_review']) {
                $items = StudioState::newsBatch($body);
                foreach ($items as $id => $item) {
                    if ($extension->stream($this->entryFor($extension, (string)$id)) !== 'news') {
                        $this->respond(['error' => 'not_found'], 404);
                    }
                }
                $data = $store->change(static function (array $data) use ($items): array {
                    $data['news'] = array_slice($items + $data['news'], 0, StudioState::MAX_NEWS, true);
                    return $data;
                });
                $this->respond(['news' => $data['news']]);
            }
            if (in_array($operation, ['clear_news', 'clear_playback'], true)) {
                $key = $operation === 'clear_news' ? 'news' : 'media';
                $store->change(static function (array $data) use ($key): array {
                    $data[$key] = [];
                    return $data;
                });
                $this->respond(['ok' => true]);
            }
            $this->respond(['error' => 'forbidden'], 403);
        } catch (InvalidArgumentException | JsonException $e) {
            $this->respond(['error' => 'invalid_data'], 422);
        } catch (Throwable $e) {
            $this->respond(['error' => 'state_unavailable'], 503);
        }
    }

    public function indicatorAction(): void {
        $extension = $this->authorize();
        try {
            $index = $this->payload()['index'] ?? null;
            $settings = StudioIndicators::settings((string)$extension->config()['indicators']);
            if (!is_int($index) || !isset($settings[$index])) {
                $this->respond(['error' => 'not_found'], 404);
            }
            $this->respond(['points' => StudioIndicators::load($settings[$index])]);
        } catch (Throwable $e) {
            $this->respond(['error' => 'indicator_failed'], 422);
        }
    }
}
