<?php

namespace Tests\Feature;

use Database\Seeders\AdminUserSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** The repository is public, so admin accounts and their password come only from the environment. */
class AdminUserSeederTest extends TestCase
{
    use RefreshDatabase;

    private function setEnv(string $key, ?string $value): void
    {
        if ($value === null) {
            putenv($key);
            unset($_ENV[$key], $_SERVER[$key]);

            return;
        }
        putenv("{$key}={$value}");
        $_ENV[$key] = $_SERVER[$key] = $value;
    }

    protected function tearDown(): void
    {
        $this->setEnv('SEED_ADMIN_USERS', null);
        $this->setEnv('SEED_ADMIN_PASSWORD', null);
        parent::tearDown();
    }

    public function test_it_changes_nothing_without_the_environment_settings(): void
    {
        DB::table('admin_users')->insert(['username' => 'keep@example.com', 'display_name' => 'Keep', 'role' => 'super_admin', 'active' => 1, 'password_hash' => 'x']);
        $before = DB::table('admin_users')->count();

        $this->setEnv('SEED_ADMIN_USERS', 'new@example.com|New Person|super_admin');
        $this->seed(AdminUserSeeder::class); // no password set

        $this->assertSame($before, DB::table('admin_users')->count());
        $this->assertDatabaseMissing('admin_users', ['username' => 'new@example.com']);
    }

    public function test_it_seeds_only_the_accounts_given_in_the_environment(): void
    {
        $this->setEnv('SEED_ADMIN_USERS', 'owner@example.com|Owner|super_admin; editor@example.com|Editor');
        $this->setEnv('SEED_ADMIN_PASSWORD', 'a-strong-test-password');

        $this->seed(AdminUserSeeder::class);

        $this->assertDatabaseHas('admin_users', ['username' => 'owner@example.com', 'role' => 'super_admin']);
        $this->assertDatabaseHas('admin_users', ['username' => 'editor@example.com', 'role' => 'product_editor']);
        $this->assertSame(2, DB::table('admin_users')->count());
    }
}
