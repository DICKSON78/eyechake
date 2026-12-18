<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

/**
 * Figures per clinic for one period, read across all clinics at once. Only the Director
 * screens use this: everywhere else a clinic sees its own figures only.
 *
 * Every method returns [clinic_id => value].
 */
class ClinicFigures
{
    /** @param array{0: string, 1: string} $period ['Y-m-d 00:00:00', 'Y-m-d 23:59:59'] */
    public function __construct(private array $period)
    {
    }

    public static function forDates(string $start_date, string $end_date): self
    {
        return new self([$start_date . ' 00:00:00', $end_date . ' 23:59:59']);
    }

    /** Money collected: patient payments (less discount) and bill payments. */
    public function revenue(): array
    {
        $items = $this->perClinic($this->paidItems(), 'SUM(amount - COALESCE(discount, 0))');
        $bills = $this->perClinic($this->paidBills(), 'SUM(amount)');

        return $this->add($items, $bills);
    }

    /** Collected money per day (or month), for trend charts: [clinic_id => [bucket => value]]. */
    public function revenueBy(string $bucketSql): array
    {
        $out = [];
        foreach ([[$this->paidItems(), 'SUM(amount - COALESCE(discount, 0))'], [$this->paidBills(), 'SUM(amount)']] as [$query, $sum]) {
            $rows = $query->groupBy('clinic_id', 'bucket')
                ->selectRaw("clinic_id, $bucketSql as bucket, $sum as value")->get();
            foreach ($rows as $row) {
                $out[$row->clinic_id][$row->bucket] = ($out[$row->clinic_id][$row->bucket] ?? 0) + (float) $row->value;
            }
        }

        return $out;
    }

    /** Patient visits per day (or month): [clinic_id => [bucket => visits]]. */
    public function visitsBy(string $bucketSql): array
    {
        $out = [];
        $rows = DB::table('patient_check_ins')->whereBetween('created_at', $this->period)
            ->groupBy('clinic_id', 'bucket')
            ->selectRaw("clinic_id, $bucketSql as bucket, COUNT(*) as value")->get();
        foreach ($rows as $row) {
            $out[$row->clinic_id][$row->bucket] = (float) $row->value;
        }

        return $out;
    }

    /** Money collected in one clinic, by payment channel: [channel => value], largest first. */
    public function collectionsByChannel(int $clinicId): array
    {
        $out = [];
        foreach ([[$this->paidItems(), 'patient_item_payments', 'SUM(patient_item_payments.amount - COALESCE(patient_item_payments.discount, 0))'],
                  [$this->paidBills(), 'patient_item_bill_payments', 'SUM(patient_item_bill_payments.amount)']] as [$query, $table, $sum]) {
            $rows = $query->where("$table.clinic_id", $clinicId)
                ->leftJoin('payment_channels as ch', 'ch.id', '=', "$table.channel_id")
                ->groupBy('ch.name')
                ->selectRaw("COALESCE(ch.name, 'Not recorded') as name, $sum as value")->get();
            foreach ($rows as $row) {
                $out[$row->name] = ($out[$row->name] ?? 0) + (float) $row->value;
            }
        }
        arsort($out);

        return $out;
    }

    /**
     * Expense payments in the period; $stock picks stock bought for resale (categories marked
     * is_stock_purchase) or, when false, the running costs.
     */
    private function expensePayments(bool $stock)
    {
        return DB::table('expense_payments as p')
            ->join('expenses as e', 'e.id', '=', 'p.expense_id')
            ->leftJoin('expense_categories as c', 'c.id', '=', 'e.category_id')
            ->whereBetween('p.created_at', $this->period)
            ->where('p.amount', '>', 0)
            ->whereRaw('COALESCE(c.is_stock_purchase, 0) = ?', [$stock ? 1 : 0]);
    }

    /** Running costs paid in one clinic, by category: [category => value], largest first. */
    public function expensesByCategory(int $clinicId): array
    {
        $out = $this->expensePayments(false)
            ->where('p.clinic_id', $clinicId)
            ->groupBy('c.name')
            ->selectRaw("COALESCE(c.name, 'Uncategorised') as name, SUM(p.amount) as value")
            ->pluck('value', 'name')->map(fn ($v) => (float) $v)->all();
        arsort($out);

        return $out;
    }

    /** Running costs: every expense paid except stock bought for resale. */
    public function expenses(): array
    {
        return $this->perClinic($this->expensePayments(false), 'SUM(p.amount)', 'p.clinic_id');
    }

    /** Stock bought for resale (medicines, lenses, frames...), kept out of net profit. */
    public function stockPurchases(): array
    {
        return $this->perClinic($this->expensePayments(true), 'SUM(p.amount)', 'p.clinic_id');
    }

    public function patientsSeen(): array
    {
        return $this->perClinic(DB::table('patient_check_ins')->whereBetween('created_at', $this->period), 'COUNT(DISTINCT patient_id)');
    }

    public function visits(): array
    {
        return $this->perClinic(DB::table('patient_check_ins')->whereBetween('created_at', $this->period), 'COUNT(*)');
    }

    public function newPatients(): array
    {
        return $this->perClinic(DB::table('patients')->whereBetween('created_at', $this->period), 'COUNT(*)');
    }

    /** Patients seen in the period who had already visited the same clinic before it. */
    public function returningPatients(): array
    {
        $start = $this->period[0];

        return $this->perClinic(
            DB::table('patient_check_ins as c')
                ->whereBetween('c.created_at', $this->period)
                ->whereExists(fn ($q) => $q->select(DB::raw(1))->from('patient_check_ins as before')
                    ->whereColumn('before.patient_id', 'c.patient_id')
                    ->whereColumn('before.clinic_id', 'c.clinic_id')
                    ->where('before.created_at', '<', $start)),
            'COUNT(DISTINCT c.patient_id)',
            'c.clinic_id'
        );
    }

    public function consultations(): array
    {
        return $this->perClinic(
            DB::table('consultations')->whereBetween('created_at', $this->period)->where('status', 'Consulted'),
            'COUNT(*)'
        );
    }

    /** Value of items sold (paid or billed), by consultation type: [clinic_id => [type => value]]. */
    public function salesByType(): array
    {
        $rows = $this->soldItems()
            ->join('items as i', 'i.id', '=', 'x.item_id')
            ->leftJoin('consultation_types as t', 't.id', '=', 'i.consultation_type_id')
            ->groupBy('x.clinic_id', 't.name')
            ->selectRaw('x.clinic_id, t.name as type, SUM(x.unit_price * x.quantity) as value')
            ->get();

        $out = [];
        foreach ($rows as $row) {
            $type = in_array($row->type, ['Glass', 'Pharmacy'], true) ? $row->type : 'Services';
            $out[$row->clinic_id][$type] = ($out[$row->clinic_id][$type] ?? 0) + (float) $row->value;
        }

        return $out;
    }

    /** Patients who bought at least one glass item (lens, frame...). */
    public function glassBuyers(): array
    {
        return $this->perClinic(
            $this->soldItems()
                ->join('items as i', 'i.id', '=', 'x.item_id')
                ->join('consultation_types as t', 't.id', '=', 'i.consultation_type_id')
                ->where('t.name', 'Glass')
                ->join('patient_payment_cache as pc', 'pc.id', '=', 'x.payment_cache_id')
                ->join('patient_check_ins as ci', 'ci.id', '=', 'pc.check_in_id'),
            'COUNT(DISTINCT ci.patient_id)',
            'x.clinic_id'
        );
    }

    /** Best selling items by value: [clinic_id => [[name, quantity, value], ...]]. */
    public function topItems(int $limit = 5): array
    {
        $rows = $this->soldItems()
            ->join('items as i', 'i.id', '=', 'x.item_id')
            ->groupBy('x.clinic_id', 'i.name')
            ->selectRaw('x.clinic_id, i.name, SUM(x.quantity) as quantity, SUM(x.unit_price * x.quantity) as value')
            ->orderByDesc('value')
            ->get();

        $out = [];
        foreach ($rows as $row) {
            if (count($out[$row->clinic_id] ?? []) < $limit) {
                $out[$row->clinic_id][] = ['name' => $row->name, 'quantity' => (float) $row->quantity, 'value' => (float) $row->value];
            }
        }

        return $out;
    }

    /** What is still owed on bills raised in the period: amount less discount and what was paid. */
    public function pendingBills(): array
    {
        $paid = DB::table('patient_item_bill_payments')->groupBy('bill_id')
            ->selectRaw('bill_id, SUM(amount) as paid');

        return $this->perClinic(
            DB::table('patient_item_bills as b')
                ->leftJoinSub($paid, 'pp', 'pp.bill_id', '=', 'b.id')
                ->whereBetween('b.created_at', $this->period)
                ->where('b.status', 'Pending'),
            'SUM(GREATEST(b.amount - COALESCE(b.discount, 0) - COALESCE(pp.paid, 0), 0))',
            'b.clinic_id'
        );
    }

    public function employees(): array
    {
        return $this->perClinic(DB::table('users')->where('status', 'Active'), 'COUNT(*)');
    }

    public function lowStockItems(): array
    {
        return $this->perClinic(
            DB::table('items')->where('status', 'Active')->where('is_stock_item', 'Yes')
                ->where('minimum_stock', '>', 0)
                ->whereRaw('COALESCE(balance, 0) <= minimum_stock'),
            'COUNT(*)'
        );
    }

    private function paidItems()
    {
        return DB::table('patient_item_payments')
            ->whereBetween('patient_item_payments.created_at', $this->period)
            ->where('patient_item_payments.amount', '>', 0)
            ->whereExists(fn ($query) => $query->select(DB::raw(1))
                ->from('patient_payment_cache_items as ppci')
                ->whereColumn('ppci.item_payment_id', 'patient_item_payments.id'));
    }

    private function paidBills()
    {
        return DB::table('patient_item_bill_payments')
            ->whereBetween('patient_item_bill_payments.created_at', $this->period)
            ->where('patient_item_bill_payments.amount', '>', 0)
            ->whereExists(fn ($query) => $query->select(DB::raw(1))
                ->from('patient_payment_cache_items as ppci')
                ->whereColumn('ppci.bill_id', 'patient_item_bill_payments.bill_id'));
    }

    private function soldItems()
    {
        return DB::table('patient_payment_cache_items as x')
            ->whereBetween('x.created_at', $this->period)
            ->where(fn ($q) => $q->whereNotNull('x.item_payment_id')->orWhereNotNull('x.bill_id'));
    }

    private function perClinic($query, string $expression, string $column = 'clinic_id'): array
    {
        return $query->groupBy($column)->selectRaw("$column as clinic_id, $expression as value")
            ->pluck('value', 'clinic_id')->map(fn ($v) => (float) $v)->all();
    }

    private function add(array $a, array $b): array
    {
        foreach ($b as $id => $value) {
            $a[$id] = ($a[$id] ?? 0) + $value;
        }

        return $a;
    }
}
