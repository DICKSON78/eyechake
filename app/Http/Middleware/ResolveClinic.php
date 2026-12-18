<?php

namespace App\Http\Middleware;

use App\Models\Clinic;
use App\Support\ClinicContext;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * Decides which clinic a request works in.
 *
 * Employees always work in the clinic they are registered in. Directors and Admins may open
 * any clinic by sending its id in the X-Clinic-Id header.
 */
class ResolveClinic
{
    public const HEADER = 'X-Clinic-Id';

    public function handle(Request $request, Closure $next)
    {
        $user = $request->user();

        // Public routes (website booking, login) have no active clinic, even when the browser
        // happens to send a token.
        if (!$user || !in_array('auth:api', $request->route()?->gatherMiddleware() ?? [], true)) {
            return $next($request);
        }

        $homeId = $user->clinic_id;
        $activeId = $homeId;

        if ($user->canManageClinics()) {
            $requested = $request->header(self::HEADER);

            if ($requested !== null && $requested !== '') {
                if (!ctype_digit((string) $requested) || !Clinic::whereKey($requested)->exists()) {
                    // Never fall back silently: the user would be writing into the wrong clinic.
                    return $this->deny('The selected clinic does not exist.', 'INVALID_CLINIC');
                }
                $activeId = (int) $requested;
            }

            $activeId ??= Clinic::min('id');
        } elseif (!$homeId || !Clinic::whereKey($homeId)->where('status', 'Active')->exists()) {
            return $this->deny('Your clinic is not active. Please contact the Director.', 'CLINIC_INACTIVE');
        }

        app(ClinicContext::class)->set($activeId, $homeId);

        // Controllers read the clinic from $user->clinic_id (employees) or $request->clinic_id
        // (Admin). Point both at the active clinic. The user is changed in memory only:
        // syncing the original value keeps it from ever being saved.
        $user->clinic_id = $activeId;
        $user->syncOriginalAttribute('clinic_id');
        $user->unsetRelation('clinic');
        $request->merge(['clinic_id' => $activeId]);

        return $next($request);
    }

    private function deny(string $message, string $code)
    {
        return response()->json(['message' => $message, 'code' => $code], Response::HTTP_FORBIDDEN);
    }
}
