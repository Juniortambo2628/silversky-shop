<?php

namespace App\Services;

use App\Models\Setting;
use Illuminate\Support\Carbon;

/**
 * Admin-authored promotional banners shown on the public storefront (brief: banner
 * spaces to advertise offers, configurable in the admin). Stored as a single JSON blob
 * in settings (reusing the Settings plumbing, like the recommendation/chatbot configs)
 * so no new table is needed.
 *
 * Each banner: { id, message, link_text, link_url, tone, active, starts_at, ends_at }.
 * A banner shows only when active and within its optional date window.
 */
class PromoBannerService
{
    private const KEY = 'promo_banners';

    public const TONES = ['info', 'sale', 'holiday'];

    // Allow-list for the optional per-banner icon override. The storefront
    // maps these names to shared Icon glyphs (tone-derived default is used
    // when a banner leaves this blank, so existing banners keep working).
    public const ICONS = ['sparkles', 'tag', 'calendar', 'gift', 'info', 'chat', 'phone', 'truck', 'clock'];

    /**
     * @return array{banners: array<int, array<string, mixed>>}
     */
    public function getConfig(): array
    {
        $raw = Setting::query()->where('key', self::KEY)->value('value');
        $decoded = $raw ? json_decode($raw, true) : null;

        return ['banners' => is_array($decoded['banners'] ?? null) ? array_values($decoded['banners']) : []];
    }

    public function saveConfig(array $config): void
    {
        $clean = ['banners' => array_values($config['banners'] ?? [])];

        Setting::query()->updateOrCreate(
            ['key' => self::KEY],
            ['value' => json_encode($clean, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)]
        );
    }

    /**
     * Banners currently live: active and within any configured date window.
     *
     * @return array<int, array{message:string, link_text:?string, link_url:?string, tone:string}>
     */
    public function active(?Carbon $now = null): array
    {
        $now = $now ?? Carbon::now();
        $out = [];

        foreach ($this->getConfig()['banners'] as $b) {
            if (empty($b['active']) || empty($b['message'])) {
                continue;
            }
            if (! empty($b['starts_at']) && $now->lt(Carbon::parse($b['starts_at'])->startOfDay())) {
                continue;
            }
            if (! empty($b['ends_at']) && $now->gt(Carbon::parse($b['ends_at'])->endOfDay())) {
                continue;
            }

            $tone = in_array($b['tone'] ?? '', self::TONES, true) ? $b['tone'] : 'info';
            $icon = in_array($b['icon'] ?? '', self::ICONS, true) ? $b['icon'] : null;
            $out[] = [
                'message' => (string) $b['message'],
                'link_text' => ! empty($b['link_text']) ? (string) $b['link_text'] : null,
                'link_url' => ! empty($b['link_url']) ? (string) $b['link_url'] : null,
                'tone' => $tone,
                'icon' => $icon,
            ];
        }

        return $out;
    }
}
