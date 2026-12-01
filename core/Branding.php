<?php

/**
 * Branding — Single source of truth for all brand colors, fonts, and logo paths.
 *
 * Source: Silversky Events Brand Guide §7 (Quick Reference Card)
 * Every PHP file that needs brand values should reference this class.
 */
class Branding
{
    // ── Brand Colors (per brand guide §7) ──
    public const BLUE        = '#17ACE3';  // PRIMARY — Headlines, accents, section headers, active elements
    public const SILVER      = '#939598';  // PRIMARY — Body text in marketing, supporting text, subtle backgrounds
    public const WHITE       = '#FFFFFF';  // Primary background
    public const BLACK       = '#000000';  // Dark-background logo variants only, used sparingly
    public const BODY_TEXT   = '#2C2C2C';  // Near-black, document/proposal body copy — never sky blue or grey
    public const STEEL_BLUE  = '#2484C6';  // Dark-background variant, accent only on dark backgrounds
    public const LIGHT_TINT  = '#E8F5FC';  // Light blue tint for softening the palette

    // ── Extended / Derived ──
    public const BLUE_DARK   = '#1290C4';
    public const BLUE_LIGHT  = '#f4fbfe';
    public const BORDER_GREY = '#e0e0e0';
    public const DARK        = '#1a1a1a';
    public const LIGHT_GREY  = '#c5c7c9';
    public const TABLE_ALT   = '#f0f8fc';
    public const PALE        = '#E8F6FC';  // Light fill for alternating rows

    // ── Legacy colour aliases ──
    // OmniShop's constant names, still referenced by core/Invoice.php and core/Mailer.php.
    // Mapped onto the Silversky palette so invoices/emails render without editing those files.
    public const TEAL     = self::BLUE;        // was OmniShop teal → Silversky Blue (primary)
    public const LT_TEAL  = self::BLUE_LIGHT;  // light accent
    public const CHARCOAL = self::BODY_TEXT;   // near-black body text
    public const GREY     = self::SILVER;      // secondary/supporting text

    // ── Typography (per brief §7) ──
    public const HEADING_FONT  = "'Nunito', 'Lato', Arial, Helvetica, sans-serif";
    public const BODY_FONT     = "'Nunito', 'Lato', Arial, Helvetica, sans-serif";
    public const HEADLINE_WEIGHT = '700';   // Nunito Bold
    public const SUBHEAD_WEIGHT  = '600';   // Nunito SemiBold
    public const BODY_WEIGHT     = '400';   // Nunito Regular
    public const TAGLINE       = 'Making Events Happen';

    // ── Logo Paths (per brief §8 mapping) ──
    public const LOGO_STANDARD  = '/brand/logo-standard.svg';   // White bg (default)
    public const LOGO_BLUE_BG   = '/brand/logo-blue-bg.svg';    // Blue background
    public const LOGO_CHROME    = '/brand/logo-chrome.svg';     // Premium/chrome
    public const LOGO_WHITE     = '/brand/logo-white.svg';      // Black/dark background
    // Alias for legacy code compatibility
    public const LOGO_WHITE_BG       = self::LOGO_STANDARD;
    public const LOGO_TRANSPARENT_BG = self::LOGO_BLUE_BG;
    public const LOGO_INVOICE        = self::LOGO_STANDARD;

    // ── Service Lines ──
    public const SERVICE_LINES = [
        'catering'    => ['name' => 'Catering',                   'slug' => 'catering',  'icon' => '🍽️'],
        'sanitation'  => ['name' => 'Mobile Sanitation (Sanloo)', 'slug' => 'sanitation', 'icon' => '🚻'],
        'av'          => ['name' => 'Audiovisual & Technical Production', 'slug' => 'av', 'icon' => '🎬'],
        'furniture'   => ['name' => 'Furniture & Accessories',    'slug' => 'furniture', 'icon' => '🪑'],
    ];

    // ── CSS Variable Mapping ──
    public static function cssVariables(): string
    {
        return implode('; ', [
            '--brand-blue: ' . self::BLUE,
            '--brand-blue-dark: ' . self::BLUE_DARK,
            '--brand-blue-pale: ' . self::PALE,
            '--brand-blue-light: ' . self::BLUE_LIGHT,
            '--brand-silver: ' . self::SILVER,
            '--color-text: ' . self::BODY_TEXT,
            '--color-text-secondary: ' . self::SILVER,
            '--font-family: ' . self::BODY_FONT,
        ]);
    }

    // ── Helper: get logo data URI for PDF embedding ──
    public static function logoDataUri(): string
    {
        $candidates = [
            PUBLIC_PATH . '/brand/logo-standard.svg',
            STATIC_PATH . '/images/omnispace-logo.jpg',
        ];

        foreach ($candidates as $path) {
            if (! is_readable($path)) {
                continue;
            }

            $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
            $mime = match ($ext) {
                'svg' => 'image/svg+xml',
                'png' => 'image/png',
                'webp' => 'image/webp',
                'gif' => 'image/gif',
                default => 'image/jpeg',
            };

            return 'data:' . $mime . ';base64,' . base64_encode((string) file_get_contents($path));
        }

        return '';
    }

    // ── Helper: get email logo path ──
    public static function emailLogoPath(): ?string
    {
        $candidates = [
            PUBLIC_PATH . '/brand/logo-standard.svg',
            STATIC_PATH . '/images/omnispace-logo-white.png',
            STATIC_PATH . '/images/omnispace-logo.jpg',
        ];

        foreach ($candidates as $path) {
            if (is_readable($path)) {
                return $path;
            }
        }

        return null;
    }
}
