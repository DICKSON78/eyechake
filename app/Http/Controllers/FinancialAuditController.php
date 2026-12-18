<?php

namespace App\Http\Controllers;

use App\Http\Traits\ApiResponse;
use App\Models\FinancialAuditLog;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/**
 * The Director's review list: large discounts, unpaid bills cleared, credit given, deleted
 * payments and expenses, price and stock changes. Staff carry on working; the Director reads
 * this list when back and marks each entry as reviewed.
 */
class FinancialAuditController extends Controller
{
    use ApiResponse;

    public const EVENTS = [
        'large_discount' => 'Large discount',
        'write_off' => 'Bill cleared unpaid',
        'credit_approved' => 'Credit given',
        'deleted' => 'Deleted',
        'updated' => 'Changed',
        'stocktake_applied' => 'Stocktake applied',
    ];

    public function index(Request $request)
    {
        $request->validate([
            'start_date' => 'sometimes|date_format:Y-m-d',
            'end_date' => 'sometimes|date_format:Y-m-d|after_or_equal:start_date',
            'event' => 'sometimes|nullable|string|max:40',
            'user_id' => 'sometimes|nullable|integer',
            'status' => 'sometimes|in:unreviewed,reviewed,all',
            'all_clinics' => 'sometimes|in:Yes,No',
            'per_page' => 'sometimes|integer|min:1|max:200',
        ]);

        $start = $request->start_date ?? Carbon::today()->subDays(30)->format('Y-m-d');
        $end = $request->end_date ?? Carbon::today()->format('Y-m-d');

        $query = $this->baseQuery($request)
            ->whereBetween('created_at', [$start . ' 00:00:00', $end . ' 23:59:59']);

        if ($request->user_id) {
            $query->where('user_id', $request->user_id);
        }
        $status = $request->status ?? 'unreviewed';
        if ($status === 'unreviewed') {
            $query->whereNull('reviewed_at');
        } elseif ($status === 'reviewed') {
            $query->whereNotNull('reviewed_at');
        }

        $summary = (clone $query)
            ->select('event', DB::raw('COUNT(*) as count'), DB::raw('COALESCE(SUM(amount), 0) as amount'))
            ->groupBy('event')
            ->get()
            ->map(fn ($row) => [
                'event' => $row->event,
                'label' => self::EVENTS[$row->event] ?? ucfirst(str_replace('_', ' ', $row->event)),
                'count' => (int) $row->count,
                'amount' => (float) $row->amount,
            ])
            ->values();

        if ($request->event) {
            $query->where('event', $request->event);
        }

        $data = $query->with(['user:id,first_name,middle_name,last_name,username,role', 'reviewer:id,first_name,middle_name,last_name,username,role', 'clinic:id,name'])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($request->per_page ?? 50);

        $data->getCollection()->transform(function ($log) {
            $log->event_label = self::EVENTS[$log->event] ?? ucfirst(str_replace('_', ' ', $log->event));
            return $log;
        });

        return $this->sendResponse([
            'logs' => $data,
            'summary' => $summary,
            'events' => self::EVENTS,
            'start_date' => $start,
            'end_date' => $end,
        ], Response::HTTP_OK, 'Success.');
    }

    /** Marks entries as reviewed by the signed-in Director. */
    public function review(Request $request)
    {
        $request->validate([
            'ids' => 'required|array|min:1|max:500',
            'ids.*' => 'integer',
        ]);

        $count = $this->baseQuery($request)
            ->whereIn('id', $request->ids)
            ->whereNull('reviewed_at')
            ->update(['reviewed_at' => now(), 'reviewed_by' => $request->user()->id]);

        return $this->sendResponse(['reviewed' => $count], Response::HTTP_OK, $count . ' marked as reviewed.');
    }

    private function baseQuery(Request $request)
    {
        // The open clinic by default; every branch when asked.
        return $request->all_clinics === 'Yes'
            ? FinancialAuditLog::withoutGlobalScope('clinic')
            : FinancialAuditLog::query();
    }
}
