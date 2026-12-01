<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A reusable delivery venue a signed-in customer has saved to their profile.
 */
class SavedLocation extends Model
{
    protected $fillable = [
        'user_id',
        'label',
        'address',
        'landmark',
        'lat',
        'lng',
    ];

    protected $casts = [
        'lat' => 'float',
        'lng' => 'float',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
