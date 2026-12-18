<?php

namespace App\Http\Controllers;

use App\Http\Traits\ApiResponse;
use App\Support\ClinicContext;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class CRMReportsController extends Controller
{
    use ApiResponse;

    private const DAYS = ['7days' => 7, '30days' => 30, '90days' => 90];
    private const CALL_LABELS = ['called' => 'Called', 'not_called' => 'Not Called', 'unreachable' => 'Unreachable'];

    /**
     * Calls made in the period, and patients registered in the period who have not been called.
     */
    public function marketingContactAnalytics(Request $request)
    {
        try {
            [$start, $end] = $this->period($request, '7days');

            // A patient counts on the day of the call, or on the day of registration while waiting for one.
            $day = "CASE WHEN pcs.status IN ('called', 'unreachable') THEN COALESCE(pcs.called_at, pcs.updated_at) ELSE p.created_at END";

            $contacts = DB::table('patients as p')
                ->leftJoin('patient_calling_statuses as pcs', 'pcs.patient_id', '=', 'p.id')
                ->leftJoin('users as u', 'u.id', '=', DB::raw('COALESCE(pcs.called_by, pcs.created_by)'))
                ->where('p.clinic_id', ClinicContext::id())
                ->whereRaw("$day BETWEEN ? AND ?", [$start, $end])
                ->selectRaw("p.phone, $day as contact_day,
                    CASE WHEN pcs.status IN ('called', 'unreachable') THEN pcs.status ELSE 'not_called' END as status,
                    TRIM(CONCAT_WS(' ', p.first_name, p.last_name)) as patient_name,
                    TRIM(CONCAT_WS(' ', u.first_name, u.last_name)) as marketer_name")
                ->orderByDesc('contact_day')
                ->get();

            $counts = $contacts->countBy('status');
            $total = $contacts->count();
            $count = fn ($status) => $counts[$status] ?? 0;

            $byDay = $contacts->groupBy(fn ($contact) => substr($contact->contact_day, 0, 10));
            $days = $this->days($start, $end);
            $trend = fn ($status) => $days->map(
                fn (Carbon $date) => ($byDay[$date->toDateString()] ?? collect())->where('status', $status)->count()
            );

            return $this->sendResponse([
                'summary' => [
                    'called_count' => $count('called'),
                    'not_called_count' => $count('not_called'),
                    'unreachable_count' => $count('unreachable'),
                    'total_contacts' => $total,
                    'called_percentage' => $this->percent($count('called'), $total),
                    'not_called_percentage' => $this->percent($count('not_called'), $total),
                    'unreachable_percentage' => $this->percent($count('unreachable'), $total),
                ],
                'trend_data' => [
                    'dates' => $days->map->format('M d'),
                    'called' => $trend('called'),
                    'not_called' => $trend('not_called'),
                    'unreachable' => $trend('unreachable'),
                ],
                // Calls first, so that they are not buried under the patients still waiting for one.
                'contacts' => $contacts->sortBy(fn ($contact) => $contact->status === 'not_called')->take(100)->values()
                    ->map(fn ($contact) => [
                        'patient_name' => $contact->patient_name,
                        'phone' => $contact->phone,
                        'status' => self::CALL_LABELS[$contact->status],
                        'last_contact_date' => $contact->status === 'not_called' ? null : $contact->contact_day,
                        'marketer_name' => $contact->marketer_name ?: null,
                    ]),
            ], Response::HTTP_OK, 'Marketing contact analytics retrieved successfully');
        } catch (\Exception $e) {
            return $this->failed('marketing contact analytics', $e);
        }
    }

    /**
     * Patients registered in the period, and how many of them have paid.
     */
    public function leadConversionReport(Request $request)
    {
        try {
            [$start, $end] = $this->period($request, '30days');
            $length = $this->days($start, $end)->count();

            $leads = $this->leads($start, $end);
            $previous = $this->leads($start->copy()->subDays($length), $end->copy()->subDays($length));

            $paid = $leads->whereNotNull('paid_at');
            $total = $leads->count();
            $rate = $this->percent($paid->count(), $total);
            $previousRate = $this->percent($previous->whereNotNull('paid_at')->count(), $previous->count());

            $sources = $leads->groupBy('source')->map(fn (Collection $group, $source) => [
                'source' => $source,
                'leads' => $group->count(),
                'converted' => $converted = $group->whereNotNull('paid_at')->count(),
                'conversion_rate' => $this->percent($converted, $group->count()),
            ])->sortByDesc('leads')->values();

            $byDay = $leads->groupBy(fn ($lead) => substr($lead->registered_at, 0, 10));
            $days = $this->days($start, $end);

            return $this->sendResponse([
                'summary' => [
                    'total_leads' => $total,
                    'leads_growth' => $previous->count() > 0
                        ? round(($total - $previous->count()) / $previous->count() * 100, 1)
                        : null,
                    'conversion_rate' => $rate,
                    'conversion_growth' => $previous->count() > 0 ? round($rate - $previousRate, 1) : null,
                    'converted_leads' => $paid->count(),
                    'converted_value' => (float) $paid->sum('amount'),
                    'average_value' => $paid->count() > 0 ? round($paid->avg('amount')) : 0,
                    'drop_off_rate' => $total > 0 ? round(100 - $rate, 1) : 0,
                ],
                'funnel' => [
                    ['stage' => 'Registered', 'count' => $total],
                    ['stage' => 'Checked In', 'count' => $leads->where('checked_in', 1)->count()],
                    ['stage' => 'Paid', 'count' => $paid->count()],
                ],
                'trend_data' => [
                    'dates' => $days->map->format('M d'),
                    // No registrations on a day means there is no rate, which is not the same as 0%.
                    'conversion_rates' => $days->map(function (Carbon $date) use ($byDay) {
                        $group = $byDay[$date->toDateString()] ?? null;

                        return $group ? $this->percent($group->whereNotNull('paid_at')->count(), $group->count()) : null;
                    }),
                ],
                'source_distribution' => $sources->map(fn ($row) => ['source' => $row['source'], 'count' => $row['leads']]),
                'source_performance' => $sources,
                'recent_conversions' => $paid->sortByDesc('paid_at')->take(20)->values()->map(fn ($lead) => [
                    'patient_name' => $lead->patient_name,
                    'lead_source' => $lead->source,
                    'contact_date' => $lead->registered_at,
                    'conversion_date' => $lead->paid_at,
                    'days_to_convert' => Carbon::parse($lead->registered_at)->startOfDay()
                        ->diffInDays(Carbon::parse($lead->paid_at)->startOfDay()),
                    'value' => (float) $lead->amount,
                    'status' => 'Converted',
                ]),
            ], Response::HTTP_OK, 'Lead conversion report retrieved successfully');
        } catch (\Exception $e) {
            return $this->failed('lead conversion report', $e);
        }
    }

    /** Patients registered between the two dates, with the first day they paid and the total they have paid. */
    private function leads(Carbon $start, Carbon $end): Collection
    {
        $clinic = ClinicContext::id();

        // One payment or bill can cover several items, so each is taken once before adding up.
        $cash = DB::table('patient_item_payments as pay')
            ->join('patient_payment_cache_items as item', 'item.item_payment_id', '=', 'pay.id')
            ->join('patient_payment_cache as cache', 'cache.id', '=', 'item.payment_cache_id')
            ->join('patient_check_ins as visit', 'visit.id', '=', 'cache.check_in_id')
            ->where('pay.clinic_id', $clinic)
            ->where('pay.amount', '>', 0)
            ->where('pay.created_at', '>=', $start)
            ->selectRaw("DISTINCT 'cash' as kind, pay.id, visit.patient_id, pay.amount, pay.created_at");

        $bills = DB::table('patient_item_bill_payments as pay')
            ->join('patient_payment_cache_items as item', 'item.bill_id', '=', 'pay.bill_id')
            ->join('patient_payment_cache as cache', 'cache.id', '=', 'item.payment_cache_id')
            ->join('patient_check_ins as visit', 'visit.id', '=', 'cache.check_in_id')
            ->where('pay.clinic_id', $clinic)
            ->where('pay.amount', '>', 0)
            ->where('pay.created_at', '>=', $start)
            ->selectRaw("DISTINCT 'bill' as kind, pay.id, visit.patient_id, pay.amount, pay.created_at");

        $payments = DB::query()->fromSub($cash->unionAll($bills), 'payments')
            ->groupBy('patient_id')
            ->selectRaw('patient_id, MIN(created_at) as paid_at, SUM(amount) as amount');

        return DB::table('patients as p')
            ->leftJoin('information_sources as source', 'source.id', '=', 'p.info_source_id')
            ->leftJoinSub($payments, 'paid', 'paid.patient_id', '=', 'p.id')
            ->where('p.clinic_id', $clinic)
            ->whereBetween('p.created_at', [$start, $end])
            ->selectRaw("p.created_at as registered_at, paid.paid_at, paid.amount,
                COALESCE(source.name, 'Not recorded') as source,
                TRIM(CONCAT_WS(' ', p.first_name, p.last_name)) as patient_name,
                EXISTS (SELECT 1 FROM patient_check_ins v WHERE v.patient_id = p.id) as checked_in")
            ->get();
    }

    private function period(Request $request, string $default): array
    {
        $days = self::DAYS[$request->date_range] ?? self::DAYS[$default];

        return [Carbon::today()->subDays($days - 1), Carbon::today()->endOfDay()];
    }

    private function days(Carbon $start, Carbon $end): Collection
    {
        return collect(range(0, $start->diffInDays($end)))->map(fn ($i) => $start->copy()->addDays($i));
    }

    private function percent($part, $whole): float
    {
        return $whole > 0 ? round($part / $whole * 100, 1) : 0;
    }

    private function failed(string $report, \Exception $e)
    {
        Log::error("Error retrieving $report", ['error' => $e->getMessage()]);

        return $this->sendError("Error retrieving $report.", Response::HTTP_INTERNAL_SERVER_ERROR);
    }
}
