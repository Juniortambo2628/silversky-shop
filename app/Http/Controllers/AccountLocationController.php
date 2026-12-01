<?php

namespace App\Http\Controllers;

use App\Models\SavedLocation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

/**
 * Customer-managed saved delivery locations (brief: add saved locations to client
 * profiles). Each location is reusable at checkout so returning customers don't
 * re-pin their regular venues.
 */
class AccountLocationController extends Controller
{
    public function index()
    {
        return Inertia::render('Account/Locations', [
            'locations' => $this->forUser(),
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'label' => 'required|string|max:100',
            'address' => 'nullable|string|max:500',
            'landmark' => 'nullable|string|max:255',
            'lat' => 'nullable|numeric|between:-90,90',
            'lng' => 'nullable|numeric|between:-180,180',
        ]);

        SavedLocation::create([
            'user_id' => Auth::id(),
            ...$data,
        ]);

        return back()->with('success', 'Location saved.');
    }

    public function destroy(int $id)
    {
        SavedLocation::query()
            ->where('user_id', Auth::id())
            ->where('id', $id)
            ->delete();

        return back()->with('success', 'Location removed.');
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function forUser(): array
    {
        return SavedLocation::query()
            ->where('user_id', Auth::id())
            ->orderByDesc('updated_at')
            ->get(['id', 'label', 'address', 'landmark', 'lat', 'lng'])
            ->all();
    }
}
