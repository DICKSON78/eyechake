<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Names and codes were unique across the whole system, so a second clinic could not have
 * its own "Cash" payment mode. They are now unique inside each clinic.
 */
return new class extends Migration
{
    private const UNIQUE_COLUMNS = [
        'payment_modes' => 'name',
        'payment_channels' => 'name',
        'departments' => 'name',
        'job_titles' => 'name',
        'expense_categories' => 'name',
        'information_sources' => 'name',
        'items' => 'code',
        'medicines' => 'code',
        'inventory_items' => 'code',
    ];

    public function up()
    {
        foreach (self::UNIQUE_COLUMNS as $table => $column) {
            if (!Schema::hasTable($table)) {
                continue;
            }
            if ($this->hasIndex($table, "{$table}_{$column}_unique")) {
                DB::statement("ALTER TABLE `$table` DROP INDEX `{$table}_{$column}_unique`");
            }
            if (!$this->hasIndex($table, "{$table}_clinic_id_{$column}_unique")) {
                Schema::table($table, function (Blueprint $blueprint) use ($column) {
                    $blueprint->unique(['clinic_id', $column]);
                });
            }
        }

        if (!Schema::hasColumn('clinics', 'status')) {
            Schema::table('clinics', function (Blueprint $blueprint) {
                $blueprint->enum('status', ['Active', 'Inactive'])->default('Active')->after('address');
            });
        }

        // The website form does not ask for an email address.
        DB::statement('ALTER TABLE `appointments` MODIFY `email` VARCHAR(255) NULL');
    }

    public function down()
    {
        if (DB::table('clinics')->count() > 1) {
            throw new RuntimeException('Cannot roll back: names are shared between several clinics.');
        }

        foreach (self::UNIQUE_COLUMNS as $table => $column) {
            if (!Schema::hasTable($table)) {
                continue;
            }
            // The foreign key on clinic_id needs an index of its own before the composite one goes.
            if (!$this->hasIndex($table, "{$table}_clinic_id_foreign")) {
                DB::statement("ALTER TABLE `$table` ADD INDEX `{$table}_clinic_id_foreign` (`clinic_id`)");
            }
            Schema::table($table, function (Blueprint $blueprint) use ($column) {
                $blueprint->dropUnique(['clinic_id', $column]);
                $blueprint->unique($column);
            });
        }

        Schema::table('clinics', function (Blueprint $blueprint) {
            $blueprint->dropColumn('status');
        });
    }

    private function hasIndex(string $table, string $index): bool
    {
        return count(DB::select("SHOW INDEX FROM `$table` WHERE Key_name = ?", [$index])) > 0;
    }
};
