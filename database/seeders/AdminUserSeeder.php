<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class AdminUserSeeder extends Seeder
{
    /**
     * Admin accounts come from the environment, never from code (the repository is public):
     *   SEED_ADMIN_USERS="email|Display Name|role;email|Display Name|role"
     *   SEED_ADMIN_PASSWORD="a strong initial password"
     * With either unset, the seeder changes nothing. Roles: super_admin, product_editor, ...
     */
    public function run(): void
    {
        $password = (string) env('SEED_ADMIN_PASSWORD', '');
        $users = collect(explode(';', (string) env('SEED_ADMIN_USERS', '')))
            ->map(fn ($entry) => array_map('trim', explode('|', $entry)))
            ->filter(fn ($parts) => filter_var($parts[0] ?? '', FILTER_VALIDATE_EMAIL))
            ->map(fn ($parts) => [
                'username' => $parts[0],
                'email' => $parts[0],
                'display_name' => $parts[1] ?? $parts[0],
                'password' => $password,
                'role' => $parts[2] ?? 'product_editor',
            ])
            ->values()
            ->all();

        if ($users === [] || $password === '') {
            $this->command?->warn('AdminUserSeeder skipped: set SEED_ADMIN_USERS and SEED_ADMIN_PASSWORD to seed admin accounts.');

            return;
        }

        $usesPasswordHash = Schema::hasColumn('admin_users', 'password_hash');
        $usesEmail = Schema::hasColumn('admin_users', 'email');
        $usesDisplayName = Schema::hasColumn('admin_users', 'display_name');
        $seededEmails = array_column($users, 'email');

        foreach ($users as $user) {
            $hash = password_hash($user['password'], PASSWORD_DEFAULT);
            $row = [
                'username' => $user['username'],
                'role' => $user['role'],
                'active' => 1,
            ];

            if ($usesPasswordHash) {
                $row['password_hash'] = $hash;
            } else {
                $row['password'] = $hash;
            }

            if ($usesEmail) {
                $row['email'] = $user['email'];
            }

            if ($usesDisplayName) {
                $row['display_name'] = $user['display_name'];
            }

            if (Schema::hasColumn('admin_users', 'updated_at')) {
                $row['updated_at'] = now();
            }

            if (! Schema::hasColumn('admin_users', 'created_at')) {
                unset($row['created_at']);
            } else {
                $row['created_at'] = now();
            }

            $match = ['username' => $user['username']];
            if ($usesEmail) {
                $existing = DB::table('admin_users')
                    ->where('email', $user['email'])
                    ->orWhere('username', $user['username'])
                    ->first();

                if ($existing) {
                    $match = ['id' => $existing->id];
                }
            }

            DB::table('admin_users')->updateOrInsert($match, $row);
        }

        DB::table('admin_users')
            ->where(function ($query) use ($seededEmails) {
                $query->whereNotIn('username', $seededEmails);

                if (Schema::hasColumn('admin_users', 'email')) {
                    $query->where(function ($inner) use ($seededEmails) {
                        $inner->whereNull('email')->orWhereNotIn('email', $seededEmails);
                    });
                }
            })
            ->delete();
    }
}
