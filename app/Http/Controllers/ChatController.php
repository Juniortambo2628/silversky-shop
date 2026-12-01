<?php

namespace App\Http\Controllers;

use App\Services\ChatbotService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Public endpoint for the storefront chat widget. Matching is rule-based (no LLM);
 * see ChatbotService. Under `chat/*`, which is CSRF-exempt like the order API.
 */
class ChatController extends Controller
{
    public function __construct(private readonly ChatbotService $chatbot) {}

    public function ask(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'message' => 'nullable|string|max:500',
            'intent' => 'nullable|string|max:40',
        ]);

        return response()->json($this->chatbot->ask(
            $validated['message'] ?? '',
            $validated['intent'] ?? null,
        ));
    }
}
