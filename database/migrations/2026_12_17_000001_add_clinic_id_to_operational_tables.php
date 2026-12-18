<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Gives every operational record its own clinic. Until now the clinic was inferred from
 * the user who created the record, so moving an employee moved their history with them.
 */
return new class extends Migration
{
    /** Table => how to find the clinic of the rows that already exist. */
    private const TABLES = [
        'patients' => 'creator',
        'patient_check_ins' => 'creator',
        'patient_payment_cache' => 'creator',
        'patient_payment_cache_items' => 'creator',
        'patient_item_payments' => 'creator',
        'patient_item_bills' => 'creator',
        'patient_item_bill_payments' => 'creator',
        'consultations' => 'creator',
        'consultation_diagnoses' => 'creator',
        'referrals' => 'creator',
        'patient_attachments' => 'creator',
        'patient_calling_statuses' => 'creator',
        'patient_follow_ups' => 'creator',
        'cataract_surgery_records' => 'creator',
        'surgery_record_reports' => 'creator',
        'expenses' => 'creator',
        'expense_payments' => 'creator',
        'stocktakes' => 'creator',
        'daily_activities' => 'creator',
        'events' => 'creator',
        'ideas' => 'creator',
        'research_plans' => 'creator',
        'marketing_strategies' => 'creator',
        'communication_logs' => 'creator',
        'sms_campaigns' => 'creator',
        'patient_waiting_times' => 'patient',
        'patient_notifications' => 'patient',
        'doctor_tasks' => 'patient',
        'messages' => 'patient',
        'appointments' => 'default',
        'department_reports' => 'default',
    ];

    /** Tables that already had a nullable clinic_id; rows without one would become invisible. */
    private const ALREADY_SCOPED = [
        'users', 'items', 'medicines', 'inventory_items', 'medicine_taking', 'departments', 'job_titles',
        'occupations', 'payment_modes', 'payment_channels', 'expense_categories', 'information_sources',
        'preferences', 'office_calendar_events', 'employee_reports',
    ];

    public function up()
    {
        $default_clinic_id = DB::table('clinics')->min('id');

        foreach (self::ALREADY_SCOPED as $table) {
            if ($default_clinic_id && Schema::hasTable($table) && Schema::hasColumn($table, 'clinic_id')) {
                DB::table($table)->whereNull('clinic_id')->update(['clinic_id' => $default_clinic_id]);
            }
        }

        foreach (self::TABLES as $table => $source) {
            if (!Schema::hasTable($table) || Schema::hasColumn($table, 'clinic_id')) {
                continue;
            }

            Schema::table($table, function (Blueprint $blueprint) {
                $blueprint->unsignedBigInteger('clinic_id')->nullable()->after('id');
            });

            if ($source === 'creator') {
                DB::statement("UPDATE `$table` t JOIN users u ON u.id = t.created_by SET t.clinic_id = u.clinic_id");
            } elseif ($source === 'patient') {
                DB::statement("UPDATE `$table` t JOIN patients p ON p.id = t.patient_id SET t.clinic_id = p.clinic_id");
            }

            DB::table($table)->whereNull('clinic_id')->update(['clinic_id' => $default_clinic_id]);
            DB::statement("ALTER TABLE `$table` MODIFY `clinic_id` BIGINT UNSIGNED NOT NULL");

            Schema::table($table, function (Blueprint $blueprint) use ($table) {
                if (Schema::hasColumn($table, 'created_at')) {
                    $blueprint->index(['clinic_id', 'created_at'], "{$table}_clinic_created_index");
                }
                $blueprint->foreign('clinic_id')->references('id')->on('clinics')
                    ->onUpdate('cascade')->onDelete('restrict');
            });
        }
    }

    public function down()
    {
        foreach (array_reverse(array_keys(self::TABLES)) as $table) {
            if (Schema::hasTable($table) && Schema::hasColumn($table, 'clinic_id')) {
                Schema::table($table, function (Blueprint $blueprint) {
                    $blueprint->dropForeign(['clinic_id']);
                });
                // Dropping the column also drops the (clinic_id, created_at) index down to
                // created_at alone, so remove the index explicitly first.
                if (Schema::hasColumn($table, 'created_at')) {
                    Schema::table($table, function (Blueprint $blueprint) use ($table) {
                        $blueprint->dropIndex("{$table}_clinic_created_index");
                    });
                }
                Schema::table($table, function (Blueprint $blueprint) {
                    $blueprint->dropColumn('clinic_id');
                });
            }
        }
    }
};
