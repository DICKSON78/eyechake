<?php

namespace App\Http\Controllers;

use App\Http\Traits\ApiResponse;
use App\Models\Clinic;
use App\Services\ClinicFigures;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * All clinics side by side for the Director. This is the only screen that reads across
 * clinics. Figures follow the same definitions as the Director dashboard.
 */
class ClinicsOverviewController extends Controller
{
    use ApiResponse;

    public function __invoke(Request $request)
    {
        $request->validate([
            'start_date' => 'sometimes|date_format:Y-m-d',
            'end_date' => 'sometimes|date_format:Y-m-d|after_or_equal:start_date',
        ]);

        $start_date = $request->start_date ?? Carbon::today()->format('Y-m-d');
        $end_date = $request->end_date ?? Carbon::today()->format('Y-m-d');

        $f = ClinicFigures::forDates($start_date, $end_date);
        $revenue = $f->revenue();

        $figures = [
            'patients_seen' => $f->patientsSeen(),
            'new_patients' => $f->newPatients(),
            'expenses' => $f->expenses(),
            'stock_purchases' => $f->stockPurchases(),
            'pending_bills' => $f->pendingBills(),
            'employees' => $f->employees(),
            'low_stock_items' => $f->lowStockItems(),
        ];

        $clinics = Clinic::orderBy('id')->get()->map(function ($clinic) use ($figures, $revenue) {
            $row = $clinic->only(['id', 'name', 'phone', 'email', 'address', 'status']);

            foreach ($figures as $name => $values) {
                $row[$name] = (float) ($values[$clinic->id] ?? 0);
            }

            $row['revenue'] = (float) ($revenue[$clinic->id] ?? 0);
            $row['net'] = $row['revenue'] - $row['expenses'];

            return $row;
        });

        $totals = collect([...array_keys($figures), 'revenue', 'net'])
            ->mapWithKeys(fn ($name) => [$name => $clinics->sum($name)]);

        return $this->sendResponse([
            'start_date' => $start_date,
            'end_date' => $end_date,
            'clinics' => $clinics,
            'totals' => $totals,
        ], Response::HTTP_OK, 'Success.');
    }
}
