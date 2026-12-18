<?php

namespace App\Models;

use App\Models\Concerns\BelongsToClinic;
use DateTimeInterface;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Message extends Model
{
    use BelongsToClinic, HasFactory;

    protected $fillable = ['clinic_id', 'message', 'phone', 'patient_id', 'api_response'];

    public function patient()
    {
        return $this->belongsTo(Patient::class, 'patient_id');
    }

    protected function serializeDate(DateTimeInterface $date)
    {
        return $date->format('Y-m-d H:i');
    }
}
