<?php

namespace App\Services;

use App\Models\Setting;

/**
 * Admin-authored add-on tips: small inline promotional messages that nudge
 * customers toward complementary products as they build a cart ("Add napkins
 * and save 10%", "Pair your tent with lighting"). Stored as one JSON blob in
 * settings, like the promo banners.
 *
 * Each tip: { message, link_text, link_url, line, icon, active }.
 *   `line` scopes the tip to one service line slug (furniture/catering/sanitation/av)
 *          or is blank for any-context tips.
 *   `icon` is an optional glyph name (see PromoBannerService::ICONS).
 */
class AddonTipService
{
    private const KEY = 'addon_tips';

    public const LINES = ['furniture', 'catering', 'sanitation', 'av'];

    /** @return array{tips: array<int, array<string, mixed>>} */
    public function getConfig(): array
    {
        $raw = Setting::query()->where('key', self::KEY)->value('value');
        $decoded = $raw ? json_decode($raw, true) : null;

        return ['tips' => is_array($decoded['tips'] ?? null) ? array_values($decoded['tips']) : []];
    }

    public function saveConfig(array $config): void
    {
        $clean = ['tips' => array_values($config['tips'] ?? [])];

        Setting::query()->updateOrCreate(
            ['key' => self::KEY],
            ['value' => json_encode($clean, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)]
        );
    }

    /**
     * Tips currently live. Shared globally so the cart, product detail page
     * and anywhere else can filter them client-side by context.
     *
     * @return array<int, array{message:string, link_text:?string, link_url:?string, line:?string, icon:?string}>
     */
    public function active(): array
    {
        $out = [];
        $icons = PromoBannerService::ICONS;

        foreach ($this->getConfig()['tips'] as $t) {
            if (empty($t['active']) || empty($t['message'])) {
                continue;
            }
            $line = in_array($t['line'] ?? '', self::LINES, true) ? $t['line'] : null;
            $icon = in_array($t['icon'] ?? '', $icons, true) ? $t['icon'] : null;

            $out[] = [
                'message' => (string) $t['message'],
                'link_text' => ! empty($t['link_text']) ? (string) $t['link_text'] : null,
                'link_url' => ! empty($t['link_url']) ? (string) $t['link_url'] : null,
                'line' => $line,
                'icon' => $icon,
            ];
        }

        return $out;
    }
}
