<?php

namespace App\Models;

use App\Models\Concerns\BelongsToClinic;
use DateTimeInterface;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ExpenseCategory extends Model
{
    use BelongsToClinic, HasFactory;

    protected $fillable = ['clinic_id', 'name', 'description', 'is_stock_purchase', 'status'];

    protected $casts = ['is_stock_purchase' => 'boolean'];

    protected function serializeDate(DateTimeInterface $date)
    {
        return $date->format('Y-m-d H:i');
    }
}
