<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Models\Concerns\BelongsToClinic;
use DateTimeInterface;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PaymentChannel extends Model
{
    use Auditable, BelongsToClinic, HasFactory;

    /** Fields whose changes go to the financial audit log. */
    public $auditFields = ['name', 'status'];

    protected $fillable = ['clinic_id', 'name', 'description', 'status'];

    protected function serializeDate(DateTimeInterface $date)
    {
        return $date->format('Y-m-d H:i');
    }
}
