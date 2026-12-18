<?php

namespace App\Models;

use App\Models\Concerns\Auditable;

use App\Support\ClinicContext;
use DateTimeInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ItemPrice extends Model
{
    use Auditable, HasFactory;

    /** Fields whose changes go to the financial audit log. */
    public $auditFields = ['item_id', 'payment_mode_id', 'unit_price'];

    protected $fillable = ['item_id', 'payment_mode_id', 'unit_price'];

    protected static function booted()
    {
        // A price has no clinic of its own: it belongs to the clinic of its item.
        static::addGlobalScope('clinic', function (Builder $builder) {
            if (ClinicContext::id()) {
                $builder->whereHas('item');
            }
        });
    }

    public function item()
    {
        return $this->belongsTo(Item::class, 'item_id');
    }

    public function payment_mode()
    {
        return $this->belongsTo(PaymentMode::class, 'payment_mode_id');
    }

    protected function serializeDate(DateTimeInterface $date)
    {
        return $date->format('Y-m-d H:i');
    }
}
