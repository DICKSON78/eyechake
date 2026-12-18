<?php

namespace App\Support;

use Illuminate\Support\Facades\Cache;

/**
 * The sidebar counts (patients waiting at the cashier, doctor, optician...) are the same for
 * everyone in a clinic, so they are worked out once per clinic and shared. Any change to a
 * record behind them clears the clinic's copy, so the next request counts again.
 */
class NotificationCounts
{
    public const TTL_SECONDS = 30;

    public static function key($clinicId): string
    {
        return 'notifications_clinic_' . ($clinicId ?: 'all');
    }

    public static function forget($clinicId): void
    {
        Cache::forget(self::key($clinicId));
        Cache::forget(self::key(null));
    }

    /** Models whose changes move the counts. */
    public const MODELS = [
        \App\Models\PatientPaymentCache::class,
        \App\Models\PatientPaymentCacheItem::class,
        \App\Models\PatientCheckIn::class,
        \App\Models\Consultation::class,
        \App\Models\PatientWaitingTime::class,
        \App\Models\PatientItemBill::class,
        \App\Models\PatientItemPayment::class,
        \App\Models\Appointment::class,
        \App\Models\Patient::class,
    ];

    public static function watch(): void
    {
        foreach (self::MODELS as $model) {
            if (!class_exists($model)) {
                continue;
            }
            $clear = fn ($record) => self::forget($record->getAttribute('clinic_id') ?? ClinicContext::id());
            $model::saved($clear);
            $model::deleted($clear);
        }
    }
}
