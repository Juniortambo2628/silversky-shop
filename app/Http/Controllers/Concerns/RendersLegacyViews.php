<?php

namespace App\Http\Controllers\Concerns;

trait RendersLegacyViews
{
    /**
     * @param  array<string, mixed>  $data
     */
    protected function render(string $view, array $data = []): never
    {
        // Persist any session data before we exit; the encrypted session cookie is
        // managed by Laravel's middleware on the normal (non-legacy) responses.
        session()->save();

        extract($data);

        $viewPath = BASE_PATH . "/views/{$view}.php";

        if (! file_exists($viewPath)) {
            die("View {$view} not found at {$viewPath}");
        }

        $isHtmx = ! empty($_SERVER['HTTP_HX_REQUEST'])
            || ! empty($_SERVER['HTTP_HX_TARGET'])
            || ! empty($_SERVER['HTTP_HX_CURRENT_URL'])
            || (
                isset($_SERVER['HTTP_ACCEPT'])
                && trim($_SERVER['HTTP_ACCEPT']) === '*/*'
            );

        if ($isHtmx || str_contains($view, 'admin/layout')) {
            include $viewPath;
        } else {
            ob_start();
            include $viewPath;
            $content = ob_get_clean();

            if (str_starts_with($view, 'admin/') && $view !== 'admin/login') {
                include BASE_PATH . '/views/admin/layout.php';
            } else {
                echo $content;
            }
        }

        exit;
    }

    protected function redirect(string $url): never
    {
        // Persist session data to the store before exiting (StartSession's own save
        // never runs because we exit). Do NOT hand-send the session cookie: Laravel's
        // EncryptCookies is active, so a raw session-id cookie would be rejected on the
        // next request (and would clobber the valid encrypted cookie). The encrypted
        // cookie set by the normal login/Inertia responses already carries the session.
        session()->save();
        header("Location: {$url}");
        exit;
    }

    protected function sendPdfResponse(string $pdf, string $filename, bool $inline = false): never
    {
        header('Content-Type: application/pdf');
        header('Content-Disposition: ' . ($inline ? 'inline' : 'attachment') . '; filename="' . $filename . '"');
        echo $pdf;
        exit;
    }

    protected function sendCsvResponse(string $csv, string $filename): never
    {
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . $filename . '"');
        echo $csv;
        exit;
    }
}
