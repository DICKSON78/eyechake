<?php

namespace App\Http\Controllers;

use App\Http\Traits\ApiResponse;
use App\Models\Clinic;
use App\Services\ClinicFigures;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * Branch Performance: every clinic compared for one period, against the period of the same
 * length just before it, with a ranking. Director and Admin only.
 */
class BranchPerformanceController extends Controller
{
    use ApiResponse;

    /**
     * What the overall score is made of. For each part a branch scores its share of the best
     * branch (best = 100); growth, which can be negative, is placed between the worst (0) and
     * the best (100). The score is the average of the parts.
     */
    public const SCORE_PARTS = [
        'revenue' => 'Revenue',
        'net' => 'Net profit',
        'patients_seen' => 'Patients seen',
        'revenue_growth' => 'Revenue growth',
        'glass_conversion' => 'Glass conversion',
    ];

    /** Figures that are already percentages: their change is given in points. */
    public const RATES = ['margin', 'glass_conversion'];

    public function __invoke(Request $request)
    {
        $request->validate([
            'start_date' => 'sometimes|date_format:Y-m-d',
            'end_date' => 'sometimes|date_format:Y-m-d|after_or_equal:start_date',
            // Not "clinic_id": that name is taken by the active clinic of the request.
            'branch_id' => 'sometimes|nullable|integer|exists:clinics,id',
        ]);

        $start = Carbon::parse($request->start_date ?? Carbon::today()->startOfMonth()->format('Y-m-d'));
        $end = Carbon::parse($request->end_date ?? Carbon::today()->format('Y-m-d'));
        $days = $start->diffInDays($end) + 1;
        $previousEnd = $start->copy()->subDay();
        $previousStart = $previousEnd->copy()->subDays($days - 1);

        $now = $this->figures(ClinicFigures::forDates($start->format('Y-m-d'), $end->format('Y-m-d')));
        $before = $this->figures(ClinicFigures::forDates($previousStart->format('Y-m-d'), $previousEnd->format('Y-m-d')));

        $current = ClinicFigures::forDates($start->format('Y-m-d'), $end->format('Y-m-d'));
        $salesByType = $current->salesByType();
        $topItems = $current->topItems();
        $pendingBills = $current->pendingBills();
        $employees = $current->employees();
        $lowStock = $current->lowStockItems();

        $clinics = Clinic::orderBy('id')->get(['id', 'name', 'status'])->map(function ($clinic) use ($now, $before, $salesByType, $topItems, $pendingBills, $employees, $lowStock) {
            $id = $clinic->id;
            $figures = $now($id);
            $previous = $before($id);

            $figures['revenue_growth'] = $this->change($figures['revenue'], $previous['revenue']);
            $figures['pending_bills'] = $pendingBills[$id] ?? 0;
            $figures['employees'] = $employees[$id] ?? 0;
            $figures['revenue_per_employee'] = $figures['employees'] > 0 ? $figures['revenue'] / $figures['employees'] : 0;
            $figures['low_stock_items'] = $lowStock[$id] ?? 0;

            $change = [];
            foreach ($previous as $name => $value) {
                $change[$name] = in_array($name, self::RATES, true)
                    // A rate changes by points: 56.7% to 52.9% is -3.8 points, not -6.7%.
                    ? ($figures[$name] === null || $value === null ? null : round($figures[$name] - $value, 1))
                    : $this->change($figures[$name], $value);
            }

            return [
                'id' => $id,
                'name' => $clinic->name,
                'status' => $clinic->status,
                'figures' => $figures,
                'previous' => $previous,
                'change' => $change,
                'sales_by_type' => [
                    'Glass' => $salesByType[$id]['Glass'] ?? 0,
                    'Pharmacy' => $salesByType[$id]['Pharmacy'] ?? 0,
                    'Services' => $salesByType[$id]['Services'] ?? 0,
                ],
                'top_items' => $topItems[$id] ?? [],
            ];
        })->values()->all();

        $clinics = $this->rank($clinics);

        return $this->sendResponse([
            'start_date' => $start->format('Y-m-d'),
            'end_date' => $end->format('Y-m-d'),
            'previous_start_date' => $previousStart->format('Y-m-d'),
            'previous_end_date' => $previousEnd->format('Y-m-d'),
            'score_parts' => self::SCORE_PARTS,
            'change_in_points' => self::RATES,
            'clinics' => $clinics,
            'trend' => $this->trend($current, $start, $end, array_column($clinics, 'id')),
            'branch' => $request->branch_id
                ? $this->branch((int) $request->branch_id, $current, $start, $end, $previousStart, $previousEnd)
                : null,
        ], Response::HTTP_OK, 'Success.');
    }

    /** @return callable(int): array the main figures of one clinic */
    private function figures(ClinicFigures $f): callable
    {
        $revenue = $f->revenue();
        $expenses = $f->expenses();
        $stock = $f->stockPurchases();
        $seen = $f->patientsSeen();
        $visits = $f->visits();
        $new = $f->newPatients();
        $returning = $f->returningPatients();
        $consultations = $f->consultations();
        $glassBuyers = $f->glassBuyers();

        return function (int $id) use ($revenue, $expenses, $stock, $seen, $visits, $new, $returning, $consultations, $glassBuyers) {
            $row = [
                'revenue' => $revenue[$id] ?? 0,
                'expenses' => $expenses[$id] ?? 0,
                'stock_purchases' => $stock[$id] ?? 0,
                'patients_seen' => $seen[$id] ?? 0,
                'visits' => $visits[$id] ?? 0,
                'new_patients' => $new[$id] ?? 0,
                'returning_patients' => $returning[$id] ?? 0,
                'consultations' => $consultations[$id] ?? 0,
                'glass_buyers' => $glassBuyers[$id] ?? 0,
            ];
            $row['net'] = $row['revenue'] - $row['expenses'];
            $row['margin'] = $row['revenue'] > 0 ? round($row['net'] / $row['revenue'] * 100, 1) : null;
            $row['revenue_per_patient'] = $row['patients_seen'] > 0 ? round($row['revenue'] / $row['patients_seen']) : 0;
            $row['glass_conversion'] = $row['patients_seen'] > 0 ? round($row['glass_buyers'] / $row['patients_seen'] * 100, 1) : null;

            return $row;
        };
    }

    /** Percentage change; null when there is nothing to compare with. */
    private function change($now, $before): ?float
    {
        if ($now === null || $before === null || (float) $before == 0.0) {
            return null;
        }

        return round(($now - $before) / abs($before) * 100, 1);
    }

    /** Overall score (0-100) and rank. Only active clinics with activity in the period are ranked. */
    private function rank(array $clinics): array
    {
        $ranked = array_filter(array_keys($clinics), fn ($i) => $clinics[$i]['status'] === 'Active'
            && ($clinics[$i]['figures']['revenue'] > 0 || $clinics[$i]['figures']['patients_seen'] > 0));

        foreach (array_keys(self::SCORE_PARTS) as $part) {
            $values = [];
            foreach ($ranked as $i) {
                if ($clinics[$i]['figures'][$part] !== null) {
                    $values[$i] = (float) $clinics[$i]['figures'][$part];
                }
            }
            if (!$values) {
                continue;
            }
            $min = min($values);
            $max = max($values);
            foreach ($values as $i => $value) {
                if ($min >= 0) {
                    // Share of the best branch: 80% of the best revenue scores 80.
                    $points = $max > 0 ? $value / $max * 100 : 0;
                } else {
                    // Growth can be negative: place it between the worst (0) and the best (100).
                    $points = $max > $min ? ($value - $min) / ($max - $min) * 100 : 100;
                }
                $clinics[$i]['score_parts'][$part] = round(max(0, $points));
            }
        }

        foreach ($clinics as $i => &$clinic) {
            $parts = $clinic['score_parts'] ?? [];
            $clinic['score'] = in_array($i, $ranked, true) && $parts ? round(array_sum($parts) / count($parts)) : null;
            $clinic['score_parts'] = (object) $parts;
            $clinic['rank'] = null;
        }
        unset($clinic);

        $order = array_keys(array_filter($clinics, fn ($c) => $c['score'] !== null));
        usort($order, fn ($a, $b) => [$clinics[$b]['score'], $clinics[$b]['figures']['revenue']] <=> [$clinics[$a]['score'], $clinics[$a]['figures']['revenue']]);
        foreach ($order as $position => $i) {
            $clinics[$i]['rank'] = $position + 1;
        }

        return $clinics;
    }

    /** Money collected per day (per month past two months), with every bucket present. */
    private function trend(ClinicFigures $f, Carbon $start, Carbon $end, array $ids): array
    {
        [$monthly, $buckets, $sql] = $this->buckets($start, $end);
        $values = $f->revenueBy($sql);

        $series = [];
        foreach ($ids as $id) {
            $series[$id] = array_map(fn ($b) => round($values[$id][$b] ?? 0), $buckets);
        }

        return ['interval' => $monthly ? 'month' : 'day', 'labels' => $buckets, 'revenue' => $series];
    }

    /** One branch in depth: this period against the previous one, where money comes from and goes. */
    private function branch(int $id, ClinicFigures $current, Carbon $start, Carbon $end, Carbon $previousStart, Carbon $previousEnd): array
    {
        $before = ClinicFigures::forDates($previousStart->format('Y-m-d'), $previousEnd->format('Y-m-d'));
        [$monthly, $buckets, $sql] = $this->buckets($start, $end);
        [, $previousBuckets] = $this->buckets($previousStart, $previousEnd, $monthly);

        // The previous period is laid over this one bucket by bucket (day 1 over day 1...).
        $series = function (array $values, array $keys) use ($buckets) {
            $keys = array_pad(array_slice($keys, 0, count($buckets)), count($buckets), null);

            return array_map(fn ($b) => $b === null ? 0 : round($values[$b] ?? 0), $keys);
        };

        return [
            'id' => $id,
            'interval' => $monthly ? 'month' : 'day',
            'labels' => $buckets,
            'revenue' => $series($current->revenueBy($sql)[$id] ?? [], $buckets),
            'previous_revenue' => $series($before->revenueBy($sql)[$id] ?? [], $previousBuckets),
            'visits' => $series($current->visitsBy($sql)[$id] ?? [], $buckets),
            'previous_visits' => $series($before->visitsBy($sql)[$id] ?? [], $previousBuckets),
            'collections_by_channel' => $current->collectionsByChannel($id),
            'expenses_by_category' => $current->expensesByCategory($id),
            'top_items' => $current->topItems(10)[$id] ?? [],
        ];
    }

    /** @return array{0: bool, 1: string[], 2: string} monthly?, bucket keys, SQL that gives a row's bucket */
    private function buckets(Carbon $start, Carbon $end, ?bool $monthly = null): array
    {
        $monthly ??= $start->diffInDays($end) > 62;

        $buckets = [];
        for ($d = $start->copy(); $d->lte($end); $monthly ? $d->addMonthNoOverflow()->startOfMonth() : $d->addDay()) {
            $buckets[] = $d->format($monthly ? 'Y-m' : 'Y-m-d');
        }

        return [$monthly, array_values(array_unique($buckets)), $monthly ? "DATE_FORMAT(created_at, '%Y-%m')" : 'DATE(created_at)'];
    }
}
