<?php

namespace Tests\Unit;

use Branding;
use Tests\TestCase;

/**
 * Verifies core/Branding.php matches the Silversky brand guide (§7).
 */
class BrandingTest extends TestCase
{
    public function test_brand_colors_are_defined(): void
    {
        $this->assertSame('#17ACE3', Branding::BLUE);      // Silversky Blue (primary)
        $this->assertSame('#939598', Branding::SILVER);    // Silversky Silver
        $this->assertSame('#2C2C2C', Branding::BODY_TEXT); // Body copy
        $this->assertSame('#FFFFFF', Branding::WHITE);
    }

    public function test_legacy_colour_aliases_map_to_silversky(): void
    {
        // core/Invoice.php and core/Mailer.php still reference the old OmniShop
        // constant names; they must alias onto the Silversky palette.
        $this->assertSame(Branding::BLUE, Branding::TEAL);
        $this->assertSame(Branding::BODY_TEXT, Branding::CHARCOAL);
        $this->assertSame(Branding::SILVER, Branding::GREY);
        $this->assertSame(Branding::BLUE_LIGHT, Branding::LT_TEAL);
    }

    public function test_typography_constants_are_set(): void
    {
        $this->assertStringContainsString('Nunito', Branding::HEADING_FONT);
        $this->assertStringContainsString('Nunito', Branding::BODY_FONT);
        $this->assertSame('Making Events Happen', Branding::TAGLINE);
    }

    public function test_logo_paths_are_defined(): void
    {
        $this->assertNotEmpty(Branding::LOGO_STANDARD);
        $this->assertNotEmpty(Branding::LOGO_BLUE_BG);
        $this->assertNotEmpty(Branding::LOGO_WHITE);
        // Legacy aliases still used by invoice/mailer.
        $this->assertNotEmpty(Branding::LOGO_WHITE_BG);
        $this->assertNotEmpty(Branding::LOGO_TRANSPARENT_BG);
        $this->assertNotEmpty(Branding::LOGO_INVOICE);
    }

    public function test_css_variables_returns_string(): void
    {
        $css = Branding::cssVariables();
        $this->assertIsString($css);
        $this->assertStringContainsString('--brand-blue:', $css);
        $this->assertStringContainsString(Branding::BLUE, $css);
    }

    public function test_extended_colors_are_defined(): void
    {
        $this->assertNotEmpty(Branding::BLUE_DARK);
        $this->assertNotEmpty(Branding::BLUE_LIGHT);
        $this->assertNotEmpty(Branding::BORDER_GREY);
        $this->assertNotEmpty(Branding::DARK);
        $this->assertNotEmpty(Branding::LIGHT_GREY);
        $this->assertNotEmpty(Branding::TABLE_ALT);
    }
}
