<?php

namespace App\Models;

use App\Models\Concerns\BelongsToClinic;
use DateTimeInterface;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Stocktake extends Model
{
    use BelongsToClinic, HasFactory;

    protected $fillable = ['created_by', 'reason', 'status'];

    public function items()
    {
        return $this->hasMany(StocktakeItem::class, 'stocktake_id');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    protected function serializeDate(DateTimeInterface $date)
    {
        return $date->format('Y-m-d H:i');
    }
}
