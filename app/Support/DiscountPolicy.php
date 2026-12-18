<?php

namespace App\Support;

use App\Models\Preference;
use Illuminate\Database\Eloquent\Model;

/**
 * Discount rules for cashiers:
 *  - a discount can never be more than the amount;
 *  - a discount above the clinic's limit (preference MAX_DISCOUNT_PERCENT, 10% when not set)
 *    needs a written reason and goes to the Director's review list. It is not blocked, so work
 *    does not stop while the Director is away. Admin and Director give any discount freely.
 */
class DiscountPolicy
{
    public const PREFERENCE_KEY = 'MAX_DISCOUNT_PERCENT';
    public const DEFAULT_PERCENT = 10;

    public static function limitPercent(): float
    {
        $value = Preference::where('key', self::PREFERENCE_KEY)->value('value');

        return is_numeric($value) ? max(0, (float) $value) : self::DEFAULT_PERCENT;
    }

    /** Returns an error message, or null when the discount may be given. */
    public static function check($user, float $gross, float $discount, ?string $reason): ?string
    {
        if ($discount < 0) {
            return 'A discount cannot be negative.';
        }
        if ($discount > $gross + 0.0001) {
            return 'The discount (' . number_format($discount) . ') cannot be more than the amount (' . number_format($gross) . ').';
        }
        if (self::needsReason($user, $gross, $discount) && trim((string) $reason) === '') {
            return 'A discount above ' . rtrim(rtrim(number_format(self::limitPercent(), 2), '0'), '.')
                . '% needs a reason. Please write why it is given.';
        }

        return null;
    }

    public static function needsReason($user, float $gross, float $discount): bool
    {
        if ($discount <= 0 || $gross <= 0) {
            return false;
        }

        return self::percent($gross, $discount) > self::limitPercent() + 0.0001;
    }

    public static function percent(float $gross, float $discount): float
    {
        return $gross > 0 ? round($discount / $gross * 100, 2) : 0;
    }

    /** Logs a discount above the limit (whoever gave it) for the Director's review. */
    public static function logIfLarge(Model $record, float $gross, float $discount, ?string $reason, ?float $previous = null): void
    {
        if (!self::needsReason(null, $gross, $discount)) {
            return;
        }

        AuditTrail::record($record, 'large_discount',
            $previous !== null ? ['discount' => $previous] : null,
            ['amount' => $gross, 'discount' => $discount, 'percent' => self::percent($gross, $discount), 'limit_percent' => self::limitPercent()],
            $reason, $discount);
    }
}
