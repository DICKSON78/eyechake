<?php

namespace App\Models\Concerns;

use App\Models\Clinic;
use App\Models\User;
use App\Support\ClinicContext;
use Illuminate\Database\Eloquent\Builder;
use LogicException;

/**
 * Keeps a model inside the active clinic: reads are filtered, new rows are stamped and a
 * row can never be moved to another clinic by a mass assignment.
 *
 * Only Eloquent queries are covered. DB::table() and DB::select() must filter themselves.
 */
trait BelongsToClinic
{
    public static function bootBelongsToClinic(): void
    {
        static::addGlobalScope('clinic', function (Builder $builder) {
            if ($clinicId = ClinicContext::id()) {
                $builder->where($builder->qualifyColumn('clinic_id'), $clinicId);
            }
        });

        static::creating(function ($model) {
            $clinicId = ClinicContext::id()
                ?? $model->getAttribute('clinic_id')
                ?? User::whereKey($model->getAttribute('created_by'))->value('clinic_id');

            if (!$clinicId) {
                throw new LogicException(class_basename($model) . ' cannot be saved without a clinic.');
            }

            $model->setAttribute('clinic_id', $clinicId);
        });

        static::updating(function ($model) {
            if ($model->isDirty('clinic_id') && $model->getOriginal('clinic_id')) {
                $model->setAttribute('clinic_id', $model->getOriginal('clinic_id'));
            }
        });
    }

    public function clinic()
    {
        return $this->belongsTo(Clinic::class, 'clinic_id');
    }
}
