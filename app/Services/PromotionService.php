<?php

namespace App\Services;

use App\Models\Setting;
use Illuminate\Support\Carbon;

/**
 * Admin-authored discounts / promo codes (brief: promo codes, discount on selected
 * items). Stored as a settings JSON blob, like the other admin configs.
 *
 * Confirmed rules:
 *  - Discount applies to the eligible subtotal BEFORE VAT (the caller then charges VAT
 *    on the reduced base).
 *  - ONE promotion at a time — a valid entered code replaces any automatic offer;
 *    otherwise the single best-value automatic promotion applies.
 *  - A percentage applies per eligible (priced, non-POA) item; a fixed amount is taken
 *    off the eligible subtotal once (order-level) and never exceeds it.
 *
 * Promotion shape:
 *   { code?, name, type: 'percent'|'fixed', value, scope: 'all'|'line'|'category',
 *     scope_values: string[], min_subtotal?, starts_at?, ends_at?, active }
 */
class PromotionService
{
    private const KEY = 'promotions_config';

    /**
     * @return array{promotions: array<int, array<string, mixed>>}
     */
    public function getConfig(): array
    {
        $raw = Setting::query()->where('key', self::KEY)->value('value');
        $decoded = $raw ? json_decode($raw, true) : null;

        return ['promotions' => is_array($decoded['promotions'] ?? null) ? array_values($decoded['promotions']) : []];
    }

    public function saveConfig(array $config): void
    {
        $clean = ['promotions' => array_values($config['promotions'] ?? [])];

        Setting::query()->updateOrCreate(
            ['key' => self::KEY],
            ['value' => json_encode($clean, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)]
        );
    }

    /**
     * Compute the single applicable discount for a cart.
     *
     * @param  array<int, array{price:float|int, quantity:int, category_id?:string, is_poa?:bool}>  $items
     * @param  string|null  $code  a promo code the customer entered (optional)
     * @return array{amount:float, label:?string, code:?string, applied:bool, error:?string}
     */
    public function compute(array $items, ?string $code = null, ?Carbon $now = null): array
    {
        $now = $now ?? Carbon::now();
        $subtotal = $this->subtotal($items);
        $code = $code !== null ? trim($code) : null;

        if ($code !== null && $code !== '') {
            $promo = $this->findActiveByCode($code, $now);
            if ($promo === null) {
                return ['amount' => 0.0, 'label' => null, 'code' => null, 'applied' => false, 'error' => 'That promo code isn’t valid or has expired.'];
            }
            $amount = $this->discountFor($promo, $items, $subtotal);
            if ($amount <= 0) {
                return ['amount' => 0.0, 'label' => null, 'code' => null, 'applied' => false, 'error' => 'This code doesn’t apply to the items in your cart.'];
            }

            return ['amount' => $amount, 'label' => $this->label($promo), 'code' => (string) $promo['code'], 'applied' => true, 'error' => null];
        }

        // No code → best automatic (code-less) promotion.
        $best = null;
        $bestAmount = 0.0;
        foreach ($this->activeAutomatic($now) as $promo) {
            $amount = $this->discountFor($promo, $items, $subtotal);
            if ($amount > $bestAmount) {
                $best = $promo;
                $bestAmount = $amount;
            }
        }

        if ($best === null) {
            return ['amount' => 0.0, 'label' => null, 'code' => null, 'applied' => false, 'error' => null];
        }

        return ['amount' => $bestAmount, 'label' => $this->label($best), 'code' => null, 'applied' => true, 'error' => null];
    }

    /**
     * Active promotions a customer can apply by code (for display), code-less ones excluded.
     *
     * @return array<int, array<string, mixed>>
     */
    public function activeAutomatic(?Carbon $now = null): array
    {
        $now = $now ?? Carbon::now();

        return array_values(array_filter(
            $this->getConfig()['promotions'],
            fn ($p) => $this->isLive($p, $now) && empty($p['code']),
        ));
    }

    // ── internals ──

    private function findActiveByCode(string $code, Carbon $now): ?array
    {
        foreach ($this->getConfig()['promotions'] as $p) {
            if (! empty($p['code']) && strcasecmp((string) $p['code'], $code) === 0 && $this->isLive($p, $now)) {
                return $p;
            }
        }

        return null;
    }

    private function isLive(array $p, Carbon $now): bool
    {
        if (empty($p['active'])) {
            return false;
        }
        if (! empty($p['starts_at']) && $now->lt(Carbon::parse($p['starts_at'])->startOfDay())) {
            return false;
        }
        if (! empty($p['ends_at']) && $now->gt(Carbon::parse($p['ends_at'])->endOfDay())) {
            return false;
        }

        return true;
    }

    /**
     * @param  array<int, array<string, mixed>>  $items
     */
    private function discountFor(array $promo, array $items, float $subtotal): float
    {
        // Minimum spend is checked against the whole (gross) order subtotal.
        $min = (float) ($promo['min_subtotal'] ?? 0);
        if ($min > 0 && $subtotal < $min) {
            return 0.0;
        }

        $eligible = $this->eligibleSubtotal($promo, $items);
        if ($eligible <= 0) {
            return 0.0;
        }

        $type = $promo['type'] ?? 'percent';
        $value = (float) ($promo['value'] ?? 0);
        if ($value <= 0) {
            return 0.0;
        }

        if ($type === 'percent') {
            $amount = $eligible * min($value, 100) / 100;
        } else { // fixed, order-level off the eligible subtotal
            $amount = min($value, $eligible);
        }

        return round(max(0.0, $amount), 2);
    }

    /**
     * Sum of priced (non-POA) items that match the promotion's scope.
     *
     * @param  array<int, array<string, mixed>>  $items
     */
    private function eligibleSubtotal(array $promo, array $items): float
    {
        $scope = $promo['scope'] ?? 'all';
        $values = array_map('strval', (array) ($promo['scope_values'] ?? []));
        $sum = 0.0;

        foreach ($items as $it) {
            if (! empty($it['is_poa'])) {
                continue; // POA items have no price to discount
            }
            $catId = (string) ($it['category_id'] ?? '');
            $line = explode('-', $catId)[0];

            $match = match ($scope) {
                'line' => in_array($line, $values, true),
                'category' => in_array($catId, $values, true),
                default => true, // 'all'
            };
            if (! $match) {
                continue;
            }

            $sum += (float) ($it['price'] ?? 0) * (int) ($it['quantity'] ?? 0);
        }

        return $sum;
    }

    /**
     * @param  array<int, array<string, mixed>>  $items
     */
    private function subtotal(array $items): float
    {
        $sum = 0.0;
        foreach ($items as $it) {
            if (empty($it['is_poa'])) {
                $sum += (float) ($it['price'] ?? 0) * (int) ($it['quantity'] ?? 0);
            }
        }

        return $sum;
    }

    private function label(array $promo): string
    {
        if (! empty($promo['name'])) {
            return (string) $promo['name'];
        }

        $type = $promo['type'] ?? 'percent';
        $value = (float) ($promo['value'] ?? 0);

        return $type === 'percent' ? rtrim(rtrim(number_format($value, 2), '0'), '.') . '% off' : 'KSh ' . number_format($value) . ' off';
    }
}
