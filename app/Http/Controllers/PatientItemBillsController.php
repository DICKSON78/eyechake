<?php

namespace App\Http\Controllers;

use App\Events\NotificationUpdate;
use App\Http\Traits\ApiResponse;
use App\Models\Consultation;
use App\Models\PatientItemBill;
use Carbon\Carbon;
use App\Support\AuditTrail;
use App\Support\DiscountPolicy;
use App\Support\Privileges;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class PatientItemBillsController extends Controller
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
            'end_date' => 'sometimes|date_format:Y-m-d'
        ]);

        $user = $request->user();
        $per_page = $request->per_page ?? 25;
        $clinic_id = $request->clinic_id;
        $status = $request->status;
        $id = $request->id;
        $patient_name = $request->patient_name;
        $patient_id = $request->patient_id;
        $patient_gender = $request->patient_gender;
        $patient_phone = $request->patient_phone;
        $with_items = $request->with_items;
        $start_date = $request->start_date;
        $end_date = $request->end_date;

        $data = PatientItemBill::with(['first_item.payment_cache.consultation', 'creator'])->whereHas('first_item');

        if ($user->is_admin) {
            $data->with(['creator.clinic']);

            if ($clinic_id) {
                $data->where('clinic_id', $clinic_id);
            }
        } else {
            $data->where('clinic_id', $user->clinic_id);
        }

        if ($status) {
            $data->where('status', $status);
        }

        if ($id) {
            $data->where('id', $id);
        }

        if ($patient_name) {
            $data->whereHas('items.payment_cache.check_in.patient', function ($query) use ($patient_name) {
                $query->fullName('%' . $patient_name . '%');
            });
        }

        if ($patient_id) {
            $data->whereHas('items.payment_cache.check_in', function ($query) use ($patient_id) {
                $query->where('patient_id', $patient_id);
            });
        }

        if ($patient_gender) {
            $data->whereHas('items.payment_cache.check_in.patient', function ($query) use ($patient_gender) {
                $query->where('gender', $patient_gender);
            });
        }

        if ($patient_phone) {
            $data->whereHas('items.payment_cache.check_in.patient', function ($query) use ($patient_phone) {
                $query->where('phone', 'like', '%' . $patient_phone . '%');
            });
        }

        if ($with_items == 'Yes') {
            $data->with(['items' => function ($query) {
                $query->with(['item.unit_of_measure', 'payment_mode', 'creator']);
            }]);
        }

        if ($start_date) {
            $data->whereDate('created_at', '>=', $start_date);
        }

        if ($end_date) {
            $data->whereDate('created_at', '<=', $end_date);
        }

        // Default to today if no date range is specified (Requests filtering to daily)
        if (!$start_date && !$end_date) {
            $data->whereDate('created_at', Carbon::today());
        }

        $data->orderBy('created_at', 'desc');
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
        //
    }

    /**
     * Display the specified resource.
     *
     * @param  int $id
     * @return \Illuminate\Http\Response
     */
    public function show($id)
    {
        $data = PatientItemBill::with(['creator', 'clearer', 'first_item.payment_cache.consultation'])->findOrFail($id);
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
            'discount' => 'required|numeric|min:0',
            'discount_reason' => 'nullable|string|max:1000',
        ]);

        $data = PatientItemBill::findOrFail($id);
        if ($data->status !== 'Pending') {
            return $this->sendError('This bill is already ' . strtolower($data->status) . ' and cannot be changed.', Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $discount = (float) $request->discount;
        $previous = (float) $data->discount;
        // The discount cannot cover money that has already been paid.
        $payable = max(0, (float) $data->amount - (float) $data->amount_paid);
        if ($discount > $payable + 0.0001) {
            return $this->sendError('The discount cannot be more than what is still owed (' . number_format($payable) . ').', Response::HTTP_UNPROCESSABLE_ENTITY);
        }
        if ($problem = DiscountPolicy::check($request->user(), (float) $data->amount, $discount, $request->discount_reason)) {
            return $this->sendError($problem, Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $data->update(['discount' => $discount]);
        DiscountPolicy::logIfLarge($data, (float) $data->amount, $discount, $request->discount_reason, $previous);

        return $this->sendResponse($data, Response::HTTP_OK, 'Saved successfully.');
    }

    /**
     * Clears a bill. A fully paid bill is cleared by any cashier. A bill with money still owed
     * is a write-off: it needs the clear_pending_bill privilege and a written reason, and it is
     * logged for the Director's review.
     */
    public function clear(Request $request, $id)
    {
        $request->validate(['reason' => 'nullable|string|max:1000']);

        $data = PatientItemBill::findOrFail($id);
        if ($data->status !== 'Pending') {
            return $this->sendError('This bill is already ' . strtolower($data->status) . '.', Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $paid = (float) $data->amount_paid;
        $owed = round(max(0, (float) $data->amount - (float) $data->discount - $paid), 2);

        if ($owed > 0) {
            if (!Privileges::has($request->user(), 'clear_pending_bill')) {
                return $this->sendError('This bill still has ' . number_format($owed) . ' to pay. Only a user with the "Clear Pending Bill" privilege can clear it unpaid.', Response::HTTP_FORBIDDEN);
            }
            if (trim((string) $request->reason) === '') {
                return $this->sendError('This bill still has ' . number_format($owed) . ' to pay. Write the reason for clearing it unpaid.', Response::HTTP_UNPROCESSABLE_ENTITY);
            }
        }

        $clearedBy = $request->user()->id;
        $data->update([
            'status' => 'Cleared',
            'cleared_at' => Carbon::now(),
            'cleared_by' => $clearedBy,
        ]);

        if ($owed > 0) {
            AuditTrail::record($data, 'write_off', ['status' => 'Pending'], [
                'status' => 'Cleared',
                'amount' => (float) $data->amount,
                'discount' => (float) $data->discount,
                'paid' => $paid,
                'written_off' => $owed,
            ], $request->reason, $owed);
        }

        // Determine next department based on patient's treatment needs when bill is cleared
        if ($data->first_item) {
            $patient = $data->first_item->payment_cache->check_in->patient;
            $waitingTime = $patient->current_waiting_time;
            if ($waitingTime) {
                $this->determineNextDepartment($waitingTime, $data->first_item->payment_cache, $clearedBy);
            }
        }

        // Trigger notification refresh for real-time updates (especially for spectacle patients)
        try {
            event(new \App\Events\NotificationUpdate());
            \Log::info('Bill cleared - notification refresh triggered', [
                'bill_id' => $data->id
            ]);
        } catch (\Exception $e) {
            \Log::error('Failed to trigger notification refresh after bill cleared', [
                'error' => $e->getMessage()
            ]);
        }

        return $this->sendResponse($data, Response::HTTP_OK, 'Cleared successfully.');
    }

    /**
     * Remove the specified resource from storage.
     *
     * @param  int $id
     * @return \Illuminate\Http\Response
     */
    public function destroy($id)
    {
        //
    }

    /**
     * Determine the next department for a patient based on their treatment needs
     * 
     * @param \App\Models\PatientWaitingTime $waitingTime
     * @param \App\Models\PatientPaymentCache $paymentCache
     * @param int|null $clearedBy User ID who cleared the bill (cashier)
     */
    private function determineNextDepartment($waitingTime, $paymentCache, $clearedBy = null)
    {
        
        // Check if patient has consultation that requires glasses FIRST
        // Load consultation with its payment_cache_item and consultation_type relationships
        $consultation = $paymentCache->consultation;
        if ($consultation) {
            $consultation->load(['payment_cache_item.consultation_type']);
        }
        
        // Also check if patient has glass items that require optician attention
        $hasGlassItems = $paymentCache->items()
            ->whereHas('consultation_type', function($query) {
                $query->where('name', 'Glass');
            })
            ->count() > 0;
        
        // Priority 1: If patient needs glasses, send to optician (consultation department) FIRST
        if (($consultation && $consultation->require_glass === 'Yes') || $hasGlassItems) {
            // Patient needs glasses, send to optician (consultation department)
            $waitingTime->sendToConsultation();
            
            // Trigger notification refresh for optician/workshop
            try {
                event(new \App\Events\NotificationUpdate());
                \Log::info('Notification refresh triggered after sending patient to optician', [
                    'patient_id' => $waitingTime->patient_id,
                    'patient_name' => $waitingTime->patient->full_name ?? 'Unknown',
                    'department' => 'consultation (optician)'
                ]);
            } catch (\Exception $e) {
                \Log::error('Failed to trigger notification after sending to optician', [
                    'patient_id' => $waitingTime->patient_id,
                    'error' => $e->getMessage()
                ]);
            }
            
            // Check if existing consultation's payment_cache_item is a glass item
            $consultationHasGlassItem = false;
            if ($consultation && $consultation->payment_cache_item) {
                $consultationHasGlassItem = $consultation->payment_cache_item->consultation_type 
                    && $consultation->payment_cache_item->consultation_type->name === 'Glass';
            }
            
            // If consultation exists and its payment_cache_item is a glass item, update it
            if ($consultation && $consultationHasGlassItem) {
                $updateData = [
                    'require_glass' => 'Yes', // Ensure require_glass is set
                    'patient_direction' => 'Sent to Optician', // Mark as sent from cashier
                ];
                
                // Set sent_to_optician_at if not already set
                if (!$consultation->sent_to_optician_at) {
                    $updateData['sent_to_optician_at'] = now();
                }
                
                // Set sent_to_optician_by to the cashier who cleared the bill
                if ($clearedBy) {
                    $updateData['sent_to_optician_by'] = $clearedBy;
                } elseif (!$consultation->sent_to_optician_by) {
                    // Fallback to consultation creator if no cleared_by available
                    $updateData['sent_to_optician_by'] = $consultation->creator_id ?? null;
                }
                
                $consultation->update($updateData);
            } elseif ($hasGlassItems) {
                // If consultation doesn't exist OR exists but from non-glass item, create/update from glass item
                // Find the first glass item to create or update consultation
                $glassItem = $paymentCache->items()
                    ->whereHas('consultation_type', function($query) {
                        $query->where('name', 'Glass');
                    })
                    ->first();
                
                if ($glassItem) {
                    if ($consultation) {
                        // Update existing consultation to use glass item
                        $consultation->update([
                            'payment_cache_item_id' => $glassItem->id,
                            'require_glass' => 'Yes',
                            'patient_direction' => 'Sent to Optician',
                            'sent_to_optician_at' => now(),
                            'sent_to_optician_by' => $clearedBy ?? $consultation->creator_id ?? null,
                        ]);
                    } else {
                        // Create new consultation from glass item
                        $consultation = Consultation::create([
                            'payment_cache_item_id' => $glassItem->id,
                            'patient_direction' => 'Sent to Optician', // Mark as sent from cashier
                            'created_by' => $glassItem->creator_id ?? 1, // Default to system user if no creator
                            'require_glass' => 'Yes',
                            'sent_to_optician_at' => now(),
                            'sent_to_optician_by' => $clearedBy ?? $glassItem->creator_id ?? 1,
                        ]);
                        
                        $paymentCache->consultation_id = $consultation->id;
                        $paymentCache->save();
                    }
                }
            }
            
            \Log::info('Patient moved to consultation (optician) after bill cleared', [
                'patient_id' => $waitingTime->patient_id,
                'patient_name' => $waitingTime->patient->full_name ?? 'Unknown',
                'require_glass' => $consultation ? $consultation->require_glass : 'Yes (auto-created)',
                'sent_to_optician_at' => $consultation ? $consultation->sent_to_optician_at : 'now',
                'patient_direction' => $consultation ? $consultation->patient_direction : 'Sent to Optician (auto-created)',
                'has_glass_items' => $hasGlassItems,
                'cleared_by' => $clearedBy
            ]);
            return;
        }
        
        // Priority 2: Check for pending non-glass items that need dispensing
        $pendingNonGlassItems = $paymentCache->items()
            ->where('status', '!=', 'Served')
            ->whereDoesntHave('consultation_type', function($query) {
                $query->where('name', 'Glass');
            })
            ->count();
        
        if ($pendingNonGlassItems > 0) {
            // Patient has items that need dispensing (non-glass items)
            $waitingTime->sendToDispensing();
            
            // Trigger notification refresh for dispensing/workshop
            try {
                event(new \App\Events\NotificationUpdate());
                \Log::info('Notification refresh triggered after sending patient to dispensing', [
                    'patient_id' => $waitingTime->patient_id,
                    'patient_name' => $waitingTime->patient->full_name ?? 'Unknown',
                    'department' => 'dispensing'
                ]);
            } catch (\Exception $e) {
                \Log::error('Failed to trigger notification after sending to dispensing', [
                    'patient_id' => $waitingTime->patient_id,
                    'error' => $e->getMessage()
                ]);
            }
            
            \Log::info('Patient moved to dispensing after bill cleared (non-glass items)', [
                'patient_id' => $waitingTime->patient_id,
                'patient_name' => $waitingTime->patient->full_name ?? 'Unknown',
                'pending_items' => $pendingNonGlassItems
            ]);
            return;
        }

        // Priority 3: Check if patient has any procedures scheduled
        $hasProcedures = $paymentCache->items()
            ->whereHas('item.consultation_type', function($query) {
                $query->where('name', 'like', '%Surgery%')
                      ->orWhere('name', 'like', '%Procedure%');
            })
            ->count() > 0;
        
        if ($hasProcedures) {
            // Patient has procedures, send to procedure room
            $waitingTime->sendToProcedureRoom();
            \Log::info('Patient moved to procedure room after bill cleared', [
                'patient_id' => $waitingTime->patient_id,
                'patient_name' => $waitingTime->patient->full_name ?? 'Unknown'
            ]);
            return;
        }

        // Priority 4: If no specific treatment needs, return to reception
        $waitingTime->returnToReception('Bill cleared - treatment complete');
        \Log::info('Patient returned to reception after bill cleared - no further treatment needed', [
            'patient_id' => $waitingTime->patient_id,
            'patient_name' => $waitingTime->patient->full_name ?? 'Unknown'
        ]);
    }
}
