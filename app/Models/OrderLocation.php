<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A single GPS breadcrumb reported by a driver for an order. The full set of
 * rows for an order (in id order) is the delivery route; the last row is the
 * driver's current position.
 *
 * @property int $id
 * @property string $order_id
 * @property float $lat
 * @property float $lng
 * @property string $recorded_at
 */
class OrderLocation extends Model
{
    public $timestamps = false;

    protected $table = 'order_locations';

    protected $fillable = [
        'order_id',
        'lat',
        'lng',
        'recorded_at',
    ];

    protected $casts = [
        'lat' => 'float',
        'lng' => 'float',
    ];

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'order_id', 'id');
    }
}
