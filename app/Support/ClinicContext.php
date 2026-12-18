<?php

namespace App\Support;

/**
 * The clinic the current request works in. Set by the ResolveClinic middleware.
 *
 * Outside a signed-in request (console, queue, public website) there is no active clinic
 * and queries are not filtered, so code there must take the clinic from the record itself.
 */
class ClinicContext
{
    private ?int $activeId = null;
    private ?int $homeId = null;

    public static function current(): self
    {
        return app(self::class);
    }

    /** Active clinic id, or null when there is none. */
    public static function id(): ?int
    {
        return self::current()->activeId;
    }

    /** Clinic the signed-in user is registered in, whichever clinic they have open. */
    public static function homeId(): ?int
    {
        return self::current()->homeId;
    }

    public function set(?int $activeId, ?int $homeId = null): void
    {
        $this->activeId = $activeId;
        $this->homeId = $homeId ?? $activeId;
    }

    /** Run a callback as if the given clinic were the active one. */
    public static function runAs(int $clinicId, callable $callback)
    {
        $context = self::current();
        $previous = $context->activeId;
        $context->activeId = $clinicId;

        try {
            return $callback();
        } finally {
            $context->activeId = $previous;
        }
    }
}
