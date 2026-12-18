<?php

namespace App\Services;

use App\Models\Clinic;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Opens a new clinic.
 *
 * By default it starts clean, like a new installation: settings, a "Cash" payment mode and
 * payment channel, and nothing else. When a source clinic is given, it also gets its own copy of
 * that clinic's services, prices, payment modes and settings, with empty stock.
 */
class ClinicProvisioner
{
    /** Lists nothing else points to, so they can be copied in bulk. */
    private const SIMPLE_TABLES = [
        'payment_channels', 'departments', 'job_titles', 'expense_categories',
        'information_sources', 'occupations',
    ];

    private const DEFAULT_PREFERENCES = [
        'CONSULTATION_MESSAGE' => 'Habari {name}, Hongera na asante kwa kupata huduma kwetu. Ni tumaini letu umepata huduma stahiki. Karibu sana.',
        'PATIENT_TO_RETURN_REMINDER_MESSAGE' => 'Habari {name}, Tunakukumbusha kurudi kumuona daktari kesho tarehe {date} kwa ajili ya vipimo ili kufuatilia maendeleo ya afya ya macho yako.',
        'SEND_REMINDER_MESSAGES_AT' => '11:00',
        'SMS_SENDER_NAME' => 'INFO',
        'MARKETING_MODULE' => 'No',
    ];

    public function create(array $attributes, ?Clinic $source, int $createdBy): Clinic
    {
        return DB::transaction(function () use ($attributes, $source, $createdBy) {
            $clinic = new Clinic($attributes);
            $clinic->status = 'Active';
            $clinic->save();

            $this->copyPreferences($source, $clinic);

            if (!$source) {
                $this->addBasics($clinic);
            } else {
                foreach (self::SIMPLE_TABLES as $table) {
                    $this->copyInBulk($table, $source, $clinic);
                }

                $this->copyItemsAndPrices($source, $clinic);

                $empty_stock = fn (array $row) => ['balance' => 0, 'new_balance' => null, 'expiry_date' => null] + $row;
                $this->copyInBulk('medicines', $source, $clinic, $empty_stock);
                $this->copyInBulk('inventory_items', $source, $clinic, $empty_stock);

                $owned = fn (array $row) => ['created_by' => $createdBy] + $row;
                $this->copyInBulk('department_kpi_targets', $source, $clinic, $owned);
                $this->copyInBulk('performance_targets', $source, $clinic, $owned);
            }

            return $clinic->refresh();
        });
    }

    /** What a new installation starts with, so reception can register a patient straight away. */
    private function addBasics(Clinic $clinic): void
    {
        $now = now();
        DB::table('payment_modes')->insert([
            'clinic_id' => $clinic->id, 'name' => 'Cash', 'payment_type' => 'Cash', 'status' => 'Active',
            'created_at' => $now, 'updated_at' => $now,
        ]);
        DB::table('payment_channels')->insert([
            'clinic_id' => $clinic->id, 'name' => 'Cash', 'description' => 'Cash payments', 'status' => 'Active',
            'created_at' => $now, 'updated_at' => $now,
        ]);
    }

    private function copyPreferences(?Clinic $source, Clinic $clinic): void
    {
        $preferences = $source
            ? DB::table('preferences')->where('clinic_id', $source->id)->pluck('value', 'key')->all()
            : [];

        $preferences += self::DEFAULT_PREFERENCES;
        // The texts still mention the other clinic, so nothing is sent until they are reviewed.
        $preferences['SEND_MESSAGES'] = 'No';
        $preferences['SMS_SENDER_NAME'] = self::DEFAULT_PREFERENCES['SMS_SENDER_NAME'];

        foreach ($preferences as $key => $value) {
            DB::table('preferences')->insert(['clinic_id' => $clinic->id, 'key' => $key, 'value' => $value]);
        }
    }

    private function copyItemsAndPrices(Clinic $source, Clinic $clinic): void
    {
        $payment_modes = $this->copyOneByOne('payment_modes', $source, $clinic);

        $items = $this->copyOneByOne('items', $source, $clinic, fn (array $row) => [
            'balance' => $row['balance'] === null ? null : 0,
            'new_balance' => null,
            'manufacture_date' => null,
            'expiry_date' => null,
        ] + $row);

        DB::table('item_prices')->whereIn('item_id', array_keys($items))->orderBy('id')
            ->get()
            ->filter(fn ($price) => isset($payment_modes[$price->payment_mode_id]))
            ->map(fn ($price) => [
                'item_id' => $items[$price->item_id],
                'payment_mode_id' => $payment_modes[$price->payment_mode_id],
                'unit_price' => $price->unit_price,
                'created_at' => now(),
                'updated_at' => now(),
            ])
            ->chunk(500)
            ->each(fn ($chunk) => DB::table('item_prices')->insert($chunk->values()->all()));
    }

    /** @return array<int, int> old id => new id */
    private function copyOneByOne(string $table, Clinic $source, Clinic $clinic, ?callable $change = null): array
    {
        $ids = [];

        foreach ($this->rows($table, $source) as $row) {
            $ids[$row['id']] = DB::table($table)->insertGetId($this->prepare($table, $row, $clinic, $change));
        }

        return $ids;
    }

    private function copyInBulk(string $table, Clinic $source, Clinic $clinic, ?callable $change = null): void
    {
        $this->rows($table, $source)
            ->map(fn (array $row) => $this->prepare($table, $row, $clinic, $change))
            ->chunk(500)
            ->each(fn ($chunk) => DB::table($table)->insert($chunk->values()->all()));
    }

    private function rows(string $table, Clinic $source)
    {
        if (!Schema::hasTable($table)) {
            return collect();
        }

        return DB::table($table)
            ->where('clinic_id', $source->id)
            ->when(Schema::hasColumn($table, 'status'), fn ($query) => $query->where('status', 'Active'))
            ->orderBy('id')
            ->get()
            ->map(fn ($row) => (array) $row);
    }

    private function prepare(string $table, array $row, Clinic $clinic, ?callable $change): array
    {
        if ($change) {
            // Keep only real columns: not every installation has all of them.
            $row = array_intersect_key($change($row), $row);
        }

        unset($row['id']);
        $row['clinic_id'] = $clinic->id;

        foreach (['created_at', 'updated_at'] as $column) {
            if (array_key_exists($column, $row)) {
                $row[$column] = now();
            }
        }

        return $row;
    }
}
