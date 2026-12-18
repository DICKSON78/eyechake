<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Models\Concerns\BelongsToClinic;
use DateTimeInterface;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Item extends Model
{
    use Auditable, BelongsToClinic, HasFactory;

    /** Fields whose changes go to the financial audit log. */
    public $auditFields = ['balance', 'new_balance', 'selling_price', 'unit_buying_price'];

    protected $fillable = [
        'clinic_id', 'name', 'code', 'generic_name', 'brand_name', 'category', 'item_type_id', 'consultation_type_id', 'unit_of_measure_id', 'lens_type_id',
        'is_consultation_item', 'is_stock_item', 'balance', 'new_balance', 'unit_buying_price', 'selling_price', 'templates', 'status',
        'expiry_date', 'has_expiry', 'minimum_stock',
    ];

    public function item_type()
    {
        return $this->belongsTo(ItemType::class, 'item_type_id');
    }

    public function consultation_type()
    {
        return $this->belongsTo(ConsultationType::class, 'consultation_type_id');
    }

    public function unit_of_measure()
    {
        return $this->belongsTo(UnitOfMeasure::class, 'unit_of_measure_id');
    }

    public function lens_type()
    {
        return $this->belongsTo(LensType::class, 'lens_type_id');
    }

    public function prices()
    {
        return $this->hasMany(ItemPrice::class, 'item_id');
    }

    protected function serializeDate(DateTimeInterface $date)
    {
        return $date->format('Y-m-d H:i');
    }
}
