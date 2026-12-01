<?php

namespace App\Console\Commands;

use Database\Seeders\AssistantContentSeeder;
use Illuminate\Console\Command;

/**
 * Refresh the Silversky starter content (planner questions, chatbot FAQs, promo
 * banners) on an existing install. Without --force this is a no-op where content
 * already exists (same as the deploy-time seeder); with --force it OVERWRITES those
 * configs with the latest starter content — only run it when you're happy to discard
 * any admin edits to the planner/chatbot/banners.
 */
class ReseedAssistantContent extends Command
{
    protected $signature = 'silversky:reseed-assistant
                            {--force : Overwrite existing planner / chatbot / banner configs with the latest starter content}';

    protected $description = 'Re-seed the planner questionnaire, chatbot FAQs and promo banners with the latest starter content';

    public function handle(AssistantContentSeeder $seeder): int
    {
        $force = (bool) $this->option('force');

        if ($force && ! $this->confirm('This overwrites the planner, chatbot and banner configs with the latest starter content, discarding any admin edits. Continue?', false)) {
            $this->warn('Aborted — nothing changed.');

            return self::SUCCESS;
        }

        $seeder->setCommand($this)->run($force);

        $this->info($force ? 'Assistant content reseeded (forced).' : 'Assistant content seeded where missing.');

        return self::SUCCESS;
    }
}
