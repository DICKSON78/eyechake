<?php
namespace App\Http\Middleware;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use App\Support\Privileges;

class CheckPrivilege
{
    /** $privilege may list alternatives: "payment_center|financial_management". */
    public function handle(Request $request, Closure $next, string $privilege)
    {
        if (!Auth::check()) {
            return response()->json(['message' => 'Unauthenticated'], 401);
        }

        if (Privileges::has(Auth::user(), $privilege)) {
            return $next($request);
        }

        return response()->json(['message' => 'Unauthorized - Required privilege: ' . str_replace('|', ' or ', $privilege)], 403);
    }
}
