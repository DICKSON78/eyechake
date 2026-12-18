<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Messages and newsletter sign-ups from the website belong to one branch, like website
 * appointments: the branch the visitor chose, otherwise the main clinic. Before this they
 * had no clinic and every branch saw them.
 */
return new class extends Migration
{
    private const TABLES = ['contact_submissions', 'newsletter_subscribers'];

    public function up()
    {
        $main = DB::table('clinics')->min('id');

        foreach (self::TABLES as $table) {
            if (!Schema::hasTable($table) || Schema::hasColumn($table, 'clinic_id')) {
                continue;
            }

            Schema::table($table, function (Blueprint $t) {
                $t->foreignId('clinic_id')->nullable()->after('id')->constrained('clinics');
            });

            if ($main) {
                DB::table($table)->update(['clinic_id' => $main]);
            }
        }
    }

    public function down()
    {
        foreach (self::TABLES as $table) {
            if (Schema::hasColumn($table, 'clinic_id')) {
                Schema::table($table, function (Blueprint $t) {
                    $t->dropConstrainedForeignId('clinic_id');
                });
            }
        }
    }
};
