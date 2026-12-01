<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class EmailVerificationFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_registration_sends_a_verification_email_and_leaves_user_unverified(): void
    {
        Notification::fake();

        $this->post('/register', [
            'name' => 'New Customer',
            'email' => 'new@example.com',
            'password' => 'password-123',
            'password_confirmation' => 'password-123',
        ]);

        $user = User::where('email', 'new@example.com')->firstOrFail();
        $this->assertFalse($user->hasVerifiedEmail());
        Notification::assertSentTo($user, VerifyEmail::class);
    }

    public function test_verification_is_non_blocking_for_order_history(): void
    {
        // An unverified customer must still reach their account area — verification
        // never gates checkout or order tracking (brief: inline account at checkout).
        $user = User::factory()->unverified()->create();

        $this->actingAs($user)
            ->get('/account/orders')
            ->assertOk();
    }
}
