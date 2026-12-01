<?php

namespace App\Services;

use App\Models\Setting;

/**
 * The admin-authored recommendation engine. The client (the domain expert) configures
 * the planning questions and per-category "1 unit per N guests" quantity guides in the
 * admin dashboard; this service stores that config and, given a customer's answers,
 * computes which service lines/categories are needed and suggested quantities.
 *
 * Config is stored as a single JSON blob in the `settings` table under
 * `recommendation_config`, so no new table is needed and it reuses the Settings plumbing.
 *
 * ── The model (three independent levers) ──
 *   1. questions        — what the customer is asked. Types: number, boolean, select, multiselect.
 *   2. inclusion        — an answer can PULL IN categories (option/boolean `include_categories`),
 *                         so the planner only offers what the customer actually wants.
 *   3. category_rules   — a lookup of "1 unit per N guests" ratios used to SIZE a category.
 *
 * Two extra, optional flags keep the flow guided:
 *   • `satisfies_line`  — a Yes/No question that marks a whole service line as already handled
 *                         (so we don't suggest it), e.g. "Catering already arranged?".
 *   • `depends_on`      — a question only applies when another answer matches, e.g. only ask
 *                         about flooring for outdoor venues: {"key":"venue_type","value":"outdoor"}.
 *
 * Baseline categories (those with a category_rule) are always suggested and scaled by guests —
 * this preserves the original "standard kit" behaviour. Everything else is opt-in via answers.
 */
class RecommendationService
{
    private const KEY = 'recommendation_config';

    // Structure lengths come in 5m steps from a 10m minimum (OmniSpace rate card).
    private const SPACE_MIN_LENGTH = 10;
    private const SPACE_LENGTH_STEP = 5;

    /**
     * @return array{questions: array<int, array<string, mixed>>, category_rules: array<int, array<string, mixed>>}
     */
    public function getConfig(): array
    {
        $raw = Setting::query()->where('key', self::KEY)->value('value');
        $decoded = $raw ? json_decode($raw, true) : null;

        if (! is_array($decoded) || empty($decoded['questions'])) {
            return $this->defaultConfig();
        }

        return [
            // Guided recommendations are opt-in: the default customer path is quote-first
            // (pick items → request a quote). An admin enables the wizard from the dashboard.
            'enabled' => (bool) ($decoded['enabled'] ?? false),
            'questions' => array_values($decoded['questions'] ?? []),
            'category_rules' => array_values($decoded['category_rules'] ?? []),
            'sizing' => $this->normaliseSizing($decoded['sizing'] ?? null),
        ];
    }

    public function saveConfig(array $config): void
    {
        $clean = [
            'enabled' => (bool) ($config['enabled'] ?? false),
            'questions' => array_values($config['questions'] ?? []),
            'category_rules' => array_values($config['category_rules'] ?? []),
            'sizing' => $this->normaliseSizing($config['sizing'] ?? null),
        ];

        Setting::query()->updateOrCreate(
            ['key' => self::KEY],
            ['value' => json_encode($clean, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)]
        );
    }

    /** Is the guided recommendation wizard enabled? (false = quote-first default path.) */
    public function isEnabled(): bool
    {
        return (bool) ($this->getConfig()['enabled'] ?? false);
    }

    /**
     * Indicative structure + PA estimate for an event, from the admin-editable sizing
     * guide: guests × the layout's floor area per guest → covered area; the guest-count
     * tier picks the starting tent width (5 Oct framework); the length is rounded up in
     * 5m steps, stepping to a wider span when the area outgrows the span's longest
     * length; the span's rate per m² gives a "from" price. Null without guests or a
     * known layout. Always shown with the caveat — final pricing is confirmed by staff.
     *
     * @return array{format:string, layout_label:string, guests:int, area_m2:int, width_m:int, length_m:int, structure_m2:int, price:float|null, oversize:bool, pa:array{label:string, price:float|null}|null, note:string}|null
     */
    public function estimate(int $guests, string $layout): ?array
    {
        $sizing = $this->getConfig()['sizing'];

        $density = null;
        $layoutLabel = $layout;
        foreach ($sizing['densities'] as $d) {
            if ($d['layout'] === $layout) {
                $density = $d['m2_per_guest'];
                $layoutLabel = $d['label'] ?: $layout;
            }
        }

        $spans = $sizing['structures'];
        if ($guests <= 0 || ! $density || empty($spans)) {
            return null;
        }

        $area = (int) ceil($guests * $density);

        // Starting width from the guest-count tier (the framework agreed with Susan).
        $minWidth = 0;
        foreach ($sizing['tent_tiers'] as $tier) {
            if ($tier['max_guests'] === null || $guests <= $tier['max_guests']) {
                $minWidth = (int) ($tier['width_m'] ?? 0);
                break;
            }
        }

        // First span at or above that width whose longest length still fits the area.
        $chosen = null;
        foreach ($spans as $span) {
            if ($span['width_m'] < $minWidth) {
                continue;
            }
            $length = $this->roundLength($area / $span['width_m']);
            if ($span['max_length_m'] === null || $length <= $span['max_length_m']) {
                $chosen = $span + ['length_m' => $length];
                break;
            }
        }

        // Too big for any single span: quote the widest at the length needed and flag
        // it so staff design a multi-structure layout.
        $oversize = $chosen === null;
        if ($oversize) {
            $widest = end($spans);
            $chosen = $widest + ['length_m' => $this->roundLength($area / $widest['width_m'])];
        }

        $structureM2 = $chosen['width_m'] * $chosen['length_m'];

        $pa = null;
        foreach ($sizing['pa_tiers'] as $tier) {
            if ($tier['max_guests'] === null || $guests <= $tier['max_guests']) {
                $pa = ['label' => $tier['label'], 'price' => $tier['price']];
                break;
            }
        }

        return [
            'format' => $layout,
            'layout_label' => $layoutLabel,
            'guests' => $guests,
            'area_m2' => $area,
            'width_m' => $chosen['width_m'],
            'length_m' => $chosen['length_m'],
            'structure_m2' => $structureM2,
            'price' => $chosen['price_per_m2'] ? round($structureM2 * $chosen['price_per_m2']) : null,
            'oversize' => $oversize,
            'pa' => $pa,
            'note' => $sizing['note'],
        ];
    }

    /**
     * Normalise/caveat the sizing config, filling defaults so partial admin edits and
     * older stored configs (no sizing block, or only tiers + note) still work.
     *
     * @param  mixed  $sizing
     * @return array{tent_tiers: array<int, array<string, mixed>>, densities: array<int, array<string, mixed>>, structures: array<int, array<string, mixed>>, pa_tiers: array<int, array<string, mixed>>, note: string}
     */
    private function normaliseSizing(mixed $sizing): array
    {
        $default = $this->defaultSizing();
        if (! is_array($sizing)) {
            return $default;
        }

        $intOrNull = fn ($v) => ($v === null || $v === '') ? null : (int) $v;
        $numOrNull = fn ($v) => ($v === null || $v === '') ? null : (float) $v;
        $rows = fn (string $key) => array_values(array_filter((array) ($sizing[$key] ?? []), 'is_array'));

        $tiers = array_map(fn ($t) => [
            'max_guests' => $intOrNull($t['max_guests'] ?? null),
            'width_m' => $intOrNull($t['width_m'] ?? null),
            'label' => (string) ($t['label'] ?? ''),
        ], $rows('tent_tiers'));

        $densities = [];
        foreach ($rows('densities') as $d) {
            $layout = trim((string) ($d['layout'] ?? ''));
            $per = $numOrNull($d['m2_per_guest'] ?? null);
            if ($layout !== '' && $per > 0) {
                $densities[] = ['layout' => $layout, 'label' => (string) ($d['label'] ?? ''), 'm2_per_guest' => $per];
            }
        }

        $structures = [];
        foreach ($rows('structures') as $s) {
            $width = $intOrNull($s['width_m'] ?? null);
            if ($width > 0) {
                $structures[] = [
                    'width_m' => $width,
                    'max_length_m' => $intOrNull($s['max_length_m'] ?? null),
                    'price_per_m2' => $numOrNull($s['price_per_m2'] ?? null),
                ];
            }
        }
        usort($structures, fn ($a, $b) => $a['width_m'] <=> $b['width_m']);

        $pa = array_map(fn ($t) => [
            'max_guests' => $intOrNull($t['max_guests'] ?? null),
            'label' => (string) ($t['label'] ?? ''),
            'price' => $numOrNull($t['price'] ?? null),
        ], $rows('pa_tiers'));

        return [
            'tent_tiers' => $tiers ?: $default['tent_tiers'],
            'densities' => $densities ?: $default['densities'],
            'structures' => $structures ?: $default['structures'],
            'pa_tiers' => $pa ?: $default['pa_tiers'],
            'note' => array_key_exists('note', $sizing) ? (string) $sizing['note'] : $default['note'],
        ];
    }

    /**
     * Starter sizing guide, admin-editable. Width tiers are the 5 Oct framework;
     * floor area per guest is the "space required per person" row of the OmniSpace
     * capacity sheet (Aug 2022); spans, lengths and rates per m² are the A-frame rows
     * of the OmniSpace Rate Card 2024; PA tiers are the rate card's PA systems.
     * Susan still has to confirm which density/price source applies to Silver Sky.
     *
     * @return array{tent_tiers: array<int, array<string, mixed>>, densities: array<int, array<string, mixed>>, structures: array<int, array<string, mixed>>, pa_tiers: array<int, array<string, mixed>>, note: string}
     */
    private function defaultSizing(): array
    {
        return [
            'tent_tiers' => [
                ['max_guests' => 100, 'width_m' => 10, 'label' => 'Up to 100 guests — 10m tent'],
                ['max_guests' => 500, 'width_m' => 20, 'label' => 'Up to 500 guests — from a 20m tent'],
                ['max_guests' => 1000, 'width_m' => 25, 'label' => '500–1,000 guests — from a 25m tent'],
                ['max_guests' => null, 'width_m' => 30, 'label' => 'Over 1,000 guests — 30m+ structure'],
            ],
            'densities' => [
                ['layout' => 'banquet', 'label' => 'Banquet (seated at tables)', 'm2_per_guest' => 1.21],
                ['layout' => 'theater', 'label' => 'Theatre (rows of chairs)', 'm2_per_guest' => 0.8],
                ['layout' => 'cocktail', 'label' => 'Cocktail (standing)', 'm2_per_guest' => 0.8],
                ['layout' => 'classroom', 'label' => 'Classroom (tables & chairs)', 'm2_per_guest' => 1.44],
            ],
            'structures' => [
                ['width_m' => 10, 'max_length_m' => 25, 'price_per_m2' => 500.0],
                ['width_m' => 15, 'max_length_m' => 100, 'price_per_m2' => 400.0],
                ['width_m' => 20, 'max_length_m' => 215, 'price_per_m2' => 400.0],
                ['width_m' => 25, 'max_length_m' => 140, 'price_per_m2' => 440.0],
                ['width_m' => 30, 'max_length_m' => 80, 'price_per_m2' => 467.0],
                ['width_m' => 40, 'max_length_m' => 80, 'price_per_m2' => 400.0],
            ],
            'pa_tiers' => [
                ['max_guests' => 100, 'label' => 'PA system — 2 speakers', 'price' => 25000.0],
                ['max_guests' => 200, 'label' => 'PA system — 4 speakers', 'price' => 45000.0],
                ['max_guests' => 500, 'label' => 'PA system — 6 speakers + 2 subwoofers', 'price' => 100000.0],
                ['max_guests' => 1000, 'label' => 'PA system — 8 speakers + 2 subwoofers', 'price' => 220000.0],
                ['max_guests' => null, 'label' => 'PA system — 10 speakers + 2 subwoofers', 'price' => 350000.0],
            ],
            'note' => 'Indicative only — our team confirms the exact structure and pricing for your venue.',
        ];
    }

    /**
     * Sensible starting defaults for a fresh install — the admin adjusts these.
     * Mirrors the seeded Silversky config so a brand-new install still has a usable planner.
     */
    public function defaultConfig(): array
    {
        return [
            'enabled' => false, // quote-first by default; admin enables the guided wizard
            'questions' => [
                ['key' => 'guests', 'label' => 'How many guests are you expecting?', 'type' => 'number'],
                ['key' => 'venue_type', 'label' => 'Is your venue indoor or outdoor?', 'type' => 'select', 'options' => [
                    ['value' => 'indoor', 'label' => 'Indoor'],
                    ['value' => 'outdoor', 'label' => 'Outdoor'],
                    ['value' => 'both', 'label' => 'A bit of both'],
                ]],
                ['key' => 'has_catering', 'label' => 'Is catering already arranged?', 'type' => 'boolean', 'satisfies_line' => 'catering'],
                ['key' => 'has_sanitation', 'label' => 'Do you already have sanitation arrangements?', 'type' => 'boolean', 'satisfies_line' => 'sanitation'],
            ],
            'category_rules' => [
                ['category_id' => 'furniture-chairs', 'per_guests' => 1],
                ['category_id' => 'furniture-tables', 'per_guests' => 8],
                ['category_id' => 'sanitation-portable', 'per_guests' => 50],
                ['category_id' => 'sanitation-handwash', 'per_guests' => 100],
            ],
            'sizing' => $this->defaultSizing(),
        ];
    }

    /**
     * Compute recommendations from a customer's wizard/chat answers.
     *
     * @param  array<string, mixed>  $answers  keyed by question key
     * @return array{guests:int, satisfied_lines:array<int,string>, suggested:array<int,array{category_id:string,qty:int}>}
     */
    public function recommend(array $answers): array
    {
        $config = $this->getConfig();
        $guests = max(0, (int) ($answers['guests'] ?? 0));

        // Which per-guests ratio applies to each category (for sizing), and which
        // categories are part of the always-on "standard kit" (baseline). A rule is
        // baseline unless explicitly flagged `baseline: false` — so a category can be
        // sized by guests yet only appear when an answer opts into it (e.g. a specific
        // chair style chosen in the planner).
        $ratios = [];
        $baseline = [];
        foreach ($config['category_rules'] as $rule) {
            $per = (int) ($rule['per_guests'] ?? 0);
            $catId = (string) ($rule['category_id'] ?? '');
            if ($per > 0 && $catId !== '') {
                $ratios[$catId] = $per;
                if (($rule['baseline'] ?? true) !== false) {
                    $baseline[] = $catId;
                }
            }
        }

        // Service lines the customer says are already handled (skip/de-emphasise them).
        $satisfied = [];
        foreach ($config['questions'] as $q) {
            if (! $this->questionApplies($q, $answers)) {
                continue;
            }
            if (($q['type'] ?? '') === 'boolean' && ! empty($q['satisfies_line']) && $this->truthy($answers[$q['key']] ?? null)) {
                $satisfied[] = (string) $q['satisfies_line'];
            }
        }
        $satisfied = array_values(array_unique($satisfied));

        // Build the set of wanted categories, preserving first-seen order:
        //   • baseline: every category that has a per-guests rule (the "standard kit"), and
        //   • opt-in:   categories an answer explicitly includes.
        $wanted = [];
        $add = function (string $catId) use (&$wanted): void {
            $catId = trim($catId);
            if ($catId !== '' && ! in_array($catId, $wanted, true)) {
                $wanted[] = $catId;
            }
        };

        foreach ($baseline as $catId) {
            $add($catId);
        }
        foreach ($config['questions'] as $q) {
            if (! $this->questionApplies($q, $answers)) {
                continue;
            }
            foreach ($this->includedCategories($q, $answers[$q['key'] ?? ''] ?? null) as $catId) {
                $add($catId);
            }
        }

        // Size each wanted category: guest-scaled where a ratio exists, otherwise a single unit.
        // Categories whose service line is already handled are dropped entirely.
        $suggested = [];
        foreach ($wanted as $catId) {
            $line = explode('-', $catId)[0];
            if (in_array($line, $satisfied, true)) {
                continue;
            }

            if (isset($ratios[$catId])) {
                if ($guests <= 0) {
                    continue; // guest-scaled categories need a guest count to size
                }
                $qty = (int) ceil($guests / $ratios[$catId]);
            } else {
                $qty = 1; // opt-in extras default to a single unit the customer can adjust
            }

            $suggested[] = ['category_id' => $catId, 'qty' => $qty];
        }

        return [
            'guests' => $guests,
            'satisfied_lines' => $satisfied,
            'suggested' => $suggested,
            'space' => $this->estimate($guests, (string) ($answers['seating_format'] ?? '')),
        ];
    }

    private function roundLength(float $metres): int
    {
        $step = self::SPACE_LENGTH_STEP;

        return max(self::SPACE_MIN_LENGTH, (int) (ceil($metres / $step) * $step));
    }

    /**
     * Categories an answer pulls into the plan. A select/multiselect option may carry
     * `include_categories`; a boolean or plain question may carry a question-level
     * `include_categories` applied when the answer is truthy / non-empty.
     *
     * @param  array<string, mixed>  $q
     * @return array<int, string>
     */
    private function includedCategories(array $q, mixed $answer): array
    {
        $type = $q['type'] ?? '';
        $out = [];

        if ($type === 'select') {
            foreach ($q['options'] ?? [] as $opt) {
                if ((string) ($opt['value'] ?? '') === (string) $answer) {
                    $out = array_merge($out, (array) ($opt['include_categories'] ?? []));
                }
            }
        } elseif ($type === 'multiselect') {
            $picked = is_array($answer) ? array_map('strval', $answer) : [];
            foreach ($q['options'] ?? [] as $opt) {
                if (in_array((string) ($opt['value'] ?? ''), $picked, true)) {
                    $out = array_merge($out, (array) ($opt['include_categories'] ?? []));
                }
            }
        } elseif ($type === 'boolean') {
            if ($this->truthy($answer)) {
                $out = array_merge($out, (array) ($q['include_categories'] ?? []));
            }
        }

        // A question-level include on a select also fires when any value is chosen.
        if ($type === 'select' && $answer !== null && $answer !== '') {
            $out = array_merge($out, (array) ($q['include_categories'] ?? []));
        }

        return array_values(array_filter(array_map('strval', $out), fn ($c) => $c !== ''));
    }

    /**
     * A question only applies when its `depends_on` condition is met (or it has none).
     * `depends_on` = {"key": "venue_type", "value": "outdoor"} — value may be a scalar
     * or a list of acceptable values.
     *
     * @param  array<string, mixed>  $q
     * @param  array<string, mixed>  $answers
     */
    private function questionApplies(array $q, array $answers): bool
    {
        $dep = $q['depends_on'] ?? null;
        if (! is_array($dep) || empty($dep['key'])) {
            return true;
        }

        $actual = $answers[$dep['key']] ?? null;
        $expected = $dep['value'] ?? null;

        if (is_array($expected)) {
            return in_array((string) $actual, array_map('strval', $expected), true);
        }

        return (string) $actual === (string) $expected;
    }

    private function truthy(mixed $v): bool
    {
        return in_array($v, [true, 1, '1', 'yes', 'true', 'on'], true);
    }
}
