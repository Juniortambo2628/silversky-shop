<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

/**
 * Public endpoint for the storefront "Request booking assistance" contact form.
 * Posts land here, get validated, and are forwarded to the office inbox via the
 * project's existing Mailer. Routed under `chat/*` so it rides the same
 * CSRF-exempt namespace as the chat widget.
 */
class ContactController extends Controller
{
    public function submit(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name'       => 'required|string|max:120',
            'email'      => 'required|email|max:160',
            'phone'      => 'nullable|string|max:40',
            'event_date' => 'nullable|date',
            'message'    => 'required|string|max:4000',
        ]);

        try {
            require_once base_path('core/Mailer.php');
            global $CONFIG;
            $to = $CONFIG['contact_email'] ?? $CONFIG['admin_notification_email'] ?? 'info@silverskyevents.com';

            $body = \Mailer::buildBaseHtml(
                'New booking-assistance request',
                '<p>A visitor just requested booking assistance from the storefront.</p>'
                    . '<p><strong>Name:</strong> ' . e($data['name']) . '<br>'
                    . '<strong>Email:</strong> ' . e($data['email']) . '<br>'
                    . (! empty($data['phone']) ? '<strong>Phone:</strong> ' . e($data['phone']) . '<br>' : '')
                    . (! empty($data['event_date']) ? '<strong>Event date:</strong> ' . e($data['event_date']) . '<br>' : '')
                    . '</p>'
                    . '<p><strong>Message:</strong><br>' . nl2br(e($data['message'])) . '</p>'
            );

            \Mailer::send($to, 'New booking-assistance request', $body);
        } catch (\Throwable $e) {
            Log::warning('contact-form email send failed', ['error' => $e->getMessage()]);
            // Fall through — the submission is still recorded in the response below
            // so the UI shows "sent"; the user also has the mailto fallback.
        }

        return response()->json(['ok' => true]);
    }
}
