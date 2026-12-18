<?php

namespace App\Models;

use App\Models\Concerns\BelongsToClinic;
use DateTimeInterface;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Appointment extends Model
{
    use BelongsToClinic, HasFactory;

    protected $fillable = [
        'first_name',
        'last_name',
        'email',
        'phone',
        'preferred_date',
        'preferred_time',
        'reason',
        'message',
        'status',
        'admin_reply',
        'replied_by',
        'replied_at',
    ];

    protected $casts = [
        'preferred_date' => 'date',
        'replied_at' => 'datetime',
    ];

    public function repliedBy()
    {
        return $this->belongsTo(User::class, 'replied_by');
    }

    public function getFullNameAttribute()
    {
        return trim($this->first_name . ' ' . $this->last_name);
    }

    /**
     * The column is a time of day. Read as a datetime it became today's date in UTC
     * ("2026-12-18 07:00:00" for 10:00), which also went into the SMS and emails.
     */
    public function getPreferredTimeAttribute($value): ?string
    {
        return $value ? substr($value, 0, 5) : null;
    }
}
