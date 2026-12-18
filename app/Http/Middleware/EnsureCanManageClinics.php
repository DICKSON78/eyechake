<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** Allows only the people who run the whole company: Director and Admin. */
class EnsureCanManageClinics
{
    public function handle(Request $request, Closure $next)
    {
        if (!$request->user()?->canManageClinics()) {
            return response()->json(
                ['message' => 'Only the Director or an Admin can manage clinics.'],
                Response::HTTP_FORBIDDEN
            );
        }

        return $next($request);
    }
}
