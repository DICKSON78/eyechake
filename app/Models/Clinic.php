<?php

namespace App\Models;

use DateTimeInterface;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Clinic extends Model
{
    use HasFactory;

    protected $fillable = ['name', 'phone', 'email', 'address', 'status', 'sms_key', 'sms_sender_name', 'logo',
        'macksms_sender_id', 'macksms_api_key', 'macksms_secret_key'];

    protected $hidden = ['sms_key', 'macksms_api_key', 'macksms_secret_key'];

    protected $casts = [
        'macksms_api_key' => 'encrypted',
        'macksms_secret_key' => 'encrypted',
    ];

    public function getHasSmsAccountAttribute(): bool
    {
        // Looks at the stored values, so nothing is decrypted just to show a clinic.
        return !empty($this->attributes['macksms_sender_id'])
            && !empty($this->attributes['macksms_api_key'])
            && !empty($this->attributes['macksms_secret_key']);
    }

    protected function serializeDate(DateTimeInterface $date)
    {
        return $date->format('Y-m-d H:i');
    }
}
