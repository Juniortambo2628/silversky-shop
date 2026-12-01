<?php

require_once __DIR__ . '/Branding.php';

use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * Silver Sky QUOTE document (also used as the invoice/quote PDF).
 *
 * Mirrors the Silver Sky Zoho quote layout: company + QUOTE header, a quote-meta
 * grid, a grouped line table with Qty / Rate / Amount / Taxable Amount / VAT% / VAT
 * columns, KES totals, Silver Sky payment details, and the Terms & Conditions on a
 * second page. Line items with no price render as "POA" (price on application) and
 * are excluded from the totals, so audiovisual / sanitation items that are priced
 * per-event fit cleanly and can be priced in later.
 */
class Invoice {
    public static function generate($order, $items, $event, $config = null) {
        global $CONFIG;

        if ($config === null) {
            $config = $CONFIG;
        }

        $options = new Options();
        $options->set('isRemoteEnabled', true);
        $options->set('defaultFont', 'Helvetica');
        $options->set('isFontSubsettingEnabled', true);

        $dompdf = new Dompdf($options);

        $html = self::buildHtml($order, $items, $event, $config);

        $dompdf->loadHtml($html);
        $dompdf->setPaper('A4', 'portrait');
        $dompdf->render();

        return $dompdf->output();
    }

    private static function buildHtml($order, $items, $event, $config) {
        $blue       = Branding::BLUE;
        $pale       = Branding::PALE;
        $grey       = Branding::GREY;
        $dark       = Branding::DARK;
        $borderGrey = Branding::BORDER_GREY;

        $num = static fn ($n) => number_format((float) $n, 2);
        $kes = static fn ($n) => 'KES ' . number_format((float) $n, 2);

        $order_id = $order['custom_order_id'] ?? $order['id'];
        $date     = ! empty($order['created_at']) ? date('d/m/y', strtotime($order['created_at'])) : date('d/m/y');

        // Identifiers and payment details come from settings, then config/quote.php (server .env
        // QUOTE_*), never from code: the repository is public. See docs/deployment.md.
        $fromEnv = static fn (string $key): string => (string) (function_exists('config') ? config('quote.' . strtolower(substr($key, 6)), '') : '');

        // ── Company (Silver Sky; "differences limited to logo and payment information"). ──
        $company_name  = $config['quote_company_name']  ?? 'SILVERSKY EVENTS LIMITED';
        $company_addr  = $config['quote_company_address'] ?? "P.O BOX 1008-40100\nKisumu, Nyanza\nKenya";
        $company_pin   = $config['quote_company_pin'] ?? $fromEnv('QUOTE_COMPANY_PIN');
        $company_email = $config['quote_company_email']  ?? 'accounts@silverskyevents.com';
        $company_phone = $config['quote_company_phone'] ?? $fromEnv('QUOTE_COMPANY_PHONE');
        $vat_rate      = (float) ($config['vat_rate'] ?? 16);

        // ── Payment details (Silver Sky). ──
        $pay_account_name = $config['quote_account_name'] ?? 'SILVERSKY EVENTS LIMITED';
        $pay_account_kes  = $config['quote_account_kes'] ?? $fromEnv('QUOTE_ACCOUNT_KES');
        $pay_account_usd  = $config['quote_account_usd'] ?? $fromEnv('QUOTE_ACCOUNT_USD');
        $pay_branch       = $config['quote_bank_branch'] ?? $fromEnv('QUOTE_BANK_BRANCH');
        $pay_bank_code    = $config['quote_bank_code'] ?? $fromEnv('QUOTE_BANK_CODE');
        $pay_branch_code  = $config['quote_branch_code'] ?? $fromEnv('QUOTE_BRANCH_CODE');
        $pay_swift        = $config['quote_swift'] ?? $fromEnv('QUOTE_SWIFT');
        $pay_paybill      = $config['quote_paybill'] ?? $fromEnv('QUOTE_PAYBILL');

        $logo_src = Branding::logoDataUri();

        // ── Quote meta ──
        // Mapped straight from the order's event fields; anything blank renders as "N/A"
        // (never a stale fallback — e.g. Type of Event must not show the catalogue line).
        $fmtDate = static fn ($d) => ! empty($d) ? date('d/m/y', strtotime((string) $d)) : '';

        // Event days + single/multiple, derived from the event date range.
        $event_days = '';
        if (! empty($order['event_date'])) {
            $start = strtotime((string) $order['event_date']);
            $end = ! empty($order['event_end_date']) ? strtotime((string) $order['event_end_date']) : $start;
            $days = (int) floor(($end - $start) / 86400) + 1;
            if ($days < 1) { $days = 1; }
            $event_days = $days . ' day' . ($days === 1 ? '' : 's') . ' (' . ($days === 1 ? 'Single' : 'Multiple') . ')';
        }

        $meta_left = [
            'Quote#'            => $order_id,
            'Quote Date'        => $date,
            'End Date of Event' => $fmtDate($order['event_end_date'] ?? ''),
            'Delivery Day'      => $fmtDate($order['delivery_day'] ?? ''),
            'Setup Time'        => $order['setup_time'] ?? '',
        ];
        $meta_right = [
            'Event Start Date'       => $fmtDate($order['event_date'] ?? ''),
            'Type of Event'          => $order['event_type'] ?? '',
            'Location/Venue'         => $order['delivery_site'] ?? '',
            'Capacity'               => $order['guest_count'] ?? '',
            'Attention'              => $order['contact_name'] ?? '',
            'Event days (Multiple/single)' => $event_days,
            'Event Theme colour'     => $order['event_theme'] ?? '',
        ];

        $metaRow = static function ($label, $value) use ($grey, $dark) {
            $v = trim((string) $value);
            return "<tr>
                <td style='padding:2px 6px; color:{$grey}; font-size:8.5px; white-space:nowrap;'>" . htmlspecialchars($label) . "</td>
                <td style='padding:2px 6px; color:{$dark}; font-size:8.5px; font-weight:600;'>: " . htmlspecialchars($v !== '' ? $v : 'N/A') . "</td>
            </tr>";
        };
        $meta_left_html = '';
        foreach ($meta_left as $l => $v) { $meta_left_html .= $metaRow($l, $v); }
        $meta_right_html = '';
        foreach ($meta_right as $l => $v) { $meta_right_html .= $metaRow($l, $v); }

        // ── Line items (grouped by optional `section`; continuous numbering; POA aware). ──
        $hasSections = false;
        foreach ($items as $it) {
            if (! empty($it['section'])) { $hasSections = true; break; }
        }
        $grouped = [];
        if ($hasSections) {
            foreach ($items as $it) { $grouped[$it['section'] ?? 'Other'][] = $it; }
        } else {
            $grouped[''] = $items;
        }

        $rows = '';
        $n = 0;
        $hasPoa = false;
        $cell = "padding:7px 8px; border-bottom:1px solid {$borderGrey}; font-size:8.5px;";
        foreach ($grouped as $section => $its) {
            if ($section !== '') {
                $rows .= "<tr><td colspan='8' style='background:{$pale}; color:{$dark}; font-weight:700; font-size:8.5px; padding:6px 8px; border-bottom:1px solid {$borderGrey};'>" . htmlspecialchars($section) . "</td></tr>";
            }
            foreach ($its as $it) {
                $n++;
                $isPoa = ! empty($it['is_poa']) || ! isset($it['unit_price']) || $it['unit_price'] === null || $it['unit_price'] === '';
                $qty   = $it['quantity'] ?? 1;
                $name  = htmlspecialchars($it['product_name'] ?? '');
                $code  = ! empty($it['product_code']) ? "<div style='font-size:7.5px; color:{$grey};'>" . htmlspecialchars($it['product_code']) . "</div>" : '';
                $colour = ! empty($it['color_name']) ? " <span style='color:{$grey}; font-style:italic;'>(" . htmlspecialchars($it['color_name']) . ")</span>" : '';

                if ($isPoa) {
                    $hasPoa = true;
                    $rate = $amount = $taxable = $vat = 'POA';
                    $vatpct = '—';
                } else {
                    $amt     = (float) ($it['total_price'] ?? ((float) $it['unit_price'] * (float) $qty));
                    $rate    = $num($it['unit_price']);
                    $amount  = $num($amt);
                    $taxable = $num($amt);
                    $vatpct  = $num($vat_rate);
                    $vat     = $num($amt * $vat_rate / 100);
                }

                $rows .= "<tr>
                    <td style='{$cell} text-align:center; color:{$grey};'>{$n}</td>
                    <td style='{$cell} color:{$dark};'>{$name}{$colour}{$code}</td>
                    <td style='{$cell} text-align:center; color:{$dark};'>" . htmlspecialchars((string) $qty) . "</td>
                    <td style='{$cell} text-align:right; color:{$dark};'>{$rate}</td>
                    <td style='{$cell} text-align:right; color:{$dark};'>{$amount}</td>
                    <td style='{$cell} text-align:right; color:{$dark};'>{$taxable}</td>
                    <td style='{$cell} text-align:center; color:{$grey};'>{$vatpct}</td>
                    <td style='{$cell} text-align:right; color:{$dark};'>{$vat}</td>
                </tr>";
            }
        }

        $poa_note = $hasPoa
            ? "<div style='margin-top:8px; font-size:8px; color:{$grey}; font-style:italic;'>Items marked <strong>POA</strong> (price on application) are quoted separately once requirements are confirmed, and are not included in the totals below.</div>"
            : '';

        // Quote caveats: logistics may apply by location (no fixed percentage shown), and
        // the quote is an estimate confirmed internally before invoicing.
        $notes_html = "<div style='margin-top:12px; padding:8px 10px; background:{$pale}; border-radius:4px; font-size:8px; color:{$dark}; line-height:1.5;'>"
            . "<strong>Please note:</strong> Logistics / transport to your venue may apply depending on your location and is quoted separately. "
            . "This is a quotation — final pricing is confirmed by our team before invoicing."
            . "</div>";

        // Payment details belong on a pro forma / invoice, not the initial quote. Hidden
        // unless explicitly enabled via config (quote_show_payment), so the quote stays clean.
        $payment_html = '';
        if (! empty($config['quote_show_payment'])) {
            $payment_html = "
        <!-- Payment details -->
        <div class='pay'>
            <h3>Payment details</h3>
            <table>
                <tr><td class='k'>Account Name</td><td>{$pay_account_name}</td></tr>
                <tr><td class='k'>Account No</td><td>{$pay_account_kes} (KSH) &nbsp; {$pay_account_usd} (USD)</td></tr>
                <tr><td class='k'>Branch</td><td>{$pay_branch}</td></tr>
                <tr><td class='k'>Bank Code</td><td>{$pay_bank_code}</td></tr>
                <tr><td class='k'>Branch Code</td><td>{$pay_branch_code}</td></tr>
                <tr><td class='k'>SWIFT CODE</td><td>{$pay_swift}</td></tr>
                <tr><td class='k'>PAYBILL</td><td>{$pay_paybill}</td></tr>
            </table>
        </div>";
        }

        $discount_row = (($order['discount_amount'] ?? 0) > 0)
            ? "<tr>
                <td style='padding:5px 8px; color:{$grey}; font-size:9px;'>Discount" . (! empty($order['discount_label']) ? ' (' . htmlspecialchars($order['discount_label']) . ')' : '') . ":</td>
                <td style='padding:5px 8px; text-align:right; font-weight:600; font-size:9px;'>-" . $kes($order['discount_amount']) . "</td>
            </tr>"
            : '';

        // ── Address lines → <br>. ──
        $addr_html = nl2br(htmlspecialchars($company_addr));

        // ── Terms & Conditions (shared source with the public /terms page). ──
        $tc_rows = '';
        $i = 0;
        foreach (\App\Support\Terms::clauses() as $clause) {
            $i++;
            $tc_rows .= "<tr>
                <td style='vertical-align:top; padding:4px 8px 4px 0; font-weight:700; color:{$blue}; font-size:9px; width:18px;'>{$i}.</td>
                <td style='vertical-align:top; padding:4px 0; color:{$dark}; font-size:9px; line-height:1.4;'>" . htmlspecialchars($clause) . "</td>
            </tr>";
        }
        $tc_ack = htmlspecialchars(\App\Support\Terms::ACKNOWLEDGEMENT);

        return "
<!DOCTYPE html>
<html lang='en'>
<head>
    <meta charset='UTF-8'>
    <style>
        * { box-sizing: border-box; }
        body { font-family: " . Branding::BODY_FONT . "; font-size: 9px; color: {$dark}; line-height: 1.35; margin: 0; padding: 0; }
        .page { padding: 28px 32px; }
        table { border-collapse: collapse; }
        .header-table { width: 100%; }
        .logo { width: 150px; }
        .company { font-size: 8.5px; color: {$dark}; line-height: 1.4; }
        .company strong { font-size: 11px; }
        .quote-title { text-align: right; vertical-align: top; }
        .quote-title h1 { color: {$grey}; font-size: 30px; font-weight: 700; margin: 0; letter-spacing: 1px; }

        .meta { width: 100%; margin-top: 16px; border: 1px solid {$borderGrey}; }
        .meta td.col { width: 50%; vertical-align: top; padding: 6px; }

        .billto { margin-top: 14px; border: 1px solid {$borderGrey}; }
        .billto .label { background: {$pale}; padding: 5px 8px; font-size: 8px; font-weight: 700; text-transform: uppercase; color: {$grey}; }
        .billto .name { padding: 7px 8px; font-size: 11px; font-weight: 700; color: {$dark}; }

        .items { width: 100%; margin-top: 14px; }
        .items th { background: {$blue}; color: #FFFFFF; padding: 7px 8px; text-align: left; font-size: 8px; text-transform: uppercase; letter-spacing: 0.4px; }

        .totals { width: 260px; float: right; margin-top: 10px; }
        .totals td { padding: 5px 8px; border-bottom: 1px solid #f0f0f0; font-size: 9px; }
        .totals .grand td { background: {$blue}; color: #FFFFFF; font-size: 11px; font-weight: 700; border-bottom: none; }

        .pay { margin-top: 18px; padding: 10px 14px; background: {$pale}; border-left: 3px solid {$blue}; border-radius: 3px; page-break-inside: avoid; }
        .pay h3 { margin: 0 0 6px; font-size: 10px; color: {$blue}; font-weight: 700; }
        .pay td { font-size: 8.5px; color: {$dark}; padding: 1px 10px 1px 0; }
        .pay td.k { color: {$grey}; white-space: nowrap; }

        .tc-page { page-break-before: always; padding-top: 6px; }
        .tc-title { font-size: 13px; font-weight: 700; color: {$blue}; margin-bottom: 10px; }
        .sign-line { margin-top: 36px; font-size: 10px; color: {$dark}; }

        .footer { position: fixed; bottom: 16px; left: 0; width: 100%; text-align: center; color: {$grey}; font-size: 7px; border-top: 1px solid {$borderGrey}; padding-top: 8px; }
    </style>
</head>
<body>
    <div class='page'>
        <!-- Header -->
        <table class='header-table'>
            <tr>
                <td style='vertical-align:top;'>
                    <img src='{$logo_src}' class='logo'><br>
                    <div class='company' style='margin-top:6px;'>
                        <strong>{$company_name}</strong><br>
                        {$addr_html}<br>
                        PIN: {$company_pin}<br>
                        {$company_phone}<br>
                        {$company_email}
                    </div>
                </td>
                <td class='quote-title'><h1>QUOTE</h1></td>
            </tr>
        </table>

        <!-- Quote meta -->
        <table class='meta'>
            <tr>
                <td class='col' style='border-right:1px solid {$borderGrey};'><table style='width:100%;'>{$meta_left_html}</table></td>
                <td class='col'><table style='width:100%;'>{$meta_right_html}</table></td>
            </tr>
        </table>

        <!-- Bill To -->
        <table class='billto' style='width:100%;'>
            <tr><td class='label'>Bill To</td></tr>
            <tr><td class='name'>" . htmlspecialchars($order['company_name'] ?? ($order['contact_name'] ?? '')) . "</td></tr>
        </table>

        <!-- Line items -->
        <table class='items'>
            <thead>
                <tr>
                    <th style='width:4%; text-align:center;'>#</th>
                    <th style='width:34%;'>Item &amp; Description</th>
                    <th style='width:8%; text-align:center;'>Qty</th>
                    <th style='width:12%; text-align:right;'>Rate</th>
                    <th style='width:13%; text-align:right;'>Amount</th>
                    <th style='width:13%; text-align:right;'>Taxable Amount</th>
                    <th style='width:7%; text-align:center;'>VAT %</th>
                    <th style='width:9%; text-align:right;'>VAT</th>
                </tr>
            </thead>
            <tbody>
                {$rows}
            </tbody>
        </table>
        {$poa_note}

        <!-- Totals -->
        <div style='width:100%;'>
            <table class='totals'>
                <tr>
                    <td style='color:{$grey};'>Sub Total:</td>
                    <td style='text-align:right; font-weight:600;'>" . $kes($order['subtotal'] ?? 0) . "</td>
                </tr>
                {$discount_row}
                <tr>
                    <td style='color:{$grey};'>VAT ({$num($vat_rate)}%):</td>
                    <td style='text-align:right; font-weight:600;'>" . $kes($order['vat'] ?? 0) . "</td>
                </tr>
                <tr class='grand'>
                    <td>Total:</td>
                    <td style='text-align:right;'>" . $kes($order['total'] ?? 0) . "</td>
                </tr>
            </table>
            <div style='clear:both;'></div>
        </div>

        {$notes_html}
        {$payment_html}

        <!-- Terms & Conditions (second page) -->
        <div class='tc-page'>
            <div class='tc-title'>Terms &amp; Conditions</div>
            <table style='width:100%;'>
                {$tc_rows}
            </table>
            <div style='margin-top:14px; font-size:9px; color:{$dark}; font-weight:600;'>{$tc_ack}</div>
            <div class='sign-line'>Client Sign: ..........................................................</div>
        </div>

        <div class='footer'>
            {$company_name} &bull; {$company_email} &bull; {$company_phone}
        </div>
    </div>
</body>
</html>";
    }

}
