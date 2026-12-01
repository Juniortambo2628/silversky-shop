<?php

namespace Tests\Feature\Auth;

use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Socialite\Contracts\User as SocialiteUser;
use Laravel\Socialite\Facades\Socialite;
use Mockery;
use Tests\TestCase;

class GoogleOAuthTest extends TestCase
{
    use RefreshDatabase;

    private function configureGoogle(): void
    {
        Setting::updateOrCreate(['key' => 'google_client_id'], ['value' => 'test-id']);
        Setting::updateOrCreate(['key' => 'google_client_secret'], ['value' => 'test-secret']);
    }

    private function fakeGoogleUser(string $id, string $email, string $name = 'Test Person'): void
    {
        $abstract = Mockery::mock(SocialiteUser::class);
        $abstract->shouldReceive('getId')->andReturn($id);
        $abstract->shouldReceive('getEmail')->andReturn($email);
        $abstract->shouldReceive('getName')->andReturn($name);
        $abstract->shouldReceive('getNickname')->andReturn(null);
        $abstract->shouldReceive('getAvatar')->andReturn('https://example.com/a.png');

        $provider = Mockery::mock('Laravel\Socialite\Contracts\Provider');
        $provider->shouldReceive('user')->andReturn($abstract);
        Socialite::shouldReceive('driver')->with('google')->andReturn($provider);
    }

    public function test_redirect_is_unavailable_when_not_configured(): void
    {
        $this->get('/auth/google/redirect')
            ->assertRedirect('/login');
    }

    public function test_callback_creates_a_verified_user_and_logs_in(): void
    {
        $this->configureGoogle();
        $this->fakeGoogleUser('google-123', 'newcustomer@example.com', 'New Customer');

        $response = $this->get('/auth/google/callback');

        $response->assertRedirect('/account/orders');
        $this->assertAuthenticated();

        $user = User::where('email', 'newcustomer@example.com')->first();
        $this->assertNotNull($user);
        $this->assertSame('google-123', $user->google_id);
        $this->assertNotNull($user->email_verified_at, 'Google accounts are pre-verified');
        $this->assertNull($user->password, 'OAuth-only account has no password');
    }

    public function test_callback_links_google_to_an_existing_email_account(): void
    {
        $this->configureGoogle();
        $existing = User::factory()->create([
            'email' => 'existing@example.com',
            'google_id' => null,
        ]);

        $this->fakeGoogleUser('google-999', 'existing@example.com');

        $this->get('/auth/google/callback')->assertRedirect('/account/orders');

        $existing->refresh();
        $this->assertSame('google-999', $existing->google_id);
        $this->assertAuthenticatedAs($existing);
        $this->assertSame(1, User::where('email', 'existing@example.com')->count(), 'No duplicate account created');
    }

    protected function tearDown(): void
    {
        Mockery::close();
        parent::tearDown();
    }
}
