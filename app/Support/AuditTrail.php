<?php

namespace App\Support;

use App\Models\FinancialAuditLog;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;

/**
 * Writes the financial audit log. A failure to log never breaks the action itself: it is
 * reported to the application log instead.
 */
class AuditTrail
{
    /** Set while the system itself moves stock (dispensing), so those moves are not logged. */
    public static bool $muted = false;

    public static function record(
        ?Model $model,
        string $event,
        ?array $old = null,
        ?array $new = null,
        ?string $reason = null,
        $amount = null,
        ?string $type = null
    ): void {
        if (self::$muted) {
            return;
        }

        try {
            $request = request();
            $reason = $reason ?? self::reasonFromRequest();

            $clinicId = $model ? $model->getAttribute('clinic_id') : null;
            $clinicId = $clinicId ?: ClinicContext::id() ?: optional(Auth::user())->clinic_id;

            FinancialAuditLog::create([
                'clinic_id' => $clinicId,
                'user_id' => Auth::id(),
                'event' => $event,
                'auditable_type' => $type ?? ($model ? class_basename($model) : 'Unknown'),
                'auditable_id' => $model ? $model->getKey() : null,
                'amount' => $amount,
                'old_values' => $old ?: null,
                'new_values' => $new ?: null,
                'reason' => $reason !== null && trim($reason) !== '' ? trim($reason) : null,
                'ip_address' => $request ? $request->ip() : null,
            ]);
        } catch (\Throwable $e) {
            Log::error('Financial audit log could not be written', [
                'event' => $event,
                'model' => $model ? get_class($model) : null,
                'id' => $model ? $model->getKey() : null,
                'error' => $e->getMessage(),
            ]);
        }
    }

    public static function reasonFromRequest(): ?string
    {
        $request = request();
        if (!$request) {
            return null;
        }
        $reason = $request->input('reason', $request->input('discount_reason'));

        return is_string($reason) ? $reason : null;
    }

    /** Run a callback without logging (used for routine stock moves by the system). */
    public static function quietly(callable $callback)
    {
        $previous = self::$muted;
        self::$muted = true;
        try {
            return $callback();
        } finally {
            self::$muted = $previous;
        }
    }
}
