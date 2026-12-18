<?php

namespace App\Http\Controllers;

use App\Http\Traits\ApiResponse;
use App\Models\Appointment;
use App\Models\OfficeCalendarEvent;
use App\Support\ClinicContext;
use App\Support\Privileges;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class OfficeCalendarController extends Controller
{
    use ApiResponse;

    /**
     * Display a listing of the resource.
     *
     * @param  \Illuminate\Http\Request  $request
     * @return \Illuminate\Http\Response
     */
    public function index(Request $request)
    {
        $user = $request->user();
        
        // Default to current month if no dates provided
        $start_date = $request->start_date ?? Carbon::now()->startOfMonth()->format('Y-m-d');
        $end_date = $request->end_date ?? Carbon::now()->endOfMonth()->format('Y-m-d');

        // Handle clinic filtering
        if (!$user || $user->is_admin) {
            $clinic_id = $request->clinic_id;
        } else {
            $clinic_id = $user->clinic_id;
        }

        $query = OfficeCalendarEvent::with(['creator', 'updater'])
            ->where('status', 'Active')
            ->where(function ($q) use ($start_date, $end_date) {
                $q->whereBetween('start_date', [$start_date, $end_date])
                  ->orWhereBetween('end_date', [$start_date, $end_date])
                  ->orWhere(function ($q2) use ($start_date, $end_date) {
                      $q2->where('start_date', '<=', $start_date)
                         ->where(function ($q3) use ($end_date) {
                             $q3->whereNull('end_date')
                                ->orWhere('end_date', '>=', $end_date);
                         });
                  });
            });

        if ($clinic_id) {
            $query->where('clinic_id', $clinic_id);
        }

        $events = $query->orderBy('start_date', 'asc')->get();

        return $this->sendResponse($events, Response::HTTP_OK, 'Events retrieved successfully.');
    }

    /**
     * Everything the calendar shows for a range: office events (repeating ones
     * expanded into each occurrence), website appointments, and patients due back.
     * The last two only for users who can see them in Reception.
     */
    public function feed(Request $request)
    {
        $request->validate([
            'start_date' => 'required|date_format:Y-m-d',
            'end_date' => 'required|date_format:Y-m-d|after_or_equal:start_date',
        ]);

        $user = $request->user();
        $from = Carbon::parse($request->start_date)->startOfDay();
        $to = Carbon::parse($request->end_date)->endOfDay();

        // Over a year of days is never needed by any view and would slow expansion.
        if ($from->diffInDays($to) > 400) {
            $to = $from->copy()->addDays(400)->endOfDay();
        }

        $events = OfficeCalendarEvent::with('creator:id,first_name,middle_name,last_name')
            ->where('status', 'Active')
            ->where('start_date', '<=', $to)
            ->where(function ($q) use ($from) {
                $q->where(fn ($q) => $q->where('is_recurring', false)->orWhereNull('is_recurring'))
                    ->where(fn ($q) => $q->where('end_date', '>=', $from)->orWhere(fn ($q) => $q->whereNull('end_date')->where('start_date', '>=', $from)))
                    ->orWhere(fn ($q) => $q->where('is_recurring', true)->where(fn ($q) => $q->whereNull('recurring_end_date')->orWhere('recurring_end_date', '>=', $from)));
            })
            ->orderBy('start_date')
            ->get();

        $items = [];
        foreach ($events as $event) {
            foreach ($this->occurrences($event, $from, $to) as [$start, $end]) {
                $items[] = [
                    'key' => 'event-' . $event->id . '-' . $start->format('YmdHi'),
                    'source' => 'event',
                    'id' => $event->id,
                    'title' => $event->title,
                    'description' => $event->description,
                    'location' => $event->location,
                    'event_type' => $event->event_type,
                    'color' => $event->color ?: '#1976d2',
                    'start' => $start->format('Y-m-d H:i:s'),
                    'end' => $end->format('Y-m-d H:i:s'),
                    'all_day' => (bool) $event->is_all_day,
                    'is_recurring' => (bool) $event->is_recurring,
                    'recurring_pattern' => $event->recurring_pattern,
                    'reminder_type' => $event->reminder_type,
                    'created_by' => optional($event->creator)->full_name,
                    'raw' => $event,
                ];
            }
        }

        $canSeeReception = $user && Privileges::has($user, 'reception');

        if ($canSeeReception) {
            $appointments = Appointment::whereNotIn('status', ['Rejected', 'Cancelled'])
                ->whereBetween(DB::raw('DATE(preferred_date)'), [$from->toDateString(), $to->toDateString()])
                ->get(['id', 'first_name', 'last_name', 'phone', 'preferred_date', 'preferred_time', 'reason', 'message', 'status']);

            foreach ($appointments as $appointment) {
                $day = Carbon::parse($appointment->getRawOriginal('preferred_date'))->toDateString();
                $time = preg_match('/^\d{1,2}:\d{2}/', (string) $appointment->preferred_time) ? substr($appointment->preferred_time, 0, 5) : null;
                $start = Carbon::parse($day . ' ' . ($time ?: '00:00'));
                $items[] = [
                    'key' => 'appointment-' . $appointment->id,
                    'source' => 'appointment',
                    'id' => $appointment->id,
                    'title' => trim($appointment->first_name . ' ' . $appointment->last_name),
                    'description' => trim(($appointment->reason ?? '') . ($appointment->message ? ' - ' . $appointment->message : '')),
                    'location' => $appointment->phone,
                    'event_type' => 'Website appointment',
                    'status' => $appointment->status,
                    'color' => '#7b1fa2',
                    'start' => $start->format('Y-m-d H:i:s'),
                    'end' => $start->copy()->addMinutes(30)->format('Y-m-d H:i:s'),
                    'all_day' => $time === null,
                ];
            }

            $returns = DB::table('consultations')
                ->where('status', 'Consulted')
                ->where('patient_to_return', 'Yes')
                ->whereBetween('to_return_date', [$from->toDateString(), $to->toDateString()])
                ->when(ClinicContext::id(), fn ($q, $id) => $q->where('clinic_id', $id))
                ->selectRaw('DATE(to_return_date) as day, COUNT(*) as total')
                ->groupBy('day')
                ->get();

            foreach ($returns as $row) {
                $items[] = [
                    'key' => 'return-' . $row->day,
                    'source' => 'return',
                    'title' => $row->total . ' ' . ($row->total == 1 ? 'patient' : 'patients') . ' to return',
                    'count' => (int) $row->total,
                    'color' => '#ef6c00',
                    'start' => $row->day . ' 00:00:00',
                    'end' => $row->day . ' 23:59:59',
                    'all_day' => true,
                ];
            }
        }

        usort($items, fn ($a, $b) => strcmp($a['start'], $b['start']));

        return $this->sendResponse([
            'items' => $items,
            'sources' => [
                'event' => true,
                'appointment' => $canSeeReception,
                'return' => $canSeeReception,
            ],
        ], Response::HTTP_OK, 'Calendar retrieved successfully.');
    }

    /** Start and end of each time the event happens inside the range. */
    private function occurrences(OfficeCalendarEvent $event, Carbon $from, Carbon $to): array
    {
        $start = Carbon::parse($event->start_date);
        $end = $event->end_date ? Carbon::parse($event->end_date) : $start->copy()->addHour();
        if ($end->lt($start)) {
            $end = $start->copy();
        }
        $length = $start->diffInSeconds($end);

        if (!$event->is_recurring || !in_array($event->recurring_pattern, ['daily', 'weekly', 'monthly', 'yearly'])) {
            return $end->gte($from) && $start->lte($to) ? [[$start, $end]] : [];
        }

        $until = $event->recurring_end_date ? Carbon::parse($event->recurring_end_date)->endOfDay() : $to;
        $limit = $until->lt($to) ? $until : $to;
        $result = [];
        $n = 0;
        $current = $start->copy();

        while ($current->lte($limit) && $n < 1000) {
            $currentEnd = $current->copy()->addSeconds($length);
            if ($currentEnd->gte($from)) {
                $result[] = [$current->copy(), $currentEnd];
            }
            $n++;
            $current = match ($event->recurring_pattern) {
                'daily' => $start->copy()->addDays($n),
                'weekly' => $start->copy()->addWeeks($n),
                'monthly' => $start->copy()->addMonthsNoOverflow($n),
                'yearly' => $start->copy()->addYearsNoOverflow($n),
            };
        }

        return $result;
    }

    /**
     * Store a newly created resource in storage.
     *
     * @param  \Illuminate\Http\Request  $request
     * @return \Illuminate\Http\Response
     */
    public function store(Request $request)
    {
        $user = $request->user();

        $request->validate([
            'title' => 'required|string|max:255',
            'description' => 'nullable|string',
            'start_date' => 'required|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
            'location' => 'nullable|string|max:255',
            'color' => 'nullable|string|max:7',
            'event_type' => 'required|in:Meeting,Appointment,Deadline,Task,Reminder,Other',
            'reminder_type' => 'nullable|in:None,15_minutes,30_minutes,1_hour,2_hours,1_day,2_days,1_week',
            'is_all_day' => 'nullable|boolean',
            'is_recurring' => 'nullable|boolean',
            'recurring_pattern' => 'nullable|string|in:daily,weekly,monthly,yearly',
            'recurring_end_date' => 'nullable|date',
        ]);

        $clinic_id = $user->is_admin ? $request->clinic_id : $user->clinic_id;

        $startDate = Carbon::parse($request->start_date);
        $endDate = $request->end_date ? Carbon::parse($request->end_date) : $startDate->copy()->addHour();

        // Calculate reminder time if reminder type is set
        $reminderTime = null;
        if ($request->reminder_type && $request->reminder_type !== 'None') {
            $reminderTime = $this->calculateReminderTime($startDate, $request->reminder_type);
        }

        $event = OfficeCalendarEvent::create([
            'clinic_id' => $clinic_id,
            'title' => $request->title,
            'description' => $request->description,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'location' => $request->location,
            'color' => $request->color ?? '#1976d2',
            'event_type' => $request->event_type,
            'reminder_type' => $request->reminder_type ?? 'None',
            'reminder_time' => $reminderTime,
            'reminder_sent' => false,
            'is_all_day' => $request->is_all_day ?? false,
            'is_recurring' => $request->is_recurring ?? false,
            'recurring_pattern' => $request->recurring_pattern,
            'recurring_end_date' => $request->recurring_end_date ? Carbon::parse($request->recurring_end_date) : null,
            'status' => 'Active',
            'created_by' => $user->id,
        ]);

        $event->load(['creator', 'updater']);

        return $this->sendResponse($event, Response::HTTP_CREATED, 'Event created successfully.');
    }

    /**
     * Display the specified resource.
     *
     * @param  int  $id
     * @return \Illuminate\Http\Response
     */
    public function show($id)
    {
        $event = OfficeCalendarEvent::with(['creator', 'updater', 'clinic'])->findOrFail($id);
        return $this->sendResponse($event, Response::HTTP_OK, 'Event retrieved successfully.');
    }

    /**
     * Update the specified resource in storage.
     *
     * @param  \Illuminate\Http\Request  $request
     * @param  int  $id
     * @return \Illuminate\Http\Response
     */
    public function update(Request $request, $id)
    {
        $user = $request->user();

        $event = OfficeCalendarEvent::findOrFail($id);

        $request->validate([
            'title' => 'sometimes|required|string|max:255',
            'description' => 'nullable|string',
            'start_date' => 'sometimes|required|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
            'location' => 'nullable|string|max:255',
            'color' => 'nullable|string|max:7',
            'event_type' => 'sometimes|required|in:Meeting,Meeting,Appointment,Deadline,Task,Reminder,Other',
            'reminder_type' => 'nullable|in:None,15_minutes,30_minutes,1_hour,2_hours,1_day,2_days,1_week',
            'is_all_day' => 'nullable|boolean',
            'is_recurring' => 'nullable|boolean',
            'recurring_pattern' => 'nullable|string|in:daily,weekly,monthly,yearly',
            'recurring_end_date' => 'nullable|date',
            'status' => 'sometimes|in:Active,Cancelled,Completed',
        ]);

        $startDate = $request->has('start_date') ? Carbon::parse($request->start_date) : $event->start_date;
        $endDate = $request->has('end_date') && $request->end_date ? Carbon::parse($request->end_date) : $event->end_date;

        // Recalculate reminder time if reminder type or start date changed
        $reminderTime = $event->reminder_time;
        if (($request->has('reminder_type') || $request->has('start_date')) && 
            ($request->reminder_type ?? $event->reminder_type) !== 'None') {
            $reminderType = $request->reminder_type ?? $event->reminder_type;
            $reminderTime = $this->calculateReminderTime($startDate, $reminderType);
        }

        $event->update([
            'title' => $request->title ?? $event->title,
            'description' => $request->has('description') ? $request->description : $event->description,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'location' => $request->has('location') ? $request->location : $event->location,
            'color' => $request->color ?? $event->color,
            'event_type' => $request->event_type ?? $event->event_type,
            'reminder_type' => $request->reminder_type ?? $event->reminder_type,
            'reminder_time' => $reminderTime,
            'reminder_sent' => false, // Reset reminder when event is updated
            'is_all_day' => $request->has('is_all_day') ? $request->is_all_day : $event->is_all_day,
            'is_recurring' => $request->has('is_recurring') ? $request->is_recurring : $event->is_recurring,
            'recurring_pattern' => $request->has('recurring_pattern') ? $request->recurring_pattern : $event->recurring_pattern,
            'recurring_end_date' => $request->recurring_end_date ? Carbon::parse($request->recurring_end_date) : $event->recurring_end_date,
            'status' => $request->status ?? $event->status,
            'updated_by' => $user->id,
        ]);

        $event->load(['creator', 'updater']);

        return $this->sendResponse($event, Response::HTTP_OK, 'Event updated successfully.');
    }

    /**
     * Remove the specified resource from storage.
     *
     * @param  int  $id
     * @return \Illuminate\Http\Response
     */
    public function destroy($id)
    {
        $event = OfficeCalendarEvent::findOrFail($id);
        $event->delete();

        return $this->sendResponse(null, Response::HTTP_OK, 'Event deleted successfully.');
    }

    /**
     * Get upcoming reminders
     *
     * @param  \Illuminate\Http\Request  $request
     * @return \Illuminate\Http\Response
     */
    public function getUpcomingReminders(Request $request)
    {
        $user = $request->user();
        $clinic_id = $user->is_admin ? $request->clinic_id : $user->clinic_id;

        $now = Carbon::now();
        $next24Hours = Carbon::now()->addDay();

        $query = OfficeCalendarEvent::with(['creator'])
            ->where('status', 'Active')
            ->where('reminder_type', '!=', 'None')
            ->whereNotNull('reminder_time')
            ->where('reminder_sent', false)
            ->whereBetween('reminder_time', [$now, $next24Hours]);

        if ($clinic_id) {
            $query->where('clinic_id', $clinic_id);
        }

        $reminders = $query->orderBy('reminder_time', 'asc')->get();

        return $this->sendResponse($reminders, Response::HTTP_OK, 'Upcoming reminders retrieved successfully.');
    }

    /**
     * Mark reminder as sent
     *
     * @param  \Illuminate\Http\Request  $request
     * @param  int  $id
     * @return \Illuminate\Http\Response
     */
    public function markReminderSent($id)
    {
        $event = OfficeCalendarEvent::findOrFail($id);
        $event->update(['reminder_sent' => true]);

        return $this->sendResponse($event, Response::HTTP_OK, 'Reminder marked as sent.');
    }

    /**
     * Calculate reminder time based on start date and reminder type
     *
     * @param  Carbon\Carbon  $startDate
     * @param  string  $reminderType
     * @return Carbon\Carbon|null
     */
    private function calculateReminderTime($startDate, $reminderType)
    {
        if ($reminderType === 'None') {
            return null;
        }

        $reminderDate = $startDate->copy();

        switch ($reminderType) {
            case '15_minutes':
                $reminderDate->subMinutes(15);
                break;
            case '30_minutes':
                $reminderDate->subMinutes(30);
                break;
            case '1_hour':
                $reminderDate->subHour();
                break;
            case '2_hours':
                $reminderDate->subHours(2);
                break;
            case '1_day':
                $reminderDate->subDay();
                break;
            case '2_days':
                $reminderDate->subDays(2);
                break;
            case '1_week':
                $reminderDate->subWeek();
                break;
        }

        return $reminderDate;
    }
}
