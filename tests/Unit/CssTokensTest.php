<?php

namespace Tests\Unit;

use Tests\TestCase;

/**
 * Verifies the design-token CSS carries the Silversky palette (brief §7).
 * The source of truth moved from OmniShop's static/css/tokens.css to the
 * Vite-compiled resources/css/app.css.
 */
class CssTokensTest extends TestCase
{
    private string $tokensPath;

    protected function setUp(): void
    {
        parent::setUp();
        $this->tokensPath = __DIR__ . '/../../resources/css/app.css';
    }

    public function test_tokens_file_exists(): void
    {
        $this->assertFileExists($this->tokensPath);
    }

    public function test_brand_colors_in_tokens_match_branding(): void
    {
        $css = file_get_contents($this->tokensPath);

        $this->assertStringContainsStringIgnoringCase('#17ACE3', $css, 'Silversky Blue missing from app.css');
        $this->assertStringContainsStringIgnoringCase('#939598', $css, 'Silversky Silver missing from app.css');
        $this->assertStringContainsStringIgnoringCase('#2C2C2C', $css, 'Body text colour missing from app.css');
    }

    public function test_font_is_nunito(): void
    {
        $css = file_get_contents($this->tokensPath);
        $this->assertStringContainsString('Nunito', $css, 'Nunito font should be in app.css');
    }

    public function test_no_montserrat_font(): void
    {
        $css = file_get_contents($this->tokensPath);
        $this->assertStringNotContainsString('Montserrat', $css, 'Montserrat should not be in app.css');
    }
}
