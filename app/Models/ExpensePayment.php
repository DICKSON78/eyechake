<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Models\Concerns\BelongsToClinic;
use DateTimeInterface;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ExpensePayment extends Model
{
    use Auditable, BelongsToClinic, HasFactory;

    // Include channel_id so payments can be mass-assigned and filtered by channel
    /** Fields whose changes go to the financial audit log. */
    public $auditFields = ['expense_id', 'channel_id', 'amount'];

    protected $fillable = ['expense_id', 'amount', 'description', 'channel_id', 'created_by'];

    public function expense()
    {
        return $this->belongsTo(Expense::class, 'expense_id');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function channel()
    {
        return $this->belongsTo(PaymentChannel::class, 'channel_id');
    }

    protected function serializeDate(DateTimeInterface $date)
    {
        return $date->format('Y-m-d H:i');
    }
}
