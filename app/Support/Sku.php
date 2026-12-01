<?php

namespace App\Support;

/**
 * Silver Sky product code helper.
 *
 * Catalogue products carry a Silver Sky-specific code prefix ("SSE-", for Silver Sky
 * Events) so they're identifiable even where the offering overlaps OmniSpace. The
 * prefix is part of the stored code and what customers see.
 *
 * Image files, the preferred-image overrides, and historical order rows predate the
 * prefix and are keyed by the BARE code (e.g. "CH001"). Rather than rename assets or
 * rewrite history, matching strips the prefix with base(): "SSE-CH001" → "CH001". New
 * product codes are normalised through withPrefix() so everything added stays branded.
 */
class Sku
{
    public const PREFIX = 'SSE-';

    /** The code without the Silver Sky prefix, upper-cased (for matching assets/history). */
    public static function base(string $code): string
    {
        $code = strtoupper(trim($code));

        return str_starts_with($code, self::PREFIX) ? substr($code, strlen(self::PREFIX)) : $code;
    }

    /** The code with the Silver Sky prefix, upper-cased (for storing new codes). */
    public static function withPrefix(string $code): string
    {
        $code = strtoupper(trim($code));

        if ($code === '') {
            return $code;
        }

        return str_starts_with($code, self::PREFIX) ? $code : self::PREFIX . $code;
    }

    /**
     * Add prefix-stripped aliases to a code-keyed map so a lookup by either the
     * full "SSE-xxx" code or the bare "xxx" code resolves to the same value.
     *
     * @param  array<string, mixed>  $map  keyed by (any-case) product code
     * @return array<string, mixed>        upper-cased keys, with both prefixed and bare aliases
     */
    public static function aliasKeys(array $map): array
    {
        $out = [];
        foreach ($map as $code => $value) {
            $code = strtoupper((string) $code);
            $out[$code] = $value;
            $base = self::base($code);
            $out[$base] ??= $value;
            $out[self::PREFIX . $base] ??= $value;
        }

        return $out;
    }
}
