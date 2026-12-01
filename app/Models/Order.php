<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property string $id
 * @property int $user_id
 * @property string $event_slug
 * @property string $company_name
 * @property string $contact_name
 * @property string $email
 * @property string|null $phone
 * @property string|null $address
 * @property string|null $tax_id
 * @property string $delivery_site
 * @property string|null $special_instructions
 * @property string $payment_method
 * @property float $subtotal
 * @property float $vat
 * @property float $total
 * @property string $status
 * @property string|null $payment_reference
 * @property string $created_at
 * @property string $updated_at
 */
class Order extends Model
{
    public const STATUSES = ['Pending', 'Approved', 'Invoiced', 'Fulfilled', 'Cancelled'];

    public const VERIFICATION_STATUSES = ['unverified', 'pending', 'verified', 'rejected'];

    /**
     * Delivery/tracking state machines, keyed by transport_mode. Kept separate
     * from the business `status` above. The first entry is the implicit default
     * when delivery_status is null.
     */
    public const DELIVERY_FLOWS = [
        'delivery' => ['pending', 'assigned', 'en_route', 'arrived', 'delivered'],
        'self_pickup' => ['pending', 'preparing', 'ready_for_pickup', 'collected'],
    ];

    /**
     * Human labels for each delivery status.
     */
    public const DELIVERY_STATUS_LABELS = [
        'pending' => 'Pending',
        'assigned' => 'Driver assigned',
        'en_route' => 'On the way',
        'arrived' => 'Arrived at venue',
        'delivered' => 'Delivered',
        'preparing' => 'Preparing',
        'ready_for_pickup' => 'Ready for pickup',
        'collected' => 'Collected',
    ];

    /**
     * The ordered status flow for an order's transport mode.
     *
     * @return array<int, string>
     */
    public static function deliveryFlowFor(?string $transportMode): array
    {
        return self::DELIVERY_FLOWS[$transportMode] ?? self::DELIVERY_FLOWS['delivery'];
    }

    /**
     * Terminal statuses beyond which live tracking stops.
     */
    public const DELIVERY_TERMINAL = ['delivered', 'collected'];

    public $incrementing = false;

    protected $keyType = 'string';

    protected $table = 'orders';

    protected $fillable = [
        'id',
        'user_id',
        'event_slug',
        'company_name',
        'contact_name',
        'email',
        'phone',
        'address',
        'tax_id',
        'delivery_site',
        'delivery_lat',
        'delivery_lng',
        'delivery_landmark',
        'event_date',
        'event_end_date',
        'delivery_day',
        'event_type',
        'guest_count',
        'event_theme',
        'setup_time',
        'transport_mode',
        'driver_id',
        'delivery_status',
        'special_instructions',
        'payment_method',
        'subtotal',
        'discount_amount',
        'discount_code',
        'discount_label',
        'vat',
        'total',
        'status',
        'payment_reference',
        'custom_order_id',
        'client_payment_reference',
        'payment_verification_status',
        'payment_verified_at',
        'payment_verified_by',
        'created_at',
        'updated_at',
    ];

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class, 'order_id', 'id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id', 'id');
    }

    public function locations(): HasMany
    {
        return $this->hasMany(OrderLocation::class, 'order_id', 'id');
    }

    public function driver(): BelongsTo
    {
        return $this->belongsTo(AdminUser::class, 'driver_id', 'id');
    }
}
