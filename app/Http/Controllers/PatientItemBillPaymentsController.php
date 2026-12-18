<?php

namespace App\Http\Controllers;

use App\Http\Traits\ApiResponse;
use App\Models\PatientItemBill;
use App\Models\PatientItemBillPayment;
use App\Support\Privileges;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class PatientItemBillPaymentsController extends Controller
{
    use ApiResponse;

    /**
     * Display a listing of the resource.
     *
     * @param Request $request
     * @return \Illuminate\Http\Response
     */
    public function index(Request $request)
    {
        $request->validate([
            'per_page' => 'sometimes|integer|min:0',
            'page' => 'sometimes|integer|min:1',
            'start_date' => 'sometimes|date_format:Y-m-d',
            'end_date' => 'sometimes|date_format:Y-m-d',
            'sort_direction' => 'sometimes|in:asc,desc',
        ]);

        $user = $request->user();
        $per_page = $request->per_page ?? 25;
        $clinic_id = $request->clinic_id;
        $bill_id = $request->bill_id;
        $payment_channel_id = $request->payment_channel_id;
        $with_patient = $request->with_patient;
        $patient_name = $request->patient_name;
        $patient_id = $request->patient_id;
        $patient_gender = $request->patient_gender;
        $patient_phone = $request->patient_phone;
        $start_date = $request->start_date;
        $end_date = $request->end_date;
        $sort_direction = $request->sort_direction ?? 'asc';

        $data = PatientItemBillPayment::with(['channel', 'creator']);

        if ($user->is_admin) {
            $data->with(['creator.clinic']);

            if ($clinic_id) {
                $data->where('clinic_id', $clinic_id);
            }
        } else {
            $data->where('clinic_id', $user->clinic_id);
        }

        if ($bill_id) {
            $data->where('bill_id', $bill_id);
        }

        if ($payment_channel_id) {
            $data->where('channel_id', $payment_channel_id);
        }

        if ($with_patient == 'Yes') {
            $data->with(['bill.first_item'])->whereHas('bill.first_item');
        }

        if ($patient_name) {
            $data->whereHas('bill.items.payment_cache.check_in.patient', function ($query) use ($patient_name) {
                $query->fullName('%' . $patient_name . '%');
            });
        }

        if ($patient_id) {
            $data->whereHas('bill.items.payment_cache.check_in', function ($query) use ($patient_id) {
                $query->where('patient_id', $patient_id);
            });
        }

        if ($patient_gender) {
            $data->whereHas('bill.items.payment_cache.check_in.patient', function ($query) use ($patient_gender) {
                $query->where('gender', $patient_gender);
            });
        }

        if ($patient_phone) {
            $data->whereHas('bill.items.payment_cache.check_in.patient', function ($query) use ($patient_phone) {
                $query->where('phone', 'like', '%' . $patient_phone . '%');
            });
        }

        if ($start_date) {
            $data->whereDate('created_at', '>=', $start_date);
        }

        if ($end_date) {
            $data->whereDate('created_at', '<=', $end_date);
        }

        $data->orderBy('created_at', $sort_direction);
        $data = $data->paginate($per_page);
        return $this->sendResponse($data, Response::HTTP_OK, 'Success.');
    }

    /**
     * Store a newly created resource in storage.
     *
     * @param  \Illuminate\Http\Request $request
     * @return \Illuminate\Http\Response
     */
    public function store(Request $request)
    {
        $request->validate([
            'bill_id' => 'required|exists:patient_item_bills,id',
            'channel_id' => 'nullable|exists:payment_channels,id',
            'amount' => 'required|numeric|gt:0',
        ]);

        // Lock the bill so two cashiers cannot both take the last balance.
        DB::beginTransaction();
        $bill = PatientItemBill::lockForUpdate()->find($request->bill_id);
        if (!$bill || $bill->status !== 'Pending') {
            DB::rollBack();
            return $this->sendError('This bill is already ' . strtolower(optional($bill)->status ?? 'closed') . '; no more payments can be added.', Response::HTTP_UNPROCESSABLE_ENTITY);
        }
        $owed = round(max(0, (float) $bill->amount - (float) $bill->discount - (float) $bill->amount_paid), 2);
        if ((float) $request->amount > $owed + 0.0001) {
            DB::rollBack();
            return $this->sendError('The amount is more than what is still owed on this bill (' . number_format($owed) . ').', Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $payment = PatientItemBillPayment::create([
            'bill_id' => $bill->id,
            'channel_id' => $request->channel_id,
            'amount' => $request->amount,
            'created_by' => $request->user()->id,
        ]);
        DB::commit();

        // After creating the payment, attempt to auto-clear the bill if fully paid
        try {
            $bill = \App\Models\PatientItemBill::with('first_item.payment_cache.check_in.patient')->find($request->bill_id);
            if ($bill) {
                $totalPaid = \App\Models\PatientItemBillPayment::where('bill_id', $bill->id)->sum('amount');
                $billAmount = (float) ($bill->amount ?? 0);
                $discount = (float) ($bill->discount ?? 0);
                $netDue = max(0, $billAmount - $discount);

                if ($totalPaid >= $netDue && $bill->status !== 'Cleared') {
                    $bill->update([
                        'status' => 'Cleared',
                        'cleared_at' => now(),
                        'cleared_by' => $request->user()->id,
                    ]);

                    // Best-effort: trigger notifications for UI counters that rely on cleared bills
                    try {
                        event(new \App\Events\NotificationUpdate());
                    } catch (\Throwable $e) {
                        \Log::warning('Notification update failed after auto-clearing bill', [
                            'bill_id' => $bill->id,
                            'error' => $e->getMessage(),
                        ]);
                    }
                }
            }
        } catch (\Throwable $e) {
            \Log::warning('Failed to auto-clear bill after payment', [
                'bill_id' => $request->bill_id,
                'error' => $e->getMessage(),
            ]);
        }

        return $this->sendResponse($payment, Response::HTTP_OK, 'Payment recorded successfully.');
    }

    /**
     * Display the specified resource.
     *
     * @param  int $id
     * @return \Illuminate\Http\Response
     */
    public function show($id)
    {
        $data = PatientItemBillPayment::with(['bill', 'channel', 'creator'])->findOrFail($id);
        return $this->sendResponse($data, Response::HTTP_OK, 'Success.');
    }

    /**
     * Update the specified resource in storage.
     *
     * @param  \Illuminate\Http\Request $request
     * @param  int $id
     * @return \Illuminate\Http\Response
     */
    public function update(Request $request, $id)
    {
        $request->validate([
            'bill_id' => 'sometimes|required|exists:patient_item_bills,id',
            'channel_id' => 'nullable|exists:payment_channels,id',
            'amount' => 'sometimes|required|numeric|min:0',
        ]);

        $data = PatientItemBillPayment::findOrFail($id);
        $data->update($request->only('channel_id', 'amount'));
        return $this->sendResponse($data, Response::HTTP_OK, 'Saved successfully.');
    }

    /**
     * Remove the specified resource from storage.
     *
     * @param  int $id
     * @return \Illuminate\Http\Response
     */
    public function destroy(Request $request, $id)
    {
        $request->validate(['reason' => 'nullable|string|max:1000']);

        $data = PatientItemBillPayment::findOrFail($id);
        $user = $request->user();

        // A cashier may delete only a payment they recorded today (a mistake caught at once);
        // anything older or recorded by someone else needs Financial Management.
        $ownToday = (int) $data->created_by === (int) $user->id && optional($data->created_at)->isToday();
        if (!$ownToday && !Privileges::has($user, 'financial_management')) {
            return $this->sendError('You can delete only a payment you recorded today. Ask a user with the Financial Management privilege.', Response::HTTP_FORBIDDEN);
        }
        if (trim((string) $request->reason) === '') {
            return $this->sendError('Write the reason for deleting this payment.', Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        DB::transaction(function () use ($data) {
            $data->delete();

            // A bill that is no longer fully paid goes back to Pending.
            $bill = PatientItemBill::find($data->bill_id);
            if ($bill && $bill->status === 'Cleared') {
                $owed = (float) $bill->amount - (float) $bill->discount - (float) $bill->amount_paid;
                if ($owed > 0.0001) {
                    $bill->update(['status' => 'Pending', 'cleared_at' => null, 'cleared_by' => null]);
                }
            }
        });

        return $this->sendResponse($data, Response::HTTP_OK, 'Deleted successfully.');
    }
}
