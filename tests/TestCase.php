<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    use CreatesApplication;

    protected function setUp(): void
    {
        parent::setUp();

        // Stub the @vite directive so page-rendering tests don't require a built
        // manifest (public/build is gitignored and CI doesn't run `npm run build`).
        $this->withoutVite();

        // core/Branding.php is a non-namespaced legacy class not in the Composer
        // autoload map; the branding unit tests reference it directly.
        require_once __DIR__ . '/../core/Branding.php';
    }
}
