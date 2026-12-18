<?php

namespace App\Models\Concerns;

use App\Support\AuditTrail;

/**
 * Logs changes to money, price and stock records in the financial audit log.
 *
 * A model may list the fields worth logging in $auditFields; without it every field is.
 * A change made in the same request that created the row (a total filled in after the
 * items are added, for example) is part of creating it and is not logged.
 */
trait Auditable
{
    public static function bootAuditable(): void
    {
        static::updated(function ($model) {
            if ($model->wasRecentlyCreated) {
                return;
            }

            $changes = array_diff_key($model->getChanges(), array_flip(['updated_at', 'created_at']));
            $fields = property_exists($model, 'auditFields') ? $model->auditFields : null;
            if ($fields) {
                $changes = array_intersect_key($changes, array_flip($fields));
            }
            if (!$changes) {
                return;
            }

            $old = [];
            foreach (array_keys($changes) as $key) {
                $old[$key] = $model->getOriginal($key);
            }

            AuditTrail::record($model, 'updated', $old, $changes);
        });

        static::deleted(function ($model) {
            if (property_exists($model, 'auditDeletes') && !$model->auditDeletes) {
                return;
            }
            $values = $model->attributesToArray();
            AuditTrail::record($model, 'deleted', $values, null, null, $values['amount'] ?? $values['total_amount'] ?? null);
        });
    }
}
