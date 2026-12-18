<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Indexes for the lookups the dashboards, reports and sidebar counts make most often.
 * Each one is added only when its columns exist and it is not there yet, so this is safe
 * to run on any copy of the database.
 */
return new class extends Migration
{
    private array $indexes = [
        // Revenue and cash reports join items to their payment.
        'patient_payment_cache_items' => [
            'ppci_item_payment_idx' => ['item_payment_id'],
            'ppci_clinic_status_idx' => ['clinic_id', 'status'],
        ],
        'patient_payment_cache' => [
            'ppc_consultation_idx' => ['consultation_id'],
        ],
        'consultations' => [
            'consultations_clinic_status_created_idx' => ['clinic_id', 'status', 'created_at'],
            'consultations_to_return_idx' => ['clinic_id', 'to_return_date'],
            'consultations_clinic_glass_idx' => ['clinic_id', 'require_glass'],
        ],
        'patient_check_ins' => [
            'check_ins_patient_created_idx' => ['patient_id', 'created_at'],
        ],
        'patients' => [
            'patients_clinic_gender_created_idx' => ['clinic_id', 'gender', 'created_at'],
        ],
        'patient_item_bills' => [
            'bills_clinic_status_idx' => ['clinic_id', 'status'],
        ],
        'expenses' => [
            'expenses_clinic_date_idx' => ['clinic_id', 'expense_date'],
        ],
        'item_prices' => [
            'item_prices_item_mode_idx' => ['item_id', 'payment_mode_id'],
        ],
        'appointments' => [
            'appointments_status_created_idx' => ['status', 'created_at'],
        ],
    ];

    public function up()
    {
        foreach ($this->indexes as $table => $indexes) {
            if (!Schema::hasTable($table)) {
                continue;
            }
            foreach ($indexes as $name => $columns) {
                if (!Schema::hasColumns($table, $columns) || $this->hasIndex($table, $name, $columns)) {
                    continue;
                }
                $list = implode(', ', array_map(fn ($c) => "`$c`", $columns));
                DB::statement("ALTER TABLE `$table` ADD INDEX `$name` ($list)");
            }
        }
    }

    public function down()
    {
        foreach ($this->indexes as $table => $indexes) {
            foreach (array_keys($indexes) as $name) {
                if (Schema::hasTable($table) && $this->indexNamed($table, $name)) {
                    DB::statement("ALTER TABLE `$table` DROP INDEX `$name`");
                }
            }
        }
    }

    /** True when an index with this name, or one starting with the same columns, exists. */
    private function hasIndex(string $table, string $name, array $columns): bool
    {
        if ($this->indexNamed($table, $name)) {
            return true;
        }

        $existing = collect(DB::select("SHOW INDEX FROM `$table`"))
            ->groupBy('Key_name')
            ->map(fn ($rows) => $rows->sortBy('Seq_in_index')->pluck('Column_name')->all());

        return $existing->contains(fn ($cols) => array_slice($cols, 0, count($columns)) === $columns);
    }

    private function indexNamed(string $table, string $name): bool
    {
        return collect(DB::select("SHOW INDEX FROM `$table`"))->contains('Key_name', $name);
    }
};
