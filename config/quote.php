<?php

/*
 * Identifiers and payment details printed on the quote/invoice PDF (core/Invoice.php).
 * They live in the server .env, never in code: the repository is public.
 * Admin settings with the same quote_* keys take precedence when present.
 */
return [
    'company_pin' => env('QUOTE_COMPANY_PIN', ''),
    'company_phone' => env('QUOTE_COMPANY_PHONE', ''),
    'account_kes' => env('QUOTE_ACCOUNT_KES', ''),
    'account_usd' => env('QUOTE_ACCOUNT_USD', ''),
    'bank_branch' => env('QUOTE_BANK_BRANCH', ''),
    'bank_code' => env('QUOTE_BANK_CODE', ''),
    'branch_code' => env('QUOTE_BRANCH_CODE', ''),
    'swift' => env('QUOTE_SWIFT', ''),
    'paybill' => env('QUOTE_PAYBILL', ''),
];
