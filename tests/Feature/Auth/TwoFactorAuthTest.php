<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

class TwoFactorAuthTest extends TestCase
{
    use RefreshDatabase;

    private function otpFor(User $user): string
    {
        // Fortify stores the secret with encrypt() (serialized), so decrypt(), not decryptString().
        $secret = decrypt($user->fresh()->two_factor_secret);

        return app(Google2FA::class)->getCurrentOtp($secret);
    }

    private function enableAndConfirm(User $user): void
    {
        $this->actingAs($user)->postJson('/user/two-factor-authentication')->assertSuccessful();
        $this->actingAs($user)
            ->postJson('/user/confirmed-two-factor-authentication', ['code' => $this->otpFor($user)])
            ->assertSuccessful();

        $this->assertNotNull($user->fresh()->two_factor_confirmed_at);

        // The confirm step consumes that code (single-use, cached). Clear it so the
        // same 30-second window's code can be reused by the challenge in-test.
        Cache::flush();
    }

    public function test_user_can_enable_and_confirm_two_factor(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->postJson('/user/two-factor-authentication')->assertSuccessful();
        $this->assertNotNull($user->fresh()->two_factor_secret);
        $this->assertNull($user->fresh()->two_factor_confirmed_at, 'not confirmed until a code is submitted');

        $this->actingAs($user)
            ->postJson('/user/confirmed-two-factor-authentication', ['code' => $this->otpFor($user)])
            ->assertSuccessful();

        $this->assertNotNull($user->fresh()->two_factor_confirmed_at);
        $this->assertCount(8, $user->fresh()->recoveryCodes());
    }

    public function test_login_diverts_to_challenge_and_completes_with_valid_code(): void
    {
        $user = User::factory()->create(['password' => Hash::make('secret-password')]);
        $this->enableAndConfirm($user);
        $this->app['auth']->guard('web')->logout();

        // Correct password alone does not log in — it diverts to the challenge.
        $response = $this->post('/login', ['email' => $user->email, 'password' => 'secret-password']);
        $response->assertRedirect('/two-factor-challenge');
        $this->assertGuest();

        // The right code completes login.
        $this->post('/two-factor-challenge', ['code' => $this->otpFor($user)]);
        $this->assertAuthenticatedAs($user->fresh());
    }

    public function test_wrong_code_is_rejected_and_keeps_user_out(): void
    {
        $user = User::factory()->create(['password' => Hash::make('secret-password')]);
        $this->enableAndConfirm($user);
        $this->app['auth']->guard('web')->logout();

        $this->post('/login', ['email' => $user->email, 'password' => 'secret-password'])
            ->assertRedirect('/two-factor-challenge');

        $this->post('/two-factor-challenge', ['code' => '000000'])->assertSessionHasErrors();
        $this->assertGuest();
    }

    public function test_recovery_code_completes_the_challenge(): void
    {
        $user = User::factory()->create(['password' => Hash::make('secret-password')]);
        $this->enableAndConfirm($user);
        $recovery = $user->fresh()->recoveryCodes()[0];
        $this->app['auth']->guard('web')->logout();

        $this->post('/login', ['email' => $user->email, 'password' => 'secret-password'])
            ->assertRedirect('/two-factor-challenge');

        $this->post('/two-factor-challenge', ['recovery_code' => $recovery]);
        $this->assertAuthenticatedAs($user->fresh());
    }
}
