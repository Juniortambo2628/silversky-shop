<?php

namespace App\Support;

use App\Models\Setting;

/**
 * Single source of truth for the Silver Sky quote Terms & Conditions.
 *
 * Used both by the public /terms page and by the quote PDF (core/Invoice.php),
 * so the wording never drifts between the two. The default clauses are lifted
 * verbatim from the Silver Sky Zoho quote; an admin can override them by storing
 * a JSON array under the `terms_and_conditions` setting.
 */
class Terms
{
    /** Clauses as they appear on the Silver Sky quote. */
    public const DEFAULT_CLAUSES = [
        'Set up/set down timeline — Minimum 2 days set up and set down. Any consideration other than this to be communicated in advance and additional charges may apply.',
        'Please note that changes to set up/set down timelines may lead to changes in completion dates and/or cost.',
        'Quotation subject to recce as necessary and may change if these assumptions change or vary.',
        'Quotation covers rental of our equipment/provision of services for the specified period only. If rental period is extended/if items are not returned/vacated/released within the stipulated rental period, we reserve the right to charge additional fees including costs related to any business lost as a result of the extension.',
        'Payment STRICTLY 100% in advance. Mobilization will only begin upon signing/acknowledgement of the quote and payment as indicated above. Silversky reserves the right to vary build schedule and completion dates if payment is not made as per the terms indicated.',
        'Client to book venue in advance to allow adequate time for set up and set down. Accelerated build schedules that require larger crews or night shifts shall incur additional fees.',
        'Client agrees to indemnify us against any injury or loss while using the equipment/accessories unless this can be proven to be a direct result of negligence or omissions on the part of Silversky.',
        'Following handover, Client is responsible for safety and security of the products and will be held liable for any damage to property and structures.',
        'All pricing information, discounts, or packaging contained in this document are valid for this event/transaction/client only and are confidential.',
    ];

    /** Closing acknowledgement line shown under the clauses. */
    public const ACKNOWLEDGEMENT = 'By receiving/acknowledging the quote both parties agree to abide by all terms and conditions indicated herein.';

    /**
     * The clauses to display — the admin override if a valid one is stored,
     * otherwise the defaults. Always returns a non-empty list of strings.
     *
     * @return array<int, string>
     */
    public static function clauses(): array
    {
        $raw = optional(Setting::where('key', 'terms_and_conditions')->first())->value;

        if (is_string($raw) && $raw !== '') {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                $clauses = array_values(array_filter(array_map(
                    static fn ($c) => is_string($c) ? trim($c) : '',
                    $decoded
                ), static fn ($c) => $c !== ''));

                if (! empty($clauses)) {
                    return $clauses;
                }
            }
        }

        return self::DEFAULT_CLAUSES;
    }
}
