<?php

namespace App\Models;

use App\Models\Concerns\BelongsToClinic;
use DateTimeInterface;
use Illuminate\Database\Eloquent\Model;

class FinancialAuditLog extends Model
{
    use BelongsToClinic;

    const UPDATED_AT = null;

    protected $fillable = [
        'clinic_id', 'user_id', 'event', 'auditable_type', 'auditable_id', 'amount',
        'old_values', 'new_values', 'reason', 'ip_address', 'reviewed_at', 'reviewed_by',
    ];

    protected $casts = [
        'old_values' => 'array',
        'new_values' => 'array',
        'amount' => 'float',
        'reviewed_at' => 'datetime',
    ];

    public function user()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function reviewer()
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    protected function serializeDate(DateTimeInterface $date)
    {
        return $date->format('Y-m-d H:i');
    }
}
