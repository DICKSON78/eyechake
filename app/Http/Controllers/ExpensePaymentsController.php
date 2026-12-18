<?php

namespace App\Http\Controllers;

use App\Http\Traits\ApiResponse;
use App\Models\Expense;
use App\Models\ExpensePayment;
use App\Support\Privileges;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class ExpensePaymentsController extends Controller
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
        $with_expense = $request->with_expense;
        $expense_id = $request->expense_id;
        $category_id = $request->category_id;
        $created_by = $request->created_by;
        $start_date = $request->start_date;
        $end_date = $request->end_date;
        $sort_direction = $request->sort_direction ?? 'asc';
        $data = ExpensePayment::with(['creator']);

        if ($user->is_admin) {
            $data->with(['creator.clinic']);

            if ($clinic_id) {
                $data->where('clinic_id', $clinic_id);
            }
        } else {
            $data->where('clinic_id', $user->clinic_id);
        }

        if ($with_expense == 'Yes') {
            $data->with(['expense.category']);
        }

        if ($expense_id) {
            $data->where('expense_id', $expense_id);
        }

        if ($category_id) {
            $data->whereHas('expense', function ($query) use ($category_id) {
                $query->where('category_id', $category_id);
            });
        }

        if ($created_by) {
            $data->where('created_by', $created_by);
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
            'expense_id' => 'required|exists:expenses,id',
            'amount' => 'required|numeric|gt:0',
            'channel_id' => 'required|exists:payment_channels,id',
        ]);

        $data = DB::transaction(function () use ($request) {
            $expense = Expense::lockForUpdate()->findOrFail($request->expense_id);
            $this->assertWithinExpense($expense, (float) $request->amount);

            return ExpensePayment::create([
                'expense_id' => $expense->id,
                'amount' => $request->amount,
                'description' => $request->description,
                'channel_id' => $request->channel_id,
                'created_by' => $request->user()->id,
            ]);
        });
        return $this->sendResponse($data, Response::HTTP_OK, 'Created successfully.');
    }

    /**
     * Display the specified resource.
     *
     * @param  int $id
     * @return \Illuminate\Http\Response
     */
    public function show($id)
    {
        $data = ExpensePayment::with(['expense.category', 'creator'])->findOrFail($id);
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
            'expense_id' => 'sometimes|required|exists:expenses,id',
            'amount' => 'sometimes|required|numeric|min:0',
        ]);

        $data = ExpensePayment::findOrFail($id);

        if ($request->has('amount')) {
            $expense = Expense::findOrFail($data->expense_id);
            $this->assertWithinExpense($expense, (float) $request->amount, $data->id);
        }

        $data->update($request->only('amount', 'description', 'channel_id'));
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

        $data = ExpensePayment::findOrFail($id);
        $user = $request->user();

        $ownToday = (int) $data->created_by === (int) $user->id && optional($data->created_at)->isToday();
        if (!$ownToday && !Privileges::has($user, 'financial_management')) {
            return $this->sendError('You can delete only a payment you recorded today. Ask a user with the Financial Management privilege.', Response::HTTP_FORBIDDEN);
        }
        if (trim((string) $request->reason) === '') {
            return $this->sendError('Write the reason for deleting this payment.', Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $data->delete();
        return $this->sendResponse($data, Response::HTTP_OK, 'Deleted successfully.');
    }

    /** Payments of an expense may never add up to more than the expense itself. */
    private function assertWithinExpense(Expense $expense, float $amount, ?int $exceptPaymentId = null): void
    {
        $paid = (float) ExpensePayment::where('expense_id', $expense->id)
            ->when($exceptPaymentId, fn ($q) => $q->where('id', '!=', $exceptPaymentId))
            ->sum('amount');
        $left = max(0, (float) $expense->total_amount - $paid);

        if ($amount > $left + 0.0001) {
            abort(response()->json([
                'message' => 'This payment is more than what is left to pay on the expense (' . number_format($left) . ').',
            ], Response::HTTP_UNPROCESSABLE_ENTITY));
        }
    }
}
